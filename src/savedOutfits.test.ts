import { accepts, interpret } from "./outfits";
import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import {
  addablePieces,
  addSavedPiece,
  compareSavedOutfits,
  duplicateSavedOutfit,
  groupSavedOutfits,
  makeSavedOutfit,
  removeSavedPiece,
  ownedAlternatives,
  outfitAncestors,
  replaceOwnedPiece,
  pendingAlternatives,
  replacePendingPiece,
  savedPieces,
} from "./savedOutfits";

const jacket = parseGarment("Chaqueta azul");
const shirt = parseGarment("Camisa blanca de lino");
const shoes = parseGarment("Mocasines negros");
const photo = "data:image/webp;base64,UklGRg==";
const outfit = makeSavedOutfit("dinner", "Cena", [
  { item: jacket, owned: true },
  { item: { ...shirt, photo }, owned: false },
  { item: shoes, owned: false },
]);
const byId = (...garments: (typeof jacket)[]) =>
  new Map(garments.map((garment) => [garment.id, garment]));

it("duplicates a saved outfit with its wardrobe links, pending pieces, and filters", () => {
  const original = {
    ...outfit,
    criteria: interpret("Cena con mi chaqueta azul y sin zapatillas"),
  };
  const copy = duplicateSavedOutfit(original, [original], "variant");

  expect(copy).toEqual({
    ...original,
    id: "variant",
    name: "Cena (copia)",
    variantOf: original.id,
  });
  expect(copy.garmentIds).not.toBe(original.garmentIds);
  expect(copy.pending?.[0]).not.toBe(original.pending?.[0]);
  expect(copy.criteria?.rules[0]).not.toBe(original.criteria.rules[0]);

  const wardrobe = byId(jacket);
  const [firstOwnedPiece] = savedPieces(copy, wardrobe);
  const edited = removeSavedPiece(copy, wardrobe, firstOwnedPiece);
  expect(edited.garmentIds).toEqual([]);
  expect(edited.criteria?.rules).toEqual(
    original.criteria.rules.filter((rule) => rule.exclude),
  );
  expect(original.garmentIds).toEqual([jacket.id]);
  expect(original.criteria.rules).toHaveLength(2);
});

it("numbers additional copies and preserves older outfits without optional fields", () => {
  const original = { id: "legacy", name: "Cena", garmentIds: [jacket.id] };
  const copy = duplicateSavedOutfit(original, [original], "copy");
  expect(duplicateSavedOutfit(original, [original, copy], "second")).toEqual({
    id: "second",
    name: "Cena (copia 2)",
    garmentIds: [jacket.id],
    variantOf: original.id,
  });
});

it("groups direct copies and copies of variants under the original in saved order", () => {
  const first = duplicateSavedOutfit(outfit, [outfit], "first");
  const second = duplicateSavedOutfit(outfit, [outfit, first], "second");
  const nested = duplicateSavedOutfit(first, [outfit, first, second], "nested");
  const olderCopy = { ...outfit, id: "older-copy", name: "Cena (copia)" };
  const renamed = { ...outfit, name: "Cena renombrada" };

  expect(
    groupSavedOutfits([nested, olderCopy, second, first, renamed]),
  ).toEqual([
    { original: olderCopy, variants: [] },
    { original: renamed, variants: [nested, second, first] },
  ]);
  expect(groupSavedOutfits([nested, second, first])).toEqual([
    { original: second, variants: [] },
    { original: first, variants: [nested] },
  ]);
});

it("keeps all saved outfits visible when an imported variant link is circular", () => {
  const variant = duplicateSavedOutfit(outfit, [outfit], "variant");
  const circular = { ...outfit, variantOf: variant.id };
  expect(groupSavedOutfits([variant, circular])).toEqual([
    { original: variant, variants: [] },
    { original: circular, variants: [] },
  ]);
});

it("uses tracked swaps throughout an original's variant group", () => {
  const replacement = parseGarment("Chaqueta marrón");
  const closet = byId(jacket, replacement);
  const variant = duplicateSavedOutfit(outfit, [outfit], "variant");
  const nested = duplicateSavedOutfit(variant, [variant, outfit], "nested");
  const edited = replaceOwnedPiece(nested, closet, jacket.id, replacement.id);
  const all = new Map(
    [outfit, variant, edited].map((entry) => [entry.id, entry]),
  );
  const ancestors = outfitAncestors(edited, all);

  expect(ancestors).toEqual([variant.id, outfit.id]);
  expect(
    compareSavedOutfits(outfit, edited, closet, ancestors.includes(outfit.id))
      .changed,
  ).toMatchObject([{ before: { item: jacket }, after: { item: replacement } }]);
});

