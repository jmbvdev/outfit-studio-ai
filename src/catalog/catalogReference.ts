import {
  normalize,
  tokenize,
  type CatalogReference,
  type Garment,
  type Kind,
} from "../domain/garments";
import { silhouette } from "../domain/silhouettes";
import catalogIndex from "./catalogIndex.json";
import { finishes } from "./catalogFinishes";
import { visualDistance } from "./visualMatch";

// Only compare compatible cuts. The base numbers identify the actual WebP
// files, not new categories to assign to the user's garment.
type Variant = [base: number, ...features: string[]];
const variants: Partial<Record<Kind, Variant[]>> = {
  Chaqueta: [
    [46, "cuello camisero", "cremallera"],
    [60, "cuello alto", "cremallera", "polar", "textura rugosa"],
    [128, "cuello alto", "media cremallera", "textura lisa"],
    [49, "cuello camisero", "botones", "denim"],
    [47, "solapas", "botones"],
    [50, "solapas", "cremallera", "cuero"],
    [52, "cuello camisero", "botones", "cuadros"],
    [48, "cuello redondo", "cremallera"],
    [58, "cuello alto", "cremallera", "acolchado"],
    [59, "capucha", "botones"],
  ],
  Abrigo: [
    [55, "solapas", "botones"],
    [57, "capucha", "cremallera"],
    [58, "cuello alto", "cremallera", "acolchado"],
  ],
  Sudadera: [
    [14, "cuello redondo"],
    [15, "capucha"],
    [60, "cuello alto", "cremallera"],
    [128, "cuello alto", "media cremallera", "textura lisa"],
  ],
  Jersey: [
    [11, "cuello redondo"],
    [12, "cuello alto"],
    [51, "cuello en pico", "botones"],
    [60, "cuello alto", "cremallera"],
    [128, "cuello alto", "media cremallera", "textura lisa"],
  ],
  Camisa: [
    [0, "cuello camisero", "botones"],
    [2, "cuello camisero", "botones"],
    [1, "denim", "botones"],
    [16, "manga corta", "botones"],
    [52, "cuadros", "botones"],
  ],
  Vestido: [
    [37, "cuello redondo"],
    [38, "cuello camisero", "botones"],
    [39, "tirantes", "corto"],
    [40, "cuello en pico"],
    [41, "largo", "tirantes"],
    [42, "cuello alto", "punto"],
  ],
  Camiseta: [[3], [115, "oversize"], [116, "slim fit"]],
  "Camiseta de tirantes": [[4, "tirantes"]],
  Shorts: [
    [26, "corto"],
    [27, "largo"],
  ],
  Bermudas: [
    [27, "largo"],
    [26, "corto"],
  ],
  Blazer: [[47], [117], [118], [119, "oversize"]],
  Pantalón: [[17], [23], [124, "wide leg"], [125, "slim fit"]],
  Vaquero: [
    [18],
    [120, "skinny"],
    [121, "baggy"],
    [122, "acampanado"],
    [123, "slim fit"],
  ],
  "Sudadera con capucha": [[15], [126, "oversize"], [127, "cropped"]],
  Falda: [[30], [31, "corto"], [32, "midi"], [33, "largo"], [34, "plisado"]],
  Zapatillas: [[64], [65, "deportivo"], [66]],
  Botas: [[69], [71], [72, "largo"], [73]],
};

