import {
  normalizePreferences,
  readPreferences,
  storePreferences,
  type Gender,
} from "./preferences";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Shirt, Sparkle, Bookmark, Plus, Search } from "lucide-react";
import { Planner, Saved } from "./Planner";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400.css";
import {
  changeLearning,
  load,
  save,
  savingWardrobe,
  type Wardrobe,
} from "./storage";
import { resumePage, watchUpdates } from "./updates";
import { learn, type Feedback } from "./learning";
import { LearningSettings } from "./LearningSettings";
import { Closet } from "./Closet";
import type { GarmentMerge } from "./duplicates";
import { Backup } from "./BackupDialog";
import {
  sampleActive,
  readDraft,
  writeDraft,
  newDraft,
  type Draft,
} from "./draft";
import { sampleGarments } from "./sampleWardrobe";
import { Welcome } from "./Welcome";
import s from "./Studio.module.css";

const screens = [
  ["Armario", Shirt],
  ["Crear", Sparkle],
  ["Guardados", Bookmark],
] as const;
const restoredPage = resumePage();
function Studio({ initial }: { initial: Awaited<ReturnType<typeof load>> }) {
  const [preferences, setPreferences] = useState(readPreferences);
  function prefer(values: Gender[]) {
    const next = normalizePreferences(values);
    setPreferences(next);
    if (!storePreferences(next))
      window.alert(
        "No se pudieron guardar las preferencias en este navegador.",
      );
  }
  const [record, setRecord] = useState(initial);
  const [learningWarning, setLearningWarning] = useState(false);
  const [page, setPage] = useState(
    initial.data.garments.length || initial.data.outfits.length
      ? (restoredPage ?? "Armario")
      : "Armario",
  );
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const searchOpen = page === "Armario" && (search || Boolean(query));
  const [preview, setPreview] = useState(sampleActive);
  const demo =
    preview && !record.data.garments.length && !record.data.outfits.length;
  const [draft, setDraft] = useState(() => readDraft(demo));
  const [draftWarning, setDraftWarning] = useState(false);
  function changeDraft(next: Draft, sample = demo) {
    setDraft(next);
    setDraftWarning(!writeDraft(next, sample));
  }
  const welcoming =
    !demo && !record.data.garments.length && !record.data.outfits.length;
  const data = demo ? { garments: sampleGarments, outfits: [] } : record.data;
  function enterDemo() {
    setAdding(false);
    setPreview(true);
    changeDraft(newDraft(true), true);
    navigate("Armario", "sample-title");
  }
  function leaveDemo(add = false) {
    setPreview(false);
    setAdding(add);
    changeDraft(readDraft(false), false);
    navigate("Armario", add ? undefined : "welcome-title");
  }
  function navigate(next: string, heading?: string) {
    setPage(next);
    window.scrollTo(0, 0);
    const target =
      heading ??
      (next === "Crear"
        ? "request"
        : next === "Guardados"
          ? "saved-title"
          : demo
            ? "sample-title"
            : welcoming
              ? "welcome-title"
              : "wardrobe-title");
    requestAnimationFrame(() =>
      document.getElementById(target)?.focus({ preventScroll: true }),
    );
  }
  function addGarments() {
    if (demo) {
      leaveDemo(true);
      return;
    }
    navigate("Armario");
    setAdding(true);
  }
  async function storeSwap(feedback: Feedback) {
    if (demo || !record.learning.enabled) return;
    try {
      const learning = await changeLearning((current) =>
        learn(current, feedback),
      );
      setRecord((current) => ({ ...current, learning }));
      setLearningWarning(false);
    } catch {
      setLearningWarning(true);
    }
  }
  async function configureLearning(
    setting: { enabled: boolean } | { reset: true },
  ) {
    const learning = await changeLearning((current) =>
      "reset" in setting
        ? { ...current, history: [] }
        : { ...current, enabled: setting.enabled },
    );
    setRecord((current) => ({ ...current, learning }));
    setLearningWarning(false);
  }
  async function update(data: Wardrobe, feedback?: Feedback) {
    if (demo) return false;
    try {
      const saved = await save(record.revision, data, feedback);
      setRecord(saved.record);
      return true;
    } catch (error) {
      window.alert(
        error instanceof DOMException
          ? "No se pudo guardar. Comprueba el espacio disponible."
          : String(error),
      );
      return false;
    }
  }

  async function resolvePair(next: Wardrobe, merge?: GarmentMerge) {
    const { previousLearning, record: saved } = await save(
      record.revision,
      next,
      merge,
    );
    setRecord(saved);
    const changed =
      merge && draft.chosen?.some((item) => item.id === merge.removeId);
    if (changed && draft.chosen) {
      const chosen = draft.chosen.map((item) =>
        item.id === merge.removeId ? { ...item, id: merge.keep.id } : item,
      );
      changeDraft({
        ...draft,
        chosen: [...new Map(chosen.map((item) => [item.id, item])).values()],
      });
    }
    // Keep the snapshot only while the result dialog offers Undo.
    return async () => {
      const restored = await save(
        saved.revision,
        record.data,
        merge
          ? { restore: previousLearning, expected: saved.learning }
          : undefined,
      );
      setRecord(restored.record);
      if (changed) changeDraft(draft);
    };
  }

  return (
    <>
      <a className={s.skipLink} href="#contenido">
        Saltar al contenido
      </a>
      <header className={page === "Crear" ? s.creating : ""}>
        <div className={s.wrap}>
          <button
            className={s.logo}
            type="button"
            aria-label="vesti.ai, ir al armario"
            onClick={() => (demo ? leaveDemo() : navigate("Armario"))}
          >
            vesti<span>.ai</span>
          </button>
          {!welcoming && (
            <nav
              aria-label={demo ? "Armario de ejemplo" : "Navegación principal"}
            >
              {screens
                .filter(([name]) => !demo || name !== "Guardados")
                .map(([name, Icon]) => (
                  <button
                    key={name}
                    onClick={() => navigate(name)}
                    aria-current={page === name ? "page" : undefined}
                  >
                    <Icon />
                    {demo && name === "Armario" ? "Ejemplo" : name}
                  </button>
                ))}
            </nav>
          )}
          {!welcoming && !demo && (
            <div className={s.actions}>
              <button
                className={s.mobile}
                aria-label={
                  searchOpen
                    ? "Ocultar búsqueda del armario"
                    : "Mostrar búsqueda del armario"
                }
                aria-controls="wardrobe-search"
                aria-expanded={searchOpen}
                onClick={() => {
                  const show = !searchOpen;
                  setSearch(show);
                  if (!show) setQuery("");
                  navigate(
                    "Armario",
                    show ? "wardrobe-search" : "wardrobe-title",
                  );
                }}
              >
                <Search />
              </button>
              <button
                aria-label="Añadir prendas"
                className={s.add}
                onClick={addGarments}
              >
                <Plus />
                <span>Añadir prendas</span>
              </button>
            </div>
          )}
        </div>
      </header>
      <main
        className={s.wrap}
        id="contenido"
        tabIndex={-1}
        data-screen={page}
        data-update-blocked={draftWarning || adding || undefined}
      >
        {demo && (
          <div className={s.demoBar}>
            <p>Estás probando con prendas de ejemplo.</p>
            <button type="button" onClick={() => leaveDemo()}>
              Salir del ejemplo
            </button>
          </div>
        )}
        {page === "Guardados" && !welcoming ? (
          <Saved data={data} update={update} navigate={navigate} />
        ) : (
          <div className={welcoming ? undefined : s.workspace} data-page={page}>
            <Closet
              resolvePair={resolvePair}
              key={demo ? "sample" : "personal"}
              welcome={
                welcoming ? (
                  <Welcome add={() => setAdding(true)} explore={enterDemo} />
                ) : undefined
              }
              preferences={preferences}
              prefer={prefer}
              learningSettings={
                <LearningSettings
                  learning={record.learning}
                  configure={configureLearning}
                />
              }
              data={data}
              update={update}
              demo={demo}
              adding={adding}
              setAdding={setAdding}
              search={search}
              query={query}
              setQuery={setQuery}
            />
            {!welcoming && (
              <Planner
                preferences={preferences}
                key={record.revision + "-" + demo}
                draft={draft}
                setDraft={changeDraft}
                draftWarning={draftWarning}
                learning={demo ? undefined : record.learning}
                learningWarning={!demo && learningWarning}
                storeSwap={storeSwap}
                startWardrobe={addGarments}
                data={data}
                update={update}
                navigate={navigate}
                demo={demo}
              />
            )}
          </div>
        )}
      </main>
      {!demo && (
        <footer className={s.notice}>
          {" "}
          <Backup
            data={data}
            update={async (next) => {
              if (!(await update(next))) return false;
              changeDraft(newDraft(), false);
              setSearch(false);
              setQuery("");
              setAdding(false);
              navigate("Armario");
              return true;
            }}
          />
        </footer>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.PROD) watchUpdates(savingWardrobe);
root.render(
  <p role="status" className={s.busyStatus}>
    <span className={s.spinner} aria-hidden="true" />
    Abriendo tu armario…
  </p>,
);
load()
  .then((initial) =>
    root.render(
      <StrictMode>
        <Studio initial={initial} />
      </StrictMode>,
    ),
  )
  .catch(() =>
    root.render(
      <main role="alert">
        No se pudo abrir el armario. Permite el almacenamiento local y vuelve a
        intentarlo.{" "}
        <button onClick={() => location.reload()}>Reintentar</button>
      </main>,
    ),
  );
