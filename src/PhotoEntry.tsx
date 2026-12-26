import { useEffect, useRef, useState } from "react";
import { encodePhoto, thumbnail, type PhotoIntake } from "./photo";
import { recognizePhoto } from "./recognizePhoto";
import { genders, type Gender } from "./preferences";
import s from "./Studio.module.css";

export function PhotoEntry({
  accept,
  initialGender,
}: {
  accept: (intake: PhotoIntake, gender?: Gender) => void;
  initialGender?: Gender;
}) {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [skipRefinement, setSkipRefinement] = useState<() => void>();
  const [message, setMessage] = useState("");
  const [gender, setGender] = useState<Gender | "">(initialGender ?? "");

  useEffect(() => () => active.current?.abort(), []);

  async function load(file: File) {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setSkipRefinement(undefined);
    setMessage("");
    try {
      const source = await thumbnail(file).catch(() => undefined);
      if (request.signal.aborted) return;
      if (!source) {
        setMessage("Elige una imagen JPG, PNG o WebP de hasta 20 MB.");
        return;
      }
      const original = encodePhoto(source);
      const garments = await recognizePhoto(source, request.signal, (skip) =>
        setSkipRefinement(() => skip),
      ).catch(() => []);
      if (request.signal.aborted) return;
      accept({ original, garments }, gender || undefined);
    } catch {
      if (!request.signal.aborted)
        setMessage(
          "No se pudo abrir la foto. Prueba otra imagen o añade la prenda por texto.",
        );
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }

  return (
    <div className={s.list}>
      <p>
        Encuadra las prendas completas que quieras añadir. Tu dispositivo las
        detecta y recorta para que las revises antes de guardar.
      </p>
      <label>
        Género de las prendas de esta foto
        <select
          value={gender}
          disabled={busy}
          onChange={(event) => setGender(event.target.value as Gender | "")}
        >
          <option value="">Sin clasificar</option>
          {genders.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      {["Galería o archivo", "Cámara"].map((label, index) => (
        <label key={label} className={s.upload}>
          {label}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture={index ? "environment" : undefined}
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void load(file);
            }}
          />
        </label>
      ))}
      {busy && skipRefinement ? (
        <div>
          <p role="status" className={s.busyStatus}>
            <span className={s.spinner} aria-hidden="true" />
            Identificando la parte de arriba… La primera vez se descargan 51 MB.
          </p>
          <button
            type="button"
            className={s.trySample}
            onClick={skipRefinement}
          >
            Continuar sin esperar
          </button>
        </div>
      ) : (
        busy && (
          <p role="status" className={s.busyStatus}>
            <span className={s.spinner} aria-hidden="true" />
            Detectando prendas…
          </p>
        )
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