function traits(text: string) {
  const words = normalize(text);
  const tags = new Set(
    tokenize(words.replace(/\b(textura lisa|tejido liso)\b/g, " ")).flatMap(
      (t) => (t.detail ? [t.detail] : []),
    ),
  );
  if (/\b(solapas?|lapels?)\b/.test(words)) tags.add("solapas");
  if (/\b(cuello camisero|shirt collar)\b/.test(words))
    tags.add("cuello camisero");
  if (/\b(zip|zipper|zip up)\b/.test(words)) tags.add("cremallera");
  if (/\b(boton|buttons?|buttoned)\b/.test(words)) tags.add("botones");
  if (/\b(turtleneck|high neck|mock neck)\b/.test(words))
    tags.add("cuello alto");
  if (/\b(v neck)\b/.test(words)) tags.add("cuello en pico");
  if (/\b(crew neck|crewneck)\b/.test(words)) tags.add("cuello redondo");
  // "Cierre" alone is ambiguous, especially in "cierre de botones".
  if (/\bcierre\b/.test(words) && !/\b(cremallera|zip|zipper)\b/.test(words))
    tags.delete("cremallera");
  if (tags.has("leopardo") || tags.has("cebra")) tags.add("animal print");
  if (/\b(media cremallera|medio cierre|half zip|quarter zip)\b/.test(words)) {
    tags.delete("cremallera");
    tags.add("media cremallera");
  }
  if (/\b(polar|fleece)\b/.test(words)) tags.add("polar");
  if (/\b(textura lisa|tejido liso|punto fino|smooth)\b/.test(words))
    tags.add("textura lisa");
  if (/\b(textura rugosa|afelpado|rugoso)\b/.test(words))
    tags.add("textura rugosa");
  if (/\b(malla|mesh)\b/.test(words)) tags.add("malla");
  if (/\b(metal pulido|polished metal)\b/.test(words)) tags.add("metal pulido");
  if (/\b(metal cepillado|brushed metal)\b/.test(words))
    tags.add("metal cepillado");
  if (/\b(espiga|herringbone)\b/.test(words)) tags.add("espiga");
  if (/\b(ribbed|rib knit)\b/.test(words)) tags.add("canalé");
  if (/\b(quilted|acolchad[oa])\b/.test(words)) tags.add("acolchado");
  if (/\b(ciclismo|cycling|ciclista)\b/.test(words)) tags.add("ciclismo");
  if (/\b(tirantes finos|spaghetti straps)\b/.test(words))
    tags.add("tirantes finos");
  return tags;
}

const unavailablePrints = [
  "flores",
  "animal print",
  "camuflaje",
  "pata de gallo",
  "tie dye",
];
const groups = [
  ["cremallera", "botones", "media cremallera"],
  ["textura lisa", "textura rugosa", "polar", "canalé"],
  [
    "cuello alto",
    "cuello redondo",
    "cuello en pico",
    "cuello camisero",
    "solapas",
    "capucha",
  ],
  ["rayas", "cuadros", "lunares", "liso", ...unavailablePrints],
  ["slim fit", "wide leg", "oversize", "skinny", "baggy"],
];

type MatchItem = Garment & {
  review?: {
    suggestions: string[];
    signature?: number[];
    chosenBase?: number;
    candidates?: Kind[];
    detectedKind?: Kind;
    needsCategory?: boolean;
    texture?: string;
    useTexture?: boolean;
  };
};
type Match = CatalogReference & { base: number };

function skirtOrDress(kind: Kind) {
  return (
    kind.startsWith("Vestido") ||
    kind.startsWith("Falda") ||
    kind === "Minifalda"
  );
}

// Only ask about a detector guess. A category chosen by the user always wins.
export function needsCategoryConfirmation(item: MatchItem) {
  return (
    item.gender === "Masculina" &&
    item.review?.detectedKind === item.kind &&
    skirtOrDress(item.kind)
  );
}

