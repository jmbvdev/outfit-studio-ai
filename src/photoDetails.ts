import { kinds, type Kind } from "./garments";

type Pixels = Pick<ImageData, "data" | "width" | "height">;

function luminance(pixels: Uint8ClampedArray, index: number) {
  const offset = index * 4;
  return (
    (54 * pixels[offset] + 183 * pixels[offset + 1] + 19 * pixels[offset + 2]) /
    256
  );
}

function median(values: number[]) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

function striped({ data, width, height }: Pixels, vertical: boolean) {
  const across = vertical ? height : width;
  const along = vertical ? width : height;
  const start = Math.round(across * 0.28);
  const end = across - start;
  const rows: (number | undefined)[] = [];
  for (let line = Math.round(along * 0.2); line < along * 0.8; line++) {
    const tones: number[] = [];
    for (let cross = start; cross < end; cross++) {
      const index = vertical ? cross * width + line : line * width + cross;
      if (data[index * 4 + 3] >= 215) tones.push(luminance(data, index));
    }
    const middle = median(tones);
    const consistent = tones.filter(
      (tone) => Math.abs(tone - middle) < 23,
    ).length;
    rows.push(consistent >= (end - start) * 0.8 ? middle : undefined);
  }
  const tones = rows
    .filter((tone): tone is number => tone !== undefined)
    .sort((a, b) => a - b);
  if (tones.length < rows.length * 0.8) return false;
  const dark = tones[Math.floor(tones.length * 0.15)];
  const light = tones[Math.floor(tones.length * 0.85)];
  if (light - dark < 90) return false;

  const bands: { tone: number; start: number; end: number }[] = [];
  for (const [index, shade] of rows.entries()) {
    if (shade === undefined) continue;
    const tone = shade < dark + 24 ? 0 : shade > light - 24 ? 1 : undefined;
    if (tone === undefined) continue;
    const previous = bands.at(-1);
    if (previous?.tone === tone && index - previous.end <= 2)
      previous.end = index;
    else bands.push({ tone, start: index, end: index });
  }
  const clear = bands.filter(({ start, end }) => end > start);
  for (let i = 0; i + 4 < clear.length; i++) {
    const five = clear.slice(i, i + 5);
    if (
      !five
        .slice(1)
        .every(
          (band, j) =>
            band.tone !== five[j].tone && band.start - five[j].end <= 3,
        )
    )
      continue;
    const period = [
      five[2].start - five[0].start,
      five[3].start - five[1].start,
      five[4].start - five[2].start,
    ];
    if (Math.max(...period) <= Math.min(...period) * 1.45) return true;
  }
  return false;
}

function buttonRow({ data, width, height }: Pixels) {
  const left = Math.round(width * 0.29);
  const right = width - left;
  const top = Math.round(height * 0.17);
  const bottom = Math.round(height * 0.81);
  const tones: number[] = [];
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const index = y * width + x;
      if (data[index * 4 + 3] >= 235) tones.push(luminance(data, index));
    }
  }
  if (tones.length < (right - left) * (bottom - top) * 0.75) return false;

  const cloth = median(tones);
  const contrast = new Int8Array(width * height);
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const index = y * width + x;
      if (data[index * 4 + 3] < 235) continue;
      const delta = luminance(data, index) - cloth;
      if (Math.abs(delta) >= 55) contrast[index] = Math.sign(delta);
    }
  }
  const dots: { x: number; y: number; size: number; tone: number }[] = [];
  for (let start = 0; start < contrast.length; start++) {
    const tone = contrast[start];
    if (!tone) continue;
    const cells = [start];
    contrast[start] = 0;
    let minX = width,
      minY = height,
      maxX = 0,
      maxY = 0;
    for (const cell of cells) {
      const x = cell % width;
      const y = Math.floor(cell / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      for (const next of [cell - 1, cell + 1, cell - width, cell + width]) {
        if (contrast[next] === tone) {
          contrast[next] = 0;
          cells.push(next);
        }
      }
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const span = Math.max(w, h);
    if (
      minX > left &&
      maxX < right - 1 &&
      minY > top &&
      maxY < bottom - 1 &&
      span >= 3 &&
      span <= width * 0.13 &&
      Math.min(w, h) >= span * 0.65 &&
      cells.length >= Math.max(6, w * h * 0.6)
    )
      dots.push({
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
        size: span,
        tone,
      });
  }
  if (dots.length > 10) return false;
  return dots.some((dot) => {
    const sameColumn = dots
      .filter(
        (candidate) =>
          candidate.tone === dot.tone &&
          Math.abs(candidate.x - dot.x) < Math.max(2, width * 0.025) &&
          Math.abs(candidate.size - dot.size) <= Math.max(1, dot.size * 0.33),
      )
      .sort((a, b) => a.y - b.y);
    return sameColumn.some((first, index) => {
      const second = sameColumn[index + 1];
      const third = sameColumn[index + 2];
      if (!second || !third) return false;
      const a = second.y - first.y;
      const b = third.y - second.y;
      return (
        a >= height * 0.07 &&
        b >= height * 0.07 &&
        Math.max(a, b) <= height * 0.26 &&
        Math.max(a, b) <= Math.min(a, b) * 1.4
      );
    });
  });
}

export function photoDetailSuggestions(pixels: Pixels, kind: Kind) {
  if (pixels.width < 24 || pixels.height < 30) return [];
  const slot = kinds[kind][0];
  if (
    slot !== "top" &&
    slot !== "outer" &&
    slot !== "dress" &&
    slot !== "bottom"
  )
    return [];
  if (striped(pixels, false) || striped(pixels, true)) return ["rayas"];
  if (
    (slot === "outer" ||
      kind === "Camisa" ||
      kind === "Blusa" ||
      kind === "Vestido camisero") &&
    buttonRow(pixels)
  )
    return ["botones"];
  return [];
}
