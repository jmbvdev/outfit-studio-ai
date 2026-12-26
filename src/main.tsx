import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Shirt, Sparkles, Bookmark } from "lucide-react";
import { Planner, Saved } from "./Planner";
import "@fontsource-variable/dm-sans";
import "@fontsource/dm-serif-display/latin-400.css";
import { load, save, type Wardrobe } from "./storage";
import { Closet } from "./Closet";
import s from "./Studio.module.css";

function Studio({ initial }: { initial: Awaited<ReturnType<typeof load>> }) {
  const [record, setRecord] = useState(initial);
  const [page, setPage] = useState("Mi armario");
  const screens = [
    ["Mi armario", Shirt],
    ["Crear conjunto", Sparkles],
    ["Guardados", Bookmark],
  ] as const;
  async function update(data: Wardrobe) {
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
      <header>
        <div className={s.wrap}>
          <div className={s.logo}>
            <Shirt size={32} />
            Outfit Studio <small>AI</small>
          </div>
          <nav>
            {screens.map(([name, Icon]) => (
              <button
                key={name}
                onClick={() => setPage(name)}
                aria-current={page === name ? "page" : undefined}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className={s.wrap}>
        {page === "Mi armario" && <Closet data={record.data} update={update} />}
        {page === "Crear conjunto" && (
          <Planner data={record.data} update={update} navigate={setPage} />
        )}
        {page === "Guardados" && (
          <Saved data={record.data} update={update} navigate={setPage} />
        )}
      </main>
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
