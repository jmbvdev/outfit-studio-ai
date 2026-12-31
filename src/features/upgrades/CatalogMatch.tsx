import { useId, useMemo, useState, type CSSProperties } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { Photo } from "../../catalog/Catalog";
import type { Garment } from "../../domain/garments";
import type { Gender } from "../../domain/preferences";
import { reasons } from "../../domain/ranking";
import { sampleGarments } from "../../domain/sampleWardrobe";
import { kinds, slots } from "../../domain/vocabulary";
import { itemName, useTranslator } from "../../shared/i18n/language";
import studio from "../../shared/ui/Studio.module.css";
import {
  catalogMatches,
  compatibleGroups,
  type Group,
  type OutfitSource,
} from "./catalogMatches";
import { parseBudget } from "./recommend";
import { shopSearch, type Shop } from "./storeSearch";
import { ShopPicker } from "./ShopPicker";
import s from "./CatalogMatch.module.css";

const occasions = [
  "Paseo",
  "Oficina",
  "Cena",
  "Cena de trabajo",
  "Celebración",
  "Playa",
] as const;
const weather = ["Entretiempo", "Frío", "Calor", "Lluvia"] as const;
type Props = {
  source?: OutfitSource;
  wardrobe: Garment[];
  preferences: Gender[];
  demo: boolean;
  add: () => void;
};

function focusTitle(node: HTMLElement | null) {
  node?.focus();
}

function MatchFigure({
  item,
  kind,
  offset = 0,
}: {
  item: Garment;
  kind: "owned" | "pending" | "selected";
  offset?: number;
}) {
  const t = useTranslator();
  const selected = kind === "selected";
  return (
    <figure className={selected ? s.newPiece : undefined}>
      <div className={s.photo}>
        <span
          key={item.id}
          className={s.art}
          style={
            selected
              ? ({ "--from-tile": offset + "px" } as CSSProperties)
              : undefined
          }
        >
          <Photo item={item} />
        </span>
      </div>
      <figcaption>
        {kind !== "owned" && (
          <b>
            {selected && "+ "}
            {t("Catálogo")}
          </b>
        )}
        {itemName(item, t)}
      </figcaption>
    </figure>
  );
}

export default function CatalogMatch({
  source,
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
      source={source}
      wardrobe={items}
      preferences={preferences}
      demo={demo || sample}
    />
  );
}

