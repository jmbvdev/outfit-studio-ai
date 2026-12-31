import { useState } from "react";
import { itemName, useTranslator } from "../../shared/i18n/language";
import s from "../../shared/ui/Studio.module.css";
import { styles } from "./catalog";
import { Board, reasons } from "./Comparison";
import type { Garment } from "../../domain/garments";
import {
  localMatches,
  shops,
  storeLinks,
  townName,
  type Quote,
  type Shop,
} from "./storeSearch";
import { parseBudget, type recommend } from "./recommend";
import u from "./Upgrade.module.css";

type LocalPlan = Extract<ReturnType<typeof recommend>, { status: "local" }>;
const euros = (price: number) =>
  (price / 100).toFixed(2).replace(".", ",") + " €";

export function LocalCatalog({
  result,
  budget,
  items,
}: {
  result: LocalPlan;
  budget: number;
  items: Garment[];
}) {
  const t = useTranslator();
  const [selected, select] = useState(0);
  const [town, setTown] = useState("");
  const [shop, setShop] = useState<Shop>("Mango");
  const [amount, estimate] = useState("");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [target, setTarget] = useState("");
  const layer = result.layers[selected] ?? result.layers[0];
  const city = townName(town);
  const limit = target.trim() ? parseBudget(target) : budget;
  const validLimit = limit !== null && limit > 0 && limit <= budget;
  const links = validLimit ? storeLinks(shop, layer, city, limit) : null;
  const price = parseBudget(amount);
  const local = localMatches(quotes, city, layer, Number.MAX_SAFE_INTEGER);
  const matches = local.filter((entry) => validLimit && entry.price <= limit);
  const tooHigh = validLimit ? local.length - matches.length : 0;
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
            estimate("");
          }}
        >
          {t("Probar otra opción")}
        </button>
      )}
      <div className={u.fields}>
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
        <label>
          {t("Tienda")}
          <select
            name="retailer"
            value={shop}
            onChange={(event) => {
              setShop(event.target.value as Shop);
              estimate("");
            }}
          >
            {shops.map(([retailer]) => (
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
            maxLength={9}
            value={amount}
            placeholder={t("Opcional")}
            onChange={(event) => estimate(event.target.value)}
          />
        </label>
      </div>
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
        {amount &&
          (price && price > 0 ? (
            <p>
              {price > budget ? t("Supera tu presupuesto en") : t("Te quedan")}{" "}
              <strong>{euros(Math.abs(budget - price))}</strong>
            </p>
          ) : (
            <p>
              {t("Introduce un precio mayor que cero con hasta dos decimales.")}
            </p>
          ))}
      </div>
      {links && validLimit ? (
        <>
          <div className={u.links}>
            <a target="_blank" rel="noopener noreferrer" href={links.catalog}>
              {t("Buscar en Google dentro de")} {shop} · {t("hasta")}{" "}
              {euros(limit)}
            </a>
            <a target="_blank" rel="noopener noreferrer" href={links.stores}>
              {t("Localizar tiendas en")} {city}
            </a>
          </div>
          <p className={u.small}>
            {t(
              "Google recibe la prenda y el tope al abrir la búsqueda. Maps recibe la tienda y el municipio al abrir el mapa. Confirma el precio y las existencias antes de ir.",
            )}
          </p>
        </>
      ) : (
        !town && <p>{t("Indica tu municipio para preparar los enlaces.")}</p>
      )}
      <button
        type="button"
        className={s.primary}
        disabled={!city || !price || !validLimit}
        onClick={() => {
          if (!price) return;
          setQuotes([
            ...quotes.filter(
              (entry) =>
                entry.layer !== layer ||
                entry.town !== city ||
                entry.shop !== shop,
            ),
            { town: city, shop, price, layer },
          ]);
          estimate("");
        }}
      >
        {t("Anotar precio para comparar")}
      </button>
      <div aria-live="polite">
        {local.length > 0 && validLimit && (
          <>
            <h4>
              {t("Tus estimaciones en")} {city}
            </h4>
            {matches.map((entry) => (
              <p className={u.quote} key={entry.shop}>
                <strong>{entry.shop}</strong> {euros(entry.price)}{" "}
                <span>
                  {t("Te quedan")} {euros(budget - entry.price)}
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
