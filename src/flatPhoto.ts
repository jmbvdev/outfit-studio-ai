import type { GarmentRegion } from "./garmentRegions";

type Pixels = Pick<ImageData, "data" | "width" | "height">;

export function flatPhotoParts({ data, width, height }: Pixels) {
  const size = width * height;
  const edges: number[] = [];
  for (let x = 0; x < width; x++) edges.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++)
    edges.push(y * width, y * width + width - 1);
  const transparent =
    edges.filter((i) => data[i * 4 + 3] < 48).length >= edges.length * 0.9;
  const background = [0, 1, 2].map((channel) => {
    const values = edges
      .map((i) => data[i * 4 + channel])
      .sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  });
  const distance = (i: number) =>
    Math.max(
      Math.abs(data[i * 4] - background[0]),
      Math.abs(data[i * 4 + 1] - background[1]),
      Math.abs(data[i * 4 + 2] - background[2]),
    );
  if (
    !transparent &&
    edges.filter((index) => distance(index) <= 10).length < edges.length * 0.9
  )
    return;

  const state = new Uint8Array(size);
  for (let i = 0; i < size; i++)
    if (transparent ? data[i * 4 + 3] >= 100 : distance(i) > 14) state[i] = 1;
  // Flood the empty space from the frame so printed areas of the same
  // color as the backdrop stay inside a garment's contour.
  const outside = edges.filter((i) => state[i] === 0);
  for (const i of outside) state[i] = 2;
  for (const i of outside) {
    for (const neighbor of neighbors(i, width)) {
      if (state[neighbor] === 0) {
        state[neighbor] = 2;
        outside.push(neighbor);
      }
    }
  }
  const parts: { pixels: number[]; bounds: GarmentRegion["bounds"] }[] = [];
  for (let index = 0; index < size; index++) {
    if (state[index] === 2) continue;
    const pixels = [index];
    state[index] = 2;
    let left = width,
      top = height,
      right = 0,
      bottom = 0;
    for (const i of pixels) {
      const x = i % width;
      const y = Math.floor(i / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (const neighbor of neighbors(i, width)) {
        if (state[neighbor] === 0 || state[neighbor] === 1) {
          state[neighbor] = 2;
          pixels.push(neighbor);
        }
      }
    }
    if (
      pixels.length >= size * 0.025 &&
      left > 0 &&
      top > 0 &&
      right < width - 1 &&
      bottom < height - 1
    )
      parts.push({ pixels, bounds: { left, top, right, bottom } });
  }
  return parts;
}

function neighbors(index: number, width: number) {
  const x = index % width;
  return [
    x > 0 ? index - 1 : -1,
    x + 1 < width ? index + 1 : -1,
    index - width,
    index + width,
  ];
}

export function assignFlatParts(
  parts: NonNullable<ReturnType<typeof flatPhotoParts>>,
  semantic: GarmentRegion[],
  width: number,
  height: number,
  aspect: number,
): GarmentRegion[] {
  return parts.map((part) => {
    const mask = new Uint8Array(width * height);
    for (const index of part.pixels) mask[index] = 1;
    const support = new Map<GarmentRegion["kind"], number>();
    for (const { kind, pixels } of semantic) {
      const count = pixels.reduce((total, index) => total + mask[index], 0);
      if (count) support.set(kind, (support.get(kind) ?? 0) + count);
    }
    const best = [...support.entries()].sort((a, b) => b[1] - a[1])[0];
    const bounds = part.bounds;
    const w = bounds.right - bounds.left + 1;
    const h = bounds.bottom - bounds.top + 1;
    const tall = h * width > w * height * aspect * 1.3;
    let splitLegs = 0;
    let joinedWaist = 0;
    const center = Math.round((bounds.left + bounds.right) / 2);
    const legReach = Math.max(2, Math.floor(w * 0.16));
    if (tall) {
      for (
        let y = Math.ceil(bounds.top + h * 0.18);
        y <= bounds.top + h * 0.34;
        y++
      )
        if (mask[y * width + center]) joinedWaist++;
      for (
        let y = Math.ceil(bounds.top + h * 0.61);
        y <= bounds.top + h * 0.9;
        y++
      ) {
        const row = y * width;
        if (
          !mask[row + center] &&
          mask[row + center - legReach] &&
          mask[row + center + legReach]
        )
          splitLegs++;
      }
    }
    const trousers = splitLegs >= h * 0.19 && joinedWaist >= h * 0.09;
    return {
      ...part,
      labels: [],
      kind: trousers
        ? "Pantalón"
        : best && best[1] >= part.pixels.length * 0.26
          ? best[0]
          : "Prenda",
    };
  });
}
