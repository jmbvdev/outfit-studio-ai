import { useRef, useState } from "react";
import { cropPhoto, type CropEdges } from "./photo";
import s from "./Studio.module.css";

const edges = [
  ["top", "Borde superior", "bottom"],
  ["bottom", "Borde inferior", "top"],
  ["left", "Borde izquierdo", "right"],
  ["right", "Borde derecho", "left"],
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
    <fieldset className={s.crop}>
      <legend>Encuadre de la prenda</legend>
      <p>
        Mueve los bordes para centrar la prenda. Si la llevas puesta, deja la
        cara fuera del encuadre.
      </p>
      <div className={s.cropFrame}>
        <img
          ref={image}
          alt="Foto con el encuadre seleccionado"
          src={source}
          onLoad={() => setReady(true)}
          onError={() => setError(true)}
        />
        <span
          aria-hidden="true"
          style={{
            inset:
              crop.top +
              "% " +
              crop.right +
              "% " +
              crop.bottom +
              "% " +
              crop.left +
              "%",
          }}
        />
      </div>
      {edges.map(([edge, label, opposite]) => (
        <label key={edge}>
          {label}
          <input
            type="range"
            autoFocus={edge === "top"}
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
          No se pudo recortar la foto. Puedes volver a la imagen anterior.
        </p>
      )}
      <div className={s.footer}>
        <button type="button" onClick={onCancel}>
          Cancelar recorte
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
          Aplicar recorte
        </button>
      </div>
    </fieldset>
  );
}
