import { needsCategoryConfirmation } from "./catalogReference";
import { genders, type Gender } from "./preferences";
import type { ReviewGarment } from "./photoReview";
import { KindOptions } from "./KindOptions";
import s from "./Studio.module.css";
import { details } from "./details";
import { seasons, styleCues, type Garment, type Kind } from "./garments";

export function GarmentFields({
  item,
  change,
}: {
  item: Garment;
  change: (patch: Partial<Garment>) => void;
}) {
  const attributes = item.details
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <>
      <label>
        Estilo
        <select
          value={item.style ?? ""}
          onChange={(e) => change({ style: e.target.value || undefined })}
        >
          <option value="">Sin definir</option>
          {Object.keys(styleCues).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Temporada
        <select
          value={item.season ?? ""}
          onChange={(e) => change({ season: e.target.value || undefined })}
        >
          <option value="">Sin definir</option>
          {seasons.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {(["Material", "Corte y largo"] as const).map((field) => {
        const values = details[field].map((entry) => entry.split("|")[0]);
        const current = attributes.find((value) => values.includes(value));
        return (
          <label key={field}>
            {field}
            <select
              value={current ?? ""}
              onChange={(e) =>
                change({
                  details: [
                    ...attributes.filter((v) => v !== current),
                    e.target.value,
                  ]
                    .filter(Boolean)
                    .join(", "),
                })
              }
            >
              <option value="">Sin definir</option>
              {values.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        );
      })}
    </>
  );
}

export function GarmentClassification({
  item,
  change,
}: {
  item: ReviewGarment;
  change: (patch: Partial<ReviewGarment>) => void;
}) {
  const { review } = item;
  const confirmCategory = needsCategoryConfirmation(item);
  return (
    <>
      <label>
        Categoría
        <select
          value={confirmCategory ? "" : item.kind}
          required={confirmCategory && review?.selected}
          aria-describedby={confirmCategory ? "category-" + item.id : undefined}
          onChange={(event) => {
            const kind = event.target.value as Kind;
            change({
              kind,
              ...(review && {
                name:
                  (item.name === item.original || item.name === item.kind) &&
                  kind !== "Otra"
                    ? kind
                    : item.name,
                review: {
                  ...review,
                  detectedKind: undefined,
                  chosenBase: undefined,
                },
              }),
            });
          }}
        >
          {confirmCategory && (
            <option value="" disabled>
              Confirmar
            </option>
          )}
          <KindOptions allowUnknown />
        </select>
      </label>
      <label>
        Género de la prenda
        <select
          value={item.gender ?? ""}
          onChange={(event) =>
            change({ gender: (event.target.value as Gender) || undefined })
          }
        >
          <option value="">Sin clasificar</option>
          {genders.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      {confirmCategory && (
        <p className={s.reviewNote} role="status" id={"category-" + item.id}>
          La foto sugiere «{item.kind}». Elige esa categoría u otra para ver las
          referencias y guardar la ficha.
        </p>
      )}
      {review && !confirmCategory && !review.needsCategory && (
        <p className={s.reviewNote}>
          {item.gender === "Unisex"
            ? "Unisex prioriza cortes neutros cuando están disponibles."
            : "El género es opcional y orienta las referencias del catálogo."}
        </p>
      )}
    </>
  );
}
