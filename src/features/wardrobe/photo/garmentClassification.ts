import type { RegionKind } from "./garmentRegions";
import type { GarmentContext } from "./garmentContext";
import type { Kind } from "../../../domain/garments";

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
const visualCount = visualGroups.reduce((total, [, count]) => total + count, 0);
const wornPrompts = [
  ["tee", 3],
  ["tank", 3],
  ["shirt", 2],
  ["layer", 2],
  ["shorts", 3],
  ["pants", 2],
  ["skirt", 2],
  ["denim", 2],
  ["sports", 2],
  ["bermuda", 2],
  ["boots", 2],
  ["sneakers", 2],
] as const;
export const scoreCount =
  textCount +
  visualCount +
  wornPrompts.reduce((total, [, count]) => total + count, 0);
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

// Uncertain labels still have useful evidence. Keep these alternatives
// separate from the category used for wardrobe searches and outfit rules.
export function likelyKinds(label: string, values: Float32Array): Kind[] {
  const upper = label === "Parte de arriba";
  const lower = label === "Prenda inferior";
  if (!upper && !lower && label !== "Prenda") return [];
  const text = scoresFor(textGroups, values);
  const visual = scoresFor(visualGroups, values, textCount);
  const group = upper
    ? visual.slice(0, 6)
    : lower
      ? visual.slice(6, 9)
      : visual;
  const baseline = Math.max(
    ...text.slice(lower ? 7 : 0, upper ? 6 : 10).map((t) => t.score),
  );
  const ranked = group.map(({ name, score }) => {
    const prompt = text.find((entry) => entry.name === name);
    // Text and visual similarities have different scales. Only compare
    // differences from the strongest text vote in the family.
    return {
      name,
      score: score + (prompt ? (prompt.score - baseline) * 2 : -0.035),
    };
  });
  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.name);
}

export function classifyCrop(
  kind: RegionKind,
  values: Float32Array,
  {
    aspect,
    longLayer,
    mixed = false,
    overlappingTop = false,
    pinstripes = false,
    context,
    pairedShoes = false,
    strongShoePair = false,
  }: {
    aspect: number;
    longLayer: boolean;
    mixed?: boolean;
    overlappingTop?: boolean;
    pinstripes?: boolean;
    context?: GarmentContext;
    pairedShoes?: boolean;
    strongShoePair?: boolean;
  },
): string | undefined {
  const text = scoresFor(textGroups, values);
  const worn = Object.fromEntries(
    scoresFor(wornPrompts, values, textCount + visualCount).map(
      ({ name, score }) => [name, score],
    ),
  );
  if (kind === "Zapatos") {
    const margin = text[10].score - text[11].score;
    // Resampling can flip a close footwear vote. Two separate, high-margin
    // masks below the legs support a generic shoe card, not a specific style.
    if (strongShoePair && Math.abs(margin) < 0.015) return kind;
    if (margin < 0) {
      // Only a geometrically verified pair can break a near tie with bare
      // feet. There is too little evidence to infer a specific style.
      return pairedShoes && margin >= -0.005 ? kind : undefined;
    }
    if (worn.boots - worn.sneakers >= 0.018) return "Botas";
    if (worn.sneakers - worn.boots >= 0.018) return "Zapatillas";
    return kind;
  }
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
    const legsVisible = context?.bareLegs && aspect >= 0.66;
    const bentLeg =
      context &&
      context.legExposure >= 0.12 &&
      aspect >= 0.74 &&
      worn.shorts > worn.pants + 0.012;
    const looksShort =
      (kind === "Pantalón" &&
        ((legsVisible && worn.shorts >= worn.pants - 0.026) ||
          bentLeg ||
          (aspect >= 0.75 &&
            worn.denim > worn.pants + 0.035 &&
            best.name === "Shorts"))) ||
      (kind === "Falda" &&
        legsVisible &&
        best.name === "Shorts" &&
        (context?.splitHem ||
          (margin >= 0.026 && aspect >= 1.25) ||
          (aspect >= 1.15 && worn.shorts > worn.skirt + 0.005)));
    if (looksShort) {
      if (
        worn.denim >
        Math.max(worn.sports, worn.bermuda, worn.pants, worn.shorts) + 0.019
      )
        return "Shorts vaqueros";
      if (
        worn.bermuda > Math.max(worn.denim, worn.sports, worn.pants) + 0.015 &&
        aspect < 0.97
      )
        return "Bermudas";
      return "Shorts";
    }
    if (
      kind === "Falda" &&
      legsVisible &&
      best.score < 0.82 &&
      worn.skirt < Math.max(worn.shorts, worn.pants) + 0.008
    )
      return "Prenda inferior";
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
  if (isUpper && context) {
    // Rolled sleeves leave forearms visible. A fine vertical weave helps
    // resolve close text votes when the catalog only shows flat garments.
    if (
      pinstripes &&
      !longLayer &&
      context.faceAbove &&
      context.armExposure >= 0.025 &&
      context.upperArmExposure < 0.045 &&
      first.score - text[3].score <= 0.02 &&
      worn.shirt >= worn.layer &&
      worn.shirt >= worn.tee - 0.012
    )
      return "Camisa";
    if (context.bareLegs && !context.faceAbove && aspect >= 0.8)
      return "Shorts";
    if (
      context.upperArmExposure > 0.045 &&
      ((context.upperArmExposure > 0.11 &&
        context.armExposure >= 0.15 &&
        aspect < 1.15 &&
        worn.tank >= worn.tee - 0.011) ||
        (context.upperArmExposure > 0.062 &&
          context.armExposure <= 0.105 &&
          aspect > 0.78 &&
          worn.tank >= worn.tee &&
          worn.shirt - worn.tank < 0.012) ||
        worn.tank > Math.max(worn.tee, worn.shirt, worn.layer) + 0.02)
    )
      return "Camiseta de tirantes";
    if (
      worn.shirt >= worn.tee + 0.012 &&
      worn.shirt >= worn.layer - 0.004 &&
      visual[2].score >= visual[0].score - 0.026 &&
      aspect >= 0.72
    )
      return "Camisa de manga corta";
    if (
      best.name === "Camiseta" &&
      best.score >= 0.85 &&
      margin >= 0.017 &&
      context.armExposure >= 0.075 &&
      worn.tee >= worn.layer - 0.014
    )
      return "Camiseta";
    if (
      worn.tee >= worn.layer - 0.008 &&
      ((context.armExposure >= 0.07 && worn.tee >= worn.shirt - 0.025) ||
        (!longLayer && worn.tee > worn.layer + 0.014))
    )
      return "Camiseta";
  }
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
