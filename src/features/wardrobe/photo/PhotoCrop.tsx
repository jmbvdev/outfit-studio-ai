import { useTranslator } from "../../../shared/i18n/language";
import { useRef, useState } from "react";
import { cropPhoto, type CropEdges } from "./photo";
import { Modal } from "../../../shared/ui/Modal";
import s from "../../../shared/ui/Studio.module.css";

const edges = [
  ["top", "Arriba", "bottom"],
  ["bottom", "Abajo", "top"],
  ["left", "Izquierda", "right"],
  ["right", "Derecha", "left"],
] as const;

export function PhotoCrop({
  source,
  onApply,
  onCancel,
}: {
  source: string;
  onApply: (photo: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslator();

  const image = useRef<HTMLImageElement>(null);
  const [crop, setCrop] = useState<CropEdges>({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  return (
    <Modal
      title={t("Ajustar encuadre")}
      garmentLayout
      close={onCancel}
      actions={
        <>
          <button type="button" onClick={onCancel}>
            {t("Cancelar")}
          </button>
          <button
            type="button"
            className={s.primary}
            disabled={!ready || !Object.values(crop).some(Boolean)}
            onClick={() => {
              if (!image.current) return;
              try {
                onApply(cropPhoto(image.current, crop));
              } catch {
                setError(true);
              }
            }}
          >
            {t("Aplicar recorte")}
          </button>
        </>
      }
    >
      <div className={s.crop}>
        <div className={s.cropStage}>
          <div className={s.cropFrame}>
            <img
              ref={image}
              alt={t("Foto con el encuadre seleccionado")}
              src={source}
              onLoad={() => setReady(true)}
              onError={() => setError(true)}
            />
            <span
              aria-hidden="true"
              style={{
                inset: `${crop.top}% ${crop.right}% ${crop.bottom}% ${crop.left}%`,
              }}
            />
          </div>
        </div>
        <div className={s.cropControls}>
          <p>{t("Mueve los bordes para dejar solo la prenda.")}</p>
          {edges.map(([edge, label, opposite]) => (
            <label key={edge}>
              <span>
                {t(label)} <small aria-hidden="true">{crop[edge]} %</small>
              </span>
              <input
                type="range"
                aria-valuetext={crop[edge] + " %"}
                min={0}
                max={90 - crop[opposite]}
                value={crop[edge]}
                onChange={(event) =>
                  setCrop({ ...crop, [edge]: event.target.valueAsNumber })
                }
              />
            </label>
          ))}
          {error && (
            <p role="alert">
              {t(
                "No se pudo recortar la foto. Puedes volver a la imagen anterior.",
              )}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
