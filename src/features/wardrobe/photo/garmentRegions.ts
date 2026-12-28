import type { Kind } from "../../../domain/garments";
import { garmentContext } from "./garmentContext";

// SegFormer B0 label IDs from the ATR training dataset.
const classes = {
  1: "Sombrero",
  4: "Parte de arriba",
  5: "Falda",
  6: "Pantalón",
  7: "Vestido",
  9: "Zapatos",
  10: "Zapatos",
  16: "Bolso",
  17: "Bufanda",
} as const satisfies Record<number, Kind | "Parte de arriba">;

export type RegionKind = (typeof classes)[keyof typeof classes] | "Prenda";
type Bounds = { left: number; top: number; right: number; bottom: number };
export type GarmentRegion = {
  kind: RegionKind;
  labels: readonly number[];
  pixels: number[];
  bounds: Bounds;
  classificationPixels?: number[];
  strongShoePair?: boolean;
};

// For classification prefer the stable core of a shoe when the parser
// assigns a few edge pixels to the other foot. Keep the whole cutout for
// display and color sampling.
function shoeCore(pixels: number[], labels: Uint8Array) {
  const left = pixels.filter((p) => labels[p] === 9);
  if (left.length >= pixels.length * 0.8) return left;
  if (left.length <= pixels.length * 0.2)
    return pixels.filter((p) => labels[p] === 10);
  return pixels;
}

// A pair may touch at the soles. A single shoe split down the middle
// should not count as a pair, even when both side labels are present.
function touchingPair(
  { pixels, bounds }: GarmentRegion,
  labels: Uint8Array,
  width: number,
) {
  const span = bounds.right - bounds.left + 1;
  if (span < 2 * (bounds.bottom - bounds.top + 1)) return false;
  const sides = [9, 10].map((label) =>
    pixels.filter((i) => labels[i] === label),
  );
  if (sides.some((side) => side.length < pixels.length * 0.3)) return false;
  const [a, b] = sides.map(
    (side) => side.reduce((sum, i) => sum + (i % width), 0) / side.length,
  );
  return Math.abs(a - b) >= span * 0.34;
}

function isClipped(
  pixels: number[],
  { left, top, right, bottom }: Bounds,
  width: number,
  height: number,
) {
  const edgeCount = [0, 0, 0, 0];
  for (const index of pixels) {
    const x = index % width;
    const y = Math.floor(index / width);
    if (x === 0) edgeCount[0]++;
    if (x === width - 1) edgeCount[1]++;
    if (y === 0) edgeCount[2]++;
    if (y === height - 1) edgeCount[3]++;
  }
  const vertical = Math.max(2, (bottom - top + 1) * 0.06);
  const horizontal = Math.max(2, (right - left + 1) * 0.06);
  return edgeCount.some(
    (count, side) => count >= (side < 2 ? vertical : horizontal),
  );
}

