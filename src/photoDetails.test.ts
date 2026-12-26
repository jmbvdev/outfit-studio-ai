import { expect, it } from "vitest";
import { photoDetailSuggestions } from "./photoDetails";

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
