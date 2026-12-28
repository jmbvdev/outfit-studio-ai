import { afterEach, expect, it, vi } from "vitest";
import { createGarmentModel } from "./garmentModel";
import type { ModelRequest, ModelResult } from "./garmentModel.worker";

class TestWorker {
  static instances: TestWorker[] = [];
  onmessage: ((event: { data: ModelResult | null }) => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();

  constructor() {
    TestWorker.instances.push(this);
  }
}

function setup() {
  vi.stubGlobal("Worker", TestWorker);
  return createGarmentModel();
}

function request(task: ModelRequest["task"]): ModelRequest {
  return { task, pixels: new Float32Array(3), batch: 1 };
}

const output: ModelResult = { data: new Float32Array(1), dims: [1] };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  TestWorker.instances = [];
});

it("reuses the worker for sequential requests and disposes it at the end", async () => {
  const model = setup();
  const { signal } = new AbortController();
  const first = request("segment");
  const segment = model.run(first, signal);
  const worker = TestWorker.instances[0];
  expect(worker.postMessage).toHaveBeenCalledWith(first, [first.pixels.buffer]);
  worker.onmessage?.({ data: output });
  await expect(segment).resolves.toBe(output);

  const classification = model.run(request("classify"), signal);
  expect(TestWorker.instances).toHaveLength(1);
  worker.onmessage?.({ data: output });
  await expect(classification).resolves.toBe(output);
  model.dispose();
  expect(worker.terminate).toHaveBeenCalledOnce();
});

it("terminates a cancelled request and replaces its worker if needed", async () => {
  const model = setup();
  const controller = new AbortController();
  const refinement = model.run(request("fashion"), controller.signal);
  controller.abort();
  await expect(refinement).rejects.toThrow("Garment model unavailable");
  expect(TestWorker.instances[0].terminate).toHaveBeenCalledOnce();
  expect(TestWorker.instances[0].onmessage).toBeNull();

  const recovery = model.run(request("segment"), new AbortController().signal);
  expect(TestWorker.instances).toHaveLength(2);
  TestWorker.instances[1].onmessage?.({ data: output });
  await expect(recovery).resolves.toBe(output);
  model.dispose();
});

it("terminates a stalled request after the timeout", async () => {
  vi.useFakeTimers();
  const model = setup();
  const result = model.run(request("segment"), new AbortController().signal);
  const rejected = expect(result).rejects.toThrow("Garment model unavailable");
  await vi.advanceTimersByTimeAsync(45_000);
  await rejected;
  expect(TestWorker.instances[0].terminate).toHaveBeenCalledOnce();
});
