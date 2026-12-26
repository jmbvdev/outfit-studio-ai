export type Slot =
  "top" | "bottom" | "dress" | "shoes" | "outer" | "extra" | "unknown";

export const kinds = {
  Camisa: ["top", "camisas?"],
  Camiseta: ["top", "camisetas?|remeras?|playeras?|t shirts?|tops?"],
  Blusa: ["top", "blusas?"],
  Polo: ["top", "polos?"],
  Jersey: ["top", "jerse(?:y|is|ys)|su[eé]ter(?:es)?|pulover(?:es)?"],
  Sudadera: ["top", "sudaderas?|hoodies?"],
  Vaquero: ["bottom", "vaqueros?|jeans?|tejanos?|denim"],
  Shorts: ["bottom", "shorts?|bermudas?|pantalon(?:es)? cortos?"],
  Pantalón: ["bottom", "pantalon(?:es)?|chinos?"],
  Falda: ["bottom", "faldas?"],
  Vestido: ["dress", "vestidos?"],
  Mono: ["dress", "monos?"],
  Zapatillas: ["shoes", "zapatillas?|deportivas?|sneakers?|tenis|bambas?"],
  Mocasines: ["shoes", "mocasin(?:es)?"],
  Botas: ["shoes", "botas?|botin(?:es)?"],
  Sandalias: ["shoes", "sandalias?"],
  Zapatos: ["shoes", "zapatos?|tacones?|bailarinas?"],
  Chaqueta: ["outer", "chaquetas?|cazadoras?|americanas?|blazers?|cardigans?"],
  Abrigo: ["outer", "abrigos?|gabardinas?|parkas?"],
  Bolso: ["extra", "bolsos?|mochilas?|bolsas?"],
  Complemento: [
    "extra",
    "bufandas?|gorras?|sombreros?|cinturon(?:es)?|complementos?",
  ],
  Otra: ["unknown", "otras?"],
} as const satisfies Record<string, readonly [Slot, string]>;
export type Kind = keyof typeof kinds;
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
export const kindNames = Object.keys(kinds) as Kind[];
export const colorNames = Object.keys(colors) as Color[];
export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
const terms = [
  ...kindNames.map((kind) => ({
    kind,
    color: undefined,
    pattern: kinds[kind][1],
  })),
  ...colorNames.map((color) => ({
    kind: undefined,
    color,
    pattern: colors[color][1],
  })),
].map((term) => ({
  ...term,
  regex: new RegExp("^(?:" + term.pattern + ")(?: |$)"),
}));
export function tokenize(text: string) {
  const tokens = [];
  let rest = normalize(text);
  while (rest) {
    const match = terms.find((term) => term.regex.test(rest));
    const word = match
      ? rest.match(match.regex)![0].trim()
      : rest.split(" ", 1)[0];
    tokens.push({ word, kind: match?.kind, color: match?.color });
    rest = rest.slice(word.length).trimStart();
  }
  return tokens;
}
export function parseGarment(text: string): Garment {
  const name = text.trim();
  const tokens = tokenize(name);
  const types = new Set(
    tokens.map((t) => t.kind).filter((t) => t !== undefined),
  );
  if (types.has("Vaquero") || types.has("Shorts")) types.delete("Pantalón");
  const shades = new Set(
    tokens.map((t) => t.color).filter((t) => t !== undefined),
  );
  const details = name.match(
    /(?:^|\s)(lino|algod[oó]n|seda|cuero|lana|pana|rayas|cuadros|manga (?:larga|corta)|rect[oa]s?|oversize|estampad[oa]s?)\b/gi,
  );
  return {
    id: crypto.randomUUID(),
    original: name,
    name,
    kind: types.size === 1 ? [...types][0] : "Otra",
    color: shades.size === 1 ? [...shades][0] : "",
    details: details?.map((d) => d.trim()).join(", ") ?? "",
  };
}
