import { expect, it } from "vitest";
import { assignFlatParts, flatPhotoParts } from "./flatPhoto";

function photo(touching = false) {
  const width = 64;
  const height = 64;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const upper = x >= 5 && x <= 26 && y >= 11 && y <= 38;
      const trousers =
        x >= 34 &&
        x <= 50 &&
        y >= 7 &&
        y <= 52 &&
        (y <= 24 || x <= 40 || x >= 44);
      const join = touching && y === 22 && x > 26 && x < 34;
      const shade = upper || join ? 35 : trousers ? 142 : 238;
      data.set([shade, shade, shade, 255], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

it("keeps a flat-lay pair separate and identifies a joined waist with two legs", () => {
  const parts = flatPhotoParts(photo())!;
  expect(parts).toHaveLength(2);
  const garments = assignFlatParts(parts, [], 64, 64, 1);
  expect(garments.map(({ kind }) => kind)).toEqual(["Pantalón", "Prenda"]);
});

it("reports one shared outline for clothes in contact", () => {
  expect(flatPhotoParts(photo(true))).toHaveLength(1);
});
