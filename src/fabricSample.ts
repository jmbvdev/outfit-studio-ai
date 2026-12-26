import { samplePhoto } from "./photo";

type Pixels = Pick<ImageData, "data" | "width" | "height">;
const side = 32;

// Look on either side of the centre seam. Require an opaque patch inside
// a cutout, never sample the backdrop of an unsegmented original.
export function fabricTile({ data, width, height }: Pixels) {
  if (Math.min(width, height) < side + 4) return;
  if (!data.some((value, i) => i % 4 === 3 && value < 32)) return;
  const candidates: { start: number; contrast: number }[] = [];
  for (const cy of [0.46, 0.58, 0.34, 0.7]) {
    for (const cx of [0.38, 0.62, 0.5, 0.28, 0.72]) {
      const x = Math.round(width * cx) - side / 2;
      const y = Math.round(height * cy) - side / 2;
      if (x < 0 || y < 0 || x + side > width || y + side > height) continue;
      const start = y * width + x;
      let contrast = 0;
      let opaque = true;
      for (let row = 0; row < side && opaque; row++) {
        for (let col = 0; col < side; col++) {
          const i = (start + row * width + col) * 4;
          if (data[i + 3] < 245) {
            opaque = false;
            break;
          }
          if (col) contrast += Math.abs(data[i + 1] - data[i - 3]);
          if (row) contrast += Math.abs(data[i + 1] - data[i - width * 4 + 1]);
        }
      }
      if (opaque && contrast > side * side * 2)
        candidates.push({ start, contrast });
    }
  }
  if (!candidates.length) return;
  // Avoid the strongest edge (often a zipper) and the smoothest highlight.
  candidates.sort((a, b) => a.contrast - b.contrast);
  const { start } = candidates[Math.floor(candidates.length / 2)];
  const tile = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (start + y * width + x) * 4;
      const out = (y * side + x) * 4;
      // Remove broad changes in lighting. Keep local weave and print detail
      // as a translucent layer over the user's editable color.
      const neighbours = [
        i - Math.min(1, x) * 4,
        i + Math.min(1, side - x - 1) * 4,
        i - Math.min(1, y) * width * 4,
        i + Math.min(1, side - y - 1) * width * 4,
      ];
      let peak = 0;
      for (let c = 0; c < 3; c++) {
        const average = neighbours.reduce((sum, n) => sum + data[n + c], 0) / 4;
        const detail = data[i + c] - average;
        peak = Math.max(peak, Math.abs(detail));
        tile[out + c] = 128 + detail * 6;
      }
      tile[out + 3] = Math.min(62, peak * 4);
    }
  }
  return tile;
}

export function fabricSample(source: HTMLCanvasElement | HTMLImageElement) {
  try {
    const pixels = samplePhoto(source, 384);
    const tile = pixels && fabricTile(pixels);
    if (!tile) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Mirror both axes to avoid joins when the swatch repeats.
    const image = ctx.createImageData(side * 2, side * 2);
    for (let i = 0; i < side * side * 4; i++) {
      const x = i % (side * 2);
      const y = Math.floor(i / (side * 2));
      const col = Math.min(x, side * 2 - 1 - x);
      const row = Math.min(y, side * 2 - 1 - y);
      const src = (row * side + col) * 4;
      image.data.set(tile.subarray(src, src + 4), i * 4);
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return undefined;
  }
}
