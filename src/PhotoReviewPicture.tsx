import { useState } from "react";
import { ReferenceImage } from "./Catalog";
import {
  referenceFor,
  type PhotoChoice,
  type ReviewGarment,
} from "./photoReview";
import s from "./Studio.module.css";

export function PhotoReviewPicture({
  item,
  review,
  onChoice,
}: {
  item: ReviewGarment;
  review: NonNullable<ReviewGarment["review"]>;
  onChoice: (choice: PhotoChoice) => void;
}) {
  const reference = referenceFor(item);
  const key = reference && reference.kind + "/" + reference.color;
  const [failedKey, setFailedKey] = useState<string>();
  const failed = !!key && key === failedKey;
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
    ...(item.photo ? [{ value: "cutout" as const, label: "Recorte" }] : []),
    { value: "original" as const, label: "Foto original" },
    ...(availableReference
      ? [{ value: "reference" as const, label: "Imagen de referencia" }]
      : []),
  ];
  return (
    <div className={s.photoReview}>
      <div className={s.preview + " " + s.photoReviewImage}>
        {selected === "reference" && availableReference ? (
          <ReferenceImage
            reference={availableReference}
            onError={() => {
              setFailedKey(key);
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
          <p>Sin imagen de referencia para este tipo y color.</p>
        )
      )}
    </div>
  );
}
