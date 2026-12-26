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

self.onmessage = async ({ data }: MessageEvent<Float32Array>) => {
  try {
    const session = await InferenceSession.create("/models/u2netp.onnx", {
      executionProviders: ["wasm"],
    });
    const result = await session.run({
      [session.inputNames[0]]: new Tensor("float32", data, [1, 3, 320, 320]),
    });
    const mask = result[session.outputNames[0]].data;
    if (!(mask instanceof Float32Array) || mask.length !== 320 * 320)
      throw new Error();
    self.postMessage(mask);
  } catch (error) {
    self.postMessage(String(error));
  }
};
