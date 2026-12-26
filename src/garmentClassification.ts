import type { RegionKind } from "./garmentRegions";

// Fixed text prompts and catalog cutouts in the order stored in TinyCLIP.
const textGroups = [
  ["Chaqueta", 4],
  ["Abrigo", 4],
  ["Camiseta", 2],
  ["Camisa", 3],
  ["Jersey", 3],
  ["Sudadera", 2],
  ["Vestido", 3],
  ["Falda", 2],
  ["Pantalón", 3],
  ["Shorts", 2],
  ["Zapatos", 3],
  ["Pies", 2],
] as const;
const visualGroups = [
  ["Camiseta", 3],
  ["Camiseta de tirantes", 2],
  ["Camisa", 2],
  ["Polo", 1],
  ["Chaqueta", 4],
  ["Jersey", 2],
  ["Shorts", 4],
  ["Pantalón", 3],
  ["Falda", 3],
  ["Vestido", 3],
] as const;

const textCount = textGroups.reduce((total, [, count]) => total + count, 0);
export const scoreCount =
  textCount + visualGroups.reduce((total, [, count]) => total + count, 0);
export function shouldClassify(kind: RegionKind) {
  return [
    "Parte de arriba",
    "Prenda",
    "Pantalón",
    "Falda",
    "Vestido",
    "Zapatos",
  ].includes(kind);
}

function scoresFor<T extends string>(
  groups: readonly (readonly [T, number])[],
  values: Float32Array,
  offset = 0,
) {
  return groups.map(([name, count]) => {
    const score = Math.max(...values.subarray(offset, offset + count));
    offset += count;
    return { name, score };
  });
}

export function classifyCrop(
  kind: RegionKind,
  values: Float32Array,
  {
    aspect,
    longLayer,
    mixed = false,
    overlappingTop = false,
  }: {
    aspect: number;
    longLayer: boolean;
    mixed?: boolean;
    overlappingTop?: boolean;
  },
): string | undefined {
  const text = scoresFor(textGroups, values);
  if (kind === "Zapatos")
    return text[10].score >= text[11].score ? kind : undefined;
  const visual = scoresFor(visualGroups, values, textCount);
  const isUpper = kind === "Parte de arriba";
  const isLower = kind === "Pantalón" || kind === "Falda";
  const upperNames = new Set([
    "Camiseta",
    "Camiseta de tirantes",
    "Camisa",
    "Polo",
    "Chaqueta",
    "Jersey",
  ]);
  const lowerNames = new Set(["Pantalón", "Shorts", "Falda"]);
  const ranked = visual
    .filter(({ name }) =>
      isUpper ? upperNames.has(name) : isLower ? lowerNames.has(name) : true,
    )
    .sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  const margin = best.score - second.score;

  // A single flat component can also be two overlapping garments. Only
  // recover it when the crop agrees strongly with a short, wide pair.
  if (mixed)
    return best.name === "Shorts" &&
      aspect >= 0.86 &&
      best.score >= 0.92 &&
      margin >= 0.03
      ? "Shorts"
      : undefined;

  const strongVisualMatch = best.score >= 0.9 && margin >= 0.025;
  if (overlappingTop)
    return best.name === "Camiseta" && best.score >= 0.89 && margin >= 0.016
      ? "Camiseta"
      : undefined;
  if (isLower) {
    if (
      best.name === "Shorts" &&
      aspect >= 0.72 &&
      (strongVisualMatch || (best.score >= 0.85 && margin >= 0.014))
    )
      return "Shorts";
    return kind;
  }
  if (kind === "Vestido") {
    if (
      strongVisualMatch &&
      ["Camiseta", "Camiseta de tirantes", "Falda"].includes(best.name)
    )
      return best.name;
    return kind;
  }
  const [first, next] = text
    .slice(0, isUpper ? 6 : 11)
    .sort((a, b) => b.score - a.score);
  if (isUpper && longLayer && first.score - text[1].score < 0.018)
    return "Abrigo";
  if (isUpper && best.name === "Camiseta") {
    const polo = ranked.find(({ name }) => name === "Polo")!;
    if (polo.score >= 0.94 && best.score - polo.score <= 0.026) return "Polo";
    if (best.score >= 0.9 && margin >= 0.017) return "Camiseta";
  }

  // Preserve the strong text signal for coats and other clothing when
  // the cutout looks unlike any catalog exemplar.
  if (strongVisualMatch) return best.name;
  if (isUpper && best.name === "Chaqueta" && first.score - next.score < 0.012) {
    const tee = ranked.find(({ name }) => name === "Camiseta")!;
    if (tee.score >= 0.84 && best.score - tee.score <= 0.017) return "Camiseta";
  }
  return first.score - next.score >= (isUpper ? 0.004 : 0.006)
    ? first.name
    : kind;
}
