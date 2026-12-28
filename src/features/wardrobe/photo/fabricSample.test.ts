import { expect, it } from "vitest";
import { fabricTile } from "./fabricSample";

function swatch(spacing: number, background = 0, border = 8) {
  const data = new Uint8ClampedArray(80 * 80 * 4);
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 80; x++) {
      const shade = x % spacing === 0 ? 135 : 185;
      const outside = Math.min(x, y, 79 - x, 79 - y) < border;
      data.set(
        outside ? [background, 0, 0, 0] : [shade, shade, shade, 255],
        (80 * y + x) * 4,
      );
    }
  }
  return { data, width: 80, height: 80 };
}

it("transfers the crop's fine structure without copying the transparent background", () => {
  const tile = fabricTile(swatch(4));
  expect(tile).toHaveLength(32 * 32 * 4);
  expect(tile).toEqual(fabricTile(swatch(4, 255)));
  expect(tile).not.toEqual(fabricTile(swatch(6)));
  expect(tile?.some((v, i) => i % 4 === 3 && v > 0)).toBe(true);
});

it("skips opaque photos, flat colors and crops without a usable interior", () => {
  expect(fabricTile(swatch(4, 0, 0))).toBeUndefined();
  expect(fabricTile(swatch(1))).toBeUndefined();
  expect(fabricTile(swatch(4, 0, 26))).toBeUndefined();
});
