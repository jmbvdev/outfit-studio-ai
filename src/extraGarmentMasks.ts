import type { PhotoMark } from "./guidedMask";
import { cleanMask, maskBounds, type MaskPair } from "./separationMasks";

type Bounds = ReturnType<typeof maskBounds>;
export type ExtraMaskTarget = { bounds: Bounds; marks: PhotoMark[] };

function mark(photo: ImageData, x: number, y: number, keep = true): PhotoMark {
  return { x: (x + 0.5) / photo.width, y: (y + 0.5) / photo.height, keep };
}

function unclaimed(photo: ImageData, pair: MaskPair, index: number) {
  return (
    photo.data[index * 4 + 3] >= 170 &&
    !pair.jacket[index] &&
    !pair.trousers[index]
  );
}

export function shirtTarget(
  photo: ImageData,
  pair: MaskPair,
): ExtraMaskTarget | undefined {
  const { width, height } = photo;
  const jacket = maskBounds(pair.jacket, width, height);
  const trousers = maskBounds(pair.trousers, width, height);
  const center = Math.floor((jacket.left + jacket.right) / 2);
  type Gap = { y: number; left: number; right: number };
  let run: Gap[] = [];
  let best: Gap[] = [];

  for (
    let y = jacket.top;
    y < Math.min(jacket.bottom, trousers.top + height * 0.035);
    y++
  ) {
    const row = y * width;
    let left = center;
    let right = center;
    if (unclaimed(photo, pair, row + center)) {
      while (left > jacket.left && unclaimed(photo, pair, row + left - 1))
        left--;
      while (
        right < jacket.right - 1 &&
        unclaimed(photo, pair, row + right + 1)
      )
        right++;
    }
    const span = right - left + 1;
    if (
      span >= width * 0.055 &&
      span <= width * 0.38 &&
      left > jacket.left &&
      right < jacket.right - 1 &&
      pair.jacket[row + left - 1] &&
      pair.jacket[row + right + 1]
    ) {
      run.push({ y, left, right });
      if (run.length > best.length) best = run;
    } else {
      run = [];
    }
  }
  if (best.length < height * 0.075) return;
  const upper = best[Math.floor(best.length * 0.25)];
  const middle = best[Math.floor(best.length * 0.5)];
  const lower = best[Math.floor(best.length * 0.75)];
  const extension = width * 0.07;
  const inset = Math.max(3, Math.round(width * 0.03));
  let leftJacket = middle.left - 1;
  let rightJacket = middle.right + 1;
  for (let distance = 1; distance <= inset; distance++) {
    if (leftJacket > 0 && pair.jacket[middle.y * width + leftJacket - 1])
      leftJacket--;
    if (
      rightJacket < width - 1 &&
      pair.jacket[middle.y * width + rightJacket + 1]
    )
      rightJacket++;
  }
  return {
    bounds: {
      left: Math.max(0, Math.min(...best.map(({ left }) => left)) - extension),
      right: Math.min(
        width,
        Math.max(...best.map(({ right }) => right)) + extension + 1,
      ),
      top: Math.max(jacket.top, best[0].y - height * 0.045),
      bottom: Math.min(
        jacket.bottom + height * 0.03,
        best[best.length - 1].y + height * 0.065,
      ),
    },
    marks: [
      mark(photo, center, upper.y),
      mark(photo, center, lower.y),
      mark(photo, leftJacket, middle.y, false),
      mark(photo, rightJacket, middle.y, false),
      mark(
        photo,
        center,
        Math.max(0, Math.floor(jacket.top - height * 0.045)),
        false,
      ),
    ],
  };
}

export function shoeTargets(
  photo: ImageData,
  pair: MaskPair,
): [ExtraMaskTarget, ExtraMaskTarget] | undefined {
  const { width, height } = photo;
  const trousers = maskBounds(pair.trousers, width, height);
  const center = Math.floor((trousers.left + trousers.right) / 2);
  const margin = Math.ceil(width * 0.12);

  function target(
    left: number,
    right: number,
    side: "left" | "right",
  ): ExtraMaskTarget | undefined {
    let cuff = trousers.bottom - 1;
    while (cuff > height * 0.75) {
      if (
        pair.trousers
          .subarray(cuff * width + left, cuff * width + right)
          .some(Boolean)
      )
        break;
      cuff--;
    }
    if (cuff <= height * 0.75 || cuff >= height * 0.975) return;
    const legY = Math.max(0, cuff - Math.ceil(height * 0.045));
    const calf = [];
    for (let x = left; x < right; x++) {
      if (pair.trousers[legY * width + x]) calf.push(x);
    }
    if (!calf.length) return;

    const minX = Math.max(side === "left" ? 0 : center, calf[0] - margin);
    const maxX = Math.min(
      side === "left" ? center : width,
      calf[calf.length - 1] + margin + 1,
    );
    const footRows: { y: number; xs: number[] }[] = [];
    for (let y = cuff + 1; y < height; y++) {
      const xs = [];
      for (let x = minX; x < maxX; x++) {
        if (unclaimed(photo, pair, y * width + x)) xs.push(x);
      }
      if (xs.length >= width * 0.065) footRows.push({ y, xs });
    }
    if (footRows.length < height * 0.02) return;
    const foot = footRows[Math.floor(footRows.length * 0.55)];
    return {
      bounds: {
        left: minX,
        right: maxX,
        top: cuff - height * 0.035,
        bottom: height,
      },
      marks: [
        mark(photo, foot.xs[Math.floor(foot.xs.length / 2)], foot.y),
        mark(photo, calf[Math.floor(calf.length / 2)], legY, false),
      ],
    };
  }

  const left = target(trousers.left, center, "left");
  const right = target(center, trousers.right, "right");
  if (!left || !right) return;
  left.marks.push({ ...right.marks[0], keep: false });
  right.marks.push({ ...left.marks[0], keep: false });
  return [left, right];
}