it("distinguishes swaps from separate additions and removals in a variant", () => {
  const replacement = parseGarment("Chaqueta marrón");
  const scarf = parseGarment("Bufanda roja");
  const belt = parseGarment("Cinturón negro");
  const loafers = parseGarment("Mocasines marrones");
  const closet = byId(jacket, replacement, scarf, belt);
  const original = makeSavedOutfit("original", "Cena", [
    { item: jacket, owned: true },
    { item: scarf, owned: true },
    { item: shoes, owned: false },
  ]);
  const copy = duplicateSavedOutfit(original, [original], "variant");
  const jacketSwap = replaceOwnedPiece(copy, closet, jacket.id, replacement.id);
  const shoeSwap = replacePendingPiece(jacketSwap, shoes.id, loafers);
  const removed = removeSavedPiece(shoeSwap, closet, {
    item: scarf,
    owned: true,
  });
  const edited = addSavedPiece(removed, closet, belt.id);
  const results = compareSavedOutfits(original, edited, closet);

  expect(
    results.changed.map(({ before, after }) => [before.item.id, after.item.id]),
  ).toEqual([
    [jacket.id, replacement.id],
    [shoes.id, loafers.id],
  ]);
  expect(results.changed[1].after.owned).toBe(false);
  expect(results.added.map(({ item }) => item.id)).toEqual([belt.id]);
  expect(results.removed.map(({ item }) => item.id)).toEqual([scarf.id]);
  expect(compareSavedOutfits(original, copy, closet)).toEqual({
    changed: [],
    added: [],
    removed: [],
  });
});

it("keeps a swap tied to the same piece after the pending suggestion becomes owned", () => {
  const found = parseGarment(shirt.name);
  const replacement = parseGarment("Camisa celeste de lino");
  const closet = byId(jacket, found, replacement);
  const copy = duplicateSavedOutfit(outfit, [outfit], "variant");
  const edited = replaceOwnedPiece(copy, closet, found.id, replacement.id);
  const diff = compareSavedOutfits(outfit, edited, closet);
  expect(diff.changed).toMatchObject([
    {
      before: { item: found, owned: true },
      after: { item: replacement, owned: true },
    },
  ]);
  expect(diff.added).toEqual([]);
  expect(diff.removed).toEqual([]);
});

it("pairs manual comparisons only when each side has one unmatched piece in the category", () => {
  const replacement = parseGarment("Chaqueta marrón");
  const coat = parseGarment("Abrigo camel");
  const closet = byId(jacket, replacement, coat);
  const original = { id: "before", name: "Cena", garmentIds: [jacket.id] };
  const current = {
    id: "after",
    name: "Otra cena",
    garmentIds: [replacement.id],
  };
  expect(compareSavedOutfits(original, current, closet).changed).toMatchObject([
    { before: { item: jacket }, after: { item: replacement } },
  ]);
  const ambiguous = compareSavedOutfits(
    original,
    {
      ...current,
      garmentIds: [replacement.id, coat.id],
    },
    closet,
  );
  expect(ambiguous.changed).toEqual([]);
  expect(ambiguous.added.map(({ item }) => item.id)).toEqual([
    replacement.id,
    coat.id,
  ]);
  expect(ambiguous.removed.map(({ item }) => item.id)).toEqual([jacket.id]);
});

it("snapshots suggestions separately from wardrobe references and strips photos", () => {
  expect(outfit.garmentIds).toEqual([jacket.id]);
  expect(outfit.pending?.map((item) => item.name)).toEqual([
    shirt.name,
    shoes.name,
  ]);
  expect(outfit.pending?.[0]?.photo).toBeUndefined();
  expect(savedPieces(outfit, byId(jacket)).map((piece) => piece.owned)).toEqual(
    [true, false, false],
  );
});

it("shows an exact addition as owned without conflating similar pieces or changing the snapshot", () => {
  const match = parseGarment("CAMISA BLANCA DE LINO");
  const similar = parseGarment("Mocasines marrones");
  const shown = savedPieces(outfit, byId(jacket, match, similar));
  expect(shown[1]).toEqual({ item: match, owned: true, pendingId: shirt.id });
  expect(shown[2].owned).toBe(false);
  expect(outfit.garmentIds).toEqual([jacket.id]);
  expect(outfit.pending).toHaveLength(2);
});

