import { afterEach, expect, it, vi } from "vitest";
import { cameraError, requestCamera } from "./camera";

afterEach(() => vi.unstubAllGlobals());

function fakeCamera() {
  const stop = vi.fn();
  const stream = { getTracks: () => [{ stop }] };
  const getUserMedia = vi.fn(async () => stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  return { stop, stream, getUserMedia };
}

it.each(["environment", "user"] as const)(
  "opens the %s camera without audio and releases it on close",
  async (side) => {
    const { stop, stream, getUserMedia } = fakeCamera();
    const session = new AbortController();
    expect(await requestCamera(session.signal, side)).toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: expect.objectContaining({ facingMode: { ideal: side } }),
      audio: false,
    });
    expect(stop).not.toHaveBeenCalled();
    session.abort();
    expect(stop).toHaveBeenCalledTimes(1);
  },
);

it("releases a camera granted after the user left photo entry", async () => {
  const { stop } = fakeCamera();
  const session = new AbortController();
  const pending = requestCamera(session.signal, "environment");
  session.abort();
  expect(await pending).toBeUndefined();
  expect(stop).toHaveBeenCalledTimes(1);
});

it("distinguishes permission denial from a missing or busy camera", () => {
  expect(cameraError(new DOMException("", "NotAllowedError"))).toContain(
    "Permite",
  );
  expect(cameraError(new DOMException("", "NotFoundError"))).toContain(
    "No se encontró",
  );
  expect(cameraError(new DOMException("", "NotReadableError"))).toContain(
    "ocupada",
  );
});