function possibleKinds(item: MatchItem): Kind[] {
  if (needsCategoryConfirmation(item)) return [];
  if (item.kind === "Complemento") return ["Bolso", "Cinturón", "Pañuelo"];
  if (item.kind !== "Otra") return [item.kind];
  const named = tokenize(item.name).flatMap(({ kind }) =>
    kind && kind !== "Otra" && kind !== "Complemento" ? [kind] : [],
  );
  // Wait for a category or a recognizable name on manual and partial cards.
  if (item.review?.needsCategory) return named;
  const family: Kind[] =
    item.original === "Prenda inferior"
      ? ["Pantalón", "Shorts", "Falda"]
      : item.original === "Parte de arriba"
        ? ["Camisa", "Camiseta", "Jersey"]
        : ["Camisa", "Pantalón", "Vestido"];
  const guesses = [...(item.review?.candidates ?? []), ...family];
  if (item.gender === "Masculina" || item.gender === "Unisex") {
    guesses.push(item.original === "Prenda inferior" ? "Vaquero" : "Camiseta");
    return [
      ...new Set([...named, ...guesses].filter((kind) => !skirtOrDress(kind))),
    ];
  }
  return [...new Set([...named, ...guesses])];
}

export function referencesFor(item: MatchItem): Match[] {
  const kinds = possibleKinds(item);
  const matches: Match[] = [];
  for (const kind of kinds) {
    const options = rankCuts({
      ...item,
      kind,
      color: item.color || "Gris perla",
    });
    const approximate = !item.color || kind !== item.kind;
    for (const match of options) {
      if (matches.some((other) => other.base === match.base)) continue;
      matches.push(approximate ? { ...match, approximate: true } : match);
      if (kinds.length > 1) break;
    }
    if (matches.length >= 3) break;
  }
  return matches;
}

