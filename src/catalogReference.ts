import {
  normalize,
  tokenize,
  type CatalogReference,
  type Garment,
  type Kind,
} from "./garments";
import { silhouette } from "./silhouettes";

// Only compare compatible cuts. The base numbers identify the actual WebP
// files, not new categories to assign to the user's garment.
type Variant = [base: number, ...features: string[]];
const variants: Partial<Record<Kind, Variant[]>> = {
  Chaqueta: [
    [46, "cuello camisero", "cremallera"],
    [60, "cuello alto", "cremallera"],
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
  ],
  Jersey: [
    [11, "cuello redondo"],
    [12, "cuello alto"],
    [51, "cuello en pico", "botones"],
    [60, "cuello alto", "cremallera"],
  ],
  Camisa: [
    [0, "cuello camisero", "botones"],
    [1, "denim", "botones"],
    [16, "manga corta", "botones"],
    [52, "cuadros", "botones"],
  ],
  Vestido: [
    [37, "cuello redondo"],
    [38, "cuello camisero", "botones"],
    [40, "cuello en pico"],
    [42, "cuello alto", "punto"],
  ],
};

function traits(text: string) {
  const words = normalize(text);
  const tags = new Set(
    tokenize(words).flatMap((t) => (t.detail ? [t.detail] : [])),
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
  ["cremallera", "botones"],
  [
    "cuello alto",
    "cuello redondo",
    "cuello en pico",
    "cuello camisero",
    "solapas",
    "capucha",
  ],
  ["rayas", "cuadros", "lunares", "liso", ...unavailablePrints],
];

export function referenceFor(
  item: Garment & { review?: { suggestions: string[] } },
): CatalogReference | undefined {
  if (!item.color || item.kind === "Otra" || item.kind === "Complemento")
    return;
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

  const ref: CatalogReference = { kind: item.kind, color: item.color };
  if (unavailablePrints.some((pattern) => weights.has(pattern))) return;
  if (weights.has("rayas")) {
    const source = [item.details, item.name, hints].find((t) =>
      /vertical|horizontal/i.test(t),
    );
    ref.pattern = /vertical/i.test(source ?? "")
      ? "rayas verticales"
      : "rayas horizontales";
  } else if (weights.has("cuadros")) ref.pattern = "cuadros";
  else if (weights.has("lunares")) ref.pattern = "lunares";
  // A second detected color alone does not tell us where to put it.
  if (item.secondaryColor && ref.pattern)
    ref.secondaryColor = item.secondaryColor;

  const standard = silhouette(item);
  let best = 0;
  let base = standard;
  for (const [id, ...features] of variants[item.kind] ?? []) {
    // Break ties in favor of a visible fastening. We can tint the pattern
    // after choosing a cut, but cannot turn buttons into a zipper.
    const score = features.reduce(
      (sum, feature) =>
        sum +
        (weights.get(feature) ?? 0) * (groups[0].includes(feature) ? 1.1 : 1),
      0,
    );
    if (score > best) {
      best = score;
      base = id;
    }
  }
  // An exact color match can otherwise substitute a blazer for a zip jacket.
  if (
    item.kind === "Chaqueta" ||
    base !==
      silhouette({ ...item, details: "", name: "", gender: undefined }) ||
    ref.pattern ||
    ref.secondaryColor
  )
    ref.base = base;
  return ref;
}
