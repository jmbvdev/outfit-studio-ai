import { colorNames, colors, matchesColor, type Color } from "../../../domain/colors";

export type PhotoColors = { color: Color; secondaryColor?: Color };

type Lab = { light: number; a: number; b: number };

const linear = Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
});

// https://bottosson.github.io/posts/oklab/#converting-from-linear-srgb-to-oklab
function toLab(red: number, green: number, blue: number): Lab {
  const r = linear[red];
  const g = linear[green];
  const b = linear[blue];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

const palette = colorNames.map((name) => {
  const [hex, family] = colors[name];
  const rgb = Number.parseInt(hex.slice(1), 16);
  return {
    name,
    family,
    lab: toLab(rgb >> 16, (rgb >> 8) & 255, rgb & 255),
  };
});

function nearestShade(sample: Lab) {
  let closest = 0;
  let minimum = Infinity;
  for (let index = 0; index < palette.length; index++) {
    const { lab } = palette[index];
    const distance =
      (sample.light - lab.light) ** 2 +
      (sample.a - lab.a) ** 2 +
      (sample.b - lab.b) ** 2;
    if (distance < minimum) {
      closest = index;
      minimum = distance;
    }
  }
  return closest;
}

// Estimate the brightest diffuse light in the scene. Drop the brightest
// 0.5% to avoid letting small reflections set the exposure for the clothes.
export function sceneWhitePoint(rgba: Uint8ClampedArray) {
  const histogram = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 220) continue;
    histogram[Math.min(rgba[i], rgba[i + 1], rgba[i + 2])]++;
    count++;
  }
  if (!count) return 255;
  let bright = 0;
  for (let value = 255; value > 215; value--) {
    bright += histogram[value];
    if (bright >= count * 0.005) return value;
  }
  return 215;
}

