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
  useEffect(() => () => active.current?.abort(), []);
  async function load(file: File) {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setOriginal("");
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
  const photo = useOriginal || !result ? original : result;
  return (
    <div className={s.list}>
      <p>
        Fotografía una sola prenda sobre un fondo liso. La foto se procesa en tu
        dispositivo.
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
        <p role="status">
          Quitando el fondo… La primera vez se descargan unos 16 MB.
        </p>
      )}
      {message && <p role="alert">{message}</p>}
      {photo && (
        <>
          <img
            className={s.preview}
            src={photo}
            alt={useOriginal || !result ? "Foto original" : "Recorte sin fondo"}
          />
          {result && (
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
      )}
    </div>
  );
}
