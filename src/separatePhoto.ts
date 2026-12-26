import { decodedPixels, encodeGuidedMask, guidedPixels } from "./guidedCanvas";
import type { GuidedRequest, GuidedResponse } from "./guided.worker";
import { cutout, detectPhotoColors, hasTransparentBackground } from "./photo";
import type { PhotoColors } from "./photoColors";
import { chooseSeparatedMasks, separationMarks } from "./separationMasks";

export type PhotoDraft = { photo: string; name: string; colors?: PhotoColors };

function send(
  worker: Worker,
  message: GuidedRequest,
  signal: AbortSignal,
  transfer: Transferable[] = [],
) {
  return new Promise<GuidedResponse>((resolve, reject) => {
    function cleanUp() {
      clearTimeout(timeout);
      signal.removeEventListener("abort", fail);
      worker.onmessage = null;
      worker.onerror = null;
    }
    function fail() {
      cleanUp();
      reject(new Error("Cannot separate this photo"));
    }
    const timeout = setTimeout(fail, 60000);
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = fail;
    worker.onmessage = ({ data }: MessageEvent<GuidedResponse>) => {
      if (data.type === "processing") return;
      if (data.type === "error") {
        fail();
        return;
      }
      cleanUp();
      resolve(data);
    };
    worker.postMessage(message, transfer);
  });
}

async function decode(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function separatePhoto(
  source: HTMLCanvasElement,
  original: string,
  signal: AbortSignal,
): Promise<PhotoDraft[]> {
  const cutoutUrl = hasTransparentBackground(source)
    ? original
    : await cutout(source, signal);
  const subject = await decode(cutoutUrl);
  if (signal.aborted) throw new Error("Photo selection cancelled");
  if (subject.naturalHeight < subject.naturalWidth * 1.25)
    throw new Error("Expected a full-body portrait");
  const photo = decodedPixels(subject);
  const marks = separationMarks(photo);
  const pixels = guidedPixels(subject);
  const worker = new Worker(new URL("./guided.worker.ts", import.meta.url), {
    type: "module",
  });
  try {
    await send(
      worker,
      { type: "prepare", pixels, width: photo.width, height: photo.height },
      signal,
      [pixels.buffer],
    );
    const jacket = await send(
      worker,
      { type: "refine", marks: marks.jacket },
      signal,
    );
    const trousers = await send(
      worker,
      { type: "refine", marks: marks.trousers },
      signal,
    );
    const masks =
      jacket.type === "result" &&
      trousers.type === "result" &&
      chooseSeparatedMasks(photo, marks, jacket.masks, trousers.masks);
    if (!masks) throw new Error("No reliable pair of garment masks");
    return await Promise.all(
      (
        [
          ["Chaqueta", masks.jacket],
          ["Pantalón", masks.trousers],
        ] as const
      ).map(async ([name, mask]) => {
        const crop = encodeGuidedMask(subject, mask);
        const colors = detectPhotoColors(await decode(crop));
        return { name, photo: crop, colors };
      }),
    );
  } finally {
    worker.terminate();
  }
}
