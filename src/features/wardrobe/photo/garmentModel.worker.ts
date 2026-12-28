import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";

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

const models = {
  segment: { file: "garment-segformer-b0.onnx", side: 512, output: "logits" },
  classify: {
    file: "garment-tinyclip-vision-v3.onnx",
    side: 224,
    output: "scores",
  },
  fashion: { file: "fashion-vit-885fcfa4.onnx", side: 224, output: "logits" },
};

export type ModelRequest = {
  task: keyof typeof models;
  pixels: Float32Array<ArrayBuffer>;
  batch: number;
};
export type ModelResult = { data: Float32Array; dims: readonly number[] };

self.onmessage = async ({
  data: { task, pixels, batch },
}: MessageEvent<ModelRequest>) => {
  const { file, side, output } = models[task];
  try {
    const url = "/models/" + file;
    const options = { executionProviders: ["wasm"] };
    // The fashion filename contains the weights hash. Reuse a cached copy
    // if the browser still has it, including on slow connections.
    const session =
      task === "fashion"
        ? await InferenceSession.create(await fashionWeights(url), options)
        : await InferenceSession.create(url, options);
    let response: ModelResult;
    try {
      const result = await session.run({
        pixel_values: new Tensor("float32", pixels, [batch, 3, side, side]),
      });
      const { data, dims } = result[output];
      if (!(data instanceof Float32Array))
        throw new Error("Unexpected model output");
      response = { data: new Float32Array(data), dims };
    } finally {
      await session.release();
    }
    self.postMessage(response, { transfer: [response.data.buffer] });
  } catch {
    self.postMessage(null);
  }
};

async function fashionWeights(url: string) {
  const response = await fetch(url, { cache: "force-cache" });
  if (!response.ok) throw new Error("Fashion classifier unavailable");
  return new Uint8Array(await response.arrayBuffer());
}
