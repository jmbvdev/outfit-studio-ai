const interval = 5 * 60_000;
const quietTime = 10_000;
const resumeKey = "vesti.update";

function release(doc: Document) {
  return doc.querySelector<HTMLMetaElement>('meta[name="vesti-release"]')
    ?.content;
}

export function resumePage() {
  try {
    const saved = sessionStorage.getItem(resumeKey);
    if (!saved) return;
    sessionStorage.removeItem(resumeKey);
    const { version, page } = JSON.parse(saved);
    if (
      version === release(document) &&
      (page === "Crear" || page === "Guardados")
    )
      return page as string;
  } catch {
    // A blocked tab store shouldn't prevent opening the wardrobe.
  }
}

export async function publishedRelease() {
  const response = await fetch("/index.html", {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("text/html")
  )
    return;
  const html = await response.text();
  return release(new DOMParser().parseFromString(html, "text/html"));
}

export function updateTarget(
  current: string,
  next: string | undefined,
  href: string,
) {
  if (
    !next ||
    next === current ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(next)
  )
    return;
  const url = new URL(href);
  // Don't loop if an intermediary still serves old HTML after navigation.
  if (url.searchParams.get("release") === next) return;
  url.searchParams.set("release", next);
  return url.href;
}

// One watcher per document. Recheck all guards after the network round trip:
// a form may have opened or a write may have started while waiting.
export function watchUpdates(saving: () => boolean) {
  const current = release(document);
  if (!current) return;
  let lastAction = 0;
  let lastCheck = 0;
  let checking = false;
  let timer: number;
  const idle = () =>
    !document.hidden &&
    navigator.onLine &&
    !saving() &&
    Date.now() - lastAction >= quietTime &&
    document.querySelector("main[data-screen]") &&
    !document.querySelector(
      'dialog[open], [data-update-blocked], input:focus, textarea:focus, select:focus, [aria-busy="true"]',
    );

  function schedule(delay: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(check, delay);
  }
  async function check() {
    if (!current || checking || document.hidden || !navigator.onLine) return;
    if (!idle()) return schedule(quietTime);
    checking = true;
    try {
      const next = await publishedRelease();
      const target = updateTarget(current, next, location.href);
      if (target) {
        if (!idle()) return schedule(quietTime);
        const page =
          document.querySelector<HTMLElement>("main[data-screen]")?.dataset
            .screen;
        sessionStorage.setItem(
          resumeKey,
          JSON.stringify({ version: next, page }),
        );
        location.replace(target);
        return;
      }
      lastCheck = Date.now();
    } catch {
      // Offline, incomplete deploy or blocked storage: stay on the working page.
    } finally {
      checking = false;
    }
    schedule(interval);
  }
  function resume() {
    if (Date.now() - lastCheck > 30_000) void check();
  }
  function touched(event: Event) {
    lastAction = Date.now();
    // A modal can unmount before its native close event reaches document.
    // Schedule from the interaction instead, then wait until the dialog and
    // any writes it started are both finished.
    if (
      event.type !== "wheel" &&
      lastAction - lastCheck > 30_000 &&
      document.querySelector("dialog[open]")
    )
      schedule(quietTime);
  }
  for (const event of ["pointerdown", "keydown", "input", "wheel"])
    document.addEventListener(event, touched, { capture: true, passive: true });
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("focus", resume);
  window.addEventListener("online", check);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) resume();
  });
  schedule(interval);
}
