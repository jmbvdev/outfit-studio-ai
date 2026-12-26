import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import { photoReview, reviewPhotoIntake, samePhoto } from "./photoReview";
import { wardrobeDisplay } from "./wardrobeDisplay";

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
  expect(labels.get(first.id)).toBe("Negro · N.º 1");
  expect(labels.get(second.id)).toBe("Negro · N.º 2");
  expect(labels.get(white.id)).toBe("Blanco");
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

it("warns about the same saved photo, not the same reference or a different garment", () => {
  const saved = pair("crop");
  const candidate = photoReview("full", { photo: "crop", name: "Zapatos" });
  expect(samePhoto(candidate, [saved])).toBe(saved);
  expect(
    samePhoto({ ...candidate, kind: "Pantalón" }, [saved]),
  ).toBeUndefined();
  expect(samePhoto({ ...candidate, photo: "other" }, [saved])).toBeUndefined();
  expect(
    samePhoto(
      { ...candidate, review: { ...candidate.review!, choice: "original" } },
      [saved],
    ),
  ).toBeUndefined();
  expect(samePhoto(saved, [saved])).toBeUndefined();
});
