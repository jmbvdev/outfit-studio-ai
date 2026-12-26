import type { GarmentRegion } from "./garmentRegions";

export type GarmentGrid = {
  width: number;
  height: number;
  logits: Float32Array;
};
export type PhotoBox = { x: number; y: number; width: number; height: number };

export function regionBox(
  region: GarmentRegion,
  grid: GarmentGrid,
  width: number,
  height: number,
  padding: number,
): PhotoBox {
  const { left, right, top, bottom } = region.bounds;
  const padX = Math.ceil((right - left + 1) * padding);
  const padY = Math.ceil((bottom - top + 1) * padding);
  const x = Math.max(0, Math.floor(((left - padX) * width) / grid.width));
  const y = Math.max(0, Math.floor(((top - padY) * height) / grid.height));
  return {
    x,
    y,
    width:
      Math.min(width, Math.ceil(((right + 1 + padX) * width) / grid.width)) - x,
    height:
      Math.min(
        height,
        Math.ceil(((bottom + 1 + padY) * height) / grid.height),
      ) - y,
  };
}

export function regionOpacity(
  region: GarmentRegion,
  grid: GarmentGrid,
  photoWidth: number,
  photoHeight: number,
) {
  const { width, height, logits } = grid;
  const box = regionBox(region, grid, photoWidth, photoHeight, 0.03);
  const size = width * height;
  const inside = new Uint8Array(size);
  const margins = new Float32Array(size);
  for (const index of region.pixels) inside[index] = 1;
  for (let index = 0; index < size; index++) {
    let garment = -Infinity;
    let other = -Infinity;
    for (let label = 0; label < 18; label++) {
      const logit = logits[label * size + index];
      if (region.labels.includes(label)) garment = Math.max(garment, logit);
      else other = Math.max(other, logit);
    }
    const margin = garment - other;
    // Exclude positive scores from disconnected detections that were rejected.
    margins[index] = !inside[index] && margin >= 0 ? -1 : margin;
  }
  const alpha = new Uint8ClampedArray(box.width * box.height);
  let visiblePixels = 0;
  for (let y = 0; y < box.height; y++) {
    const gridY = Math.max(
      0,
      Math.min(height - 1, ((box.y + y + 0.5) * height) / photoHeight - 0.5),
    );
    const y0 = Math.floor(gridY);
    const gy = gridY - y0;
    const top = y0 * width;
    const bottom = Math.min(height - 1, y0 + 1) * width;
    for (let x = 0; x < box.width; x++) {
      const gridX = Math.max(
        0,
        Math.min(width - 1, ((box.x + x + 0.5) * width) / photoWidth - 0.5),
      );
      const x0 = Math.floor(gridX);
      const x1 = Math.min(width - 1, x0 + 1);
      const gx = gridX - x0;
      const a = margins[top + x0] * (1 - gx) + margins[top + x1] * gx;
      const b = margins[bottom + x0] * (1 - gx) + margins[bottom + x1] * gx;
      const score = a * (1 - gy) + b * gy;
      const index = y * box.width + x;
      alpha[index] = ((score + 0.25) / 0.75) * 255;
      if (alpha[index] >= 128) visiblePixels++;
    }
  }
  // Keep the original mask if weak or thin regions lose significant coverage.
  const detectedArea =
    region.pixels.length * (photoWidth / width) * (photoHeight / height);
  if (visiblePixels < detectedArea * 0.72) return;
  return { box, alpha };
}

// A close-up of plain fabric can leave holes in the mask near the sleeves.
// Only extend a consistent fabric color from connected, high-confidence pixels.
export function recoverFabric(alpha: Uint8ClampedArray, pixels: ImageData) {
  const { width, data } = pixels;
  const sums = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < alpha.length; i++) {
    if (alpha[i] < 240) continue;
    for (let c = 0; c < 3; c++) sums[c] += data[i * 4 + c];
    count++;
  }
  if (!count) return;
  const mean = sums.map((sum) => sum / count);
  const similar = (i: number) =>
    Math.abs(data[4 * i] - data[4 * i + 2] - (mean[0] - mean[2])) < 22 &&
    Math.abs(data[4 * i] - mean[0]) < 32 &&
    Math.abs(data[4 * i + 1] - mean[1]) < 32 &&
    Math.abs(data[4 * i + 2] - mean[2]) < 32;
  const queue = new Uint32Array(alpha.length);
  const seen = new Uint8Array(alpha.length);
  let tail = 0;
  function visit(i: number) {
    if (i < 0 || i >= seen.length || seen[i] || !similar(i)) return;
    seen[i] = 1;
    queue[tail++] = i;
  }
  for (let i = 0; i < alpha.length; i++) if (alpha[i] >= 240) visit(i);
  if (tail < count * 0.8) return;
  const seeds = tail;
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    if (i % width) visit(i - 1);
    if ((i + 1) % width) visit(i + 1);
    visit(i - width);
    visit(i + width);
    if (tail > seeds * 1.5) return;
  }
  for (let i = seeds; i < tail; i++) alpha[queue[i]] = 255;
}
