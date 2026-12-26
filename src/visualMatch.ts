type Sample = Pick<ImageData, "data" | "width" | "height">;

// Six horizontal occupancy bands, aspect ratio, fine grain and directional
// contrast. The photo and the catalog are sampled at the same working size.
export function visualSignature({
  data,
  width,
  height,
}: Sample): number[] | undefined {
  if (width < 24 || height < 30) return;
  const bands = Array(6).fill(0);
  const light = new Float32Array(width * height);
  const opaque = (i: number) => data[i * 4 + 3] >= 220;
  let count = 0;
  for (let i = 0; i < light.length; i++) {
    if (!opaque(i)) continue;
    count++;
    bands[Math.floor((i / light.length) * 6)]++;
    light[i] =
      data[i * 4] * 0.21 + data[i * 4 + 1] * 0.72 + data[i * 4 + 2] * 0.07;
  }
  // Thin accessories can have very little opaque area. Their shape is
  // still useful even when there isn't enough fabric to score grain.
  if (count < light.length * 0.025) return;
  const horizontal: number[] = [];
  const vertical: number[] = [];
  // Ignore the zipper, outer edge, neckline and hem. A robust percentile
  // keeps seams, highlights and isolated folds from dominating the score.
  for (let y = Math.ceil(height * 0.24); y < height * 0.78; y++) {
    for (let x = Math.ceil(width * 0.27); x < width * 0.73; x++) {
      if (Math.abs(x / width - 0.5) < 0.055) continue;
      const i = y * width + x;
      if (
        !opaque(i) ||
        !opaque(i - 1) ||
        !opaque(i + 1) ||
        !opaque(i - width) ||
        !opaque(i + width)
      )
        continue;
      // Avoid amplifying compression noise in nearly black fabric.
      const scale = Math.min(1.15, 128 / (64 + light[i]));
      horizontal.push(
        Math.abs(light[i] - (light[i - 1] + light[i + 1]) / 2) * scale,
      );
      vertical.push(
        Math.abs(light[i] - (light[i - width] + light[i + width]) / 2) * scale,
      );
    }
  }
  const grain = (values: number[]) =>
    values.length < 50
      ? -1
      : Math.round(
          10 * values.sort((a, b) => a - b)[Math.floor(values.length * 0.7)],
        );
  // A persistent line below the chest helps distinguish a full zip from
  // a half zip. Use relative contrast so this also works on dark garments.
  let centerLine = 0;
  const radius = Math.max(2, Math.round(width * 0.045));
  for (let x = Math.round(width * 0.45); x < width * 0.55; x++) {
    let rows = 0;
    for (let y = Math.round(height * 0.43); y < height * 0.8; y++) {
      const i = y * width + x;
      if (!opaque(i) || !opaque(i - radius) || !opaque(i + radius)) continue;
      const a = light[i - radius] - light[i];
      const b = light[i + radius] - light[i];
      if (a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > 8 + light[i] * 0.1)
        rows++;
    }
    centerLine = Math.max(
      centerLine,
      Math.round((100 * rows) / (height * 0.37)),
    );
  }
  return [
    Math.round((width / height) * 100),
    ...bands.map((n) => Math.round((600 * n) / light.length)),
    grain(horizontal),
    grain(vertical),
    centerLine,
  ];
}

export function textureHint(signature: number[]) {
  const x = signature[7],
    y = signature[8];
  if (Math.min(x, y) < 0) return;
  if (Math.max(x, y) <= 20) return "textura lisa";
  if (x >= 40 && x > y * 2.5) return "canalé";
  if (Math.min(x, y) >= 35) return "textura rugosa";
}

export function visualDistance(photo: number[], candidate: number[]) {
  const aspect = Math.min(1, Math.abs(photo[0] - candidate[0]) / 60);
  let shape = 0;
  for (let i = 1; i <= 6; i++)
    shape += Math.min(1, Math.abs(photo[i] - candidate[i]) / 35);
  let texture = 0;
  for (let i = 7; i <= 8; i++) {
    if (photo[i] < 0 || candidate[i] < 0) continue;
    texture += Math.min(1, Math.abs(photo[i] - candidate[i]) / 40);
  }
  // A strong line is useful evidence. Its absence is much less informative
  // because low light hides plackets and seams on dark clothing.
  const center = Math.abs(photo[9] - candidate[9]) / 150;
  return (
    aspect * 0.6 + shape / 6 + texture / 2 + center * Math.min(1, photo[9] / 50)
  );
}
