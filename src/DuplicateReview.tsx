import { useState } from "react";
import { downloadBackup } from "./backup";
import { Photo } from "./Catalog";
import {
  mostComplete,
  planMerge,
  type Comparison,
  type GarmentMerge,
} from "./duplicates";
import { displayName } from "./garmentName";
import { tokenize, type Garment } from "./garments";
import { Modal } from "./Modal";
import type { Wardrobe } from "./storage";
import s from "./Studio.module.css";

function usage(item: Garment, data: Wardrobe) {
  const count = data.outfits.filter((o) =>
    o.garmentIds.includes(item.id),
  ).length;
  return count
    ? count === 1
      ? "En 1 conjunto"
      : "En " + count + " conjuntos"
    : "Sin conjuntos";
}

function Preview({
  item,
  data,
  caption,
}: {
  item: Garment;
  data?: Wardrobe;
  caption?: string;
}) {
  const name = displayName(item);
  const named = new Set(tokenize(name).map((t) => t.color));
  const info = [
    item.kind !== "Otra" && item.kind,
    item.color && !named.has(item.color) && item.color,
    !named.has(item.secondaryColor) && item.secondaryColor,
    item.details,
    item.style,
    item.gender,
    item.season,
    item.size && "Talla " + item.size,
    item.composition,
  ]
    .filter((x) => x && !name.toLowerCase().includes(x.toLowerCase()))
    .join(", ");
  return (
    <>
      {caption && <strong>{caption}</strong>}
      <div className={s.picture}>
        {item.photo ? <img alt="" src={item.photo} /> : <Photo item={item} />}
      </div>
      <strong>{name}</strong>
      {info && <small>{info}</small>}
      {data && <small>{usage(item, data)}</small>}
    </>
  );
}

export function IntakeComparison({
  existing,
  item,
  data,
  exact,
  reuse,
  separate,
}: {
  existing: Garment;
  item: Garment;
  data: Wardrobe;
  exact: boolean;
  reuse: () => void;
  separate: () => void;
}) {
  return (
    <section className={s.intakeMatch}>
      <h3>
        {exact ? "Esta foto ya está en tu armario" : "¿Es la misma prenda?"}
      </h3>
      <div className={s.pair}>
        <div>
          <Preview item={existing} data={data} caption="Tu armario" />
        </div>
        <div>
          <Preview item={item} caption="Nueva foto" />
        </div>
      </div>
      <p>
        {exact
          ? "Para guardar otra prenda de esta foto, cambia el recorte."
          : "Coinciden la categoría y el color. Compara las fotos antes de guardar."}
      </p>
      <button type="button" className={s.primary} onClick={reuse}>
        Usar prenda existente
      </button>
      <button type="button" className={s.trySample} onClick={separate}>
        {exact ? "Ajustar recorte" : "Son prendas distintas"}
      </button>
    </section>
  );
}

export type ResolvePair = (
  next: Wardrobe,
  merge?: GarmentMerge,
) => Promise<() => Promise<void>>;
type Props = {
  data: Wardrobe;
  pairs: Comparison[];
  resolvePair: ResolvePair;
  close: () => void;
};
type Receipt = { undo: () => Promise<void>; merged: boolean };

