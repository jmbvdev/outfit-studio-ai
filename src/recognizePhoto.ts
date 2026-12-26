import { garmentRegions, type GarmentRegion } from "./garmentRegions";
import { assignFlatParts, flatPhotoParts } from "./flatPhoto";
import { garmentContext } from "./garmentContext";
import { fabricSample } from "./fabricSample";
import {
  recoverFabric,
  regionBox,
  regionOpacity,
  type PhotoBox,
} from "./garmentEdges";
import { fashionVote } from "./fashionClassifier";
import { maskedPhoto, photoWithOpacity } from "./guidedCanvas";
import { encodePhoto, samplePhoto, type PhotoDraft } from "./photo";
import { colorsFromPhotoPixels, sceneWhitePoint } from "./photoColors";
import {
  fineVerticalStripes,
  openNeckline,
  photoDetailSuggestions,
  shortSleeveShape,
  taperedLegs,
} from "./photoDetails";
import { textureHint, visualSignature } from "./visualMatch";
import { colors, kinds, type Kind } from "./garments";
import type { ModelRequest, ModelResult } from "./garmentModel.worker";

import {
  classifyCrop,
  likelyKinds,
  scoreCount,
  shouldClassify,
} from "./garmentClassification";

function runModel(request: ModelRequest, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<ModelResult>((resolve, reject) => {
    const worker = new Worker(
      new URL("./garmentModel.worker.ts", import.meta.url),
      {
        type: "module",
      },
    );
    const finish = (output?: ModelResult) => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      worker.terminate();
      if (output) resolve(output);
      else reject(new Error("Garment model unavailable"));
    };
    const cancel = () => finish();
    const timeout = setTimeout(cancel, 45_000);
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = ({ data }: MessageEvent<ModelResult | null>) =>
      finish(data ?? undefined);
    worker.onerror = cancel;
    worker.onmessageerror = cancel;
    try {
      worker.postMessage(request, [request.pixels.buffer]);
    } catch {
      cancel();
    }
  });
}

function modelPixels(source: HTMLCanvasElement, task: ModelRequest["task"]) {
  const classify = task !== "segment";
  const fashion = task === "fashion";
  const side = classify ? 224 : 512;
  const mean = classify
    ? [0.48145466, 0.4578275, 0.40821073]
    : [0.485, 0.456, 0.406];
  const std = classify
    ? [0.26862954, 0.26130258, 0.27577711]
    : [0.229, 0.224, 0.225];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = fashion ? "#FFFFFF" : "#F2F2F2";
  ctx.fillRect(0, 0, side, side);
  const factor =
    (fashion ? 214 : side * 0.89) / Math.max(source.width, source.height);
  const width = classify ? source.width * factor : side;
  const height = classify ? source.height * factor : side;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, (side - width) / 2, (side - height) / 2, width, height);
  const pixels = ctx.getImageData(0, 0, side, side).data;
  const size = side * side;
  const data = new Float32Array(size * 3);
  for (let channel = 0; channel < 3; channel++) {
    for (let i = 0; i < size; i++) {
      const value = pixels[i * 4 + channel];
      data[channel * size + i] = fashion
        ? value / 127.5 - 1
        : (value / 255 - mean[channel]) / std[channel];
    }
  }
  return data;
}

function cropRegion(
  source: HTMLCanvasElement,
  region: GarmentRegion,
  width: number,
  height: number,
) {
  const mask = new Uint8Array(width * height);
  for (const index of region.classificationPixels ?? region.pixels)
    mask[index] = 1;
  return maskedPhoto(source, mask, width, height);
}

async function refineTop(
  source: HTMLCanvasElement,
  box: PhotoBox,
  signal: AbortSignal,
  onRefine?: (skip: () => void) => void,
) {
  const refinement = new AbortController();
  const skip = () => refinement.abort();
  signal.addEventListener("abort", skip, { once: true });
  try {
    const view = document.createElement("canvas");
    view.width = box.width;
    view.height = box.height;
    const ctx = view.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(source, -box.x, -box.y);
    onRefine?.(skip);
    const result = await runModel(
      {
        task: "fashion",
        batch: 1,
        pixels: modelPixels(view, "fashion"),
      },
      refinement.signal,
    );
    return fashionVote(result.data);
  } catch {
    // A skip, timeout or unsupported device keeps the original candidates.
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener("abort", skip);
  }
}

