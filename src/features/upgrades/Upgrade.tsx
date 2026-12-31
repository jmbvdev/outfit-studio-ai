import { useState } from "react";
import { itemName, useTranslator } from "../../shared/i18n/language";
import s from "../../shared/ui/Studio.module.css";
import type { Snapshot } from "./catalog";
import { parseBudget, recommend, type Options } from "./recommend";
import type { UpgradeProps } from "./UpgradeEntry";
import { Comparison } from "./Comparison";
import { ShopComparison } from "./ShopComparison";
import u from "./Upgrade.module.css";

function focusOnMount(node: HTMLElement | null) {
  node?.focus();
}
const weather = ["Frío", "Lluvia", "Entretiempo"] as const;
const occasions = ["Paseo", "Oficina", "Cena"] as const;
const regions = [
  "Península",
  "Baleares",
  "Canarias",
  "Ceuta",
  "Melilla",
] as const;
const messages = {
  keepBudget: "Con un presupuesto de 0 €, conserva tu conjunto.",
  filtered: "Ninguna capa respeta todos los filtros del conjunto.",
  stale:
    "Los ejemplos llevan más de 30 días sin revisarse. Conserva tu conjunto por ahora.",
  keep: "Tu conjunto ya encaja. No hace falta comprar nada.",
  invalid: "Revisa la fecha y las prendas del conjunto.",
  locked:
    "Mantén tus capas. Para probar un cambio, parte de una sola chaqueta y déjala sin bloquear.",
  unavailable: "Las opciones de este canal figuran como no disponibles.",
  season: "Esa fecha queda fuera del catálogo de invierno.",
  budget: "No hay una mejora dentro de tu presupuesto, incluido el envío.",
  unknown:
    "Faltan precios o gastos de envío para tu zona. No podemos confirmar el total.",
  empty: "No hay opciones para esta ocasión y este canal.",
};

