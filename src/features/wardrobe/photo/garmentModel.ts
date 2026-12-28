import type { ModelRequest, ModelResult } from "./garmentModel.worker";

// Each photo runs one model request at a time.
export function createGarmentModel() {
  let worker: Worker | undefined;

  function dispose() {
    worker?.terminate();
    worker = undefined;
  }

  async function run(request: ModelRequest, signal: AbortSignal) {
    signal.throwIfAborted();
    const active = (worker ??= new Worker(
      new URL("./garmentModel.worker.ts", import.meta.url),
      { type: "module" },
    ));

    return new Promise<ModelResult>((resolve, reject) => {
      function finish(output?: ModelResult) {
        clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
        active.onmessage = null;
        active.onerror = null;
        active.onmessageerror = null;
        if (output) {
          resolve(output);
        } else {
          dispose();
          reject(new Error("Garment model unavailable"));
        }
      }

      function cancel() {
        finish();
      }

      const timeout = setTimeout(cancel, 45_000);
      signal.addEventListener("abort", cancel, { once: true });
      active.onmessage = ({ data }: MessageEvent<ModelResult | null>) =>
        finish(data ?? undefined);
      active.onerror = cancel;
      active.onmessageerror = cancel;
      try {
        active.postMessage(request, [request.pixels.buffer]);
      } catch {
        cancel();
      }
    });
  }

  return { run, dispose };
}
