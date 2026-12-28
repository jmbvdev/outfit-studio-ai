import { useTranslator } from "../../../shared/i18n/language";
import { useMemo } from "react";
import { ReferenceImage } from "../../../catalog/Catalog";
import { focusReviewField } from "./ReviewCard";
import { referenceFor, referencesFor } from "../../../catalog/catalogReference";
import { finishLabels } from "../../../catalog/catalogFinishes";
import type { PhotoChoice, ReviewGarment } from "./photoReview";
import type { Kind } from "../../../domain/garments";
import s from "../../../shared/ui/Studio.module.css";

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
  const t = useTranslator();
  function finish(base: number, fallback = "") {
    const label = finishLabels.get(base);
    if (!label) return t(fallback);
    const translated = t(label.toLowerCase());
    return translated === label.toLowerCase()
      ? t(label)
      : translated[0].toUpperCase() + translated.slice(1);
  }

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
      ? [{ value: "reference" as const, label: t("Imagen de referencia") }]
      : []),
    ...(item.photo ? [{ value: "cutout" as const, label: t("Recorte") }] : []),
    { value: "original" as const, label: t("Foto original") },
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
              selected === "original"
                ? t("Foto original")
                : t("Recorte de la prenda")
            }
          />
        )}
      </div>
      {matches.length > 1 && (
        <div
          className={showCuts ? `${s.references} ${s.shirtCuts}` : s.references}
          role="group"
          aria-label={t("Referencias del catálogo")}
        >
          {matches.map((match, index) => (
            <button
              type="button"
              key={match.base}
              aria-label={
                t("Elegir referencia ") +
                (index + 1) +
                t(" de ") +
                matches.length
              }
              aria-description={
                showCuts
                  ? t(shirtCuts.get(match.base) ?? match.kind)
                  : finish(match.base, match.kind)
              }
              title={
                showCuts
                  ? t(shirtCuts.get(match.base) ?? match.kind)
                  : finish(match.base, match.kind)
              }
              aria-pressed={
                selected === "reference" &&
                match.base === availableReference?.base
              }
              onClick={() => onChoice("reference", match.base)}
            >
              <ReferenceImage reference={match} />
              {showCuts && (
                <small>{t(shirtCuts.get(match.base) ?? match.kind)}</small>
              )}
            </button>
          ))}
        </div>
      )}
      {selected === "reference" && availableReference?.approximate && (
        <div className={s.finish} aria-live="polite">
          <p>
            {t("Referencia aproximada ·")} {t(availableReference.kind)}
            {!item.color && t(" · Color por confirmar")}
          </p>
          {item.kind !== availableReference.kind && (
            <button
              type="button"
              className={s.trySample}
              onClick={() =>
                onConfirmKind(availableReference.kind, availableReference.base)
              }
            >
              {t("Usar categoría «")}
              {t(availableReference.kind)}
              {t("»")}
            </button>
          )}
        </div>
      )}
      {selected === "reference" &&
        availableReference &&
        !availableReference.approximate &&
        finishLabels.has(availableReference.base) && (
          <p className={s.finish} aria-live="polite">
            {finish(availableReference.base)}
          </p>
        )}
      {options.length > 1 && (
        <div
          role="radiogroup"
          aria-label={t("Imagen para la ficha")}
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
      {!availableReference && (
        <p>
          {review.needsCategory
            ? t("Elige una categoría o escribe el nombre para ver referencias.")
            : t(
                "Sin referencia para esta prenda. Revisa la categoría o continúa con tu foto.",
              )}
        </p>
      )}
      {!availableReference && (
        <button
          className={s.trySample}
          type="button"
          onClick={() => focusReviewField("choose-category-" + item.id)}
        >
          {t("Revisar categoría")}
        </button>
      )}
      {selected === "reference" && review.texture && (
        <label className={s.reviewSelection}>
          <input
            type="checkbox"
            checked={review.useTexture !== false}
            onChange={(event) => onTexture(event.target.checked)}
          />
          {t("Usar textura del recorte")}
        </label>
      )}
    </div>
  );
}
