import { photoFit } from "./guidedMask";
import { encodePhoto } from "./photo";

function canvas(width: number, height: number) {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  const ctx = node.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
}

export function decodedPixels(image: HTMLImageElement) {
  const ctx = canvas(image.naturalWidth, image.naturalHeight);
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
}

export function guidedPixels(image: HTMLImageElement) {
  const size = 1024;
  const fit = photoFit(image.naturalWidth, image.naturalHeight);
  const ctx = canvas(fit.width, fit.height);
  ctx.drawImage(image, 0, 0, fit.width, fit.height);
  const pixels = ctx.getImageData(0, 0, fit.width, fit.height).data;
  const input = new Float32Array(3 * size * size);
  const means = [123.675, 116.28, 103.53];
  const std = [58.395, 57.12, 57.375];
  for (let channel = 0; channel < 3; channel++) {
    for (let y = 0; y < fit.height; y++) {
      for (let x = 0; x < fit.width; x++) {
        const color = pixels[(y * fit.width + x) * 4 + channel];
        input[(channel * size + y) * size + x] =
          (color - means[channel]) / std[channel];
      }
    }
  }
  return input;
}

export function encodeGuidedMask(image: HTMLImageElement, mask: Uint8Array) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const alpha = canvas(width, height);
  const pixels = alpha.createImageData(width, height);
  let left = width,
    top = height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (!mask[index]) continue;
      pixels.data[4 * index + 3] = 255;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right <= left || bottom <= top) throw new Error("Empty crop");
  alpha.putImageData(pixels, 0, 0);
  const x = Math.max(0, left - 2);
  const y = Math.max(0, top - 2);
  const ctx = canvas(
    Math.min(width, right + 3) - x,
    Math.min(height, bottom + 3) - y,
  );
  ctx.drawImage(image, -x, -y);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(alpha.canvas, -x, -y);
  return encodePhoto(ctx.canvas);
}
