import { useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { Photo } from "../../catalog/Catalog";
import type { Garment } from "../../domain/garments";
import type { Gender } from "../../domain/preferences";
import { reasons } from "../../domain/ranking";
import { sampleGarments } from "../../domain/sampleWardrobe";
import { slots } from "../../domain/vocabulary";
import { itemName, useTranslator } from "../../shared/i18n/language";
import studio from "../../shared/ui/Studio.module.css";
import { catalogMatches, compatibleGroups, type Group } from "./catalogMatches";
import { parseBudget } from "./recommend";
import { shops, shopSearch, type Shop } from "./storeSearch";
import s from "./CatalogMatch.module.css";

const occasions = ["Paseo", "Oficina", "Cena", "Celebración"] as const;
const weather = ["Entretiempo", "Frío", "Calor", "Lluvia"] as const;
type Props = {
  wardrobe: Garment[];
  preferences: Gender[];
  demo: boolean;
  add: () => void;
};

function focusTitle(node: HTMLElement | null) {
  node?.focus();
}

export default function CatalogMatch({
  wardrobe,
  preferences,
  demo,
  add,
}: Props) {
  const t = useTranslator();
  const [sample, setSample] = useState(false);
  const items = sample ? sampleGarments : wardrobe;
  return !items.length ? (
    <div className={studio.list}>
      <p>
        {t(
          "Guarda tu primera prenda para verla junto a las ideas del catálogo.",
        )}
      </p>
      <button type="button" className={studio.primary} onClick={add}>
        {t("Añadir mis prendas")}
      </button>
      <button
        type="button"
        className={studio.trySample}
        onClick={() => setSample(true)}
      >
        {t("Probar con prendas de ejemplo")}
      </button>
    </div>
  ) : (
    <MatchForm
      wardrobe={items}
      preferences={preferences}
      demo={demo || sample}
    />
  );
}

function MatchForm({
  wardrobe,
  preferences,
  demo,
}: Pick<Props, "wardrobe" | "preferences" | "demo">) {
  const t = useTranslator();
  const [id, setId] = useState(wardrobe[0].id);
  const anchor = wardrobe.find((item) => item.id === id) ?? wardrobe[0];
  const groups = compatibleGroups(anchor);
  const [category, setCategory] = useState<Group>(groups[0]);
  const group = groups.includes(category) ? category : groups[0];
  const [occasion, setOccasion] = useState<(typeof occasions)[number]>("Paseo");
  const [climate, setClimate] =
    useState<(typeof weather)[number]>("Entretiempo");
  const [amount, setAmount] = useState("");
  const [shop, setShop] = useState<Shop>("Mango");
  const [choice, setChoice] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const ceiling = amount.trim() ? parseBudget(amount) : undefined;
  const badPrice = ceiling === null || ceiling === 0;
  const result =
    submitted && !badPrice
      ? catalogMatches(
          wardrobe,
          anchor.id,
          group,
          [occasion, climate],
          preferences,
        )
      : undefined;
  const idea = result?.ideas[choice] ?? result?.ideas[0];
  const url = idea && ceiling !== null && shopSearch(shop, idea.name, ceiling);
  const label = (item: Garment) => itemName(item, t);
  return (
    <div className={s.match}>
      {demo && <strong>{t("Armario de ejemplo")}</strong>}
      {!result ? (
        <form
          className={studio.list}
          onSubmit={(event) => {
            event.preventDefault();
            if (badPrice) return;
            setChoice(0);
            setSubmitted(true);
          }}
        >
          <div className={s.anchor}>
            <div className={s.photo}>
              <Photo item={anchor} />
            </div>
            <label>
              {t("Elige una prenda de tu armario")}
              <select
                ref={focusTitle}
                name="matchAnchor"
                value={anchor.id}
                onChange={(event) => setId(event.target.value)}
              >
                {wardrobe.map((item) => (
                  <option key={item.id} value={item.id}>
                    {label(item)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            {t("¿Qué quieres combinar con ella?")}
            <select
              name="matchCategory"
              value={group}
              onChange={(event) => setCategory(event.target.value as Group)}
            >
              {groups.map((key) => (
                <option key={key} value={key}>
                  {t(slots[key])}
                </option>
              ))}
            </select>
          </label>
          <div className={s.fields}>
            <label>
              {t("Ocasión")}
              <select
                name="matchOccasion"
                value={occasion}
                onChange={(event) =>
                  setOccasion(event.target.value as typeof occasion)
                }
              >
                {occasions.map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Tiempo previsto")}
              <select
                name="matchWeather"
                value={climate}
                onChange={(event) =>
                  setClimate(event.target.value as typeof climate)
                }
              >
                {weather.map((value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Tienda")}
              <select
                name="matchShop"
                value={shop}
                onChange={(event) => setShop(event.target.value as Shop)}
              >
                {shops.map(([name]) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              {t("Hasta (€)")}
              <input
                name="matchBudget"
                inputMode="decimal"
                maxLength={9}
                placeholder={t("Sin tope")}
                value={amount}
                aria-invalid={badPrice}
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
          </div>
          {badPrice && (
            <p role="alert">
              {t("Introduce un precio mayor que cero con hasta dos decimales.")}
            </p>
          )}
          <button type="submit" className={studio.primary} disabled={badPrice}>
            {t("Ver combinaciones")}
          </button>
          <p className={s.note}>
            {t(
              "Verás referencias de Vesti junto a tu ropa. La tienda y el tope se usan para buscar prendas parecidas.",
            )}
          </p>
        </form>
      ) : (
        <section className={studio.list}>
          <h3 ref={focusTitle} tabIndex={-1}>
            {t("Tu armario")} · {t(occasion)} · {t(climate)}
          </h3>
          <div className={s.look} aria-live="polite">
            {result.owned.map((item) => (
              <figure key={item.id}>
                <div className={s.photo}>
                  <Photo item={item} />
                </div>
                <figcaption>{label(item)}</figcaption>
              </figure>
            ))}
            {idea && (
              <figure className={s.newPiece}>
                <div className={s.photo}>
                  <Photo item={idea} />
                </div>
                <figcaption>
                  <b>+ {t("Catálogo")}</b> {label(idea)}
                </figcaption>
              </figure>
            )}
          </div>
          {idea && (
            <p className={s.note}>
              {reasons([...result.owned, idea], result.request, t).slice(-1)[0]}
            </p>
          )}
          {result.reuse && (
            <p>
              {t("También puedes usar lo que ya tienes")} ·{" "}
              <strong>{label(result.reuse)}</strong> · 0 €
            </p>
          )}
          {idea ? (
            <>
              <h3>{t("Prueba otra prenda del catálogo")}</h3>
              <div className={s.choices}>
                {result.ideas.map((item, index) => (
                  <button
                    type="button"
                    key={item.id}
                    aria-pressed={item === idea}
                    onClick={() => setChoice(index)}
                  >
                    <span className={s.photo}>
                      <Photo item={item} />
                    </span>
                    {label(item)}
                    {item === idea && <Check size={18} aria-hidden="true" />}
                  </button>
                ))}
              </div>
              <p className={s.note}>
                {t(
                  "Imágenes de referencia de Vesti. Comprueba el precio y la disponibilidad en la tienda.",
                )}
              </p>
              {url && (
                <a
                  className={s.search}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("Buscar en Google dentro de")} {shop}
                  {ceiling
                    ? " · " +
                      t("hasta") +
                      " " +
                      (ceiling / 100).toFixed(2).replace(".", ",") +
                      " €"
                    : ""}{" "}
                  <ArrowUpRight aria-hidden="true" />
                </a>
              )}
            </>
          ) : (
            <p role="status">
              {t(
                "No hay más referencias para esta categoría y este tiempo. Prueba otra categoría.",
              )}
            </p>
          )}
          <button
            className={studio.trySample}
            type="button"
            onClick={() => setSubmitted(false)}
          >
            {t("Cambiar preferencias")}
          </button>
        </section>
      )}
    </div>
  );
}
