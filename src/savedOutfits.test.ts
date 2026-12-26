import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import { makeSavedOutfit, savedPieces } from "./savedOutfits";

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
  expect(shown[1]).toEqual({ item: match, owned: true });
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
