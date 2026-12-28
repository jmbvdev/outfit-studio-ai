import type { Kind } from "../../../domain/garments";

// Output positions from dima806/clothes_image_detection. An incompatible
// winner (dress, jeans, trousers, shorts or skirt) must veto the prediction.
const tops: (Kind | undefined)[] = [
  "Blazer",
  "Abrigo",
  "Chaqueta vaquera",
  undefined,
  "Sudadera con capucha",
  "Chaqueta",
  undefined,
  undefined,
  "Polo",
  "Camisa",
  undefined,
  undefined,
  "Chaqueta",
  "Jersey",
  "Camiseta",
];

export function fashionVote(logits: Float32Array) {
  if (logits.length !== tops.length || !logits.every(Number.isFinite)) return;
  const [first, second] = Array.from(logits, (score, index) => ({
    score,
    kind: tops[index],
  })).sort((a, b) => b.score - a.score);
  if (!first.kind || first.score === second.score) return;
  // This is a margin in raw model scores, not a probability.
  return { kind: first.kind, decisive: first.score - second.score >= 0.25 };
}
