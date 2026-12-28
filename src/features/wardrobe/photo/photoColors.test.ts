import { expect, it } from "vitest";
import { colors, type Color } from "../../../domain/colors";
import {
  colorsFromPhotoPixels,
  mergePhotoColors,
  sceneWhitePoint,
} from "./photoColors";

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

it("uses the scene white point for shaded cloth with a range of highlights", () => {
  const fabric = Uint8ClampedArray.from(
    [98, 125, 141, 155, 164, 170, 182, 191, 205, 217]
      .flatMap((v) => [v, v, v, 255, v, v, v, 255])
      .concat([0, 0, 0, 0]),
  );
  expect(colorsFromPhotoPixels(fabric, { whitePoint: 220 })).toEqual({
    color: "Blanco",
  });
  expect(colorsFromPhotoPixels(fabric, { whitePoint: 255 })?.color).not.toBe(
    "Blanco",
  );
});

it("keeps the warm hue of taupe trousers in shadow", () => {
  const fabric = Uint8ClampedArray.from(
    [
      [53, 42, 36],
      [76, 63, 56],
      [107, 92, 85],
      [129, 115, 108],
    ]
      .flatMap((rgb) => Array(20).fill([...rgb, 255]))
      .flat()
      .concat([0, 0, 0, 0]),
  );
  expect(colorsFromPhotoPixels(fabric)).toEqual({ color: "Topo" });
});

it("ignores specular reflections when measuring exposure and preserves solid gray", () => {
  const scene = pixels(["Gris perla", 999], ["Blanco", 1], ["Blanco", 100, 0]);
  expect(sceneWhitePoint(scene)).toBe(223);
  expect(colorsFromPhotoPixels(scene, { whitePoint: 223 })).toEqual({
    color: "Gris perla",
  });
});

it("recognizes white sneakers with a small colored accent and shaded soles", () => {
  for (const gray of ["Gris", "Gris claro", "Gris perla"] as const) {
    const solid = pixels([gray, 100], ["Negro", 5, 0]);
    expect(colorsFromPhotoPixels(solid, { footwear: true })).toEqual({
      color: gray,
    });
  }
  const shoes = pixels(
    ["Gris claro", 50],
    ["Gris perla", 25],
    ["Gris", 18],
    ["Rojo", 7],
    ["Blanco", 5, 0],
  );
  expect(colorsFromPhotoPixels(shoes, { footwear: true })).toEqual({
    color: "Blanco",
  });
});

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