export async function recognizePhoto(
  source: HTMLCanvasElement,
  signal: AbortSignal,
  onRefine?: (skip: () => void) => void,
): Promise<PhotoDraft[]> {
  const segment = await runModel(
    {
      task: "segment",
      pixels: modelPixels(source, "segment"),
      batch: 1,
    },
    signal,
  );
  const [batch, classes, height, width] = segment.dims;
  if (
    batch !== 1 ||
    classes !== 18 ||
    !width ||
    !height ||
    segment.data.length !== classes * width * height
  )
    throw new Error("Invalid garment mask");

  const detected = garmentRegions(segment.data, width, height);
  const { longLayer } = detected;
  let regions = detected.regions;
  let mixedRegion: GarmentRegion | undefined;
  let overlappingTop: GarmentRegion | undefined;
  const upper = regions.find(({ kind }) => kind === "Parte de arriba");
  const dress = regions.find(({ kind }) => kind === "Vestido");
  // Check a possible fitted tee when the parser returns overlapping masks.
  const sharedTop =
    upper &&
    dress &&
    upper.bounds.left < dress.bounds.right &&
    upper.bounds.right > dress.bounds.left &&
    upper.bounds.top < dress.bounds.bottom &&
    upper.bounds.bottom > dress.bounds.top;
  if (detected.flatLay || sharedTop) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (context) {
      context.drawImage(source, 0, 0, width, height);
      const parts = flatPhotoParts(context.getImageData(0, 0, width, height));
      if (!detected.flatLay && parts?.length === 1 && sharedTop) {
        overlappingTop = { ...parts[0], labels: [], kind: "Prenda" };
        regions = [...regions, overlappingTop];
      } else if (detected.flatLay && parts?.length) {
        const mixed =
          parts.length === 1 &&
          detected.primaryRegions.some(
            ({ kind, pixels }) =>
              kind === "Parte de arriba" &&
              pixels.length >= parts[0].pixels.length * 0.08,
          ) &&
          detected.primaryRegions.some(
            ({ kind, pixels }) =>
              kind === "Pantalón" &&
              pixels.length >= parts[0].pixels.length * 0.08,
          );
        if (mixed) {
          mixedRegion = { ...parts[0], labels: [], kind: "Prenda" };
          regions = [mixedRegion];
        } else {
          regions = assignFlatParts(
            parts,
            detected.regions,
            width,
            height,
            source.width / source.height,
          );
        }
      }
    }
  }
  if (!regions.length && detected.partialTop) regions = [detected.partialTop];
  // A truncated silhouette is not evidence for a specific cut or sleeve length.
  const toClassify = regions.filter(
    (region) => region !== detected.partialTop && shouldClassify(region.kind),
  );
  const names = new Map<GarmentRegion, string | undefined>();
  const candidates = new Map<GarmentRegion, Kind[]>();
  const stripes = new Map<GarmentRegion, { blueOnWhite: boolean }>();
  let openCollar = false;
  if (toClassify.length) {
    const size = 3 * 224 * 224;
    const pixels = new Float32Array(toClassify.length * size);
    const aspects: number[] = [];
    toClassify.forEach((region, index) => {
      const crop = cropRegion(source, region, width, height);
      if (region.kind === "Parte de arriba") {
        const detail = samplePhoto(crop, 400);
        if (region === upper && detail) openCollar = openNeckline(detail);
        const pattern = detail && fineVerticalStripes(detail);
        if (pattern) stripes.set(region, pattern);
      }
      aspects.push(crop.width / crop.height);
      pixels.set(modelPixels(crop, "classify"), index * size);
    });
    const result = await runModel(
      { task: "classify", pixels, batch: toClassify.length },
      signal,
    ).catch(() => undefined);
    signal.throwIfAborted();
    if (result?.data.length === toClassify.length * scoreCount)
      toClassify.forEach((region, index) => {
        const scores = result.data.subarray(
          index * scoreCount,
          (index + 1) * scoreCount,
        );
        const name = classifyCrop(region.kind, scores, {
          aspect: aspects[index],
          pairedShoes: region.kind === "Zapatos" && region.labels.length === 2,
          strongShoePair: region.strongShoePair,
          pinstripes: stripes.has(region),
          longLayer,
          context: region.labels.length
            ? garmentContext(region, detected.labels, width, height)
            : undefined,
          mixed: region === mixedRegion,
          overlappingTop: region === overlappingTop,
        });
        names.set(region, name);
        if (name && !Object.hasOwn(kinds, name))
          candidates.set(region, likelyKinds(name, scores));
      });
  }
  if (overlappingTop) {
    regions = names.get(overlappingTop)
      ? regions.filter((region) => region !== upper && region !== dress)
      : regions.filter((region) => region !== overlappingTop);
  }
  const grid = { width, height, logits: segment.data };
  // JPEG resampling can turn an open shirt into a jacket or sweater vote.
  // Let the unmasked view resolve that specific conflict.
  const topName = upper && (names.get(upper) ?? upper.kind);
  const uncertain = topName === "Parte de arriba";
  if (
    upper &&
    !detected.flatLay &&
    regions.includes(upper) &&
    (uncertain ||
      (openCollar && (topName === "Chaqueta" || topName === "Jersey")))
  ) {
    const box = regionBox(upper, grid, source.width, source.height, 0.03);
    const vote = await refineTop(source, box, signal, onRefine);
    if (vote?.decisive && (uncertain || vote.kind === "Camisa"))
      names.set(upper, vote.kind);
    else if (vote && uncertain)
      candidates.set(upper, [vote.kind, ...(candidates.get(upper) ?? [])]);
  }
  const scene = samplePhoto(source, 192);
  const whitePoint = scene && sceneWhitePoint(scene.data);
  return regions.flatMap((region) => {
    let label = names.has(region) ? names.get(region) : region.kind;
    if (!label || (region === mixedRegion && !names.has(region))) return [];
    const opacity = region.labels.length
      ? regionOpacity(region, grid, source.width, source.height)
      : undefined;
    if (opacity && region === detected.partialTop) {
      const { x, y, width, height } = opacity.box;
      const pixels = source.getContext("2d")?.getImageData(x, y, width, height);
      if (pixels) recoverFabric(opacity.alpha, pixels);
    }
    const crop = opacity
      ? photoWithOpacity(source, opacity)
      : cropRegion(source, region, width, height);
    if (
      !region.labels.length &&
      label === "Abrigo" &&
      crop.width / crop.height > 0.72
    )
      label = "Chaqueta";
    const sample = samplePhoto(crop);
    const detectedColors =
      sample &&
      colorsFromPhotoPixels(sample.data, {
        whitePoint,
        footwear: region.kind === "Zapatos",
      });
    if (
      label === "Shorts vaqueros" &&
      detectedColors &&
      !["Azul", "Negro", "Blanco"].includes(colors[detectedColors.color][1])
    )
      label = "Shorts";
    if (
      detected.flatLay &&
      label === "Vestido" &&
      sample &&
      shortSleeveShape(sample)
    )
      label = "Camiseta";
    const kind = Object.hasOwn(kinds, label) ? (label as Kind) : "Otra";
    const signature = sample && visualSignature(sample);
    const pattern = stripes.get(region);
    const suggestedDetails = pattern
      ? ["rayas finas verticales"]
      : sample
        ? photoDetailSuggestions(sample, kind)
        : [];
    if (
      sample &&
      kind === "Pantalón" &&
      !detected.flatLay &&
      taperedLegs(sample)
    )
      suggestedDetails.push("slim fit");
    const texture = signature && textureHint(signature);
    if (
      texture &&
      !suggestedDetails.some((detail) => /rayas|cuadros/.test(detail))
    )
      suggestedDetails.push(texture);
    return [
      {
        name: label,
        partial: region === detected.partialTop,
        candidates: candidates.get(region),
        texture: fabricSample(crop),
        photo: encodePhoto(crop),
        colors:
          pattern?.blueOnWhite &&
          detectedColors &&
          ["Blanco", "Gris", "Azul"].includes(colors[detectedColors.color][1])
            ? { color: "Blanco", secondaryColor: "Azul" }
            : detectedColors,
        suggestedDetails,
        signature,
      },
    ];
  });
}
