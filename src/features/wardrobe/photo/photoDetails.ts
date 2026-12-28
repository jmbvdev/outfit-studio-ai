import { kinds, type Kind } from "../../../domain/garments";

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

// Follow short runs across each fold instead of requiring stripes to line
// up down the whole shirt. The normal 96px texture sample loses these lines.
export function fineVerticalStripes({ data, width, height }: Pixels) {
  if (width < 80 || height < 80) return;
  let rows = 0;
  let blueRows = 0;
  for (let y = Math.floor(height * 0.18); y < height * 0.82; y += 2) {
    let last = -Infinity;
    let pitch = 0;
    let repeats = 0;
    let blue = 0;
    for (let x = 3; x < width - 3; x++) {
      const i = y * width + x;
      if (data[i * 4 + 3] < 235) {
        last = -Infinity;
        continue;
      }
      const low = luminance(data, i);
      if (low >= luminance(data, i - 1) || low > luminance(data, i + 1))
        continue;
      const high = Math.min(
        Math.max(
          luminance(data, i - 1),
          luminance(data, i - 2),
          luminance(data, i - 3),
        ),
        Math.max(
          luminance(data, i + 1),
          luminance(data, i + 2),
          luminance(data, i + 3),
        ),
      );
      if (high - low < 26) continue;
      const gap = x - last;
      last = x;
      if (gap < 3 || gap > 10 || Math.abs(gap - pitch) > 1) {
        repeats = 0;
        blue = 0;
      } else {
        repeats++;
        if (
          high > 185 &&
          data[i * 4 + 2] - data[i * 4] > 22 &&
          data[i * 4 + 2] - data[i * 4 + 1] > 12
        )
          blue++;
      }
      pitch = gap;
      if (repeats >= 5) {
        rows++;
        if (blue >= 3) blueRows++;
        break;
      }
    }
  }
  if (rows >= height * 0.055) return { blueOnWhite: blueRows > rows * 0.45 };
}

