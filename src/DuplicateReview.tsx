import { useState } from "react";
import { downloadBackup } from "./backup";
import { Photo } from "./Catalog";
import {
  planMerge,
  type DuplicateGroup,
  type GarmentMerge,
} from "./duplicates";
import type { Garment } from "./garments";
import { Modal } from "./Modal";
import type { Wardrobe } from "./storage";
import s from "./Studio.module.css";

function Preview({ item, label }: { item: Garment; label?: string }) {
  const number = label?.match(/N\.º \d+$/)?.[0];
  const details = [
    item.kind !== item.name && item.kind,
    item.color,
    item.secondaryColor,
    item.details,
    item.style,
    item.gender,
    item.season,
    item.size && "Talla " + item.size,
    item.composition,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <span className={s.picture}>
        {item.photo ? (
          <img alt="" src={item.photo} loading="lazy" />
        ) : (
          <Photo item={item} />
        )}
      </span>
      <span>
        <strong>{[item.name, number].filter(Boolean).join(" · ")}</strong>
        {details && <small>{details}</small>}
      </span>
    </>
  );
}

function previewMerge(data: Wardrobe, keep: string, remove: string) {
  try {
    return planMerge(data, keep, remove);
  } catch (error) {
    return error instanceof Error
      ? error
      : new Error("No se pueden fusionar estas fichas.");
  }
}

export function DuplicateReview({
  data,
  groups,
  labels,
  update,
  close,
}: {
  data: Wardrobe;
  groups: DuplicateGroup[];
  labels: Map<string, string>;
  update: (next: Wardrobe, merge: GarmentMerge) => Promise<boolean>;
  close: () => void;
}) {
  const [selection, setSelection] = useState<{
    group: DuplicateGroup;
    keep: Garment;
  }>();
  const [remove, setRemove] = useState<Garment>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const plan =
    selection && remove && previewMerge(data, selection.keep.id, remove.id);
  async function confirm() {
    if (busy || !plan || plan instanceof Error) return;
    setBusy(true);
    if (await update(plan.data, plan.merge)) {
      setSelection(undefined);
      setRemove(undefined);
      setDone(true);
    }
    setBusy(false);
  }
  return (
    <Modal
      key={done ? "done" : selection ? "review" : "list"}
      title={
        done
          ? "Prendas fusionadas"
          : selection
            ? "Confirmar fusión"
            : "Posibles duplicados"
      }
      garmentLayout
      close={() => {
        if (!busy) close();
      }}
      actions={
        done ? (
          <button className={s.primary} onClick={close}>
            Listo
          </button>
        ) : selection ? (
          <>
            <button
              disabled={busy}
              onClick={() => {
                setSelection(undefined);
                setRemove(undefined);
              }}
            >
              Volver
            </button>
            <button
              className={s.primary}
              disabled={busy || !plan || plan instanceof Error}
              onClick={() => void confirm()}
            >
              Fusionar dos fichas
            </button>
          </>
        ) : (
          <button onClick={close}>Cancelar</button>
        )
      }
    >
      <div className={s.duplicateReview}>
        {done ? (
          <p role="status">
            Se ha guardado una sola ficha. Todos tus conjuntos siguen en
            Guardados.
          </p>
        ) : !selection ? (
          <>
            <p>
              Elige la ficha que quieres conservar. Si son prendas distintas,
              puedes dejarlas como están.
            </p>
            {groups.map(({ reason, items }, index) => (
              <section key={reason + items[0].id}>
                <h3>
                  {reason === "photo"
                    ? "Misma foto y categoría"
                    : "Mismo nombre, categoría y color"}
                </h3>
                {items.map((item) => (
                  <button
                    type="button"
                    className={s.mergeItem}
                    key={item.id}
                    onClick={() =>
                      setSelection({ group: groups[index], keep: item })
                    }
                  >
                    <Preview item={item} label={labels.get(item.id)} />
                    <span>Conservar</span>
                  </button>
                ))}
              </section>
            ))}
          </>
        ) : (
          <>
            <section>
              <h3>Se conserva</h3>
              <div className={s.mergeItem}>
                <Preview
                  item={selection.keep}
                  label={labels.get(selection.keep.id)}
                />
              </div>
            </section>
            <section role="radiogroup" aria-label="Ficha que se eliminará">
              <h3>Elige la ficha que se eliminará</h3>
              {selection.group.items
                .filter((item) => item.id !== selection.keep.id)
                .map((item) => (
                  <label key={item.id} className={s.mergeItem}>
                    <Preview item={item} label={labels.get(item.id)} />
                    <input
                      type="radio"
                      name="duplicate"
                      checked={remove?.id === item.id}
                      disabled={busy}
                      onChange={() => setRemove(item)}
                    />
                  </label>
                ))}
            </section>
            {plan instanceof Error ? (
              <p role="alert">{plan.message}</p>
            ) : (
              plan && (
                <div role="status">
                  {plan.affected.length ? (
                    <>
                      <p>Estos conjuntos pasarán a usar la ficha conservada.</p>
                      <ul>
                        {plan.affected.map((outfit) => (
                          <li key={outfit.id}>{outfit.name}</li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p>
                      La ficha que se eliminará no aparece en tus conjuntos.
                    </p>
                  )}
                  <p>
                    Si un conjunto incluye ambas fichas, la prenda aparecerá una
                    sola vez. Se descartan la foto y los datos de la ficha
                    eliminada.
                  </p>
                </div>
              )
            )}
            <button
              className={s.trySample}
              onClick={() => downloadBackup(data)}
            >
              Descargar copia antes de fusionar
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
