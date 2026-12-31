import w from "./Welcome.module.css";
import { useTranslator } from "../shared/i18n/language";
import { Photo } from "../catalog/Catalog";
import { sampleGarments } from "../domain/sampleWardrobe";
import s from "../shared/ui/Studio.module.css";

export function Welcome({
  add,
  explore,
}: {
  add: () => void;
  explore: () => void;
}) {
  const t = useTranslator();

  return (
    <section className={w.welcome} aria-labelledby="welcome-title">
      <div className={w.welcomeCopy}>
        <h1 id="welcome-title" tabIndex={-1}>
          {t("Empieza con tu ropa")}
        </h1>
        <p>
          {t(
            "Describe tus prendas o sube una foto. Luego pide un conjunto para el plan que tengas.",
          )}
        </p>
        <div className={w.welcomeActions}>
          <button
            id="welcome-add"
            className={s.primary}
            type="button"
            onClick={add}
          >
            {t("Añadir mis prendas")}
          </button>
          <button
            className={s.trySample + " " + w.explore}
            type="button"
            onClick={explore}
          >
            {t("Probar con prendas de ejemplo")}
          </button>
        </div>
      </div>
      <figure className={w.welcomeFigure}>
        <div className={w.welcomeLook} aria-hidden="true">
          {sampleGarments.slice(0, 3).map((item) => (
            <div key={item.id}>
              <Photo item={item} />
            </div>
          ))}
        </div>
        <figcaption>{t("Conjunto de ejemplo")}</figcaption>
      </figure>
    </section>
  );
}
