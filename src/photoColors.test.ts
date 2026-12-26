import { expect, it } from "vitest";
import { colors, type Color } from "./colors";
import { colorsFromPhotoPixels, mergePhotoColors } from "./photoColors";

function pixels(...patches: [color: Color, count: number, alpha?: number][]) {
  return Uint8ClampedArray.from(
    patches.flatMap(([color, count, alpha = 255]) => {
      const rgb = Number.parseInt(colors[color][0].slice(1), 16);
      return Array.from({ length: count }, () => [
        rgb >> 16,
        (rgb >> 8) & 255,
        rgb & 255,
        alpha,
      ]).flat();
    }),
  );
}

it("ignores transparent pixels and soft cutout edges", () => {
  expect(
    colorsFromPhotoPixels(
      pixels(["Rojo", 600, 0], ["Verde", 150, 128], ["Azul marino", 100]),
    ),
  ).toEqual({ color: "Azul marino" });
});

it("finds a contrasting second color on a cutout", () => {
  expect(
    colorsFromPhotoPixels(
      pixels(["Negro", 100, 0], ["Azul marino", 70], ["Blanco", 30]),
    ),
  ).toEqual({ color: "Azul marino", secondaryColor: "Blanco" });
});

it("allows sharply different shades within one color family", () => {
  expect(
    colorsFromPhotoPixels(
      pixels(["Negro", 100, 0], ["Azul marino", 70], ["Celeste", 30]),
    ),
  ).toEqual({ color: "Azul marino", secondaryColor: "Celeste" });
});

it("leaves the second color empty for shadows, similar shades, and small accents", () => {
  expect(
    colorsFromPhotoPixels(
      pixels(
        ["Blanco", 100, 0],
        ["Blanco", 44],
        ["Blanco roto", 22],
        ["Gris claro", 25],
        ["Rojo", 9],
      ),
    ),
  ).toEqual({ color: "Blanco" });
});

it("keeps warm shadows on light beige fabric from creating a second color", () => {
  const fabric = Uint8ClampedArray.from(
    [
      [161, 134, 107],
      [173, 152, 123],
      [182, 161, 132],
      [191, 170, 139],
      [207, 190, 164],
    ]
      .flatMap((rgb) => Array(20).fill([...rgb, 255]))
      .flat()
      .concat([0, 0, 0, 0, 0, 0, 0, 0]),
  );
  expect(colorsFromPhotoPixels(fabric)).toEqual({ color: "Beige" });
  expect(
    colorsFromPhotoPixels(pixels(["Camel", 90], ["Negro", 10, 0])),
  ).toEqual({ color: "Camel" });
});

it("lightens shaded neutral cloth only with enough visible highlights", () => {
  expect(
    colorsFromPhotoPixels(
      pixels(["Gris", 88], ["Gris perla", 6], ["Negro", 6, 0]),
    ),
  ).toEqual({ color: "Gris perla" });
  expect(
    colorsFromPhotoPixels(
      pixels(["Gris", 80], ["Gris perla", 12], ["Negro", 8, 0]),
    ),
  ).toEqual({ color: "Gris perla" });
  expect(
    colorsFromPhotoPixels(
      pixels(["Gris", 90], ["Gris perla", 2], ["Negro", 8, 0]),
    ),
  ).toEqual({ color: "Gris" });
});

it("skips opaque photos and cutouts with too little usable foreground", () => {
  expect(
    colorsFromPhotoPixels(pixels(["Rojo", 80], ["Verde", 20])),
  ).toBeUndefined();
  expect(
    colorsFromPhotoPixels(pixels(["Verde", 100, 0], ["Rojo", 5])),
  ).toBeUndefined();
});

it("fills missing colors without overriding the optional description", () => {
  const detected = { color: "Blanco", secondaryColor: "Azul marino" } as const;
  expect(mergePhotoColors({ color: "" }, detected)).toEqual(detected);
  expect(mergePhotoColors({ color: "Azul" }, detected)).toEqual({
    color: "Azul",
    secondaryColor: "Blanco",
  });
  expect(mergePhotoColors({ color: "Verde" }, detected)).toEqual({
    color: "Verde",
    secondaryColor: undefined,
  });
  expect(
    mergePhotoColors({ color: "Azul", secondaryColor: "Naranja" }, detected),
  ).toEqual({ color: "Azul", secondaryColor: "Naranja" });
});

it("distinguishes dark navy in low light from a neutral black garment", () => {
  const dark = (rgb: number[]) =>
    Uint8ClampedArray.from([
      ...Array.from({ length: 60 }, () => [...rgb, 255]).flat(),
      0,
      0,
      0,
      0,
    ]);
  expect(colorsFromPhotoPixels(dark([9, 11, 17]))?.color).toBe("Azul marino");
  expect(colorsFromPhotoPixels(dark([18, 19, 21]))?.color).toBe("Negro");
  expect(
    colorsFromPhotoPixels(pixels(["Negro", 90], ["Blanco", 10, 0]))?.color,
  ).toBe("Negro");
});
