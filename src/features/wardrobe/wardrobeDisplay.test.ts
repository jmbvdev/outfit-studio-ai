import { expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { photoReview, reviewPhotoIntake, samePhoto } from "./review/photoReview";
import { photoStacks, wardrobeDisplay } from "./wardrobeDisplay";
import { displayName } from "../../domain/garmentName";

function pair(photo: string) {
  return {
    ...parseGarment("Zapatos"),
    color: "Negro" as const,
    imageReference: {
      kind: "Zapatos" as const,
      color: "Negro" as const,
      base: 80,
    },
    photo,
  };
}

it("distinguishes matching names without changing stored names or pictures", () => {
  const first = pair("left");
  const second = { ...pair("right"), name: " zapatos " };
  const white = {
    ...pair("white"),
    color: "Blanco" as const,
    imageReference: undefined,
  };
  const shirt = parseGarment("Camisa");
  const clothes = [white, second, first, shirt];
  const original = structuredClone(clothes);
  const { labels, shared } = wardrobeDisplay(clothes);
  expect(labels.get(first.id)).toBe("N.º 1");
  expect(labels.get(second.id)).toBe("N.º 2");
  expect(displayName(white)).toBe("Zapatos blancos");
  expect(labels.has(white.id)).toBe(false);
  expect(labels.has(shirt.id)).toBe(false);
  expect(shared).toEqual(new Set([first.id, second.id]));
  expect(wardrobeDisplay([pair("new"), ...clothes]).labels.get(first.id)).toBe(
    labels.get(first.id),
  );
  expect(clothes).toEqual(original);
});

it("keeps labels distinct for identical text entries without offering missing photos", () => {
  const items = ["Botas", "Botas", "Botas"].map(parseGarment);
  const { labels, shared } = wardrobeDisplay(items);
  expect(new Set(labels.values()).size).toBe(3);
  expect(shared.size).toBe(0);
});

it("leaves only the exact match unchecked when reviewing a batch", () => {
  const saved = pair("crop");
  const cards = reviewPhotoIntake(
    {
      original: "original",
      garments: [
        { name: "Zapatos", photo: "crop" },
        { name: "Zapatos", photo: "second pair" },
        { name: "Camisa", photo: "shirt" },
      ],
    },
    [saved],
  );
  expect(cards.map((item) => item.review?.selected)).toEqual([
    false,
    true,
    true,
  ]);
});

it("stacks identical photos across categories without hiding other crops", () => {
  const saved = pair("crop");
  const next = { ...parseGarment("Camisa"), photo: "crop" };
  const other = pair("different");
  expect(photoStacks([saved, other, next])).toEqual([[saved, next], [other]]);
});

it("shows a shared catalog image once without marking distinct items as one garment", () => {
  const a = parseGarment("Zapatos negros de cuero");
  const b = parseGarment("Zapatos negros de ante");
  expect(photoStacks([a, b])).toEqual([[a, b]]);
  expect(photoStacks([a, { ...b, color: "Azul" }])).toHaveLength(2);
});

it("warns about the same saved photo even when the category changes", () => {
  const saved = pair("crop");
  const candidate = photoReview("full", { photo: "crop", name: "Zapatos" });
  expect(samePhoto(candidate, [saved])).toBe(saved);
  expect(samePhoto({ ...candidate, kind: "Pantalón" }, [saved])).toBe(saved);
  expect(samePhoto({ ...candidate, photo: "other" }, [saved])).toBeUndefined();
  expect(
    samePhoto(
      { ...candidate, review: { ...candidate.review!, choice: "original" } },
      [saved],
    ),
  ).toBeUndefined();
  expect(samePhoto(saved, [saved])).toBeUndefined();
});

it("only adds color when the card name does not already say it", () => {
  const shirt = parseGarment("Camisa blanca");
  const custom = { ...parseGarment("Camisa azul"), name: "Camisa de verano" };
  const { labels, swatches } = wardrobeDisplay([shirt, custom]);
  expect(labels.get(custom.id)).toBe("Azul");
  expect(swatches.get(custom.id)).toBe("Azul");
  expect(swatches.has(shirt.id)).toBe(false);
  expect(labels.has(shirt.id)).toBe(false);
});
