import { GuidedPhoto } from "./GuidedPhoto";
import { PhotoCrop } from "./PhotoCrop";
import { useEffect, useRef, useState } from "react";
import {
  thumbnail,
  cutout,
  detectPhotoColors,
  encodePhoto,
  hasTransparentBackground,
} from "./photo";
import { separatePhoto, type PhotoDraft } from "./separatePhoto";
import s from "./Studio.module.css";

const photoModes = [
  ["single", "Prenda sola"],
  ["worn", "Prenda puesta"],
  ["separate", "Separar varias prendas"],
] as const;
type PhotoMode = (typeof photoModes)[number][0];

export function PhotoEntry({
  accept,
}: {
  accept: (items: PhotoDraft[]) => void;
}) {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [original, setOriginal] = useState("");
  const [result, setResult] = useState("");
  const [useOriginal, setUseOriginal] = useState(false);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<PhotoMode>("single");
  const worn = mode === "worn";
  const separating = mode === "separate";
  const [adjusting, setAdjusting] = useState<"frame" | "points">();
  const [manual, setManual] = useState("");
  const adjustButton = useRef<HTMLButtonElement>(null);
  const guidedButton = useRef<HTMLButtonElement>(null);
  const preview = useRef<HTMLImageElement>(null);
  function selectMode(next: PhotoMode) {
    if (next === mode) return;
    if (separating || next === "separate") {
      setOriginal("");
      setResult("");
      setManual("");
      setMessage("");
      setUseOriginal(false);
      setAdjusting(undefined);
    }
    setMode(next);
  }
  function closeCrop() {
    setAdjusting(undefined);
    requestAnimationFrame(() =>
      (adjusting === "points" ? guidedButton : adjustButton).current?.focus(),
    );
  }
  useEffect(() => () => active.current?.abort(), []);
  async function load(file: File) {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setOriginal("");
    setManual("");
    setAdjusting(undefined);
    setMessage("");
    setResult("");
    setUseOriginal(false);
    try {
      const image = await thumbnail(file);
      if (request.signal.aborted) return;
      const encoded = encodePhoto(image);
      setOriginal(encoded);
      if (separating) {
        try {
          const garments = await separatePhoto(image, encoded, request.signal);
          if (!request.signal.aborted) accept(garments);
        } catch {
          if (!request.signal.aborted)
            setMessage(
              "No se pudo separar la chaqueta del pantalón. Prueba otra foto de frente y de cuerpo entero, o elige Prenda puesta para recortar una sola.",
            );
        }
        return;
      }
      if (worn) {
        setAdjusting("points");
        return;
      }
      if (hasTransparentBackground(image)) return;
      try {
        const photo = await cutout(image, request.signal);
        if (!request.signal.aborted) setResult(photo);
      } catch {
        if (!request.signal.aborted)
          setMessage(
            "No se pudo separar el fondo. Puedes usar la foto original o elegir otra.",
          );
      }
    } catch {
      if (!request.signal.aborted)
        setMessage("Elige una imagen JPG, PNG o WebP de hasta 20 MB.");
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  function applyCrop(selected: string) {
    active.current?.abort();
    setBusy(false);
    setMessage("");
    setManual(selected);
    closeCrop();
  }
  const photo = separating
    ? ""
    : manual || (useOriginal || !result ? original : result);
  if (adjusting === "points") {
    return (
      <GuidedPhoto source={original} onCancel={closeCrop} onApply={applyCrop} />
    );
  }
  return (
    <div className={s.list}>
      <div
        className={s.guidedModes + " " + s.photoModes}
        role="group"
        aria-label="Tipo de foto"
      >
        {photoModes.map(([value, name]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            disabled={busy}
            onClick={() => selectMode(value)}
          >
            {name}
          </button>
        ))}
      </div>
      <p>
        {separating
          ? "Sube una foto de frente y de cuerpo entero. Si se ven la camiseta bajo la chaqueta y los dos zapatos, también se intentarán recortar en tu dispositivo."
          : worn
            ? "Marca la prenda en la foto. La primera vez se descargan 44 MB para el recorte por puntos."
            : "Fotografía una sola prenda. La foto se procesa en tu dispositivo."}
      </p>
      {["Galería o archivo", "Cámara"].map((label, i) => (
        <label key={label} className={s.upload}>
          {label}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture={i ? "environment" : undefined}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void load(file);
            }}
          />
        </label>
      ))}
      {busy && (
        <p role="status" className={s.busyStatus}>
          <span className={s.spinner} aria-hidden="true" />
          {separating
            ? "Separando las prendas…"
            : worn
              ? "Preparando la foto…"
              : "Quitando el fondo… La primera vez se descargan unos 16 MB."}
        </p>
      )}
      {message && <p role="alert">{message}</p>}
      {adjusting === "frame" ? (
        <PhotoCrop source={original} onCancel={closeCrop} onApply={applyCrop} />
      ) : (
        photo && (
          <>
            <img
              className={s.preview}
              ref={preview}
              src={photo}
              alt={
                manual
                  ? "Foto con encuadre ajustado"
                  : useOriginal || !result
                    ? "Foto original"
                    : "Recorte sin fondo"
              }
            />
            <button
              ref={adjustButton}
              type="button"
              className={s.trySample}
              onClick={() => setAdjusting("frame")}
            >
              Ajustar encuadre
            </button>
            <div className={s.guidedEntry}>
              <button
                ref={guidedButton}
                type="button"
                className={s.trySample}
                onClick={() => {
                  active.current?.abort();
                  setBusy(false);
                  setMessage("");
                  setAdjusting("points");
                }}
              >
                Aislar prenda por puntos
              </button>
              <p>Para ropa puesta. La primera vez se descargan 44 MB.</p>
            </div>
            {manual && (
              <button
                type="button"
                className={s.link}
                onClick={() => setManual("")}
              >
                Restaurar encuadre
              </button>
            )}
            {!manual && result && (
              <button
                className={s.link}
                onClick={() => setUseOriginal(!useOriginal)}
              >
                {useOriginal ? "Usar recorte" : "Usar original"}
              </button>
            )}
            <label>
              Descripción opcional
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Camisa blanca de lino"
              />
            </label>
            <button
              className={s.primary}
              disabled={busy}
              onClick={() =>
                accept([
                  {
                    photo,
                    name: name.trim(),
                    colors: detectPhotoColors(preview.current),
                  },
                ])
              }
            >
              Revisar prenda
            </button>
          </>
        )
      )}
    </div>
  );
}
