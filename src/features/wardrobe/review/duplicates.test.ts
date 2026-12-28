import { expect, it } from "vitest";
import { parseBackup, serialize } from "../../../data/backup";
import {
  comparisons,
  duplicateGroups,
  entryIssues as checkEntries,
  reviewIndex,
  mostComplete,
  planMerge,
} from "./duplicates";
import { parseGarment } from "../../../domain/garments";
import { mergeLearning, outfitFeedback, swapFeedback } from "../../../domain/learning";
import { reviewPhotoIntake } from "./photoReview";
import { compareSavedOutfits, savedPieces } from "../../../domain/savedOutfits";
import type { Outfit, Wardrobe } from "../../../domain/wardrobeModel";
const entryIssues = (
  cards: Parameters<typeof checkEntries>[0],
  garments: Wardrobe["garments"],
) => checkEntries(cards, reviewIndex(garments));

const first = parseGarment("Zapatos negros");
const second = parseGarment("ZAPATOS  negros");
const boots = parseGarment("Botas marrones");
const garments = [first, second, boots];
const original: Outfit = {
  id: "one",
  name: "Cena",
  garmentIds: [second.id],
  criteria: { rules: [], contexts: [], style: "Formal" },
};

it("detects repeated names or stored photos but never the catalog image alone", () => {
  const imageReference = { kind: first.kind, color: "Negro" as const };
  const a = { ...first, imageReference, photo: "a" };
  const b = { ...second, imageReference, name: "Oxford", photo: "b" };
  expect(duplicateGroups([a, b])).toEqual([]);
  expect(duplicateGroups([a, { ...b, photo: "a" }])[0].reason).toBe("photo");
  expect(duplicateGroups([a, { ...second, photo: "a" }])).toHaveLength(1);
  expect(duplicateGroups([a, { ...boots, photo: "a" }])[0].reason).toBe(
    "photo",
  );
  expect(duplicateGroups(garments)[0].items).toEqual([first, second]);
});

it("blocks a repeated image even after renaming or checking it again", () => {
  const saved = { ...first, photo: "same" };
  const [card] = reviewPhotoIntake(
    { original: "full", garments: [{ photo: "same", name: "Zapatos" }] },
    [saved],
  );
  expect(entryIssues([card], [saved]).size).toBe(0);
  card.review!.selected = true;
  card.name = "Oxford";
  expect(entryIssues([card], [saved]).get(card.id)?.message).toMatch(/imagen/);
  expect(
    entryIssues([{ ...card, kind: "Botas" }], [saved]).get(card.id)?.message,
  ).toMatch(/imagen/);
  expect(entryIssues([card], []).size).toBe(0);
  expect(
    entryIssues([card, { ...card, id: "new" }], []).get("new")?.message,
  ).toMatch(/elegiste esta imagen/);
});

it("reuses the wardrobe lookup without leaking edits from the last batch", () => {
  const index = reviewIndex([first]);
  const cards = [
    { ...boots, photo: "cut" },
    { ...second, photo: "cut" },
  ];
  expect(checkEntries(cards, index).get(second.id)?.field).toBe("photo");
  expect(checkEntries(cards.slice(1), index).get(second.id)?.field).toBe(
    "name",
  );
  expect(
    checkEntries([{ ...cards[1], name: "Otros zapatos" }], index).size,
  ).toBe(0);
});

it("keeps decisions local to a pair and prunes references on merge", () => {
  const photo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAAA=";
  const a = { ...first, photo, size: "42" };
  const b = { ...second, photo };
  const c = { ...boots, photo };
  const data: Wardrobe = {
    garments: [a, b, c],
    outfits: [],
    distinct: [[b.id, a.id]],
  };
  expect(comparisons(data)).toEqual([{ reason: "photo", items: [a, c] }]);
  expect(comparisons({ ...data, garments: [a, b] })).toEqual([]);
  expect(mostComplete([b, a])).toBe(a);
  expect(parseBackup(serialize(data)).distinct).toEqual(data.distinct);
  const next = planMerge(data, c.id, a.id).data;
  expect(next.distinct).toEqual([]);
  expect(comparisons(next)).toHaveLength(1);
  expect(() =>
    parseBackup(serialize({ ...data, distinct: [[a.id, "unknown"]] })),
  ).toThrow();
});

