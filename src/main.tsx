import { readPreferences, storePreferences, type Gender } from "./preferences";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Shirt, Sparkle, Bookmark, Plus, Search } from "lucide-react";
import { Planner, Saved } from "./Planner";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400.css";
import { load, save, type Wardrobe } from "./storage";
import { Closet } from "./Closet";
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
function Studio({ initial }: { initial: Awaited<ReturnType<typeof load>> }) {
  const [preferences, setPreferences] = useState(readPreferences);
  function prefer(next: Gender[]) {
    setPreferences(next);
    if (!storePreferences(next))
      window.alert(
        "No se pudieron guardar las preferencias en este navegador.",
      );
  }
  const [record, setRecord] = useState(initial);
  const [page, setPage] = useState("Armario");
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState(false);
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
    if (heading) {
      requestAnimationFrame(() =>
        document.getElementById(heading)?.focus({ preventScroll: true }),
      );
    } else if (next === "Crear")
      requestAnimationFrame(() =>
        document.getElementById("request")?.focus({ preventScroll: true }),
      );
  }
  async function update(data: Wardrobe) {
    if (demo) return false;
    try {
      setRecord(await save(record.revision, data));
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

  return (
    <>
      <header className={page === "Crear" ? s.creating : ""}>
        <div className={s.wrap}>
          <div className={s.logo}>
            vesti<span>.ai</span>
          </div>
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
                aria-label="Buscar"
                onClick={() => {
                  navigate("Armario");
                  setSearch(!search);
                }}
              >
                <Search />
              </button>
              <button
                aria-label="Añadir prendas"
                className={s.add}
                onClick={() => {
                  navigate("Armario");
                  setAdding(true);
                }}
              >
                <Plus />
                <span>Añadir prendas</span>
              </button>
            </div>
          )}
        </div>
      </header>
      <main className={s.wrap}>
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
              key={demo ? "sample" : "personal"}
              welcome={
                welcoming ? (
                  <Welcome add={() => setAdding(true)} explore={enterDemo} />
                ) : undefined
              }
              preferences={preferences}
              prefer={prefer}
              data={data}
              update={update}
              demo={demo}
              adding={adding}
              setAdding={setAdding}
              search={search}
            />
            {!welcoming && (
              <Planner
                preferences={preferences}
                key={record.revision + "-" + demo}
                draft={draft}
                setDraft={changeDraft}
                draftWarning={draftWarning}
                startWardrobe={() => leaveDemo(true)}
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
root.render(<p role="status">Abriendo tu armario…</p>);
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
