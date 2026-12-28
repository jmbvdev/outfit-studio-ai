import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-400.css";
import { load, savingWardrobe } from "./data/storage";
import { watchUpdates } from "./app/updates";
import {
  readLanguage,
  translateEnglish,
  spanish,
} from "./shared/i18n/language";
import { App } from "./app/App";
import s from "./shared/ui/Studio.module.css";

const initialLanguage = readLanguage();
const initialText = initialLanguage === "en" ? translateEnglish : spanish;
document.documentElement.lang = initialLanguage;
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.PROD) watchUpdates(savingWardrobe);
root.render(
  <p role="status" className={s.busyStatus}>
    <span className={s.spinner} aria-hidden="true" />
    {initialText("Abriendo tu armario…")}
  </p>,
);
load()
  .then((initial) =>
    root.render(
      <StrictMode>
        <App initial={initial} initialLanguage={initialLanguage} />
      </StrictMode>,
    ),
  )
  .catch(() =>
    root.render(
      <main role="alert">
        {initialText(
          "No se pudo abrir el armario. Permite el almacenamiento local y vuelve a intentarlo.",
        )}{" "}
        <button onClick={() => location.reload()}>
          {initialText("Reintentar")}
        </button>
      </main>,
    ),
  );