it("requires distinct meaningful names within a batch and permits edits to legacy duplicates", () => {
  expect(entryIssues([second], [first]).has(second.id)).toBe(true);
  expect(entryIssues(garments, []).size).toBe(1);
  expect(
    entryIssues([{ ...second, name: "Zapatos de oficina" }], [first]).size,
  ).toBe(0);
  expect(entryIssues([{ ...second, color: "Rojo" }], [first]).size).toBe(0);
  expect(entryIssues([{ ...second, size: "43" }], garments).size).toBe(0);
  expect(entryIssues([parseGarment("...")], []).size).toBe(1);
});

it("preserves outfits, variants, comparison positions and backups without mutating the source", () => {
  const variant = {
    id: "copy",
    name: "Variante",
    variantOf: "one",
    garmentIds: [boots.id],
    pieceSlots: { [boots.id]: second.id },
  };
  const both = {
    id: "both",
    name: "Viaje",
    garmentIds: [first.id, second.id],
    pieceSlots: { [second.id]: "other" },
  };
  const custom = {
    ...original,
    id: "custom",
    pieceSlots: { [second.id]: "old-slot" },
  };
  const before = { garments, outfits: [original, variant, both, custom] };
  const snapshot = structuredClone(before);
  const { data, affected } = planMerge(before, first.id, second.id);
  expect(before).toEqual(snapshot);
  expect(affected.map((item) => item.id)).toEqual(["one", "both", "custom"]);
  expect(data.garments).toEqual([first, boots]);
  expect(data.outfits[0]).toMatchObject({
    ...original,
    garmentIds: [first.id],
  });
  expect(data.outfits[1]).toEqual(variant);
  expect(data.outfits[2].garmentIds).toEqual([first.id]);
  expect(data.outfits[3].pieceSlots).toEqual({ [first.id]: "old-slot" });
  const restored = parseBackup(serialize(data));
  expect(restored.outfits).toHaveLength(4);
  const wardrobe = new Map(restored.garments.map((item) => [item.id, item]));
  expect(
    compareSavedOutfits(restored.outfits[0], restored.outfits[1], wardrobe)
      .changed,
  ).toHaveLength(1);
});

it("links a previously matched suggestion and leaves unrelated pending items intact", () => {
  const pending = { ...parseGarment("Zapatos negros"), photo: undefined };
  const other = { ...parseGarment("Camisa blanca"), photo: undefined };
  const before: Wardrobe = {
    garments: [second, first],
    outfits: [{ ...original, garmentIds: [], pending: [pending, other] }],
  };
  const { data } = planMerge(before, first.id, second.id);
  const [outfit] = parseBackup(serialize(data)).outfits;
  expect(outfit.pending).toEqual([other]);
  expect(outfit.garmentIds).toEqual([first.id]);
  expect(
    savedPieces(outfit, new Map([[first.id, first]])).map(
      (piece) => piece.owned,
    ),
  ).toEqual([true, false]);
});

it("refuses unrelated, missing and self merges", () => {
  for (const id of [boots.id, "missing", first.id])
    expect(() => planMerge({ garments, outfits: [] }, first.id, id)).toThrow();
});

it("keeps local learning without counting self-swaps or duplicated choices", () => {
  const context = { contexts: [], style: "" as const };
  const history = [
    outfitFeedback([first, second]),
    swapFeedback(second, first, context),
    swapFeedback(second, boots, context),
  ];
  const merged = mergeLearning(
    { enabled: false, history },
    { removeId: second.id, keep: first },
  );
  expect(merged.enabled).toBe(false);
  expect(merged.history).toHaveLength(2);
  expect(merged.history[0].chosen.map((item) => item.id)).toEqual([first.id]);
  expect(merged.history[1].replaced).toBe(first.id);
});