function MatchForm({
  source,
  wardrobe,
  preferences,
  demo,
}: Pick<Props, "wardrobe" | "preferences" | "demo" | "source">) {
  const t = useTranslator();
  const anchors = useMemo(
    () =>
      source
        ? source.pieces
            .filter((piece) => piece.owned)
            .map((piece) => piece.item)
        : wardrobe,
    [source, wardrobe],
  );
  const errorId = useId();
  const [id, setId] = useState(anchors[0].id);
  const anchor = anchors.find((item) => item.id === id) ?? anchors[0];
  const groups = compatibleGroups(anchor, source);
  const [category, setCategory] = useState<Group>(
    () =>
      groups.find((key) =>
        source?.pieces.some(
          ({ owned, item }) => !owned && kinds[item.kind][0] === key,
        ),
      ) ?? groups[0],
  );
  const group = groups.includes(category) ? category : groups[0];
  const original = source?.request.contexts ?? [];
  const [occasion, setOccasion] = useState<(typeof occasions)[number]>(
    occasions.find((value) => original.includes(value)) ?? "Paseo",
  );
  const [climate, setClimate] = useState<(typeof weather)[number]>(
    weather.find((value) => original.includes(value)) ?? "Entretiempo",
  );
  const [amount, setAmount] = useState("");
  const [shop, setShop] = useState<Shop>("Mango");
  const [choice, setChoice] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const ceiling = amount.trim() ? parseBudget(amount) : undefined;
  const badPrice = ceiling === null || ceiling === 0;
  const result = useMemo(
    () =>
      submitted && !badPrice
        ? catalogMatches(
            wardrobe,
            anchor.id,
            group,
            [
              occasion,
              climate,
              ...(source?.request.contexts ?? []).filter(
                (value) => value === "Tonos tierra" || value === "Sol",
              ),
            ],
            preferences,
            source,
          )
        : undefined,
    [
      submitted,
      badPrice,
      wardrobe,
      anchor.id,
      group,
      occasion,
      climate,
      preferences,
      source,
    ],
  );
  const idea = result?.ideas[choice] ?? result?.ideas[0];
  const url = idea && ceiling !== null && shopSearch(shop, idea.name, ceiling);
  const label = (item: Garment) => itemName(item, t);
  const retailer = (
    <ShopPicker name="matchShop" value={shop} onChange={setShop} />
  );
  return (
    <div className={s.match}>
      {demo && !result && (
        <strong className={s.sample}>{t("Armario de ejemplo")}</strong>
      )}
      {!result ? (
        <form
          className={studio.list + " " + s.form}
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
              {t(source ? "Quiero mantener" : "Elige una prenda de tu armario")}
              <select
                ref={focusTitle}
                name="matchAnchor"
                value={anchor.id}
                onChange={(event) => setId(event.target.value)}
              >
                {anchors.map((item) => (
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
          {source && (
            <p className={s.note}>
              {t(
                "Partimos de este conjunto y respetamos tus filtros de prendas.",
              )}{" "}
              {anchors.map(label).join(" · ")}
            </p>
          )}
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
            {retailer}
            <label>
              {t("Hasta (€)")}
              <input
                name="matchBudget"
                inputMode="decimal"
                maxLength={9}
                placeholder={t("Sin tope")}
                value={amount}
                aria-invalid={badPrice}
                aria-describedby={badPrice ? errorId : undefined}
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
          </div>
          {badPrice && (
            <p id={errorId} role="alert">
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
        <section className={studio.list + " " + s.result}>
          <h3 ref={focusTitle} tabIndex={-1}>
            {t(demo ? "Armario de ejemplo" : "Tu armario")} · {t(occasion)} ·{" "}
            {t(climate)}
          </h3>
          <div className={s.look} aria-live="polite">
            {result.owned.map((item) => (
              <MatchFigure key={item.id} item={item} kind="owned" />
            ))}
            {result.pending.map((item) => (
              <MatchFigure key={item.id} item={item} kind="pending" />
            ))}
            {idea && (
              <MatchFigure
                item={idea}
                kind="selected"
                offset={(choice + 1 - result.ideas.length) * 9}
              />
            )}
          </div>
          <div className={s.advice}>
            {idea && (
              <p className={s.note}>
                {
                  reasons(
                    [...result.owned, ...result.pending, idea],
                    result.request,
                    t,
                  ).slice(-1)[0]
                }
              </p>
            )}
            {result.reuse && (
              <p>
                {t("También puedes usar lo que ya tienes")} ·{" "}
                <strong>{label(result.reuse)}</strong> · 0 €
              </p>
            )}
          </div>
          {idea ? (
            <>
              <div className={s.options}>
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
              </div>
              <div className={s.handoff}>
                <p className={s.note}>
                  {t(
                    "Imágenes de referencia de Vesti. Comprueba el precio y la disponibilidad en la tienda.",
                  )}
                </p>
                <div className={source ? s.shopRow : undefined}>
                  {source && retailer}
                  {url && (
                    <a
                      className={s.search}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>
                        {source
                          ? t("Buscar en Google")
                          : t("Buscar en Google dentro de") + " " + shop}
                        {ceiling && (
                          <small>
                            {t("hasta")}{" "}
                            {(ceiling / 100).toFixed(2).replace(".", ",")} €
                          </small>
                        )}
                      </span>
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p role="status">
              {t(
                source
                  ? "No hay más prendas que encajen con tus filtros. Prueba otra categoría."
                  : "No hay más referencias para esta categoría y este tiempo. Prueba otra categoría.",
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