export function Upgrade({
  items,
  wardrobe,
  criteria,
  allowOnline,
  catalog = null,
}: UpgradeProps & { allowOnline: boolean; catalog?: Snapshot | null }) {
  const t = useTranslator();
  const [region, setRegion] = useState<string>(regions[0]);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: region === "Canarias" ? "Atlantic/Canary" : "Europe/Madrid",
  }).format(new Date());
  const contexts = criteria?.contexts ?? [];
  const [options, setOptions] = useState<Options>({
    occasion:
      occasions.find((value) => contexts.includes(value)) ??
      (contexts.includes("Cena de trabajo") ? "Cena" : "Paseo"),
    weather:
      weather.find((value) => contexts.includes(value)) ??
      (contexts.includes("Calor") ? "Entretiempo" : "Frío"),
    channel: allowOnline ? "online" : "local",
    day: today,
    locked: [],
    budget: 0,
  });
  const [amount, setAmount] = useState("");
  const [sample, setSample] = useState(false);
  const snapshot = sample ? catalog : null;
  const [submitted, setSubmitted] = useState(false);
  const budget = parseBudget(amount);
  const result =
    submitted && budget !== null
      ? recommend(
          items,
          wardrobe,
          { ...options, budget, rules: criteria?.rules },
          snapshot,
          today,
          region === regions[0],
        )
      : null;
  const fields = (
    <form
      className={s.list}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
      }}
    >
      <p>
        {t(
          snapshot
            ? "Primero miraremos si ya tienes una capa que sirva. Si no, te enseñaremos un ejemplo de invierno."
            : options.channel === "online"
              ? "Primero buscamos en tu armario. Si falta una capa, podrás comparar precios y gastos de envío."
              : "Primero buscamos en tu armario. Si falta una capa, podrás comparar tiendas de tu zona.",
        )}
      </p>
      <div className={u.fields}>
        <label>
          {t("Presupuesto máximo (€)")}
          <input
            name="budget"
            ref={focusOnMount}
            inputMode="decimal"
            required
            placeholder="45,00"
            value={amount}
            maxLength={9}
            aria-invalid={submitted && budget === null}
            onChange={(event) => {
              setSubmitted(false);
              setAmount(event.target.value);
            }}
          />
          {submitted && budget === null && (
            <span role="alert">
              {t("Introduce un importe en euros con hasta dos decimales.")}
            </span>
          )}
        </label>
        <label>
          {t("Fecha del plan")}
          <input
            type="date"
            name="date"
            required
            min={today}
            value={options.day}
            onChange={(event) =>
              setOptions({ ...options, day: event.target.value })
            }
          />
        </label>
        <label>
          {t("Ocasión")}
          <select
            name="occasion"
            value={options.occasion}
            onChange={(event) =>
              setOptions({
                ...options,
                occasion: event.target.value as Options["occasion"],
              })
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
            name="weather"
            value={options.weather}
            onChange={(event) =>
              setOptions({
                ...options,
                weather: event.target.value as Options["weather"],
              })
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
          {t("Zona de España")}
          <select
            name="shoppingZone"
            value={region}
            onChange={(event) => setRegion(event.target.value)}
          >
            {regions.map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </select>
        </label>
        {catalog && (
          <label>
            {t("Precios para comparar")}
            <select
              name="priceSource"
              value={sample ? "sample" : "manual"}
              onChange={(event) => setSample(event.target.value === "sample")}
            >
              <option value="manual">{t("Mis estimaciones")}</option>
              <option value="sample">
                {t("Ejemplos de invierno · Precios simulados")}
              </option>
            </select>
          </label>
        )}
        {allowOnline && (
          <label>
            {t("Dónde buscar")}
            <select
              name="channel"
              value={options.channel}
              onChange={(event) =>
                setOptions({
                  ...options,
                  channel: event.target.value as Options["channel"],
                })
              }
            >
              <option value="online">{t("Por internet")}</option>
              <option value="local">{t("En tienda")}</option>
            </select>
          </label>
        )}
      </div>
      <fieldset className={u.locks}>
        <legend>{t("¿Qué prendas quieres mantener?")}</legend>
        {items.map((item) => (
          <label key={item.id} className={s.row}>
            <input
              type="checkbox"
              name="keep"
              value={item.id}
              checked={options.locked.includes(item.id)}
              onChange={(event) =>
                setOptions({
                  ...options,
                  locked: event.target.checked
                    ? [...options.locked, item.id]
                    : options.locked.filter((id) => id !== item.id),
                })
              }
            />
            {itemName(item, t)}
          </label>
        ))}
      </fieldset>
      <button className={s.primary}>{t("Ver qué cambiaría")}</button>
    </form>
  );
  return (
    <div className={u.panel}>
      {snapshot && (
        <p className={u.note}>
          {t("Demostración · Precios simulados, sin ofertas reales")}
        </p>
      )}
      {result ? (
        <section className={s.list}>
          <h3 className={u.heading} tabIndex={-1} ref={focusOnMount}>
            {t(options.occasion)} · {t(options.weather)} · {t(region)}
          </h3>
          {result.status === "search" ? (
            <ShopComparison result={result} budget={budget!} items={items} />
          ) : result.status === "options" || result.status === "reuse" ? (
            <Comparison
              items={items}
              result={result}
              budget={budget!}
              catalog={snapshot}
            />
          ) : (
            <p role="status">{t(messages[result.status])}</p>
          )}
          <button
            type="button"
            className={s.trySample}
            onClick={() => setSubmitted(false)}
          >
            {t("Cambiar preferencias")}
          </button>
        </section>
      ) : (
        fields
      )}
      {snapshot && (
        <p className={u.small}>
          {t("Invierno")} {snapshot.season.slice(-9)} ·{" "}
          {t("Catálogo actualizado el")} {snapshot.updated.slice(0, 10)}.{" "}
          {t(
            "Los precios y las existencias pueden cambiar. Compruébalos en la web de la tienda.",
          )}
        </p>
      )}
      <p className={u.small}>
        {t(
          "Probador virtual desactivado. No se envían fotos ni se consume cuota de IA.",
        )}
      </p>
    </div>
  );
}
