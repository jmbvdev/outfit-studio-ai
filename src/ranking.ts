import { colors, colorNames, type Color } from "./colors";
import { details } from "./details";
import { tokenize, type Garment, type Kind } from "./garments";
import type { Request } from "./outfits";
import type { Gender } from "./preferences";
import { contextScore } from "./situations";
import { matchesKind } from "./vocabulary";

const styles = {
  Minimalista: [
    "Camisa",
    "Camiseta",
    "Chino",
    "Pantalón de vestir",
    "Mocasines",
    "Blazer",
    "Zapatos",
    "Vestido midi",
  ],
  Streetwear: [
    "Cargo",
    "Vaquero",
    "Sudadera",
    "Zapatillas",
    "Camiseta",
    "Bomber",
    "Jogger",
  ],
  Casual: ["Vaquero", "Cargo", "Zapatillas", "Camiseta", "Sudadera", "Shorts"],
  Formal: [
    "Camisa",
    "Pantalón de vestir",
    "Blazer",
    "Chino",
    "Mocasines",
    "Blusa",
    "Zapatos",
    "Vestido",
  ],
  Deportivo: [
    "Jogger",
    "Leggings",
    "Top deportivo",
    "Zapatillas",
    "Sudadera",
    "Shorts",
    "Camiseta",
  ],
} satisfies Record<string, Kind[]>;
export type Style = keyof typeof styles | "";
export const styleNames = Object.keys(styles) as Style[];

const prints = new Set(
  details.Estampado.map((entry) => entry.split("|")[0]).filter(
    (name) => name !== "liso",
  ),
);
function shade(color: Color) {
  const [hex, family] = colors[color];
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((channel) => parseInt(channel, 16));
  const hue =
    (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI;
  const neutral =
    ["Gris", "Blanco", "Negro", "Beige", "Marrón"].includes(family) ||
    color === "Azul marino";
  return { family, hue, neutral };
}
const shades = new Map(colorNames.map((color) => [color, shade(color)]));

function profile(item: Garment) {
  const palette = [item.color, item.secondaryColor].flatMap((color) =>
    color ? [shades.get(color)!] : [],
  );
  const printed = tokenize(item.details).some(
    (t) => t.detail && prints.has(t.detail),
  );
  return { palette, printed, style: item.style };
}
type Profile = ReturnType<typeof profile>;

function affinity(a: Profile, b: Profile) {
  let points = 0;
  if (a.printed && b.printed) points -= 2;
  if (a.style && b.style) {
    if (a.style === b.style) points += 1;
    else if (
      [a.style, b.style].includes("Formal") &&
      [a.style, b.style].some((s) => s === "Deportivo" || s === "Streetwear")
    )
      points -= 2;
  }
  if (!a.palette.length || !b.palette.length) return points;
  let harmony = 0;
  for (const x of a.palette)
    for (const y of b.palette) {
      const delta = Math.abs(x.hue - y.hue);
      const distance = Math.min(delta, 360 - delta);
      if (x.family === y.family) harmony += 1.5;
      else if (x.neutral || y.neutral) harmony += 1;
      else if (distance <= 45 || distance >= 155) harmony += 0.75;
      else harmony -= 1;
    }
  return points + harmony / (a.palette.length * b.palette.length);
}

export function styleScore(item: Garment, style: Style) {
  if (!style) return 0;
  const favorites: Kind[] = styles[style];
  const fits =
    (style === "Formal" && item.kind === "Pantalón") ||
    favorites.some((k) => matchesKind(item.kind, k));
  return (item.style === style ? 6 : 0) + (fits ? 5 : 0);
}

// Compare average suitability and average pair affinity separately so longer outfits
// don't earn extra points simply by containing more pairs.
export function createRanker(
  garments: Garment[],
  { style, contexts, gender }: Request,
  preferences: Gender[],
) {
  const scores = new Map(
    garments.map((item) => {
      const look = profile(item);
      const preferred =
        item.gender &&
        (gender
          ? item.gender === gender
          : gender !== "" && preferences.includes(item.gender));
      const simple =
        style === "Minimalista"
          ? (look.printed ? -2 : 0) +
            (look.palette.length && look.palette.every((c) => c.neutral)
              ? 1
              : 0)
          : 0;
      const points =
        contextScore(item, contexts) +
        styleScore(item, style) +
        (preferred ? 4 : 0) +
        simple;
      return [item, { look, points }];
    }),
  );
  return (items: Garment[]) => {
    let points = 0,
      pairs = 0;
    for (const [i, item] of items.entries()) {
      const current = scores.get(item)!;
      points += current.points;
      for (let j = 0; j < i; j++)
        pairs += affinity(current.look, scores.get(items[j])!.look);
    }
    return (
      points / items.length +
      (items.length > 1 ? (2 * pairs) / (items.length * (items.length - 1)) : 0)
    );
  };
}
