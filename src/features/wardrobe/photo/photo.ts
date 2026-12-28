import { colorsFromPhotoPixels, type PhotoColors } from "./photoColors";
import type { Kind } from "../../../domain/garments";

export type PhotoDraft = {
  photo: string;
  partial?: boolean;
  name: string;
  colors?: PhotoColors;
  suggestedDetails?: string[];
  signature?: number[];
  candidates?: Kind[];
  texture?: string;
};
export type PhotoIntake = { original: string; garments: PhotoDraft[] };

function canvas(width: number, height: number) {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  const ctx = node.getContext("2d");
  if (!ctx) throw new Error("Missing canvas");
  return ctx;
}

export function samplePhoto(
  image: HTMLImageElement | HTMLCanvasElement | null,
  maxSide = 96,
) {
  if (!image) return;
  const sourceWidth =
    image instanceof HTMLCanvasElement ? image.width : image.naturalWidth;
  const sourceHeight =
    image instanceof HTMLCanvasElement ? image.height : image.naturalHeight;
  if (!sourceWidth || !sourceHeight) return;
  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  try {
    const ctx = canvas(width, height);
    ctx.drawImage(image, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height);
  } catch {
    return undefined;
  }
}

export function detectPhotoColors(
  image: HTMLImageElement | HTMLCanvasElement | null,
) {
  const sample = samplePhoto(image);
  return sample ? colorsFromPhotoPixels(sample.data) : undefined;
}

export function cameraFrame(video: HTMLVideoElement) {
  if (!video.videoWidth || !video.videoHeight) throw new Error("Missing frame");
  return resizePhoto(video, video.videoWidth, video.videoHeight);
}

function resizePhoto(
  image: ImageBitmap | HTMLVideoElement,
  width: number,
  height: number,
) {
  const scale = Math.min(1, 960 / Math.max(width, height));
  const ctx = canvas(
    Math.max(1, Math.round(width * scale)),
    Math.max(1, Math.round(height * scale)),
  );
  ctx.drawImage(image, 0, 0, ctx.canvas.width, ctx.canvas.height);
  return ctx.canvas;
}

export async function thumbnail(file: File) {
  if (
    file.size > 20 * 1024 * 1024 ||
    !/^image\/(png|jpeg|webp)$/i.test(file.type)
  )
    throw new Error("Unsupported photo");
  const image = await createImageBitmap(file);
  try {
    return resizePhoto(image, image.width, image.height);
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
  if (
    !x &&
    !y &&
    width === source.naturalWidth &&
    height === source.naturalHeight &&
    source.src.startsWith("data:image/")
  )
    return source.src;
  const ctx = canvas(width, height);
  ctx.drawImage(source, x, y, width, height, 0, 0, width, height);
  return encodePhoto(ctx.canvas);
}
