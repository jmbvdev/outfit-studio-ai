import { Photo } from "./Catalog";
import { sampleGarments } from "./sampleWardrobe";
import s from "./Studio.module.css";

export function Welcome({
  add,
  explore,
}: {
  add: () => void;
  explore: () => void;
}) {
  return (
    <section className={s.welcome} aria-labelledby="welcome-title">
      <div className={s.welcomeCopy}>
        <h1 id="welcome-title" tabIndex={-1}>
          Empieza con tu ropa
        </h1>
        <p>
          Describe tus prendas o sube una foto. Luego pide un conjunto para el
          plan que tengas.
        </p>
        <div className={s.welcomeActions}>
          <button className={s.primary} type="button" onClick={add}>
            Añadir mis prendas
          </button>
          <button className={s.trySample} type="button" onClick={explore}>
            Probar con prendas de ejemplo
          </button>
        </div>
      </div>
      <figure className={s.welcomeFigure}>
        <div className={s.welcomeLook} aria-hidden="true">
          {sampleGarments.slice(0, 3).map((item) => (
            <div key={item.id}>
              <Photo item={item} />
            </div>
          ))}
        </div>
        <figcaption>Conjunto de ejemplo</figcaption>
      </figure>
    </section>
  );
}
