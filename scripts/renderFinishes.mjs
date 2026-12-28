// Offline catalog build. Run indexCatalog.mjs afterwards. These grayscale
// luminance maps are blended with the selected color in Catalog.tsx.
import { Buffer } from "node:buffer";
import { createRequire } from "node:module";
import { finishes } from "../src/catalog/catalogFinishes.ts";

const sharp = createRequire(import.meta.url)("sharp");
const path = (id) => "public/catalog/base-" + id + ".webp";
const { sin, cos, abs, floor, exp, PI } = Math;
const wave = (turns) => sin(2 * PI * turns);
const groove = (turns) => exp(-40 * wave(turns / 2) ** 2);
const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)));

function shade(material, u, v, tone, noise, thread) {
  const x = tone - 128;
  switch (material) {
    case "pana":
      return tone + 19 * wave(u / 5) - 25 * groove(u / 5) + 10 * noise;
    case "canalé":
      return tone + 20 * wave(u / 8) - 22 * groove(u / 8) + 6 * wave(v / 3);
    case "punto":
      return (
        tone +
        17 * wave(v / 5 + 0.28 * abs(wave(u / 10))) +
        11 * wave(u / 5) +
        7 * noise
      );
    case "lana":
      return 134 + x * 0.88 + 19 * noise + 9 * thread;
    case "tweed":
      return (
        tone +
        17 * noise +
        16 * thread +
        11 * wave((u + v) / 6) -
        9 * wave((u - v) / 9)
      );
    case "lino":
      return (
        146 +
        x * 0.88 +
        13 * thread +
        8 * noise +
        6 * wave(u / 3) +
        5 * wave(v / 4)
      );
    case "lona":
      return 120 + x * 0.85 + 14 * wave(u / 4) * wave(v / 4) + 13 * thread;
    case "malla":
      return (
        tone -
        51 * exp(-3 * (2 - cos(1.25 * u) - cos(1.25 * v))) +
        7 * wave((u + v) / 5)
      );
    case "sarga":
      return 118 + x * 0.9 + 14 * wave((u + v) / 5) + 7 * noise;
    case "espiga":
      return tone + 22 * wave((v + 5 * abs(wave(u / 30))) / 5) + 7 * noise;
    case "denim":
      return 110 + x * 1.08 + 14 * wave((u + v) / 4) + 16 * noise + 6 * thread;
    case "ante":
      return 110 + x * 0.72 + 9 * noise + 4 * thread;
    case "terciopelo":
      return (
        83 + x * 0.85 + 30 * wave(u / 56 + wave(v / 145) * 0.16) + 8 * noise
      );
    case "nailon":
      return (
        137 + x * 1.2 + 19 * wave(u / 40 + wave(v / 96) * 0.25) + 4 * noise
      );
    case "satén":
      return (
        120 +
        x * 1.3 +
        54 * exp(-3 * (1 - cos(u * 0.12 + wave(v / 102)))) +
        8 * wave(u / 59)
      );
    case "cuero":
      return 103 + x * 1.35 + 31 * exp(-0.002 * (x - 26) ** 2) + 10 * noise;
    case "charol":
      return (
        80 +
        x * 1.65 +
        60 * exp(-0.006 * (x - 34) ** 2) +
        28 * exp(-4 * (1 - cos(u * 0.045 + wave(v / 130))))
      );
    case "metal pulido":
      return (
        99 +
        x * 1.45 +
        110 * exp(-10 * (1 - cos(0.09 * u + 0.025 * v))) +
        48 * exp(-0.006 * (x - 32) ** 2)
      );
    case "metal cepillado":
      return 154 + x * 0.77 + 28 * wave((u + v) / 55) + 11 * thread;
    case "acolchado": {
      const a = (u + v) / 38,
        b = (u - v) / 38;
      return (
        tone + 17 * wave(a) * wave(b) - 40 * (groove(a) + groove(b)) + 6 * noise
      );
    }
    default:
      throw new Error(material);
  }
}

for (const [source, variants] of finishes) {
  const image = sharp(path(source)).ensureAlpha();
  const {
    data,
    info: { width, height },
  } = await image.clone().raw().toBuffer({ resolveWithObject: true });
  const smooth = await image.blur(2).raw().toBuffer();
  const scale = 280 / Math.max(width, height);
  for (const [id, material] of variants) {
    const output = Buffer.from(data);
    let seed = id;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };
    const threads = Array.from({ length: width + height }, random);
    for (let i = 0; i < output.length; i += 4) {
      if (!data[i + 3]) continue;
      const x = (i / 4) % width,
        y = floor(i / 4 / width);
      const tone = data[i] * 0.76 + smooth[i] * 0.24;
      // Bend the weave around large folds. Preserve the existing alpha and
      // suppress the weave at high-contrast seams, buttons and zippers.
      const u = x * scale + (smooth[i] - 128) * 0.046 + 1.8 * wave(y / 150);
      const v = y * scale + (smooth[i] - 128) * 0.025 + 2.4 * wave(x / 130);
      const value = shade(
        material,
        u,
        v,
        tone,
        random(),
        threads[x] + threads[width + y],
      );
      const amount = Math.max(0.15, 1 - abs(data[i] - smooth[i]) / 80);
      const result = clamp(data[i] + (value - data[i]) * amount);
      output[i] = output[i + 1] = output[i + 2] = result;
    }
    await sharp(output, { raw: { width, height, channels: 4 } })
      .webp({ quality: 88 })
      .toFile(path(id));
  }
}