export function chooseExtraMask(
  photo: ImageData,
  pair: MaskPair,
  target: ExtraMaskTarget,
  candidates: Uint8Array[],
) {
  const { left, right, top, bottom } = target.bounds;
  for (const candidate of candidates) {
    const mask = cleanMask(candidate, photo, target.marks);
    if (!mask) continue;
    let kept = 0;
    const pixels = mask.pixels.map((alpha, index) => {
      if (!alpha || !unclaimed(photo, pair, index)) return 0;
      const x = index % photo.width;
      const y = Math.floor(index / photo.width);
      if (x < left || x >= right || y < top || y >= bottom) return 0;
      kept++;
      return alpha;
    });
    if (kept >= pixels.length * 0.004 && kept / mask.count >= 0.78)
      return pixels;
  }
}

function medianTone(
  photo: ImageData,
  bounds: Bounds,
  allowed: (index: number) => boolean,
) {
  const { data, width } = photo;
  const channels: [number[], number[], number[]] = [[], [], []];
  for (let y = bounds.top; y < bounds.bottom; y += 2) {
    for (let x = bounds.left; x < bounds.right; x += 2) {
      const index = y * width + x;
      if (data[index * 4 + 3] < 170 || !allowed(index)) continue;
      channels.forEach((channel, position) =>
        channel.push(data[index * 4 + position]),
      );
    }
  }
  if (channels[0].length < 12) return;
  return channels.map(
    (channel) => channel.sort((a, b) => a - b)[Math.floor(channel.length / 2)],
  );
}

export function matchesExposedTone(
  photo: ImageData,
  pair: MaskPair,
  feet: [Uint8Array, Uint8Array],
) {
  const { width, height } = photo;
  const jacket = maskBounds(pair.jacket, width, height);
  const center = (jacket.left + jacket.right) / 2;
  const reference = medianTone(
    photo,
    {
      left: Math.max(0, Math.floor(center - width * 0.045)),
      right: Math.min(width, Math.ceil(center + width * 0.045)),
      top: Math.max(0, Math.floor(jacket.top - height * 0.085)),
      bottom: Math.max(0, Math.floor(jacket.top - height * 0.025)),
    },
    (index) => !pair.jacket[index],
  );
  // Use matching exposed color only to abstain, never to identify footwear.
  if (!reference || reference[0] - reference[2] < 16) return false;
  return feet.every((foot) => {
    const tone = medianTone(
      photo,
      maskBounds(foot, width, height),
      (index) => foot[index] > 0,
    );
    return (
      tone &&
      tone[0] - tone[2] >= 16 &&
      Math.hypot(...tone.map((channel, index) => channel - reference[index])) <=
        48
    );
  });
}

export function trimShirtTail(photo: ImageData, pixels: Uint8Array) {
  const { width, height, data } = photo;
  const { left, right, top, bottom } = maskBounds(pixels, width, height);
  const maskHeight = bottom - top;
  const rows = [];
  for (let y = top; y < bottom; y++) {
    let count = 0;
    let red = 0;
    let green = 0;
    let blue = 0;
    for (let x = left; x < right; x++) {
      const index = y * width + x;
      if (!pixels[index]) continue;
      count++;
      red += data[index * 4];
      green += data[index * 4 + 1];
      blue += data[index * 4 + 2];
    }
    rows.push({ count, red, green, blue });
  }
  const middle = rows.slice(
    Math.floor(maskHeight * 0.35),
    Math.floor(maskHeight * 0.65),
  );
  const sample = middle.reduce(
    (sum, row) => ({
      count: sum.count + row.count,
      red: sum.red + row.red,
      green: sum.green + row.green,
      blue: sum.blue + row.blue,
    }),
    { count: 0, red: 0, green: 0, blue: 0 },
  );
  if (!sample.count) return pixels;
  const averageWidth = sample.count / middle.length;
  let end = rows.length;
  while (end > maskHeight * 0.76) {
    const row = rows[end - 1];
    if (row.count > averageWidth * 0.95) break;
    if (
      row.count &&
      Math.hypot(
        row.red / row.count - sample.red / sample.count,
        row.green / row.count - sample.green / sample.count,
        row.blue / row.count - sample.blue / sample.count,
      ) < 75
    )
      break;
    end--;
  }
  if (end < rows.length - 2) pixels.fill(0, (top + end) * width);
  return pixels;
}
