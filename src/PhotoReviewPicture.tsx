import { useMemo } from "react";
import { ReferenceImage } from "./Catalog";
import { referenceFor, referencesFor } from "./catalogReference";
import { finishLabels } from "./catalogFinishes";
import type { PhotoChoice, ReviewGarment } from "./photoReview";
import type { Kind } from "./garments";
import s from "./Studio.module.css";

const shirtCuts = new Map([
  [112, "Entallada"],
  [0, "Clásica"],
  [2, "De vestir"],
]);

export function PhotoReviewPicture({
  item,
  review,
  onChoice,
  onConfirmKind,
  onTexture,
}: {
  item: ReviewGarment;
  review: NonNullable<ReviewGarment["review"]>;
  onChoice: (choice: PhotoChoice, base?: number) => void;
  onConfirmKind: (kind: Kind, base: number) => void;
  onTexture: (enabled: boolean) => void;
}) {
  const matches = useMemo(() => referencesFor(item), [item]);
  const showCuts = matches.every(
    (match) => match.kind === "Camisa" && shirtCuts.has(match.base),
  );
  const availableReference = referenceFor(item, matches);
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
            key={availableReference.base}
            reference={availableReference}
            showNotice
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
      {matches.length > 1 && (
        <div
          className={showCuts ? `${s.references} ${s.shirtCuts}` : s.references}
          role="group"
          aria-label="Referencias del catálogo"
        >
          {matches.map((match, index) => (
            <button
              type="button"
              key={match.base}
              aria-label={`Elegir referencia ${index + 1} de ${matches.length}`}
              aria-description={
                showCuts
                  ? shirtCuts.get(match.base)
                  : (finishLabels.get(match.base) ?? match.kind)
              }
              title={
                showCuts
                  ? shirtCuts.get(match.base)
                  : (finishLabels.get(match.base) ?? match.kind)
              }
              aria-pressed={
                selected === "reference" &&
                match.base === availableReference?.base
              }
              onClick={() => onChoice("reference", match.base)}
            >
              <ReferenceImage reference={match} />
              {showCuts && <small>{shirtCuts.get(match.base)}</small>}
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
      {options.length > 1 && (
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
      )}
      {!availableReference && review.needsCategory && (
        <p>Elige una categoría o escribe el nombre para ver referencias.</p>
      )}
      {selected === "reference" && review.texture && (
        <label className={s.reviewSelection}>
          <input
            type="checkbox"
            checked={review.useTexture !== false}
            onChange={(event) => onTexture(event.target.checked)}
          />
          Usar textura del recorte
        </label>
      )}
    </div>
  );
}
