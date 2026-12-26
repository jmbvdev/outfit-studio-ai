export type PhotoMark = { x: number; y: number; keep: boolean };
export type PhotoMask = {
  pixels: Uint8Array;
  area: number;
  score: number;
  index: number;
};
export const maskSize = 256;
const encoderSize = 1024;

export function photoFit(width: number, height: number) {
  const scale = encoderSize / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function interpolate(
  logits: Float32Array,
  offset: number,
  x: number,
  y: number,
) {
  const left = Math.max(0, Math.min(maskSize - 1, x));
  const top = Math.max(0, Math.min(maskSize - 1, y));
  const x0 = Math.floor(left);
  const y0 = Math.floor(top);
  const x1 = Math.min(maskSize - 1, x0 + 1);
  const y1 = Math.min(maskSize - 1, y0 + 1);
  const fx = left - x0;
  const fy = top - y0;
  const upper =
    logits[offset + y0 * maskSize + x0] * (1 - fx) +
    logits[offset + y0 * maskSize + x1] * fx;
  const lower =
    logits[offset + y1 * maskSize + x0] * (1 - fx) +
    logits[offset + y1 * maskSize + x1] * fx;
  return upper * (1 - fy) + lower * fy;
}

// Pixels far from the garment can make the crop unnecessarily tall.
export function removeSmallIslands(
  pixels: Uint8Array,
  width: number,
  minimum: number,
  anchors?: ReadonlySet<number>,
) {
  const height = pixels.length / width;
  const visited = new Uint8Array(pixels.length);
  const component = new Uint32Array(pixels.length);
  let kept = 0;
  for (let start = 0; start < pixels.length; start++) {
    if (!pixels[start] || visited[start]) continue;
    let size = 1;
    component[0] = start;
    visited[start] = 1;
    for (let i = 0; i < size; i++) {
      const index = component[i];
      const x = index % width;
      const y = Math.floor(index / width);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const next = ny * width + nx;
          if (!pixels[next] || visited[next]) continue;
          visited[next] = 1;
          component[size++] = next;
        }
    }
    if (
      size >= minimum &&
      (!anchors ||
        component.subarray(0, size).some((index) => anchors.has(index)))
    )
      kept += size;
    else for (let i = 0; i < size; i++) pixels[component[i]] = 0;
  }
  return kept;
}

export function eligibleMasks(
  logits: Float32Array,
  width: number,
  height: number,
  marks: PhotoMark[],
) {
  const fit = photoFit(width, height);
  const area = maskSize * maskSize;
  if (logits.length !== 4 * area + 4)
    throw new Error("Unexpected MobileSAM output");
  const xScale = fit.width / width / 4;
  const yScale = fit.height / height / 4;
  const candidates: PhotoMask[] = [];
  for (const index of marks.length > 1 ? [0, 1, 2, 3] : [1, 2, 3]) {
    const offset = index * area;
    const matches = marks.every(
      ({ x, y, keep }) =>
        interpolate(
          logits,
          offset,
          (x * fit.width) / 4 - 0.5,
          (y * fit.height) / 4 - 0.5,
        ) >
          0 ===
        keep,
    );
    if (!matches) continue;
    const pixels = new Uint8Array(width * height);
    let count = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (
          interpolate(
            logits,
            offset,
            (x + 0.5) * xScale - 0.5,
            (y + 0.5) * yScale - 0.5,
          ) > 0
        ) {
          pixels[y * width + x] = 255;
          count++;
        }
      }
    }
    const kept = removeSmallIslands(
      pixels,
      width,
      Math.min(256, Math.max(12, Math.round(count * 0.01))),
    );
    const ratio = kept / pixels.length;
    if (ratio >= 0.004 && ratio < 0.99)
      candidates.push({
        pixels,
        index,
        area: ratio,
        score: logits[4 * area + index],
      });
  }
  return candidates
    .sort(
      (a, b) =>
        (marks.length > 1
          ? Number(b.index === 0) - Number(a.index === 0)
          : 0) || b.score - a.score,
    )
    .slice(0, 3);
}
