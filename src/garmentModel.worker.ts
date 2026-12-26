import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";

env.wasm.numThreads = 1;
env.wasm.wasmPaths = {
  mjs: new URL(
    "../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
    import.meta.url,
  ).href,
  wasm: new URL(
    "../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
    import.meta.url,
  ).href,
};

const models = {
  segment: { file: "garment-segformer-b0.onnx", side: 512, output: "logits" },
  classify: {
    file: "garment-tinyclip-vision-v2.onnx",
    side: 224,
    output: "scores",
  },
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
    const session = await InferenceSession.create("/models/" + file, {
      executionProviders: ["wasm"],
    });
    try {
      const result = await session.run({
        pixel_values: new Tensor("float32", pixels, [batch, 3, side, side]),
      });
      const { data, dims } = result[output];
      if (!(data instanceof Float32Array))
        throw new Error("Unexpected model output");
      const copy = new Float32Array(data);
      self.postMessage({ data: copy, dims }, { transfer: [copy.buffer] });
    } finally {
      await session.release();
    }
  } catch {
    self.postMessage(null);
  }
};
