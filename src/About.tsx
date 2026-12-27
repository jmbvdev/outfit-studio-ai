import { useState } from "react";
import { ArrowUpRight, Info, Mail, Phone } from "lucide-react";
import { useTranslator } from "./language";
import { Modal } from "./Modal";
import s from "./Studio.module.css";

const profiles = [
  {
    name: "Portfolio",
    handle: "jmbv.netlify.app",
    url: "https://jmbv.netlify.app/",
  },
  {
    name: "LinkedIn",
    handle: "jmbv-dev",
    url: "https://www.linkedin.com/in/jmbv-dev",
  },
  { name: "GitHub", handle: "jmbvdev", url: "https://github.com/jmbvdev" },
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
            <p>
              {t("Soy ")}
              <strong>Juan Manuel Blanco</strong>
              {t(
                ". Creé vesti.ai para esos días en los que abres el armario y no sabes qué ponerte. Quería descubrir nuevas combinaciones con la ropa que ya tenía.",
              )}
            </p>
            <p>
              {t(
                "Tus fotos y conjuntos se quedan en tu navegador. No necesitas una cuenta.",
              )}
            </p>
            <h3>{t("Contacto")}</h3>
            <address>
              <a href="mailto:jmbv.dev@gmail.com">
                {t("Correo")}
                <span>jmbv.dev@gmail.com</span>
                <Mail aria-hidden="true" />
              </a>
              <a href="tel:+34644098046">
                {t("Teléfono")}
                <span>+34 644 098 046</span>
                <Phone aria-hidden="true" />
              </a>
              {profiles.map(({ name, handle, url }) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {name}
                  <span>{handle}</span>
                  <ArrowUpRight aria-hidden="true" />
                </a>
              ))}
            </address>
          </div>
        </Modal>
      )}
    </>
  );
}