it("preserves the simple legacy shape for a fully owned outfit", () => {
  const complete = makeSavedOutfit("ready", "Listo", [
    { item: jacket, owned: true },
    { item: shirt, owned: true },
  ]);
  expect(complete).toEqual({
    id: "ready",
    name: "Listo",
    garmentIds: [jacket.id, shirt.id],
  });
  expect(
    savedPieces(complete, byId(jacket, shirt)).every((piece) => piece.owned),
  ).toBe(true);
});

it("ranks compatible catalog alternatives for a legacy pending piece", () => {
  const current = outfit.pending![1];
  const options = pendingAlternatives(outfit, byId(jacket), current);
  expect(options.length).toBeGreaterThan(0);
  expect(options.every((item) => item.id !== current.id)).toBe(true);
  const edited = replacePendingPiece(outfit, current.id, options[0]);
  expect(edited.id).toBe(outfit.id);
  expect(edited.name).toBe(outfit.name);
  expect(edited.garmentIds).toEqual(outfit.garmentIds);
  expect(edited.pending?.[0]).toEqual(outfit.pending?.[0]);
  expect(edited.pending?.[1]?.name).toBe(options[0].name);
  expect(outfit.pending?.[1]?.name).toBe(current.name);
  expect(replacePendingPiece(outfit, current.id, jacket)).toBe(outfit);
});

it("respects saved style and exclusions when replacing a pending item", () => {
  const request = interpret("formal para cena de trabajo sin zapatillas");
  const planned = makeSavedOutfit(
    outfit.id,
    outfit.name,
    savedPieces(outfit, byId(jacket)),
    request,
  );
  const current = planned.pending![1];
  const options = pendingAlternatives(planned, byId(jacket), current);
  expect(planned.criteria).toMatchObject({
    style: "Formal",
    contexts: ["Cena de trabajo"],
  });
  expect(planned.criteria?.rules[0].source).toBeUndefined();
  expect(options.length).toBeGreaterThan(0);
  expect(
    options.every((replacement) =>
      accepts([jacket, shirt, replacement], request.rules),
    ),
  ).toBe(true);
  expect(options.some((item) => item.kind === "Zapatillas")).toBe(false);
});

it("only offers catalog replacements for pieces that are still pending", () => {
  const ownedShoes = parseGarment(shoes.name);
  const current = outfit.pending![1];
  expect(
    pendingAlternatives(outfit, byId(jacket, ownedShoes), current),
  ).toEqual([]);
  const ownedBoots = parseGarment("Botas negras");
  expect(
    pendingAlternatives(outfit, byId(jacket, ownedBoots), current).some(
      (item) => item.name.toLowerCase() === ownedBoots.name.toLowerCase(),
    ),
  ).toBe(false);
});

it("replaces an owned reference with another piece of the same slot already in the wardrobe", () => {
  const replacement = parseGarment("Chaqueta marrón");
  const wrongSlot = parseGarment("Pantalón negro");
  const closet = byId(jacket, replacement, wrongSlot);
  expect(ownedAlternatives(outfit, closet, jacket.id)).toEqual([replacement]);
  const edited = replaceOwnedPiece(outfit, closet, jacket.id, replacement.id);
  expect(edited).toMatchObject({
    id: outfit.id,
    name: outfit.name,
    garmentIds: [replacement.id],
  });
  expect(edited.pending).toBe(outfit.pending);
  expect(outfit.garmentIds).toEqual([jacket.id]);
  expect(replaceOwnedPiece(outfit, closet, jacket.id, wrongSlot.id)).toBe(
    outfit,
  );
  expect(replaceOwnedPiece(outfit, closet, jacket.id, shirt.id)).toBe(outfit);
});

it("keeps other owned pieces and saved restrictions when swapping in a complete outfit", () => {
  const sneakers = parseGarment("Zapatillas blancas");
  const boots = parseGarment("Botas negras");
  const request = interpret("con chaqueta azul sin zapatillas");
  const complete = makeSavedOutfit(
    "complete",
    "Cena",
    [
      { item: jacket, owned: true },
      { item: shirt, owned: true },
      { item: shoes, owned: true },
    ],
    request,
  );
  const closet = byId(jacket, shirt, shoes, sneakers, boots);
  expect(ownedAlternatives(complete, closet, shoes.id)).toEqual([boots]);
  const edited = replaceOwnedPiece(complete, closet, shoes.id, boots.id);
  expect(edited.garmentIds).toEqual([jacket.id, shirt.id, boots.id]);
  expect(edited.criteria).toBe(complete.criteria);
  expect(edited.pending).toBeUndefined();
  expect(replaceOwnedPiece(complete, closet, shoes.id, sneakers.id)).toBe(
    complete,
  );
});

