import { kinds, kindNames, matchesKind, type Kind } from "./vocabulary";
import { details } from "./details";
export { kinds, type Kind, type Slot } from "./vocabulary";

export const colors = {
  Blanco: ["#fff", "blanc[oa]s?"],
  Negro: ["#26242b", "negr[oa]s?"],
  Azul: ["#628bc0", "azul(?:es)?(?: marino)?|celestes?"],
  Gris: ["#aaa9af", "gris(?:es)?"],
  Beige: ["#dfcdb1", "beiges?|crema|crudos?|arena"],
  Marrón: ["#986245", "marron(?:es)?|cafe"],
  Camel: ["#b68862", "camel"],
  Verde: ["#739574", "verdes?|caqui|kaki"],
  Amarillo: ["#f3d168", "amarill[oa]s?|mostaza"],
  Rosa: ["#e997b0", "rosas?|rosad[oa]s?"],
  Morado: ["#9976cc", "morad[oa]s?|violetas?|lilas?"],
  Rojo: ["#bc4347", "roj[oa]s?"],
  Burdeos: ["#652931", "burdeos|granate"],
  Naranja: ["#f58b53", "naranjas?"],
};
export type Color = keyof typeof colors;
export type Garment = {
  id: string;
  original: string;
  name: string;
  kind: Kind;
  color: Color | "";
  details: string;
};
export const colorNames = Object.keys(colors) as Color[];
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
const colorPatterns = colorNames.map((color) => ({
  color,
  regex: new RegExp("^(?:" + colors[color][1] + ")(?: |$)"),
}));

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
    const term = dictionary.get(word);
    if (term) tokens.push({ word, ...term });
    else {
      const phrase = words.slice(i, i + 2).join(" ");
      const match = colorPatterns.find(({ regex }) => regex.test(phrase));
      if (match) {
        word = phrase.match(match.regex)![0].trim();
        count = word.split(" ").length;
      }
      tokens.push({ word, color: match?.color });
    }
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

export function hasDetail(item: Garment, detail: string) {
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
    (t) => !["de", "del", "con", "y", "a", "en"].includes(t.word),
  );
  return (item: Garment) => {
    const text = normalize(
      [item.name, item.kind, item.color, item.details].join(" "),
    );
    return terms.every(({ kind, color, detail, word }) => {
      if (kind) return matchesKind(item.kind, kind);
      if (color) return item.color === color;
      if (detail) return hasDetail(item, detail);
      return text.includes(word);
    });
  };
}

export function parseGarment(text: string): Garment {
  const name = text.trim();
  const tokens = tokenize(name);
  const types = new Set(tokens.flatMap((t) => (t.kind ? [t.kind] : [])));
  const shades = new Set(tokens.flatMap((t) => (t.color ? [t.color] : [])));
  const attributes = new Set(
    tokens.flatMap((t) => (t.detail ? [t.detail] : [])),
  );
  return {
    id: crypto.randomUUID(),
    original: name,
    name,
    kind: types.size === 1 ? [...types][0] : "Otra",
    color: shades.size === 1 ? [...shades][0] : "",
    details: [...attributes].join(", "),
  };
}
