import { Check } from "lucide-react";
import { useTranslator } from "../../shared/i18n/language";
import { displayName } from "../../domain/garmentName";
import { colors, type Color, type Garment } from "../../domain/garments";
import { Photo } from "../../catalog/Catalog";
import { isSampleGarment } from "../../domain/sampleWardrobe";
import s from "../../shared/ui/Studio.module.css";

export function WardrobeGallery({
  rows,
  swatches,
  labels,
  shared,
  recentIds,
  demo,
  searching,
  openRow,
}: {
  rows: Garment[][];
  swatches: ReadonlyMap<string, Color>;
  labels: ReadonlyMap<string, string>;
  shared: ReadonlySet<string>;
  recentIds?: Set<string>;
  demo: boolean;
  searching: boolean;
  openRow: (row: Garment[]) => void;
}) {
  const t = useTranslator();
  return (
    <div className={s.gallery} aria-busy={searching}>
      {rows.map((row) => {
        const item = row[0];
        const swatch = swatches.get(item.id);
        return demo ? (
          <button
            type="button"
            className={s.card}
            key={item.id}
            onClick={() => openRow(row)}
            aria-haspopup="dialog"
          >
            <div className={s.picture}>
              <Photo item={item} />
            </div>
            <span>{t(item.name)}</span>
          </button>
        ) : (
          <button
            key={item.id}
            className={s.card}
            onClick={() => openRow(row)}
            id={"garment-" + item.id}
            aria-label={
              row.length > 1
                ? t("Ver ") +
                  row.length +
                  t(" fichas con esta imagen de ") +
                  displayName(item, t)
                : [t("Editar ") + displayName(item, t), labels.get(item.id)]
                    .filter(Boolean)
                    .join(", ")
            }
          >
            {recentIds && row.some((piece) => recentIds.has(piece.id)) && (
              <Check className={s.saveMark} aria-hidden="true" />
            )}
            <div className={s.picture}>
              {item.photo && (shared.has(item.id) || row.length > 1) ? (
                <img src={item.photo} alt="" loading="lazy" decoding="async" />
              ) : (
                <Photo item={item} />
              )}
            </div>
            <span>
              {displayName(item, t)}
              {row.length > 1 ? (
                <small className={s.cardDetail}>
                  {row.length} {t("fichas con esta imagen")}
                </small>
              ) : (
                labels.get(item.id) && (
                  <small className={s.cardDetail}>
                    {swatch && (
                      <i
                        aria-hidden="true"
                        style={{ backgroundColor: colors[swatch][0] }}
                      />
                    )}
                    {labels.get(item.id)}
                  </small>
                )
              )}
              {isSampleGarment(item.id) && <small>{t("De ejemplo")}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
