import { colorsFromPhotoPixels } from "./photoColors";

function canvas(width: number, height: number) {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  const ctx = node.getContext("2d");
  if (!ctx) throw new Error("Missing canvas");
  return ctx;
}

export function detectPhotoColors(image: HTMLImageElement | null) {
  if (!image?.naturalWidth || !image.naturalHeight) return;
  const scale = Math.min(
    1,
    96 / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  try {
    const ctx = canvas(width, height);
    ctx.drawImage(image, 0, 0, width, height);
    return colorsFromPhotoPixels(ctx.getImageData(0, 0, width, height).data);
  } catch {
    return undefined;
  }
}

export function hasTransparentBackground(source: HTMLCanvasElement) {
  const size = 32;
  const ctx = canvas(size, size);
  ctx.drawImage(source, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const last = size * size - 1;
  const corners = [0, size - 1, last - size + 1, last];
  if (corners.filter((index) => data[index * 4 + 3] <= 32).length < 3)
    return false;
  let clear = 0;
  for (let offset = 3; offset < data.length; offset += 4) {
    if (data[offset] <= 32) clear++;
  }
  return clear >= (size * size) / 20;
}

export async function thumbnail(file: File) {
  if (
    file.size > 20 * 1024 * 1024 ||
    !/^image\/(png|jpeg|webp)$/i.test(file.type)
  )
    throw new Error("Unsupported photo");
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 960 / Math.max(image.width, image.height));
    const ctx = canvas(
      Math.max(1, Math.round(image.width * scale)),
      Math.max(1, Math.round(image.height * scale)),
    );
    ctx.drawImage(image, 0, 0, ctx.canvas.width, ctx.canvas.height);
    return ctx.canvas;
  } finally {
    image.close();
  }
}

export function encodePhoto(source: HTMLCanvasElement) {
  const url = source.toDataURL("image/webp", 0.86);
  if (!url.startsWith("data:image/webp;") && !url.startsWith("data:image/png;"))
    throw new Error();
  return url;
}

export type CropEdges = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};
export function cropPhoto(source: HTMLImageElement, crop: CropEdges) {
  const x = Math.floor((source.naturalWidth * crop.left) / 100);
  const y = Math.floor((source.naturalHeight * crop.top) / 100);
  const right = Math.ceil(source.naturalWidth * (1 - crop.right / 100));
  const bottom = Math.ceil(source.naturalHeight * (1 - crop.bottom / 100));
  const width = Math.max(1, right - x);
  const height = Math.max(1, bottom - y);
  const ctx = canvas(width, height);
  ctx.drawImage(source, x, y, width, height, 0, 0, width, height);
  return encodePhoto(ctx.canvas);
}
function segments(input: Float32Array, signal: AbortSignal) {
  const worker = new Worker(new URL("./cutout.worker.ts", import.meta.url), {
    type: "module",
  });
  return new Promise<Float32Array>((resolve, reject) => {
    const fail = () => {
      cleanUp();
      reject(new Error("Cutout unavailable"));
    };
    const timeout = setTimeout(fail, 60000);
    function cleanUp() {
      clearTimeout(timeout);
      signal.removeEventListener("abort", fail);
      worker.terminate();
    }
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (typeof data === "string") {
        fail();
        return;
      }
      cleanUp();
      resolve(data);
    };
    if (signal.aborted) fail();
    else worker.postMessage(input, [input.buffer]);
  });
}

export async function cutout(source: HTMLCanvasElement, signal: AbortSignal) {
  const small = canvas(320, 320);
  small.fillStyle = "white";
  small.fillRect(0, 0, 320, 320);
  small.drawImage(source, 0, 0, 320, 320);
  const pixels = small.getImageData(0, 0, 320, 320);
  const count = 320 * 320;
  const input = new Float32Array(count * 3);
  const mean = [0.485, 0.456, 0.406],
    std = [0.229, 0.224, 0.225];
  let peak = 1;
  for (let i = 0; i < count; i++)
    peak = Math.max(
      peak,
      pixels.data[4 * i],
      pixels.data[4 * i + 1],
      pixels.data[4 * i + 2],
    );
  for (let i = 0; i < count; i++)
    for (let c = 0; c < 3; c++)
      input[c * count + i] = (pixels.data[4 * i + c] / peak - mean[c]) / std[c];
  const mask = await segments(input, signal);
  let min = 1,
    max = 0;
  for (const value of mask) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  if (!(max - min > 0.1)) throw new Error("Uncertain mask");
  let left = 320,
    top = 320,
    right = 0,
    bottom = 0;
  for (let i = 0; i < count; i++) {
    const a = (mask[i] - min) / (max - min);
    pixels.data[i * 4 + 3] = (255 * (a - 0.04)) / 0.92;
    if (a > 0.15) {
      const x = i % 320,
        y = Math.floor(i / 320);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right - left < 10 || bottom - top < 10) throw new Error("Empty mask");
  small.putImageData(pixels, 0, 0);
  const sx = source.width / 320,
    sy = source.height / 320;
  const ctx = canvas(
    Math.ceil((right - left + 7) * sx),
    Math.ceil((bottom - top + 7) * sy),
  );
  ctx.translate((3 - left) * sx, (3 - top) * sy);
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(small.canvas, 0, 0, source.width, source.height);
  return encodePhoto(ctx.canvas);
}