// A walking pose makes the bounding box wide. Compare individual legs
// only on rows where the mask clearly separates the two.
export function taperedLegs({ data, width, height }: Pixels) {
  if (width > height * 0.85) return false;
  const widths: number[] = [];
  for (let y = Math.floor(height * 0.55); y < height * 0.86; y++) {
    const runs: number[] = [];
    let length = 0;
    for (let x = 0; x <= width; x++) {
      if (x < width && data[(y * width + x) * 4 + 3] >= 180) length++;
      else if (length) {
        if (length > height * 0.06) runs.push(length);
        length = 0;
      }
    }
    if (runs.length === 2) widths.push(Math.max(...runs));
  }
  return widths.length >= height * 0.09 && median(widths) <= height * 0.16;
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

// A check has regularly spaced contrast edges across both axes. Sample
// the interior so a repeated outline or a row of buttons won't count.
function repeatedEdges({ data, width, height }: Pixels, vertical: boolean) {
  const across = vertical ? height : width;
  const along = vertical ? width : height;
  const edges: number[] = [];
  for (let line = Math.round(along * 0.22); line < along * 0.78; line++) {
    let sharp = 0;
    for (
      let cross = Math.round(across * 0.28);
      cross < across * 0.72;
      cross++
    ) {
      const i = vertical ? cross * width + line : line * width + cross;
      const j = i - (vertical ? 1 : width);
      if (
        data[i * 4 + 3] >= 215 &&
        data[j * 4 + 3] >= 215 &&
        Math.abs(luminance(data, i) - luminance(data, j)) > 40
      )
        sharp++;
    }
    if (sharp > across * 0.24 && line - (edges.at(-1) ?? 0) > 2)
      edges.push(line);
  }
  if (edges.length < 4) return false;
  const gaps = edges.slice(1).map((edge, index) => edge - edges[index]);
  return Math.max(...gaps) <= Math.min(...gaps) * 1.4;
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

function necklineProfile({ data, width, height }: Pixels) {
  const top = Array.from({ length: width }, (_, x) => {
    let y = 0;
    while (y < height && data[4 * (y * width + x) + 3] < 180) y++;
    return y / height;
  });
  return (fraction: number) => {
    const x = Math.round(fraction * width);
    return median(top.slice(x - 1, x + 2));
  };
}

// An open placket is a reason to double-check a layer, not a category.
export function openNeckline(pixels: Pixels) {
  const at = necklineProfile(pixels);
  for (let x = 0.4; x <= 0.6; x += 0.02) {
    const opening = at(x);
    if (
      opening >= 0.21 &&
      opening <= 0.56 &&
      Math.max(at(x - 0.13), at(x + 0.13)) < opening - 0.13
    )
      return true;
  }
  return false;
}

// Compare the two collar tips with the shoulders. The opening can be
// off-center on a worn garment. Ignore single-pixel mask spikes.
function raisedCollar(pixels: Pixels) {
  const at = necklineProfile(pixels);
  for (let center = 0.4; center <= 0.61; center += 0.02) {
    const left = at(center - 0.11);
    const right = at(center + 0.11);
    const opening = at(center);
    const a = at(center - 0.25);
    const b = at(center + 0.25);
    if (Math.max(a, b) > 0.25 || Math.max(left, right) > 0.08) continue;
    if (
      Math.min(a - left, b - right) >= 0.095 ||
      (opening - Math.max(left, right) > 0.055 &&
        opening < 0.21 &&
        Math.min(a - left, b - right) >= 0.03)
    )
      return true;
  }
  return false;
}

// Require a narrow, continuous center line with similar cloth on both
// sides. A color boundary or a few isolated buttons are not a zipper.
function centerZip({ data, width, height }: Pixels) {
  const radius = Math.max(2, Math.round(width * 0.045));
  for (let x = Math.round(width * 0.44); x <= width * 0.56; x++) {
    let bright = 0,
      dark = 0;
    for (let y = Math.round(height * 0.18); y < height * 0.82; y++) {
      const i = y * width + x;
      if ([i - radius, i, i + radius].some((j) => data[4 * j + 3] < 215))
        continue;
      const a = luminance(data, i - radius);
      const b = luminance(data, i + radius);
      if (Math.abs(a - b) > 30) continue;
      const value = luminance(data, i);
      if (value > Math.max(a, b) + 34) bright++;
      if (value < Math.min(a, b) - 34) dark++;
    }
    if (Math.max(bright, dark) > height * 0.44) return true;
  }
  return false;
}

// A flat tee can be classified as a dress when stripes hide the waist.
// Only correct a near-square silhouette with short sleeves on both sides
// and a straight torso below them.
export function shortSleeveShape({ data, width, height }: Pixels) {
  if (width < 32 || width / height < 0.84 || width / height > 1.25)
    return false;
  const span = (at: number) => {
    const start = Math.round(at * height) * width;
    let left = 0,
      right = width - 1;
    while (left < width && data[(start + left) * 4 + 3] < 220) left++;
    while (right > left && data[(start + right) * 4 + 3] < 220) right--;
    return { left, right };
  };
  const sleeves = span(0.32);
  const waist = span(0.56);
  const hem = span(0.85);
  return (
    waist.right - waist.left > width * 0.4 &&
    waist.left - sleeves.left > width * 0.12 &&
    sleeves.right - waist.right > width * 0.12 &&
    Math.abs(waist.left - hem.left) < width * 0.06 &&
    Math.abs(waist.right - hem.right) < width * 0.06
  );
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
  const suggestions: string[] = [];
  if (repeatedEdges(pixels, false) && repeatedEdges(pixels, true))
    suggestions.push("cuadros");
  else if (striped(pixels, false)) suggestions.push("rayas");
  else if (striped(pixels, true)) suggestions.push("rayas verticales");
  if (
    !suggestions.length &&
    (slot === "outer" ||
      kind === "Camisa" ||
      kind === "Blusa" ||
      kind === "Vestido camisero") &&
    buttonRow(pixels)
  )
    suggestions.push("botones");
  else if (
    !suggestions.length &&
    (slot === "outer" || kind === "Sudadera" || kind === "Jersey") &&
    centerZip(pixels)
  )
    suggestions.push("cremallera");
  if (
    ["Chaqueta", "Jersey", "Sudadera", "Abrigo"].includes(kind) &&
    raisedCollar(pixels)
  )
    suggestions.push("cuello alto");
  return suggestions;
}
