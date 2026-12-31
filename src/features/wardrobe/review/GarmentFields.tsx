import { useTranslator } from "../../../shared/i18n/language";
import { needsCategoryConfirmation } from "../../../catalog/catalogReference";
import { genders, type Gender } from "../../../domain/preferences";
import type { ReviewGarment } from "./photoReview";
import { ChoiceField } from "../../../shared/ui/ChoiceField";
import { categories, attributes as detailChoices } from "../../../domain/choices";
import s from "../../../shared/ui/Studio.module.css";

import { seasons, styleCues, type Garment } from "../../../domain/garments";

export function GarmentFields({
  item,
  change,
}: {
  item: Garment;
  change: (patch: Partial<Garment>) => void;
}) {
  const t = useTranslator();

  const attributes = item.details
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <>
      <label>
        {t("Estilo")}
        <select
          name="garmentStyle"
          value={item.style ?? ""}
          onChange={(e) => change({ style: e.target.value || undefined })}
        >
          <option value="">{t("Sin definir")}</option>
          {Object.keys(styleCues).map((v) => (
            <option key={v} value={v}>
              {t(v)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Temporada")}
        <select
          name="garmentSeason"
          value={item.season ?? ""}
          onChange={(e) => change({ season: e.target.value || undefined })}
        >
          <option value="">{t("Sin definir")}</option>
          {seasons.map((v) => (
            <option key={v} value={v}>
              {t(v)}
            </option>
          ))}
        </select>
      </label>
      {(["Material", "Corte y largo"] as const).map((field) => {
        const choices = detailChoices.filter((entry) => entry.group === field);
        const values = new Set(choices.map((c) => c.value));
        return (
          <label key={field}>
            {t(field)}
            <ChoiceField
              label={t(field)}
              placeholder={t("Sin definir")}
              choices={choices}
              multiple
              selected={attributes.filter((value) => values.has(value))}
              onChange={(selected) =>
                change({
                  details: [
                    ...attributes.filter((v) => !values.has(v)),
                    ...selected,
                  ].join(", "),
                })
              }
            />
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
  const t = useTranslator();

  const { review } = item;
  const confirmCategory = needsCategoryConfirmation(item);
  return (
    <>
      <label>
        {t("Categoría")}
        <ChoiceField
          label={t("Categoría")}
          placeholder={t("Confirmar")}
          choices={categories}
          id={"choose-category-" + item.id}
          describedBy={confirmCategory ? "category-" + item.id : undefined}
          selected={confirmCategory ? [] : [item.kind]}
          onChange={([kind]) => {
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
        />
      </label>
      {confirmCategory && (
        <p className={s.reviewNote} role="status" id={"category-" + item.id}>
          {t("La foto sugiere «")}
          {t(item.kind)}
          {t(
            "». Elige esa categoría u otra para ver las referencias y guardar la ficha.",
          )}
        </p>
      )}
    </>
  );
}

export function GarmentGender({
  item,
  change,
}: {
  item: ReviewGarment;
  change: (patch: Partial<ReviewGarment>) => void;
}) {
  const t = useTranslator();
  const { review } = item;
  return (
    <>
      <label>
        {t("Género de la prenda")}
        <select
          name="garmentGender"
          value={item.gender ?? ""}
          onChange={(event) =>
            change({ gender: (event.target.value as Gender) || undefined })
          }
        >
          <option value="">{t("Sin clasificar")}</option>
          {genders.map((value) => (
            <option key={value} value={value}>
              {t(value)}
            </option>
          ))}
        </select>
      </label>
      {review && !needsCategoryConfirmation(item) && !review.needsCategory && (
        <p className={s.reviewNote}>
          {item.gender === "Unisex"
            ? t("Unisex prioriza cortes neutros cuando están disponibles.")
            : t(
                "El género es opcional y orienta las referencias del catálogo.",
              )}
        </p>
      )}
    </>
  );
}
