import type { GarmentRegion } from "./garmentRegions";

export type GarmentContext = {
  bareLegs: boolean;
  legExposure: number;
  faceAbove: boolean;
  upperArmExposure: number;
  armExposure: number;
  splitHem: boolean;
};

export function garmentContext(
  region: GarmentRegion,
  labels: Uint8Array,
  width: number,
  height: number,
): GarmentContext {
  const { left, top, right, bottom } = region.bounds;
  const w = right - left + 1;
  const h = bottom - top + 1;
  const side = Math.max(2, Math.round(w * 0.15));
  const arm = (y: number) => {
    let count = 0;
    for (
      let x = Math.max(0, left - side);
      x <= Math.min(right + side, width - 1);
      x++
    ) {
      const label = labels[y * width + x];
      if (label === 14 || label === 15) count++;
    }
    return count;
  };
  let upperArms = 0;
  let arms = 0;
  let face = 0;
  for (let y = Math.max(0, top - h); y < top + Math.floor(h * 0.12); y++)
    for (
      let x = Math.max(0, left - side);
      x <= Math.min(right + side, width - 1);
      x++
    )
      if (labels[y * width + x] === 11) face++;
  for (let y = top + Math.floor(h * 0.12); y <= bottom; y++) {
    const count = arm(y);
    if (y < top + h * 0.46) upperArms += count;
    arms += count;
  }

  let rowsWithLeg = 0;
  let nearHem = false;
  let legPixels = 0;
  let splitRows = 0;
  const mask = new Set(region.pixels);
  const center = Math.round((left + right) / 2);
  const reach = Math.max(2, Math.round(w * 0.22));
  for (let y = bottom - Math.floor(h * 0.38); y <= bottom; y++) {
    const row = y * width;
    if (
      !mask.has(row + center) &&
      mask.has(row + center - reach) &&
      mask.has(row + center + reach)
    )
      splitRows++;
  }
  const legStart = bottom - Math.round(h * 0.16);
  for (let y = legStart; y < Math.min(height, bottom + h * 0.9); y++) {
    let visible = 0;
    for (
      let x = Math.max(0, left - side);
      x <= Math.min(right + side, width - 1);
      x++
    ) {
      const label = labels[y * width + x];
      if (label === 12 || label === 13) visible++;
    }
    if (visible < Math.max(2, w * 0.11)) continue;
    legPixels += visible;
    if (y <= bottom + h * 0.25) nearHem = true;
    if (y > bottom) rowsWithLeg++;
  }
  return {
    bareLegs: nearHem && rowsWithLeg >= Math.max(3, h * 0.23),
    legExposure: legPixels / (w * h),
    faceAbove: face >= Math.max(4, w * h * 0.018),
    upperArmExposure: upperArms / (w * h),
    armExposure: arms / (w * h),
    splitHem: splitRows >= Math.max(2, h * 0.1),
  };
}
