import { ChevronDown } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Photo } from "../../../catalog/Catalog";
import { useTranslator } from "../../../shared/i18n/language";
import { selectedPhoto, type ReviewGarment } from "./photoReview";
import s from "../../../shared/ui/Studio.module.css";

// Also reveal a collapsed card before restoring focus after a crop or validation.
function reveal(element: HTMLElement | null) {
  const card = element?.closest("details");
  if (card) card.open = true;
}

export function focusReviewField(id: string) {
  const field = document.getElementById(id);
  reveal(field);
  field?.focus();
}

export function ReviewCard({
  item,
  first,
  busy,
  needsReview,
  select,
  children,
}: {
  item: ReviewGarment;
  first: boolean;
  busy: boolean;
  needsReview: boolean;
  select?: (checked: boolean) => void;
  children: ReactNode;
}) {
  const t = useTranslator();
  const heading = useId();
  const original = item.review ? t(item.original) : item.original;
  const name = item.name.trim() || original || t("esta ficha");
  const description = [
    t(item.kind),
    t(item.color),
    t(item.secondaryColor ?? ""),
  ]
    .filter(Boolean)
    .join(" · ");
  const photo = selectedPhoto(item);
  return (
    <div className={s.reviewCard}>
      {select && item.review && (
        <label className={s.includeItem}>
          <input
            type="checkbox"
            id={"review-select-" + item.id}
            checked={item.review.selected}
            aria-label={t("Guardar ") + name}
            disabled={busy}
            onChange={(event) => select(event.target.checked)}
          />
        </label>
      )}
      <details open={first}>
        <summary ref={needsReview ? reveal : undefined}>
          <span className={s.reviewThumb} aria-hidden="true">
            {photo ? <img src={photo} alt="" /> : <Photo item={item} />}
          </span>
          <span className={s.reviewCaption}>
            <strong id={heading}>{name}</strong>
            <small>{description}</small>
            {needsReview && <b>{t("Revisar ficha")}</b>}
            {item.review && !item.review.selected && (
              <small>{t("Sin seleccionar")}</small>
            )}
          </span>
          <ChevronDown aria-hidden="true" />
        </summary>
        <fieldset aria-labelledby={heading} disabled={busy}>
          {original && original !== name && (
            <span className={s.originalLine}>
              {t("Original")} · {original}
            </span>
          )}
          {children}
        </fieldset>
      </details>
    </div>
  );
}
