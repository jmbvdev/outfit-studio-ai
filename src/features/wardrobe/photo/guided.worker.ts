import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import { eligibleMasks, photoFit, type PhotoMark } from "./guidedMask";

env.wasm.numThreads = 1;
env.wasm.wasmPaths = {
  mjs: new URL(
    "../../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
    import.meta.url,
  ).href,
  wasm: new URL(
    "../../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
    import.meta.url,
  ).href,
};

export type GuidedRequest =
  | { type: "prepare"; pixels: Float32Array; width: number; height: number }
  | { type: "refine"; marks: PhotoMark[] };
export type GuidedResponse =
  | { type: "processing" }
  | { type: "ready" }
  | { type: "result"; masks: Uint8Array[] }
  | { type: "error" };
let decoder: InferenceSession | undefined;
let embedding: Tensor | undefined;
let width = 0;
let height = 0;

async function session(part: "encoder" | "decoder") {
  return InferenceSession.create("/models/mobile-sam-" + part + "-v1.onnx", {
    executionProviders: ["wasm"],
  });
}

self.onmessage = async ({ data }: MessageEvent<GuidedRequest>) => {
  try {
    if (data.type === "prepare") {
      const [encoder, maskDecoder] = await Promise.all([
        session("encoder"),
        session("decoder"),
      ]);
      decoder = maskDecoder;
      width = data.width;
      height = data.height;
      self.postMessage({ type: "processing" } satisfies GuidedResponse);
      const encoded = await encoder.run({
        image: new Tensor("float32", data.pixels, [1, 3, 1024, 1024]),
      });
      embedding = encoded.embedding as Tensor;
      await encoder.release();
      self.postMessage({ type: "ready" } satisfies GuidedResponse);
      return;
    }
    if (!decoder || !embedding) throw new Error("Photo is not ready");
    const { marks } = data;
    const fit = photoFit(width, height);
    const points = new Float32Array([
      ...marks.flatMap(({ x, y, keep }) => [
        x * fit.width,
        y * fit.height,
        Number(keep),
      ]),
      0,
      0,
      -1,
    ]);
    const result = await decoder.run({
      embedding,
      points: new Tensor("float32", points, [1, marks.length + 1, 3]),
    });
    if (!(result.masks.data instanceof Float32Array))
      throw new Error("Unexpected mask type");
    const masks = eligibleMasks(result.masks.data, width, height, marks).map(
      ({ pixels }) => pixels,
    );
    self.postMessage({ type: "result", masks } satisfies GuidedResponse, {
      transfer: masks.map((mask) => mask.buffer),
    });
  } catch {
    self.postMessage({ type: "error" } satisfies GuidedResponse);
  }
};