function rankCuts(item: MatchItem): Match[] {
  const standard = silhouette(item);
  if (!item.color || standard === undefined || item.kind === "Complemento")
    return [];
  const hints = item.review?.suggestions.join(", ") ?? "";
  const manual = traits(item.details);
  const named = traits(item.name);
  const detected = traits(hints);
  const weights = new Map<string, number>();
  for (const [tags, score] of [
    [manual, 6],
    [named, 3],
    [detected, 1],
  ] as const) {
    for (const tag of tags) {
      const group = groups.find((g) => g.includes(tag)) ?? [tag];
      if (!group.some((t) => weights.has(t))) weights.set(tag, score);
    }
  }
  if (
    item.kind === "Shorts" &&
    ["Azul denim", "Índigo"].includes(item.color) &&
    !weights.has("denim")
  )
    weights.set("denim", 1);

  const ref: CatalogReference = { kind: item.kind, color: item.color };
  if (item.review?.texture && item.review.useTexture !== false)
    ref.texture = item.review.texture;
  // Smooth cloth alone is not evidence for a high-neck pullover. Without
  // a collar cue, let the measured grain and silhouette decide.
  if (!weights.has("cuello alto")) weights.delete("textura lisa");
  if (unavailablePrints.some((pattern) => weights.has(pattern)))
    ref.approximate = true;
  if (weights.has("rayas")) {
    const source = [item.details, item.name, hints].find((t) =>
      /vertical|horizontal/i.test(t),
    );
    ref.pattern = /rayas finas verticales/i.test(source ?? "")
      ? "rayas finas verticales"
      : /vertical/i.test(source ?? "")
        ? "rayas verticales"
        : "rayas horizontales";
  } else if (weights.has("cuadros")) ref.pattern = "cuadros";
  else if (weights.has("lunares")) ref.pattern = "lunares";
  // A second detected color alone does not tell us where to put it.
  if (item.secondaryColor && item.secondaryColor !== ref.color && ref.pattern)
    ref.secondaryColor = item.secondaryColor;

  const candidates = new Map<number, string[]>([[standard, []]]);
  for (const [id, ...features] of variants[item.kind] ?? [])
    candidates.set(id, features);
  if (standard === 112 || standard === 113)
    candidates.set(standard, ["cuello camisero", "botones"]);
  if (standard === 114) candidates.set(standard, ["oversize"]);
  if (item.kind === "Shorts") {
    if (weights.has("denim")) candidates.set(28, ["denim"]);
    if (weights.has("ciclismo")) candidates.set(29, ["ciclismo"]);
  }
  if (item.kind === "Camiseta de tirantes" && weights.has("tirantes finos")) {
    candidates.set(6, ["tirantes finos"]);
  }
  const primary = silhouette({
    ...item,
    gender: undefined,
    name: "",
    details: "",
  });
  if (primary !== undefined && !candidates.has(primary))
    candidates.set(primary, []);
  const preferredCut =
    item.gender && silhouette({ ...item, name: "", details: "" });
  const signature = item.review?.signature;
  // Keep the three plain long-sleeve cuts distinct. A rough texture hint
  // alone shouldn't replace two of them with the same denim silhouette.
  const plainShirt =
    item.kind === "Camisa" &&
    item.gender === "Masculina" &&
    standard === 112 &&
    ![
      "cuadros",
      "manga corta",
      "denim",
      "lino",
      "satén",
      "pana",
      "lona",
      "sarga",
    ].some((tag) => weights.has(tag));
  const ranked = Array.from(candidates).flatMap(([source, traits]) => {
    if (plainShirt && source === 1) return [];
    // Exclude the whole silhouette, including its material variants.
    if (
      item.gender &&
      item.gender !== "Femenina" &&
      [113, 116, 117].includes(source)
    )
      return [];
    if (
      item.gender &&
      item.gender !== "Masculina" &&
      [112, 118].includes(source)
    )
      return [];
    if (item.kind === "Camisa" && source === 16 && !weights.has("manga corta"))
      return [];
    if (
      traits.includes("cuadros") &&
      (ref.pattern?.startsWith("rayas") ||
        (item.kind === "Camisa" && ref.pattern !== "cuadros"))
    )
      return [];
    const options = new Map<number, string | undefined>([
      [source, undefined],
      ...(plainShirt ? [] : (finishes.get(source) ?? [])),
    ]);
    return Array.from(options, ([id, finish]) => {
      const features = finish
        ? [
            ...traits.filter(
              (tag) =>
                ![
                  "textura lisa",
                  "textura rugosa",
                  "polar",
                  "denim",
                  "cuero",
                  "punto",
                ].includes(tag),
            ),
            finish,
          ]
        : traits;
      // Break ties in favor of a visible fastening. We can tint the pattern
      // after choosing a cut, but cannot turn buttons into a zipper.
      const score = features.reduce(
        (sum, feature) =>
          sum +
          (weights.get(feature) ?? 0) * (groups[0].includes(feature) ? 1.1 : 1),
        0,
      );
      const sample = catalogIndex[id];
      const distance =
        signature && sample?.length ? visualDistance(signature, sample) : 0;
      const paddingPenalty =
        features.includes("acolchado") && !weights.has("acolchado") ? 1 : 0;
      // Let the original win close ties unless the texture is a clear match.
      // Fine patterns inflate grain measurements, so prefer a plain base.
      const finishPenalty =
        finish && !weights.has(finish) ? (ref.pattern ? 0.9 : 0.18) : 0;
      const cutBonus =
        source === preferredCut &&
        (preferredCut !== primary || item.gender === "Unisex")
          ? 0.8
          : 0;
      return {
        base: id,
        source,
        score:
          score + cutBonus - distance * 0.8 - paddingPenalty - finishPenalty,
      };
    });
  });
  ranked.sort((a, b) => b.score - a.score);
  // Keep the third slot open for another cut when there is one.
  const shortlist = ranked.slice(0, 2);
  const third =
    ranked
      .slice(2)
      .find((candidate) =>
        shortlist.some((match) => match.source !== candidate.source),
      ) ?? ranked[2];
  if (third) shortlist.push(third);
  return shortlist.map(({ base }) => ({ ...ref, base }));
}

export function referenceFor(item: MatchItem, matches = referencesFor(item)) {
  return (
    matches.find((ref) => ref.base === item.review?.chosenBase) ?? matches[0]
  );
}
