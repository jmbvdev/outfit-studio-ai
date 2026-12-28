import { useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy, Globe, Info, Mail } from "lucide-react";
import { useTranslator } from "../shared/i18n/language";
import { Modal } from "../shared/ui/Modal";
import s from "../shared/ui/Studio.module.css";

const email = "jmbv.dev@gmail.com";
const profiles = [
  {
    name: "Portfolio",
    handle: "jmbv.netlify.app",
    url: "https://jmbv.netlify.app/",
  },
  {
    name: "LinkedIn",
    path: "M5.2 3.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM3.7 8.5h3v12h-3v-12zm5 0h2.9v1.6h.04c.4-.76 1.38-1.92 3.4-1.92 3.64 0 4.32 2.4 4.32 5.52v6.8h-3v-6.02c0-1.44-.03-3.3-2.02-3.3-2.02 0-2.33 1.58-2.33 3.2v6.12h-3v-12z",
    handle: "jmbv-dev",
    url: "https://www.linkedin.com/in/jmbv-dev",
  },
  {
    name: "GitHub",
    path: "M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.68c-2.78.61-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.54 2.35 1.1 2.92.84.09-.65.35-1.1.63-1.35-2.22-.25-4.56-1.11-4.56-4.95 0-1.1.39-1.99 1.03-2.69-.1-.26-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.56 9.56 0 0 1 12 6.84c.85 0 1.7.11 2.5.34 1.9-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.39.1 2.65.64.7 1.03 1.59 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.32.68.93.68 1.88v2.7c0 .26.18.57.69.48A10 10 0 0 0 12 2z",
    handle: "jmbvdev",
    url: "https://github.com/jmbvdev",
  },
];

export function About() {
  const t = useTranslator();
  const [open, setOpen] = useState(false);
  const title = t("Sobre vesti.ai");

  return (
    <>
      <button
        type="button"
        className={s.aboutTrigger}
        aria-label={title}
        title={title}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Info aria-hidden="true" />
        <span>{title}</span>
      </button>
      {open && (
        <Modal title={title} close={() => setOpen(false)} garmentLayout="sheet">
          <div className={s.about}>
            <p className={s.aboutLead}>
              {t(
                "Creé vesti.ai para descubrir nuevas formas de llevar la ropa que ya tengo.",
              )}
            </p>
            <p>
              {t(
                "Piensa en esa camisa que siempre te pones con vaqueros. ¿Y si la pruebas con los pantalones de lino que llevas meses sin sacar del armario?",
              )}
            </p>
            <p>
              {t(
                "Tus fotos y conjuntos se quedan en tu navegador. No necesitas una cuenta.",
              )}
            </p>
            <Contact />
          </div>
        </Modal>
      )}
    </>
  );
}

function Contact() {
  const t = useTranslator();
  const [status, setStatus] = useState<
    "idle" | "copying" | "copied" | "manual"
  >("idle");
  const copied = status === "copied";
  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setStatus("idle"), 2500);
    return () => window.clearTimeout(timeout);
  }, [copied]);
  async function copyEmail() {
    if (status === "copying" || copied) return;
    setStatus("copying");
    try {
      await navigator.clipboard.writeText(email);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <>
      <div className={s.contactTitle}>
        <h3>{t("Contacto")}</h3>
        <span role="status">{copied && t("Correo copiado")}</span>
      </div>
      <address>
        <div className={s.emailRow}>
          <a href={"mailto:" + email}>
            <Mail aria-hidden="true" />
            {t("Correo")}
            <span>{email}</span>
          </a>
          <button
            type="button"
            className={s.copyEmail}
            title={t("Copiar correo")}
            aria-label={t("Copiar correo")}
            onClick={copyEmail}
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
          </button>
        </div>
        {status === "manual" && (
          <div className={s.manualCopy}>
            <label>
              <span role="alert">
                {t(
                  "No se pudo copiar. Selecciona el correo y cópialo manualmente.",
                )}
              </span>
              <input
                readOnly
                value={email}
                onFocus={(event) => event.currentTarget.select()}
                onClick={(event) => event.currentTarget.select()}
              />
            </label>
          </div>
        )}
        {profiles.map(({ name, handle, url, path }) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer">
            {path ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                <path d={path} />
              </svg>
            ) : (
              <Globe aria-hidden="true" />
            )}
            {name}
            <span>{handle}</span>
            <ArrowUpRight aria-hidden="true" />
          </a>
        ))}
      </address>
    </>
  );
}
