import { genderOf, type Gender } from "./preferences";
import { kinds, kindNames, matchesKind, type Kind } from "./vocabulary";
import { details } from "./details";
export { kinds, type Kind, type Slot } from "./vocabulary";

import { colors, colorNames, matchesColor, type Color } from "./colors";
export { colors, type Color } from "./colors";
export const referencePatterns = [
  "rayas horizontales",
  "rayas verticales",
  "rayas finas verticales",
  "cuadros",
  "lunares",
] as const;
export type CatalogReference = {
  kind: Kind;
  color: Color;
  base?: number;
  approximate?: true;
  texture?: string;
  pattern?: (typeof referencePatterns)[number];
  secondaryColor?: Color;
};
export type Garment = {
  id: string;
  original: string;
  name: string;
  kind: Kind;
  color: Color | "";
  secondaryColor?: Color;
  details: string;
  photo?: string;
  imageReference?: CatalogReference;
  size?: string;
  composition?: string;
  gender?: Gender;
  style?: string;
  season?: string;
};
export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
type Term = { kind?: Kind; color?: Color; detail?: string };
const dictionary = new Map<string, Term>();
let longest = 1;
function register(aliases: string, value: Term) {
  for (const alias of aliases.split("|")) {
    const key = normalize(alias);
    if (dictionary.has(key))
      throw new Error("Duplicate vocabulary entry: " + key);
    dictionary.set(key, value);
    longest = Math.max(longest, key.split(" ").length);
  }
}
for (const kind of kindNames) register(kind + "|" + kinds[kind][1], { kind });
for (const entry of Object.values(details).flat())
  register(entry, { detail: entry.split("|")[0] });
for (const color of colorNames)
  register(color + "|" + colors[color][2], { color });

export const vocabularySize = dictionary.size;
// Longest phrases win, e.g. "botas vaqueras" is footwear, "vaqueros" is denim.
export function tokenize(text: string) {
  const tokens: (Term & { word: string })[] = [];
  const words = normalize(text).split(" ").filter(Boolean);
  for (let i = 0; i < words.length;) {
    let count = Math.min(longest, words.length - i);
    let word = words.slice(i, i + count).join(" ");
    while (count > 1 && !dictionary.has(word)) {
      count--;
      word = words.slice(i, i + count).join(" ");
    }
    tokens.push({ word, ...dictionary.get(word) });
    i += count;
  }
  return tokens;
}

const inherentDetails: Partial<Record<Kind, string>> = {
  "Camisa vaquera": "denim",
  "Chaqueta vaquera": "denim",
  "Falda vaquera": "denim",
  "Shorts vaqueros": "denim",
  Vaquero: "denim",
  "Sudadera con capucha": "capucha",
  "Camisa de manga corta": "manga corta",
  "Camiseta de tirantes": "tirantes",
  "Chaqueta de cuero": "cuero",
  "Pantalón de cuero": "cuero",
  "Jersey de cuello alto": "cuello alto",
  "Vestido de punto": "punto",
  "Chaleco de punto": "punto",
  "Chaleco acolchado": "acolchado",
  "Vestido midi": "midi",
  "Falda midi": "midi",
  "Falda plisada": "plisado",
  "Vestido largo": "largo",
  "Falda larga": "largo",
  "Vestido corto": "corto",
  Minifalda: "corto",
  "Mono corto": "corto",
};

export function hasDetail(
  item: Pick<Garment, "kind" | "color" | "secondaryColor" | "details">,
  detail: string,
) {
  if (detail === "colores claros" || detail === "colores oscuros")
    return [item.color, item.secondaryColor].some((c) => {
      if (!c) return false;
      const hex = colors[c][0];
      const [r, g, b] = hex
        .slice(1)
        .match(/../g)!
        .map((ch) => parseInt(ch, 16));
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      return detail === "colores claros" ? brightness >= 170 : brightness < 100;
    });
  if (inherentDetails[item.kind] === detail) return true;
  return tokenize(item.details).some(
    (t) =>
      t.detail === detail ||
      (detail === "animal print" &&
        (t.detail === "leopardo" || t.detail === "cebra")),
  );
}

export function searchWardrobe(query: string) {
  const terms = tokenize(query).filter(
    (t) =>
      !["de", "del", "con", "y", "a", "en", "color", "tono"].includes(t.word),
  );
  return (item: Garment) => {
    const text = normalize(
      [item.name, item.kind, item.color, item.details].join(" "),
    );
    const displayName = normalize(item.name).split(" ");
    return terms.every(({ kind, color, detail, word }) => {
      // A garment can have a user-written name that differs from its fields.
      if (word.length >= 2 && displayName.some((part) => part.startsWith(word)))
        return true;
      if (kind)
        return (
          matchesKind(item.kind, kind) &&
          (!genderOf(word) || item.gender === genderOf(word))
        );
      if (color) return matchesColor(item, color);
      if (detail) return hasDetail(item, detail);
      if (genderOf(word)) return item.gender === genderOf(word);
      return text.includes(word);
    });
  };
}

export const styleCues = {
  Casual: ["casual", "informal", "diario", "everyday", "relaxed", "chill"],
  Formal: [
    "formal",
    "elegante",
    "elegant",
    "dressy",
    "smart",
    "classy",
    "arreglado",
    "arreglada",
  ],
  Deportivo: [
    "deportivo",
    "deportiva",
    "deporte",
    "gimnasio",
    "gym",
    "sport",
    "sporty",
    "athletic",
  ],
  Minimalista: ["minimalista", "minimalist", "minimal", "sencillo", "sencilla"],
  Streetwear: ["streetwear", "urbano", "urbana", "urban"],
};
export function detectStyle(text: string) {
  const words = normalize(text).split(" ");
  return (Object.keys(styleCues) as (keyof typeof styleCues)[]).find((k) =>
    styleCues[k].some((w) => words.includes(w)),
  );
}
export const seasons = ["Primavera", "Verano", "Otoño", "Invierno"];
function seasonOf(text: string) {
  const value = normalize(text);
  return seasons[
    [
      /\b(spring|primavera)\b/,
      /\b(summer|verano)\b/,
      /\b(fall|autumn|otono)\b/,
      /\b(winter|invierno)\b/,
    ].findIndex((re) => re.test(value))
  ];
}

export function parseGarment(text: string): Garment {
  const name = text.trim();
  const tokens = tokenize(name);
  const types = new Set(tokens.flatMap((t) => (t.kind ? [t.kind] : [])));
  const shades = new Set(tokens.flatMap((t) => (t.color ? [t.color] : [])));
  const attributes = new Set(
    tokens.flatMap((t) => (t.detail ? [t.detail] : [])),
  );
  const pair =
    shades.size === 2 &&
    types.size === 1 &&
    !tokens.some((t) => ["o", "or"].includes(t.word));
  const [first, second] = shades;
  return {
    id: crypto.randomUUID(),
    original: name,
    name,
    kind: types.size === 1 ? [...types][0] : "Otra",
    color: shades.size === 1 || pair ? first : "",
    ...(pair ? { secondaryColor: second } : {}),
    gender: genderOf(normalize(name)),
    style: detectStyle(name) || undefined,
    season: seasonOf(name),
    details: [...attributes].join(", "),
  };
}
