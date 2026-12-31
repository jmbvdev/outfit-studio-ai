import { useState } from "react";
import { Photo } from "../../catalog/Catalog";
import type { Garment } from "../../domain/garments";
import { itemName, useTranslator } from "../../shared/i18n/language";
import s from "../../shared/ui/Studio.module.css";
import { styles, type Snapshot } from "./catalog";
import { expense, type recommend } from "./recommend";
import u from "./Upgrade.module.css";

export const reasons = {
  cold: "Una capa de abrigo aporta calor sin cambiar el resto del conjunto.",
  rain: "Una capa impermeable protege la ropa de la lluvia.",
  smart: "Una americana da estructura al conjunto para una ocasión más formal.",
};
const money = (cents: number) =>
  (cents / 100).toFixed(2).replace(".", ",") + " €";

export function Board({
  items,
  title,
  reference,
}: {
  items: Garment[];
  title: string;
  reference?: string;
}) {
  const t = useTranslator();
  return (
    <div>
      <h4>{title}</h4>
      <ul className={u.board}>
        {items.map((item) => (
          <li key={item.id}>
            <div className={u.photo}>
              <Photo item={item} />
            </div>
            {itemName(item, t)}
          </li>
        ))}
        {reference && (
          <li className={u.placeholder}>
            <strong>{reference}</strong>
            {t("Ejemplo sin foto")}
          </li>
        )}
      </ul>
    </div>
  );
}

type Plan = Extract<
  ReturnType<typeof recommend>,
  { status: "reuse" | "options" }
>;
export function Comparison({
  items,
  result,
  budget,
  catalog,
}: {
  items: Garment[];
  result: Plan;
  budget: number;
  catalog: Snapshot | null;
}) {
  const t = useTranslator();
  const [index, setIndex] = useState(0);
  const retained = items.filter((item) => item.id !== result.replace?.id);
  const reuse = result.status === "reuse" ? result.reuse : undefined;
  const choices = result.status === "options" ? result.choices : [];
  const product = choices[index] ?? choices[0];
  const name = reuse ? itemName(reuse, t) : t(styles[product.style].name);
  const cost = product ? expense(product, budget) : null;
  const local = product?.channel === "local";
  const summary =
    cost &&
    product &&
    catalog &&
    [
      t("Ejemplo de Vesti · No es una oferta"),
      catalog.version,
      product.id,
      name,
      t("Total simulado"),
      money(cost.total!),
      t("Ejemplo revisado"),
      product.checked,
      t("Disponibilidad y tallas sin confirmar."),
    ].join("\n");
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        <p className={u.title}>
          {result.replace
            ? t("Cambia") + " " + itemName(result.replace, t) + " " + t("por")
            : t("Añade")}{" "}
          {name}
        </p>
        <p>{t(reasons[result.need])}</p>
      </div>
      <div className={u.boards}>
        <Board title={t("Antes")} items={items} />
        <Board
          title={t("Después")}
          items={reuse ? [...retained, reuse] : retained}
          reference={reuse ? undefined : name}
        />
      </div>
      <p>
        {t("Mantienes")}{" "}
        {retained.map((item) => itemName(item, t)).join(" · ") || "—"}
      </p>
      {product && cost ? (
        <>
          <dl className={u.cost} aria-live="polite">
            <dt>{name}</dt>
            <dd>{money(cost.subtotal!)}</dd>
            {!local && (
              <>
                <dt>{t("Envío simulado")}</dt>
                <dd>{money(cost.shipping!)}</dd>
              </>
            )}
            <dt>
              <strong>{t("Total simulado")}</strong>
            </dt>
            <dd>
              <strong>{money(cost.total!)}</strong>
            </dd>
            <dt>{t("Te quedan")}</dt>
            <dd>{money(cost.remaining!)}</dd>
          </dl>
          {choices.length > 1 && (
            <button
              type="button"
              className={s.primary}
              onClick={() => setIndex((index + 1) % choices.length)}
            >
              {t("Probar otra opción")} ({index + 1}/{choices.length})
            </button>
          )}
          <p className={u.small}>
            {t("Ejemplo revisado")}{" "}
            <time dateTime={product.checked}>
              {product.checked.slice(0, 19).replace("T", " ")} UTC
            </time>
            . {t("Disponibilidad y tallas sin confirmar.")}
          </p>
          {local ? (
            <p>
              {t("Para buscar algo similar, consulta la")}{" "}
              <a
                href="https://www.primark.com/es-es"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("portada de Primark España")}
              </a>
              . {t("Confirma la disponibilidad antes de desplazarte.")}
            </p>
          ) : (
            <p>
              {t("Compra por internet. No hay fecha de entrega confirmada.")}
            </p>
          )}
          {summary && (
            <a
              className={u.download}
              download={product.id + ".txt"}
              href={
                "data:text/plain;charset=utf-8," + encodeURIComponent(summary)
              }
            >
              {t("Descargar referencia de ejemplo")}
            </a>
          )}
        </>
      ) : (
        <p>
          <strong>
            {t("Ya la tienes en tu armario. Gasto adicional de 0 €.")}
          </strong>
        </p>
      )}
    </>
  );
}