export function garmentRegions(
  logits: Float32Array,
  width: number,
  height: number,
) {
  const size = width * height;
  const labels = new Uint8Array(size);
  const margins = new Float32Array(size);
  let legBottom = 0;
  let hands = 0;
  let face = 0;
  let handBottom = 0;

  for (let index = 0; index < size; index++) {
    let best = -Infinity;
    let second = -Infinity;
    for (let label = 0; label < 18; label++) {
      const logit = logits[label * size + index];
      if (logit > best) {
        second = best;
        best = logit;
        labels[index] = label;
      } else {
        second = Math.max(second, logit);
      }
    }
    // Left/right ambiguity is not evidence against footwear. Compare the
    // winning shoe to the strongest non-shoe class instead.
    if (labels[index] === 9 || labels[index] === 10) {
      second = -Infinity;
      for (let label = 0; label < 18; label++)
        if (label !== 9 && label !== 10)
          second = Math.max(second, logits[label * size + index]);
    }
    margins[index] = best - second;
    if (labels[index] === 12 || labels[index] === 13)
      legBottom = Math.floor(index / width);
    if (labels[index] === 11) face++;
    if (labels[index] === 14 || labels[index] === 15) {
      hands++;
      handBottom = Math.floor(index / width);
    }
  }

  const visited = new Uint8Array(size);
  const regions = new Map<number, GarmentRegion>();
  const flatLay = face < size * 0.003 && hands < size * 0.003;
  const extraComponents = new Map<number, GarmentRegion[]>();
  const smallBottoms: GarmentRegion[] = [];
  const possibleShoes: (GarmentRegion & { confidence: number })[] = [];
  for (let index = 0; index < size; index++) {
    const label = labels[index];
    const kind = classes[label as keyof typeof classes];
    if (!kind || visited[index]) continue;
    const shoe = kind === "Zapatos";
    const pixels = [index];
    visited[index] = 1;
    let left = width,
      top = height,
      right = 0,
      bottom = 0,
      margin = 0;
    for (let cursor = 0; cursor < pixels.length; cursor++) {
      const pixel = pixels[cursor];
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      margin += margins[pixel];
      const neighbors = [
        x > 0 ? pixel - 1 : -1,
        x < width - 1 ? pixel + 1 : -1,
        pixel - width,
        pixel + width,
      ];
      for (const neighbor of neighbors) {
        const same = shoe
          ? labels[neighbor] === 9 || labels[neighbor] === 10
          : labels[neighbor] === label;
        if (same && !visited[neighbor]) {
          visited[neighbor] = 1;
          pixels.push(neighbor);
        }
      }
    }
    if (shoe) {
      const bounds = { left, top, right, bottom };
      if (
        pixels.length >= size * 0.001 &&
        margin >= pixels.length * 0.4 &&
        !isClipped(pixels, bounds, width, height)
      ) {
        const core = shoeCore(pixels, labels);
        possibleShoes.push({
          kind,
          labels: [labels[core[0]]],
          pixels,
          classificationPixels: core,
          bounds,
          confidence: margin / pixels.length,
        });
      }
      continue;
    }
    const smallAccessory = label === 1 || label === 16 || label === 17;
    const minFraction = smallAccessory ? 0.005 : 0.008;
    if (pixels.length < size * minFraction || margin < pixels.length * 1.25) {
      if (
        !flatLay &&
        (label === 5 || label === 6) &&
        pixels.length >= size * 0.0025 &&
        margin >= pixels.length * 0.55
      ) {
        const candidate = {
          kind,
          labels: [label],
          pixels,
          bounds: { left, top, right, bottom },
        };
        if (
          !isClipped(pixels, candidate.bounds, width, height) &&
          garmentContext(candidate, labels, width, height).bareLegs
        )
          smallBottoms.push(candidate);
      }
      continue;
    }
    const region = {
      kind,
      labels: [label],
      pixels,
      bounds: { left, top, right, bottom },
    };
    const largest = regions.get(label);
    if (!largest || pixels.length > largest.pixels.length)
      regions.set(label, region);
    if (flatLay && !smallAccessory && pixels.length >= size * 0.016) {
      const components = extraComponents.get(label) ?? [];
      components.push(region);
      extraComponents.set(label, components);
    }
  }
  let partialTop: GarmentRegion | undefined;
  for (const [label, region] of regions) {
    if (!isClipped(region.pixels, region.bounds, width, height)) continue;
    // A close camera shot may cut through the sleeves or hem. Keep only a
    // substantial, confident top for opt-in review, never a small fragment.
    if (!flatLay && label === 4 && region.pixels.length >= size * 0.1)
      partialTop = region;
    regions.delete(label);
  }

  // Prefer two complete components. Weaker predictions or two identical
  // side labels also need support from trouser hems or visible legs.
  const pants = regions.get(6)?.bounds;
  const [leftShoe, rightShoe] = possibleShoes.sort(
    (a, b) => b.pixels.length - a.pixels.length,
  );
  const nearFeet = ({ bounds, pixels }: GarmentRegion) => {
    if (pixels.length < size * 0.003) return false;
    if (
      legBottom > height * 0.5 &&
      Math.abs(bounds.top - legBottom) <= height * 0.12
    )
      return true;
    if (!pants) return false;
    const length = pants.bottom - pants.top + 1;
    return (
      Math.abs(bounds.top - pants.bottom) <= length * 0.25 &&
      bounds.left <= pants.right + length * 0.2 &&
      bounds.right >= pants.left - length * 0.2
    );
  };
  if (
    leftShoe &&
    !rightShoe &&
    leftShoe.confidence >= 1.25 &&
    nearFeet(leftShoe) &&
    touchingPair(leftShoe, labels, width)
  ) {
    regions.set(9, {
      kind: "Zapatos",
      labels: [9, 10],
      pixels: leftShoe.pixels,
      bounds: leftShoe.bounds,
    });
  } else if (
    leftShoe &&
    rightShoe &&
    leftShoe.pixels.length <= rightShoe.pixels.length * 2.5 &&
    ((leftShoe.labels[0] !== rightShoe.labels[0] &&
      Math.min(leftShoe.confidence, rightShoe.confidence) >= 0.8) ||
      (nearFeet(leftShoe) && nearFeet(rightShoe)))
  ) {
    const a = leftShoe.bounds;
    const b = rightShoe.bounds;
    regions.set(9, {
      kind: "Zapatos",
      labels: [9, 10],
      pixels: [...leftShoe.pixels, ...rightShoe.pixels],
      strongShoePair:
        Math.min(leftShoe.confidence, rightShoe.confidence) >= 2 &&
        nearFeet(leftShoe) &&
        nearFeet(rightShoe) &&
        (a.right < b.left || b.right < a.left),
      classificationPixels: [
        ...(leftShoe.classificationPixels ?? leftShoe.pixels),
        ...(rightShoe.classificationPixels ?? rightShoe.pixels),
      ],
      bounds: {
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
      },
    });
  }

  const upper = regions.get(4);
  if (upper && !regions.has(5) && !regions.has(6) && !regions.has(7)) {
    const { left, right, top, bottom } = upper.bounds;
    const torsoHeight = bottom - top + 1;
    const shorts = smallBottoms
      .filter(
        ({ bounds: box }) =>
          box.right >= left &&
          box.left <= right &&
          box.top >= bottom - torsoHeight * 0.12 &&
          box.top <= bottom + torsoHeight * 0.32 &&
          box.right - box.left + 1 >= (right - left + 1) * 0.32,
      )
      .sort((a, b) => b.pixels.length - a.pixels.length)[0];
    if (shorts) regions.set(shorts.labels[0], shorts);
  }
  const separated = [...regions.values()];
  const gap = Math.max(2, Math.round(Math.min(width, height) * 0.025));
  // A second well-separated area can be another item in a flat lay.
  // Preserve the single largest component per class for photos of a person.
  for (const [label, candidates] of extraComponents) {
    const primary = regions.get(label);
    if (!primary) continue;
    const kept = [primary];
    for (const candidate of candidates.sort(
      (a, b) => b.pixels.length - a.pixels.length,
    )) {
      const box = candidate.bounds;
      if (
        candidate === primary ||
        isClipped(candidate.pixels, box, width, height)
      )
        continue;
      if (
        !kept.every(
          ({ bounds }) =>
            box.left - bounds.right >= gap ||
            bounds.left - box.right >= gap ||
            box.top - bounds.bottom >= gap ||
            bounds.top - box.bottom >= gap,
        )
      )
        continue;
      kept.push(candidate);
      separated.push(candidate);
    }
  }
  const longLayer =
    !!upper &&
    hands >= size * 0.0025 &&
    upper.bounds.bottom - handBottom >=
      (upper.bounds.bottom - upper.bounds.top) * 0.26;
  return {
    partialTop: separated.length ? undefined : partialTop,
    regions: separated.sort((a, b) => a.bounds.top - b.bounds.top),
    primaryRegions: [...regions.values()].sort(
      (a, b) => a.bounds.top - b.bounds.top,
    ),
    flatLay,
    labels,
    longLayer,
  };
}