export function DuplicateReview({ data, pairs, resolvePair, close }: Props) {
  const [receipt, setReceipt] = useState<Receipt>();
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = pairs[index] ?? pairs[0];
  async function run(action: () => Promise<Receipt | undefined>) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      setReceipt(await action());
    } catch (err) {
      setError(
        err instanceof Error && !(err instanceof DOMException)
          ? err.message
          : "No se pudo guardar. Comprueba el espacio disponible.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return (
      <Modal
        title={receipt.merged ? "Prendas unificadas" : "Prendas distintas"}
        garmentLayout
        close={() => {
          if (!busy) close();
        }}
        actions={
          <>
            <button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await receipt.undo();
                  return undefined;
                })
              }
            >
              Deshacer
            </button>
            <button
              disabled={busy}
              className={s.primary}
              onClick={() => {
                if (!pairs.length) return close();
                setIndex(0);
                setReceipt(undefined);
                setError("");
              }}
            >
              {pairs.length ? "Seguir revisando" : "Listo"}
            </button>
          </>
        }
      >
        <p role="status">
          {receipt.merged
            ? "Tus conjuntos siguen en Guardados. Puedes deshacer la unión antes de salir de esta pantalla."
            : "Las dos prendas siguen en el armario. No volveremos a preguntarte por esta pareja."}
        </p>
        {error && <p role="alert">{error}</p>}
      </Modal>
    );
  if (!current) return null;
  return (
    <PairReview
      key={JSON.stringify(current.items.map((x) => x.id))}
      data={data}
      pair={current}
      busy={busy}
      error={error}
      progress={pairs.length > 1 ? index + 1 + " de " + pairs.length : ""}
      close={() => {
        if (!busy) close();
      }}
      skip={() => {
        if (index + 1 >= pairs.length) return close();
        setError("");
        setIndex(index + 1);
      }}
      decide={(next, merge) =>
        void run(async () => ({
          undo: await resolvePair(next, merge),
          merged: !!merge,
        }))
      }
    />
  );
}

function PairReview({
  data,
  pair,
  busy,
  error,
  progress,
  close,
  skip,
  decide,
}: {
  data: Wardrobe;
  pair: Comparison;
  busy: boolean;
  error: string;
  progress: string;
  close: () => void;
  skip: () => void;
  decide: (next: Wardrobe, merge?: GarmentMerge) => void;
}) {
  const [a, b] = pair.items;
  const [keep, setKeep] = useState(() => mostComplete(pair.items));
  const other = keep.id === a.id ? b : a;
  let plan: ReturnType<typeof planMerge> | undefined;
  let warning = "";
  try {
    plan = planMerge(data, keep.id, other.id);
  } catch (reason) {
    warning =
      reason instanceof Error
        ? reason.message
        : "No se pueden unificar estas prendas.";
  }
  return (
    <Modal
      title="Revisar prendas"
      garmentLayout
      close={close}
      actions={
        <>
          <button disabled={busy} onClick={skip}>
            Ahora no
          </button>
          <button
            className={s.primary}
            disabled={busy || !plan}
            onClick={() => plan && decide(plan.data, plan.merge)}
          >
            Unificar prendas
          </button>
        </>
      }
    >
      <div className={s.duplicateReview}>
        <div>
          <h3>¿Es la misma prenda?</h3>
          <p>
            {progress && progress + " · "}
            {pair.reason === "photo"
              ? "La foto es idéntica."
              : "Coinciden el nombre, la categoría y el color."}
          </p>
        </div>
        <div
          className={s.pair}
          role="radiogroup"
          aria-label="Elige qué prenda conservar"
        >
          {pair.items.map((item, i) => (
            <label key={item.id}>
              <Preview item={item} data={data} />
              <span>
                <input
                  type="radio"
                  name="keep"
                  aria-label={
                    "Conservar " + displayName(item) + ", opción " + (i + 1)
                  }
                  checked={keep.id === item.id}
                  disabled={busy}
                  onChange={() => setKeep(item)}
                />
                Conservar
              </span>
            </label>
          ))}
        </div>
        <div aria-live="polite">
          <p>
            <strong>Se mantienen todos tus conjuntos.</strong> Se descartarán la
            foto y los datos de la otra ficha.
          </p>
          {warning && <p role="alert">{warning}</p>}
          {plan && plan.affected.length > 0 && (
            <details>
              <summary>
                {plan.affected.length === 1
                  ? "Ver el conjunto que se actualizará"
                  : "Ver los " +
                    plan.affected.length +
                    " conjuntos que se actualizarán"}
              </summary>
              <ul>
                {plan.affected.map((o) => (
                  <li key={o.id}>{o.name}</li>
                ))}
              </ul>
              Si tenía ambas fichas, la prenda aparecerá una sola vez.
            </details>
          )}
        </div>
        <button
          className={s.distinct}
          disabled={busy}
          onClick={() =>
            decide({
              ...data,
              distinct: [...(data.distinct ?? []), [a.id, b.id]],
            })
          }
        >
          Son prendas distintas
        </button>
        <button
          className={s.trySample}
          disabled={busy}
          onClick={() => downloadBackup(data)}
        >
          Descargar copia de seguridad
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
