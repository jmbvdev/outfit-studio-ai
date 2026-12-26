import { useState } from "react";
import { ReferenceImage } from "./Catalog";
import { referenceFor, referencesFor } from "./catalogReference";
import { finishLabels } from "./catalogFinishes";
import type { PhotoChoice, ReviewGarment } from "./photoReview";
import type { Kind } from "./garments";
import s from "./Studio.module.css";

export function PhotoReviewPicture({
  item,
  review,
  onChoice,
  onConfirmKind,
}: {
  item: ReviewGarment;
  review: NonNullable<ReviewGarment["review"]>;
  onChoice: (choice: PhotoChoice, base?: number) => void;
  onConfirmKind: (kind: Kind, base: number) => void;
}) {
  const matches = referencesFor(item);
  const reference = referenceFor(item, matches);
  const key = JSON.stringify(reference);
  const [failedBases, setFailedBases] = useState<number[]>([]);
  const failed = reference && failedBases.includes(reference.base);
  const alternatives = matches.filter(
    (match) => !failedBases.includes(match.base),
  );
  const availableReference = failed ? undefined : reference;
  const fallback = item.photo ? "cutout" : "original";
  const { choice, original } = review;
  const selected =
    choice === "reference" && availableReference
      ? choice
      : choice === "original"
        ? choice
        : fallback;
  const options = [
    ...(availableReference
      ? [{ value: "reference" as const, label: "Imagen de referencia" }]
      : []),
    ...(item.photo ? [{ value: "cutout" as const, label: "Recorte" }] : []),
    { value: "original" as const, label: "Foto original" },
  ];
  return (
    <div className={s.photoReview}>
      <div className={s.preview + " " + s.photoReviewImage}>
        {selected === "reference" && availableReference ? (
          <ReferenceImage
            key={key}
            reference={availableReference}
            onError={() => {
              setFailedBases((previous) => [
                ...previous,
                availableReference.base,
              ]);
              onChoice(fallback);
            }}
          />
        ) : (
          <img
            src={selected === "original" ? original : item.photo}
            alt={
              selected === "original" ? "Foto original" : "Recorte de la prenda"
            }
          />
        )}
      </div>
      {matches.length > 1 && alternatives.length > 0 && (
        <div
          className={s.references}
          role="group"
          aria-label="Referencias del catálogo"
        >
          {alternatives.map((match, index) => (
            <button
              type="button"
              key={match.base}
              aria-label={`Elegir referencia ${index + 1} de ${alternatives.length}`}
              aria-description={finishLabels.get(match.base) ?? match.kind}
              title={finishLabels.get(match.base) ?? match.kind}
              aria-pressed={
                selected === "reference" && match.base === reference?.base
              }
              onClick={() => onChoice("reference", match.base)}
            >
              <ReferenceImage
                reference={match}
                onError={() => {
                  if (match.base !== reference?.base)
                    setFailedBases((previous) => [...previous, match.base]);
                }}
              />
            </button>
          ))}
        </div>
      )}
      {selected === "reference" && availableReference?.approximate && (
        <div className={s.finish} aria-live="polite">
          <p>
            Referencia aproximada · {availableReference.kind}
            {!item.color && " · Color por confirmar"}
          </p>
          {item.kind !== availableReference.kind && (
            <button
              type="button"
              className={s.trySample}
              onClick={() =>
                onConfirmKind(availableReference.kind, availableReference.base)
              }
            >
              Usar categoría «{availableReference.kind}»
            </button>
          )}
        </div>
      )}
      {selected === "reference" &&
        availableReference &&
        !availableReference.approximate &&
        finishLabels.has(availableReference.base) && (
          <p className={s.finish} aria-live="polite">
            {finishLabels.get(availableReference.base)}
          </p>
        )}
      <div
        role="radiogroup"
        aria-label="Imagen para la ficha"
        className={s.photoOptions}
      >
        {options.map(({ value, label }) => (
          <label key={value}>
            <input
              type="radio"
              name={"photo-" + item.id}
              checked={value === selected}
              onChange={() => onChoice(value)}
            />
            {label}
          </label>
        ))}
      </div>
      {failed ? (
        <p role="status">
          No se pudo cargar la imagen de referencia. Puedes continuar con tu
          foto.
        </p>
      ) : (
        !availableReference && (
          <p>
            No hay una referencia para esta combinación. Puedes usar tu foto.
          </p>
        )
      )}
    </div>
  );
}
