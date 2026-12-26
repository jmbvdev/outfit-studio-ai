import { accepts, interpret } from "./outfits";
import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import {
  makeSavedOutfit,
  ownedAlternatives,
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