export function colorsFromPhotoPixels(
  rgba: Uint8ClampedArray,
  {
    whitePoint = 255,
    footwear = false,
  }: { whitePoint?: number; footwear?: boolean } = {},
): PhotoColors | undefined {
  const votes = new Uint32Array(palette.length);
  let foreground = 0;
  let darkBlue = 0;
  let background = 0;
  let warmNeutral = 0;
  let lightBeige = 0;
  let neutral = 0;
  let litNeutral = 0;
  let whiteHighlights = 0;
  let lightFabric = 0;
  let shadedNeutral = 0;
  let pale = 0;
  let shoeHighlights = 0;
  let taupe = 0;
  let litTaupe = 0;
  for (let offset = 0; offset < rgba.length; offset += 4) {
    const alpha = rgba[offset + 3];
    if (alpha <= 32) background++;
    // Skip soft mask edges because they can still carry background color.
    if (alpha < 220) continue;
    // Underexposed navy can be closer to the black swatch in lightness.
    // Require a consistent blue cast across the garment, not just shadows.
    const blue = rgba[offset + 2];
    const red = rgba[offset];
    const green = rgba[offset + 1];
    const spread = Math.max(red, green, blue) - Math.min(red, green, blue);
    if (spread < 23 && green >= 150) pale++;
    // White sneakers in open shade often have a slight blue cast.
    if (spread < 28 && green >= 210 && Math.min(red, blue) >= 194)
      shoeHighlights++;
    if (spread < 23 && green < 180) shadedNeutral++;
    if (spread < 18 && green >= 190) lightFabric++;
    if (spread < 12) {
      neutral++;
      if (green >= 210) litNeutral++;
      if (green >= whitePoint * 0.94) whiteHighlights++;
    }
    if (red > green && green > blue && red - blue >= 12 && red - blue <= 32) {
      taupe++;
      if (red >= 115 && red <= 165) litTaupe++;
    }
    // Tan fabric in shade can vote for both camel and sage. Look for
    // the same warm, low-chroma hue in well-lit areas before correcting it.
    if (red > green && green > blue && red - blue >= 20 && red - blue < 60) {
      warmNeutral++;
      if (red >= 200 && green >= 180 && blue >= 148) lightBeige++;
    }
    if (
      blue < 80 &&
      blue - rgba[offset] >= 6 &&
      blue - rgba[offset + 1] >= 4 &&
      blue >= rgba[offset] * 1.3
    )
      darkBlue++;
    const sample = toLab(rgba[offset], rgba[offset + 1], rgba[offset + 2]);
    votes[nearestShade(sample)]++;
    foreground++;
  }

  // An opaque photo gives us no way to separate the garment from the scene.
  if (foreground < 16 || background < (rgba.length / 4) * 0.01) return;

  const shades = palette
    .map((shade, index) => ({ ...shade, count: votes[index] }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  const families = new Map<
    Color,
    { shade: (typeof shades)[number]; count: number }
  >();
  for (const shade of shades) {
    const family = families.get(shade.family);
    if (family) family.count += shade.count;
    else families.set(shade.family, { shade, count: shade.count });
  }
  const [primary, ...alternatives] = [...families.values()].sort(
    (a, b) => b.count - a.count,
  );
  // Distinguish taupe from charcoal in shadows. Require the
  // same tint across the garment, including its illuminated folds.
  if (
    primary.shade.family === "Gris" &&
    shadedNeutral >= foreground * 0.4 &&
    taupe >= foreground * 0.72 &&
    litTaupe >= foreground * 0.12
  )
    return { color: "Topo" };
  const shadedWhite =
    neutral >= foreground * 0.88 &&
    shadedNeutral >= foreground * 0.2 &&
    whiteHighlights >= foreground * 0.045 &&
    lightFabric >= foreground * 0.18;
  const whiteShoes =
    footwear &&
    pale >= foreground * 0.68 &&
    lightFabric >= foreground * 0.25 &&
    shoeHighlights >= foreground * 0.07 &&
    shoeHighlights <= foreground * 0.95;
  const darkPattern = shades.some(
    ({ family, count }) => family === "Negro" && count > foreground * 0.06,
  );
  if (
    primary.shade.family === "Gris" &&
    (shadedWhite || whiteShoes) &&
    !darkPattern
  )
    return { color: "Blanco" };
  // The folds of light, neutral fabric often dominate a crop. Use the
  // illuminated area when it is substantial and no colored print is visible.
  if (
    primary.shade.name === "Gris" &&
    neutral >= foreground * 0.88 &&
    litNeutral >= foreground * (neutral >= foreground * 0.95 ? 0.05 : 0.08) &&
    litNeutral < foreground * 0.35 &&
    !darkPattern
  )
    return { color: "Gris perla" };
  const main =
    primary.shade.name === "Negro" && darkBlue > foreground * 0.5
      ? palette.find((shade) => shade.name === "Azul marino")!
      : primary.shade;
  if (
    main.name === "Camel" &&
    warmNeutral >= foreground * 0.8 &&
    lightBeige >= foreground * 0.08 &&
    !shades.some(
      ({ family, count }) =>
        !["Marrón", "Beige", "Verde"].includes(family) &&
        count >= foreground * 0.15,
    )
  )
    return { color: "Beige" };
  const secondary = alternatives.find(({ shade, count }) => {
    if (shade.family === main.family) return false;
    if (count / foreground < 0.18) return false;
    const lightness = Math.abs(shade.lab.light - main.lab.light);
    const chroma = Math.hypot(
      shade.lab.a - main.lab.a,
      shade.lab.b - main.lab.b,
    );
    return (
      lightness >= 0.28 ||
      (chroma >= 0.055 && Math.hypot(lightness, chroma) >= 0.1)
    );
  })?.shade;
  const contrastingShade = shades.find(
    ({ family, count, lab }) =>
      family === main.family &&
      count / foreground >= 0.22 &&
      Math.abs(lab.light - main.lab.light) >= 0.32,
  );
  const second = secondary ?? contrastingShade;
  return second
    ? { color: main.name, secondaryColor: second.name }
    : { color: main.name };
}

export function mergePhotoColors(
  described: { color: Color | ""; secondaryColor?: Color },
  detected?: PhotoColors,
) {
  const { color, secondaryColor } = described;
  if (!detected || secondaryColor) return { color, secondaryColor };
  if (!color) return detected;
  const other = matchesColor({ color: detected.color }, color)
    ? detected.secondaryColor
    : detected.secondaryColor &&
        matchesColor({ color: detected.secondaryColor }, color)
      ? detected.color
      : undefined;
  return { color, secondaryColor: other };
}
