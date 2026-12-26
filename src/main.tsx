import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Shirt } from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource/dm-serif-display/latin-400.css";
import { load, save, type Wardrobe } from "./storage";
import { Closet } from "./Closet";
import s from "./Studio.module.css";

function Studio({ initial }: { initial: Awaited<ReturnType<typeof load>> }) {
  const [record, setRecord] = useState(initial);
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
            <button aria-current="page">
              <Shirt />
              Mi armario
            </button>
          </nav>
        </div>
      </header>
      <main className={s.wrap}>
        <Closet data={record.data} update={update} />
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
