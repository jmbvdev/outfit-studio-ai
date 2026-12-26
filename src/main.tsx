import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Shirt, Sparkle, Bookmark, Plus, Search } from "lucide-react";
import { Planner, Saved } from "./Planner";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400.css";
import { load, save, type Wardrobe } from "./storage";
import { Closet } from "./Closet";
import { Backup } from "./BackupDialog";
import { parseGarment } from "./garments";
import s from "./Studio.module.css";

const screens = [
  ["Armario", Shirt],
  ["Crear", Sparkle],
  ["Guardados", Bookmark],
] as const;
const examples = [
  "Camisa blanca",
  "Pantalón burdeos",
  "Mocasines negros",
  "Vaqueros azules",
  "Bolso negro",
  "Chaqueta camel",
  "Botines marrones",
  "Sandalias negras",
  "Zapatillas blancas",
].map(parseGarment);
function Studio({ initial }: { initial: Awaited<ReturnType<typeof load>> }) {
  const [record, setRecord] = useState(initial);
  const [page, setPage] = useState("Armario");
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState(false);
  const demo = record.revision === 0;
  const data = demo ? { garments: examples, outfits: [] } : record.data;
  function navigate(next: string) {
    setPage(next);
    window.scrollTo(0, 0);
    if (next === "Crear")
      requestAnimationFrame(() =>
        document.getElementById("request")?.focus({ preventScroll: true }),
      );
  }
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
      <header className={page === "Crear" ? s.creating : ""}>
        <div className={s.wrap}>
          <div className={s.logo}>
            vesti<span>.ai</span>
          </div>
          <nav>
            {screens.map(([name, Icon]) => (
              <button
                key={name}
                onClick={() => navigate(name)}
                aria-current={page === name ? "page" : undefined}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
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
        </div>
      </header>
      <main className={s.wrap}>
        {page === "Guardados" ? (
          <Saved data={data} update={update} navigate={navigate} />
        ) : (
          <div className={s.workspace} data-page={page}>
            <Closet
              data={data}
              update={update}
              demo={demo}
              adding={adding}
              setAdding={setAdding}
              search={search}
            />
            <Planner
              key={record.revision}
              data={data}
              update={update}
              navigate={navigate}
              demo={demo}
            />
          </div>
        )}
      </main>
      <footer className={s.notice}>
        {" "}
        <Backup
          data={data}
          update={async (next) => {
            if (!(await update(next))) return false;
            setSearch(false);
            setAdding(false);
            navigate("Armario");
            return true;
          }}
        />
      </footer>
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
