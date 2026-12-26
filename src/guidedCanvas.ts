import { photoFit } from "./guidedMask";
import type { PhotoBox } from "./garmentEdges";
import { encodePhoto } from "./photo";

function canvas(width: number, height: number) {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  const ctx = node.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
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

export function maskedPhoto(
  image: HTMLImageElement | HTMLCanvasElement,
  mask: Uint8Array,
  maskWidth?: number,
  maskHeight?: number,
) {
  const width =
    image instanceof HTMLCanvasElement ? image.width : image.naturalWidth;
  const height =
    image instanceof HTMLCanvasElement ? image.height : image.naturalHeight;
  const columns = maskWidth ?? width;
  const rows = maskHeight ?? height;
  const alpha = canvas(columns, rows);
  const pixels = alpha.createImageData(columns, rows);
  let left = columns,
    top = rows,
    right = 0,
    bottom = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const index = y * columns + x;
      if (!mask[index]) continue;
      pixels.data[4 * index + 3] = 255;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (mask.length !== columns * rows || left === columns)
    throw new Error("Empty crop");
  alpha.putImageData(pixels, 0, 0);
  const x = Math.max(0, Math.floor((left * width) / columns) - 2);
  const y = Math.max(0, Math.floor((top * height) / rows) - 2);
  const ctx = canvas(
    Math.min(width, Math.ceil(((right + 1) * width) / columns) + 2) - x,
    Math.min(height, Math.ceil(((bottom + 1) * height) / rows) + 2) - y,
  );
  ctx.drawImage(image, -x, -y);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(alpha.canvas, -x, -y, width, height);
  return ctx.canvas;
}

export function encodeGuidedMask(image: HTMLImageElement, mask: Uint8Array) {
  return encodePhoto(maskedPhoto(image, mask));
}

export function photoWithOpacity(
  source: HTMLCanvasElement,
  { box, alpha }: { box: PhotoBox; alpha: Uint8ClampedArray },
) {
  const mask = canvas(box.width, box.height);
  const pixels = mask.createImageData(box.width, box.height);
  for (let index = 0; index < alpha.length; index++)
    pixels.data[index * 4 + 3] = alpha[index];
  mask.putImageData(pixels, 0, 0);

  const ctx = canvas(box.width, box.height);
  ctx.drawImage(source, -box.x, -box.y);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask.canvas, 0, 0);
  return ctx.canvas;
}
