import { afterEach, expect, it, vi } from "vitest";
import { resumePage, updateTarget, watchUpdates } from "./updates";

const current = "a22addef-0102-4000-b123-123456789012";
const next = "dcabf209-f908-40ab-8941-123456789012";
const href = "https://example.test/?source=wardrobe#contenido";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps the origin and avoids invalid, unchanged and repeated targets", () => {
  const url = updateTarget(current, next, href)!;
  expect(url).toBe(
    `https://example.test/?source=wardrobe&release=${next}#contenido`,
  );
  expect(updateTarget(current, next, url)).toBeUndefined();
  for (const version of [current, undefined, "", "https://another.test"])
    expect(updateTarget(current, version, href)).toBeUndefined();
});

function tab() {
  vi.useFakeTimers();
  const state = {
    hidden: false,
    blocked: false,
    saving: false,
    version: current,
  };
  const document = Object.assign(new EventTarget(), {
    querySelector(selector: string) {
      if (selector.startsWith("meta")) return { content: state.version };
      if (selector === "main[data-screen]")
        return { dataset: { screen: "Crear" } };
      return state.blocked ? {} : null;
    },
  });
  Object.defineProperty(document, "hidden", { get: () => state.hidden });
  const window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const replace = vi.fn();
  const storage = new Map<string, string>();
  const fetch = vi.fn(
    async () =>
      new Response(next, { headers: { "Content-Type": "text/html" } }),
  );
  vi.stubGlobal("document", document);
  vi.stubGlobal("window", window);
  vi.stubGlobal("location", { href, replace });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("sessionStorage", {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal(
    "DOMParser",
    class {
      parseFromString(content: string) {
        return { querySelector: () => ({ content }) };
      }
    },
  );
  vi.stubGlobal("fetch", fetch);
  watchUpdates(() => state.saving);
  return { state, replace, fetch, window, document };
}

it("waits for dialogs and writes to finish, then restores the screen once", async () => {
  const { state, replace, fetch } = tab();
  state.blocked = true;
  await vi.advanceTimersByTimeAsync(300_000);
  state.blocked = false;
  state.saving = true;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(fetch).not.toHaveBeenCalled();
  state.saving = false;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(replace).toHaveBeenCalledTimes(1);
  state.version = next;
  expect(resumePage()).toBe("Crear");
  expect(resumePage()).toBeUndefined();
});

it("checks after a modal closes even without switching tabs", async () => {
  const { state, document, fetch, replace } = tab();
  state.blocked = true;
  document.dispatchEvent(new Event("keydown"));
  await vi.advanceTimersByTimeAsync(12_000);
  expect(fetch).not.toHaveBeenCalled();
  document.dispatchEvent(new Event("pointerdown"));
  state.blocked = false;
  await vi.advanceTimersByTimeAsync(9_000);
  expect(replace).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(replace).toHaveBeenCalledTimes(1);
});

it("ignores an invalid response and does not reload the same version", async () => {
  const { fetch, replace } = tab();
  fetch.mockResolvedValueOnce(new Response("offline", { status: 503 }));
  fetch.mockResolvedValueOnce(
    new Response(current, { headers: { "Content-Type": "text/html" } }),
  );
  await vi.advanceTimersByTimeAsync(600_000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(replace).not.toHaveBeenCalled();
});

it("does not leave the page when the tab store can't be written", async () => {
  const { replace } = tab();
  vi.stubGlobal("sessionStorage", {
    setItem() {
      throw new Error("blocked");
    },
  });
  await vi.advanceTimersByTimeAsync(300_000);
  expect(replace).not.toHaveBeenCalled();
});

it("rechecks activity after fetching and does not poll hidden tabs", async () => {
  const { state, fetch, document, replace } = tab();
  state.hidden = true;
  await vi.advanceTimersByTimeAsync(300_000);
  expect(fetch).not.toHaveBeenCalled();
  state.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  document.dispatchEvent(new Event("input"));
  await vi.advanceTimersByTimeAsync(9_000);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(replace).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(replace).toHaveBeenCalledTimes(1);
});

it("keeps working on network errors and retries on reconnect", async () => {
  const { fetch, window, replace } = tab();
  fetch.mockRejectedValueOnce(new Error("offline"));
  window.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(0);
  expect(replace).not.toHaveBeenCalled();
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  expect(replace).toHaveBeenCalledTimes(1);
});
