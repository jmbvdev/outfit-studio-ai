import { PhotoCrop } from "./PhotoCrop";
import { useEffect, useRef, useState } from "react";
import { thumbnail, cutout, encodePhoto } from "./photo";
import s from "./Studio.module.css";

export function PhotoEntry({
  accept,
}: {
  accept: (photo: string, name: string) => void;
}) {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [original, setOriginal] = useState("");
  const [result, setResult] = useState("");
  const [useOriginal, setUseOriginal] = useState(false);
  const [name, setName] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [manual, setManual] = useState("");
  const adjustButton = useRef<HTMLButtonElement>(null);
  function closeCrop() {
    setAdjusting(false);
    requestAnimationFrame(() => adjustButton.current?.focus());
  }
  useEffect(() => () => active.current?.abort(), []);
  async function load(file: File) {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setOriginal("");
    setManual("");
    setAdjusting(false);
    setMessage("");
    setResult("");
    setUseOriginal(false);
    try {
      const image = await thumbnail(file);
      if (request.signal.aborted) return;
      setOriginal(encodePhoto(image));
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
  const photo = manual || (useOriginal || !result ? original : result);
  return (
    <div className={s.list}>
      <p>
        Sube una foto de la prenda. Si la llevas puesta, puedes ajustar el
        encuadre antes de guardar. La foto se procesa en tu dispositivo.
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
          Quitando el fondo… La primera vez se descargan unos 16 MB.
        </p>
      )}
      {message && <p role="alert">{message}</p>}
      {adjusting ? (
        <PhotoCrop
          source={original}
          onCancel={closeCrop}
          onApply={(selected) => {
            active.current?.abort();
            setBusy(false);
            setMessage("");
            setManual(selected);
            closeCrop();
          }}
        />
      ) : (
        photo && (
          <>
            <img
              className={s.preview}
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
              onClick={() => setAdjusting(true)}
            >
              Ajustar encuadre
            </button>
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
              onClick={() => accept(photo, name.trim())}
            >
              Revisar prenda
            </button>
          </>
        )
      )}
    </div>
  );
}
