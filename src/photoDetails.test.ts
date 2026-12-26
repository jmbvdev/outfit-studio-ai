import { expect, it } from "vitest";
import { photoDetailSuggestions, shortSleeveShape } from "./photoDetails";

function pixels(shade: (x: number, y: number) => number) {
  const width = 64;
  const height = 80;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tone = shade(x, y);
      data.set([tone, tone, tone, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

it("suggests a repeated, high-contrast stripe pattern", () => {
  const sample = pixels((_, y) => (Math.floor(y / 6) % 2 ? 214 : 32));
  expect(photoDetailSuggestions(sample, "Camiseta")).toEqual(["rayas"]);
});

it("recognizes checks from repeated edges in both directions", () => {
  const grid = pixels((x, y) =>
    (Math.floor(x / 7) + Math.floor(y / 7)) % 2 ? 205 : 40,
  );
  expect(photoDetailSuggestions(grid, "Camisa")).toEqual(["cuadros"]);
});

it("suggests a row of regularly spaced high-contrast buttons on outerwear", () => {
  const sample = pixels((x, y) =>
    [23, 36, 49].some((center) => (x - 30) ** 2 + (y - center) ** 2 <= 5)
      ? 34
      : 198,
  );
  expect(photoDetailSuggestions(sample, "Abrigo")).toEqual(["botones"]);
});

it("leaves a solid garment and a two-tone block pattern unconfirmed", () => {
  expect(
    photoDetailSuggestions(
      pixels(() => 80),
      "Chaqueta",
    ),
  ).toEqual([]);
  expect(
    photoDetailSuggestions(
      pixels((_, y) => (y < 40 ? 218 : 35)),
      "Camiseta",
    ),
  ).toEqual([]);
});

it("distinguishes vertical stripes from a single zipper", () => {
  expect(
    photoDetailSuggestions(
      pixels((x) => (Math.floor(x / 5) % 2 ? 200 : 40)),
      "Chaqueta",
    ),
  ).toEqual(["rayas verticales"]);
  expect(
    photoDetailSuggestions(
      pixels((x) => (x === 32 ? 36 : 192)),
      "Chaqueta",
    ),
  ).toEqual(["cremallera"]);
  expect(
    photoDetailSuggestions(
      pixels((x) => (x < 32 ? 36 : 192)),
      "Chaqueta",
    ),
  ).toEqual([]);
});

it("finds a raised collar without mistaking a flat neck for one", () => {
  const sample = pixels(() => 80);
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 64; x++) {
      if (x < 23 || x > 41) sample.data[(64 * y + x) * 4 + 3] = 0;
    }
  expect(photoDetailSuggestions(sample, "Jersey")).toEqual(["cuello alto"]);
  expect(photoDetailSuggestions(sample, "Pantalón")).toEqual([]);
});

it("requires a short sleeve silhouette on both sides and a straight hem", () => {
  const sample = pixels(() => 80);
  sample.height = 72;
  expect(shortSleeveShape(sample)).toBe(false);
  for (let y = 30; y < 72; y++)
    for (let x = 0; x < 64; x++) {
      if (x < 13 || x > 51) sample.data[(64 * y + x) * 4 + 3] = 0;
    }
  expect(shortSleeveShape(sample)).toBe(true);
  for (let y = 56; y < 72; y++)
    for (let x = 0; x < 64; x++) sample.data[(64 * y + x) * 4 + 3] = 255;
  expect(shortSleeveShape(sample)).toBe(false);
});
