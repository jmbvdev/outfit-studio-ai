import { expect, it } from "vitest";
import {
  openNeckline,
  fineVerticalStripes,
  taperedLegs,
  photoDetailSuggestions,
  shortSleeveShape,
} from "./photoDetails";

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

it("recognizes a deep central opening flanked by cloth, but not a closed top or an empty mask", () => {
  const top = pixels(() => 150);
  expect(openNeckline(top)).toBe(false);
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 64; x++)
      if (Math.abs(x - 31) < (28 - y) * 0.3) top.data[(y * 64 + x) * 4 + 3] = 0;
  expect(openNeckline(top)).toBe(true);
  top.data.fill(0);
  expect(openNeckline(top)).toBe(false);
});

it("detects fine blue stripes across folds but ignores seams and transparent backgrounds", () => {
  const data = new Uint8ClampedArray(128 * 128 * 4);
  const image = { data, width: 128, height: 128 };
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const line = (x + Math.floor(y / 5)) % 4 === 0;
      data.set(
        line ? [120, 140, 188, 255] : [230, 235, 245, 255],
        (128 * y + x) * 4,
      );
    }
  }
  expect(fineVerticalStripes(image)).toEqual({ blueOnWhite: true });
  for (let i = 0; i < 128 * 128; i++) if (i % 128 > 14) data[i * 4 + 3] = 0;
  expect(fineVerticalStripes(image)).toBeUndefined();
  data.fill(240);
  expect(fineVerticalStripes(image)).toBeUndefined();
});

it("measures each leg instead of the gap between them", () => {
  const pants = pixels(() => 180);
  const walking = (width: number) => {
    for (let i = 0; i < 64 * 80; i++) {
      const x = i % 64;
      pants.data[i * 4 + 3] = x < width || x >= 64 - width ? 255 : 0;
    }
    return taperedLegs(pants);
  };
  expect(walking(11)).toBe(true);
  expect(walking(20)).toBe(false);
  expect(walking(32)).toBe(false);
});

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
