import { useState } from "react";
import { itemName, useTranslator } from "../../shared/i18n/language";
import s from "../../shared/ui/Studio.module.css";
import { styles } from "./catalog";
import { Board, reasons } from "./Comparison";
import type { Garment } from "../../domain/garments";
import {
  compareQuotes,
  onlineSearch,
  shops,
  storeLinks,
  townName,
  type Quote,
  type Shop,
} from "./storeSearch";
import { expense, parseBudget, type recommend } from "./recommend";
import u from "./Upgrade.module.css";

type SearchPlan = Extract<ReturnType<typeof recommend>, { status: "search" }>;
const euros = (price: number) =>
  (price / 100).toFixed(2).replace(".", ",") + " €";

export function ShopComparison({
  result,
  budget,
  items,
}: {
  result: SearchPlan;
  budget: number;
  items: Garment[];
}) {
  const t = useTranslator();
  const [selected, select] = useState(0);
  const [town, setTown] = useState("");
  const [shop, setShop] = useState<Shop>("Mango");
  const [amount, estimate] = useState("");
  const [delivery, setDelivery] = useState("");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [target, setTarget] = useState("");
  const layer = result.layers[selected] ?? result.layers[0];
  const online = result.channel === "online";
  const city = online ? null : townName(town);
  const shipping = online ? parseBudget(delivery) : 0;
  const invalidDelivery = !!delivery.trim() && shipping === null;
  const limit = target.trim() ? parseBudget(target) : budget;
  const validLimit = limit !== null && limit > 0 && limit <= budget;
  const links =
    !validLimit || invalidDelivery
      ? null
      : city === null
        ? onlineSearch(shop, layer, limit, shipping)
        : storeLinks(shop, layer, city, limit);
  const price = parseBudget(amount);
  const { total } = expense({ price, shipping }, budget);
  const { matches, pending, tooHigh } = compareQuotes(
    quotes,
    city,
    layer,
    limit ?? 0,
  );

  function clearEstimate() {
    estimate("");
    setDelivery("");
  }

  function notePrice() {
    if (!links || !price) return;
    const entry: Quote =
      city === null
        ? { town: null, shop, price, layer, shipping }
        : { town: city, shop, price, layer, shipping: 0 };
    setQuotes([
      ...quotes.filter(
        (other) =>
          other.layer !== layer || other.town !== city || other.shop !== shop,
      ),
      entry,
    ]);
    clearEstimate();
  }
  return (
    <>
      <div aria-live="polite">
        <p className={u.title}>
          {result.replace
            ? t("Cambia") + " " + itemName(result.replace, t) + " " + t("por")
            : t("Añade")}{" "}
          {t(styles[layer].name)}
        </p>
        <p>{t(reasons[result.need])}</p>
      </div>
      <details className={u.preview}>
        <summary>{t("Ver antes y después")}</summary>
        <div className={u.boards}>
          <Board title={t("Antes")} items={items} />
          <Board
            title={t("Después")}
            items={items.filter((item) => item.id !== result.replace?.id)}
            reference={t(styles[layer].name)}
          />
        </div>
      </details>
      {result.layers.length > 1 && (
        <button
          type="button"
          className={s.trySample}
          onClick={() => {
            select((selected + 1) % result.layers.length);
            clearEstimate();
          }}
        >
          {t("Probar otra opción")}
        </button>
      )}
      <div className={u.fields}>
        {!online && (
          <label>
            {t("Ciudad o municipio")}
            <input
              type="text"
              name="shoppingCity"
              placeholder={t("Por ejemplo, Málaga")}
              autoComplete="address-level2"
              maxLength={64}
              value={town}
              onChange={(event) => {
                setTown(event.target.value);
                estimate("");
              }}
            />
          </label>
        )}
        <label>
          {t("Tienda")}
          <select
            name="retailer"
            value={shop}
            onChange={(event) => {
              setShop(event.target.value as Shop);
              clearEstimate();
            }}
          >
            {shops
              .filter(([name]) => !online || name !== "Primark")
              .map(([retailer]) => (
                <option key={retailer}>{retailer}</option>
              ))}
          </select>
        </label>
        <label>
          {t("Tope de búsqueda (€)")}
          <input
            name="priceLimit"
            inputMode="decimal"
            maxLength={9}
            placeholder={euros(budget)}
            value={target}
            aria-invalid={!validLimit}
            onChange={(event) => setTarget(event.target.value)}
          />
        </label>
        <label>
          {t("Precio estimado (€)")}
          <input
            name="estimate"
            inputMode="decimal"
            aria-invalid={!!amount && !price}
            maxLength={9}
            value={amount}
            placeholder={t("Opcional")}
            onChange={(event) => estimate(event.target.value)}
          />
        </label>
        {online && (
          <label>
            {t("Gastos de envío (€)")}
            <input
              name="shipping"
              inputMode="decimal"
              maxLength={9}
              placeholder={t("Sin confirmar")}
              value={delivery}
              aria-invalid={invalidDelivery}
              onChange={(event) => setDelivery(event.target.value)}
            />
          </label>
        )}
      </div>
      {online && (
        <p className={u.small}>
          {t(
            "Si el envío es gratis, escribe 0. Si aún no sabes cuánto cuesta, deja el campo vacío.",
          )}
        </p>
      )}
      <div role="status">
        {town && !city && (
          <p>
            {t("Escribe solo el municipio, sin dirección ni código postal.")}
          </p>
        )}
        {!validLimit && (
          <p>
            {t("Indica un tope mayor que cero y de hasta")} {euros(budget)}.
          </p>
        )}
        {invalidDelivery && (
          <p>
            {t(
              "Revisa el envío. Usa un importe de cero o más con hasta dos decimales.",
            )}
          </p>
        )}
        {validLimit && shipping !== null && shipping >= limit && (
          <p>{t("El envío agota el tope de búsqueda.")}</p>
        )}
        {amount &&
          !invalidDelivery &&
          (!price ? (
            <p>
              {t("Introduce un precio mayor que cero con hasta dos decimales.")}
            </p>
          ) : (total ?? price) > budget ? (
            <p>
              {total === null
                ? t("Solo la prenda ya supera tu presupuesto en")
                : t("Supera tu presupuesto en")}{" "}
              <strong>{euros((total ?? price) - budget)}</strong>
            </p>
          ) : validLimit && (total ?? price) > limit ? (
            <p>{t("Supera el tope de búsqueda.")}</p>
          ) : total === null ? (
            <p>{t("Envío pendiente. No podemos confirmar el total.")}</p>
          ) : (
            <p>
              {online && (
                <>
                  {t("Total estimado")} <strong>{euros(total)}</strong> ·{" "}
                </>
              )}
              {t("Te quedan")} <strong>{euros(budget - total)}</strong>
            </p>
          ))}
      </div>
      {links && validLimit ? (
        <>
          <div className={u.links}>
            <a target="_blank" rel="noopener noreferrer" href={links.catalog}>
              {t("Buscar en Google dentro de")} {shop} · {t("hasta")}{" "}
              {euros(links.ceiling)}
            </a>
            {links.stores && (
              <a target="_blank" rel="noopener noreferrer" href={links.stores}>
                {t("Localizar tiendas en")} {city}
              </a>
            )}
          </div>
          <p className={u.small}>
            {t(
              online
                ? "Al abrir Google se comparten la tienda, la prenda y el tope para la prenda. Comprueba el precio, las existencias y la fecha de entrega en la tienda."
                : "Google recibe la prenda y el tope al abrir la búsqueda. Maps recibe la tienda y el municipio al abrir el mapa. Confirma el precio y las existencias antes de ir.",
            )}
          </p>
        </>
      ) : (
        !online &&
        !town && <p>{t("Indica tu municipio para preparar los enlaces.")}</p>
      )}
      <button
        type="button"
        className={s.primary}
        disabled={!links || !price}
        onClick={notePrice}
      >
        {t("Anotar precio para comparar")}
      </button>
      <div aria-live="polite">
        {matches.length + pending.length + tooHigh > 0 && validLimit && (
          <>
            <h4>
              {online ? (
                t("Tus estimaciones por internet")
              ) : (
                <>
                  {t("Tus estimaciones en")} {city}
                </>
              )}
            </h4>
            {matches.map((entry) => (
              <p className={u.quote} key={entry.shop}>
                <strong>{entry.shop}</strong> {euros(entry.total)}{" "}
                {online && (
                  <small>
                    ({euros(entry.price)} + {euros(entry.shipping!)})
                  </small>
                )}
                <span>
                  {t("Te quedan")} {euros(budget - entry.total)}
                </span>
              </p>
            ))}
            {pending.map((entry) => (
              <p className={u.quote} key={entry.shop}>
                <strong>{entry.shop}</strong> {euros(entry.price)}
                <span>
                  {t("Envío pendiente. No podemos confirmar el total.")}
                </span>
              </p>
            ))}
            {tooHigh > 0 && (
              <p>
                {t("Precios por encima del tope")} · {tooHigh}
              </p>
            )}
          </>
        )}
        <p className={u.small}>
          {t(
            "Tus anotaciones se borran al salir de esta comparación. No son ofertas verificadas.",
          )}
        </p>
      </div>
    </>
  );
}
