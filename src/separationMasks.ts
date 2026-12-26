import { removeSmallIslands, type PhotoMark } from "./guidedMask";

export type MaskPair = { jacket: Uint8Array; trousers: Uint8Array };

export function separationMarks({ data, width, height }: ImageData) {
  function point(y: number, position: number, keep = true): PhotoMark {
    const row = Math.floor(y * height);
    const visible: number[] = [];
    for (let x = 0; x < width; x++) {
      if (data[(row * width + x) * 4 + 3] > 170) visible.push(x);
    }
    if (keep && visible.length < width * 0.18)
      throw new Error("Missing garment foreground");
    const x =
      visible[Math.floor((visible.length - 1) * position)] ?? width * position;
    return { x: (x + 0.5) / width, y, keep };
  }
  return {
    jacket: [
      point(0.37, 0.28),
      point(0.37, 0.72),
      point(0.1, 0.5, false),
      point(0.65, 0.5, false),
    ],
    trousers: [
      point(0.61, 0.28),
      point(0.72, 0.7),
      point(0.38, 0.3, false),
      point(0.95, 0.55, false),
    ],
  };
}

export function maskBounds(pixels: Uint8Array, width: number, height: number) {
  let left = width;
  let right = 0;
  let top = height;
  let bottom = 0;
  for (let index = 0; index < pixels.length; index++) {
    if (!pixels[index]) continue;
    const x = index % width;
    const y = Math.floor(index / width);
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }
  return { left, right, top, bottom };
}

export function cleanMask(
  mask: Uint8Array,
  photo: ImageData,
  marks: PhotoMark[],
) {
  const { data, width, height } = photo;
  const pixels = mask.map((alpha, index) =>
    data[index * 4 + 3] >= 100 ? alpha : 0,
  );
  const anchors = new Set(
    marks
      .filter(({ keep }) => keep)
      .map(
        ({ x, y }) => Math.floor(y * height) * width + Math.floor(x * width),
      ),
  );
  if ([...anchors].some((index) => !pixels[index])) return;
  const count = removeSmallIslands(pixels, width, 1, anchors);
  const { left, right, top, bottom } = maskBounds(pixels, width, height);
  return {
    pixels,
    count,
    width: (right - left) / width,
    top: top / height,
    bottom: bottom / height,
    area: count / pixels.length,
  };
}

export function chooseSeparatedMasks(
  photo: ImageData,
  marks: ReturnType<typeof separationMarks>,
  jacketMasks: Uint8Array[],
  trouserMasks: Uint8Array[],
): MaskPair | undefined {
  // These bounds are for a front-facing photo that includes the whole person.
  const jackets = jacketMasks
    .map((mask) => cleanMask(mask, photo, marks.jacket))
    .filter(
      (mask) =>
        mask &&
        mask.top >= 0.105 &&
        mask.top <= 0.33 &&
        mask.bottom >= 0.42 &&
        mask.bottom <= 0.62 &&
        mask.width >= 0.46 &&
        mask.area >= 0.09,
    );
  const trousers = trouserMasks
    .map((mask) => cleanMask(mask, photo, marks.trousers))
    .filter(
      (mask) =>
        mask &&
        mask.top >= 0.36 &&
        mask.top <= 0.63 &&
        mask.bottom >= 0.78 &&
        mask.bottom <= 0.98 &&
        mask.width >= 0.28 &&
        mask.area >= 0.07,
    );

  for (const jacket of jackets) {
    for (const lower of trousers) {
      if (!jacket || !lower) continue;
      let overlap = 0;
      for (let index = 0; index < jacket.pixels.length; index++) {
        if (jacket.pixels[index] && lower.pixels[index]) overlap++;
      }
      if (overlap / Math.min(jacket.count, lower.count) <= 0.04) {
        return {
          jacket: jacket.pixels,
          trousers: lower.pixels.map((alpha, index) =>
            jacket.pixels[index] ? 0 : alpha,
          ),
        };
      }
    }
  }
}
