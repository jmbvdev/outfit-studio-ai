import type { ReactNode } from "react";
import { useTranslator } from "../../shared/i18n/language";
import { Modal } from "../../shared/ui/Modal";
import s from "../../shared/ui/Studio.module.css";
import { genders, type Gender } from "../../domain/preferences";
import type { Garment } from "../../domain/garments";
import { Photo } from "../../catalog/Catalog";
import { displayName } from "../../domain/garmentName";
import { detailText } from "./review/detailText";

type Dismissible = { close: () => void };
export function SampleDetails({
  sample,
  close,
}: Dismissible & { sample: Garment }) {
  const t = useTranslator();
  return (
    <Modal title={t(sample.name)} close={close}>
      <div className={s.list}>
        <div className={s.preview + " " + s.photoReviewImage}>
          <Photo item={sample} />
        </div>
        <p>{t("Prenda de ejemplo · Solo lectura")}</p>
        <p>
          <strong>{t("Categoría")}</strong> · {t(sample.kind)}
        </p>
        {sample.color && (
          <p>
            <strong>{t("Color")}</strong> · {t(sample.color)}
            {sample.secondaryColor && " / " + t(sample.secondaryColor)}
          </p>
        )}
        {sample.details && (
          <p>
            <strong>{t("Detalles")}</strong> ·{" "}
            {detailText(sample.details, t, "display")}
          </p>
        )}
      </div>
    </Modal>
  );
}
export function StackPicker({
  stack,
  labels,
  close,
  pick,
}: Dismissible & {
  stack: Garment[];
  labels: ReadonlyMap<string, string>;
  pick: (item: Garment) => void;
}) {
  const t = useTranslator();
  return (
    <Modal title={t("Misma imagen")} close={close}>
      <div className={s.list}>
        {stack[0].photo ? (
          <img className={s.preview} alt="" src={stack[0].photo} />
        ) : (
          <div className={s.preview + " " + s.photoReviewImage}>
            <Photo item={stack[0]} />
          </div>
        )}
        <p>{t("Elige la prenda que quieres editar.")}</p>
        {stack.map((item) => (
          <button
            key={item.id}
            className={s.distinct}
            onClick={() => {
              close();
              pick(item);
            }}
          >
            {displayName(item, t)} {labels.get(item.id)}
          </button>
        ))}
      </div>
    </Modal>
  );
}
export function FashionSettings({
  preferences,
  prefer,
  close,
  children,
}: Dismissible & {
  preferences: Gender[];
  prefer: (next: Gender[]) => void;
  children: ReactNode;
}) {
  const t = useTranslator();
  return (
    <Modal title={t("Preferencias de moda")} close={close}>
      <div className={s.list}>
        <p>
          {t(
            "Elige qué prendas priorizar al crear conjuntos. Con «Todas» se incluyen por igual las prendas sin clasificar. Puedes asignar el género en cada ficha.",
          )}
        </p>
        <label className={s.row}>
          {t("Todas")}
          <input
            type="checkbox"
            name="allStyles"
            checked={!preferences.length}
            onChange={() => prefer([])}
          />
        </label>
        {genders.map((g) => (
          <label key={g} className={s.row}>
            {t("Moda " + g.toLowerCase())}
            <input
              type="checkbox"
              name="preferredStyles"
              value={g}
              checked={preferences.includes(g)}
              onChange={(e) =>
                prefer(
                  e.target.checked
                    ? [...preferences, g]
                    : preferences.filter((p) => p !== g),
                )
              }
            />
          </label>
        ))}
        {children}
        <button className={s.primary} onClick={close}>
          {t("Listo")}
        </button>
      </div>
    </Modal>
  );
}