it("links a new owned piece when replacing a pending suggestion that now matches the wardrobe", () => {
  const found = parseGarment(shirt.name);
  const shirtSwap = parseGarment("Camisa celeste de lino");
  const otherPendingMatch = parseGarment(shoes.name);
  const closet = byId(jacket, found, shirtSwap, otherPendingMatch);
  expect(ownedAlternatives(outfit, closet, found.id)).toEqual([shirtSwap]);
  const edited = replaceOwnedPiece(outfit, closet, found.id, shirtSwap.id);
  expect(edited.garmentIds).toEqual([jacket.id, shirtSwap.id]);
  expect(edited.pending?.map((item) => item.name)).toEqual([shoes.name]);
  expect(savedPieces(edited, closet).map((piece) => piece.item.name)).toEqual([
    jacket.name,
    shirtSwap.name,
    otherPendingMatch.name,
  ]);
});

it("adds an owned coat by reference and avoids duplicate or excluded pieces", () => {
  const coat = parseGarment("Abrigo camel");
  const sneakers = parseGarment("Zapatillas blancas");
  const closet = byId(jacket, coat, sneakers);
  const planned = makeSavedOutfit(
    "edited",
    "Cena",
    savedPieces(outfit, closet),
    interpret("sin zapatillas"),
  );
  expect(addablePieces(planned, closet)).toEqual([coat]);
  const edited = addSavedPiece(planned, closet, coat.id);
  expect(edited.garmentIds).toEqual([jacket.id, coat.id]);
  expect(edited.pending).toBe(planned.pending);
  expect(addSavedPiece(edited, closet, coat.id)).toBe(edited);
  expect(addSavedPiece(planned, closet, sneakers.id)).toBe(planned);
  expect(addSavedPiece(planned, closet, "unknown")).toBe(planned);
  expect(closet.get(coat.id)).toBe(coat);
});

it("removes a referenced accessory without changing the wardrobe or other filters", () => {
  const scarf = parseGarment("Bufanda roja");
  const closet = byId(jacket, scarf, shoes);
  const draft = makeSavedOutfit(
    "accessory",
    "Paseo",
    [
      { item: jacket, owned: true },
      { item: scarf, owned: true },
      { item: shoes, owned: true },
    ],
    interpret("paseo con chaqueta azul y bufanda roja sin sandalias"),
  );
  const edited = removeSavedPiece(draft, closet, { item: scarf, owned: true });
  expect(edited.garmentIds).toEqual([jacket.id, shoes.id]);
  expect(closet.get(scarf.id)).toBe(scarf);
  expect(edited.criteria?.rules).toEqual(
    draft.criteria?.rules.filter((rule) => rule.kind !== "Bufanda"),
  );
  expect(edited.criteria?.contexts).toEqual(["Paseo"]);
});

it("can remove a pending piece, including when it has since appeared in the wardrobe", () => {
  const found = parseGarment(shirt.name);
  const closet = byId(jacket, found);
  const matched = savedPieces(outfit, closet).find(
    (piece) => piece.item === found,
  )!;
  const edited = removeSavedPiece(outfit, closet, matched);
  expect(edited.garmentIds).toEqual([jacket.id]);
  expect(edited.pending?.map((item) => item.id)).toEqual([shoes.id]);
  expect(closet.get(found.id)).toBe(found);
  const purePending = removeSavedPiece(edited, closet, {
    item: jacket,
    owned: true,
  });
  expect(purePending.garmentIds).toEqual([]);
  const last = savedPieces(purePending, closet)[0];
  expect(last.owned).toBe(false);
  expect(removeSavedPiece(purePending, closet, last)).toBe(purePending);
});

it("allows removing down to one wardrobe piece and keeps a still-satisfied color rule", () => {
  const other = parseGarment("Camisa azul");
  const closet = byId(jacket, other);
  const draft = makeSavedOutfit(
    "tone",
    "Azules",
    [
      { item: jacket, owned: true },
      { item: other, owned: true },
    ],
    interpret("con algo azul"),
  );
  const edited = removeSavedPiece(draft, closet, { item: other, owned: true });
  expect(edited.garmentIds).toEqual([jacket.id]);
  expect(edited.criteria?.rules).toEqual(draft.criteria?.rules);
  expect(removeSavedPiece(edited, closet, { item: jacket, owned: true })).toBe(
    edited,
  );
});
