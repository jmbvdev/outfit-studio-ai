import { expect, it } from "vitest";
import { parseGarment } from "../../../domain/garments";
import type { Wardrobe } from "../../../domain/wardrobeModel";
import { deletion, recover, removeGarments } from "./deletion";

const top = { ...parseGarment("Camisa"), photo: "original-photo" };
const trousers = parseGarment("Pantalón");
const original = {
  id: "a",
  name: "Cena",
  garmentIds: [top.id, trousers.id],
  pending: [{ ...parseGarment("Mocasines"), photo: undefined }],
};
const variant = {
  id: "b",
  name: "Viernes",
  garmentIds: [top.id],
  variantOf: "a",
  pieceSlots: { [top.id]: "slot-1" },
};
const before: Wardrobe = {
  garments: [top, trousers],
  outfits: [original, variant],
  distinct: [[top.id, trousers.id]],
};

it("restores dependent outfits, pending items, photo and duplicate decisions together", () => {
  const copy = structuredClone(before);
  const data = removeGarments(before, new Set([top.id]));
  expect(data.outfits).toEqual([]);
  expect(data.distinct).toEqual([]);
  const action = deletion(before, { data, revision: 8 });
  expect(action).toMatchObject({ garments: 1, outfits: 2 });
  expect(recover(action, 8)).toEqual(copy);
  expect(recover(action, 9)).toBeUndefined();
});
it("restores the original in place without duplicating its surviving variant", () => {
  const action = deletion(before, {
    data: { ...before, outfits: [variant] },
    revision: 4,
  });
  expect(action).toMatchObject({ garments: 0, outfits: 1 });
  expect(recover(action, 4)?.outfits).toEqual([original, variant]);
});
