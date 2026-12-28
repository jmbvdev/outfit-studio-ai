import { useTranslator } from "../../../shared/i18n/language";
import { useEffect, useId, useRef, useState } from "react";
import type { GuidedRequest, GuidedResponse } from "./guided.worker";
import type { PhotoMark } from "./guidedMask";
import { encodeGuidedMask, guidedPixels } from "./guidedCanvas";
import s from "../../../shared/ui/Studio.module.css";

type Phase = "loading" | "preparing" | "ready" | "finding" | "error";
const statusText = {
  loading: "Cargando el modelo de recorte…",
  preparing: "Preparando la foto…",
  ready: "",
  finding: "Buscando el contorno…",
  error:
    "No se pudo completar el recorte por puntos. Puedes volver y ajustar el encuadre.",
};
const limit = 8;
const initialCursor = { x: 0.5, y: 0.5 };
const withinImage = (position: number) =>
  Math.min(0.999, Math.max(0.001, position));

export function GuidedPhoto({
  source,
  onApply,
  onCancel,
}: {
  source: string;
  onApply: (photo: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslator();

  const hint = useId();
  const worker = useRef<Worker | null>(null);
  const timeout = useRef<number | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("loading");
  const [marks, setMarks] = useState<PhotoMark[]>([]);
  const [keep, setKeep] = useState(true);
  const [cursor, setCursor] = useState(initialCursor);
  const [choices, setChoices] = useState<string[]>([]);
  const [selection, setSelection] = useState(0);
  const busy =
    phase === "loading" || phase === "preparing" || phase === "finding";
  const canMark = phase === "ready" && marks.length < limit;

  useEffect(
    () => () => {
      window.clearTimeout(timeout.current);
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  function fail() {
    window.clearTimeout(timeout.current);
    worker.current?.terminate();
    worker.current = null;
    setPhase("error");
  }

  function post(message: GuidedRequest, transfer: Transferable[] = []) {
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(fail, 60000);
    worker.current?.postMessage(message, transfer);
  }

  function prepare(photo: HTMLImageElement) {
    if (worker.current) return;
    try {
      const engine = new Worker(
        new URL("./guided.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = engine;
      engine.onerror = fail;
      engine.onmessage = ({ data }: MessageEvent<GuidedResponse>) => {
        if (worker.current !== engine) return;
        if (data.type === "processing") {
          setPhase("preparing");
          return;
        }
        window.clearTimeout(timeout.current);
        if (data.type === "error") {
          fail();
          return;
        }
        if (data.type === "result") {
          try {
            setChoices(data.masks.map((mask) => encodeGuidedMask(photo, mask)));
            setSelection(0);
          } catch {
            fail();
            return;
          }
        }
        setPhase("ready");
      };
      const pixels = guidedPixels(photo);
      post(
        {
          type: "prepare",
          pixels,
          width: photo.naturalWidth,
          height: photo.naturalHeight,
        },
        [pixels.buffer],
      );
    } catch {
      fail();
    }
  }

  function refine(next: PhotoMark[]) {
    setMarks(next);
    setChoices([]);
    if (!next.some((mark) => mark.keep)) {
      setKeep(true);
      return;
    }
    setPhase("finding");
    post({ type: "refine", marks: next });
  }

  return (
    <fieldset className={s.guided}>
      <legend>{t("Recorte por puntos")}</legend>
      <p id={hint}>
        {t(
          "Marca la prenda con «Conservar» y las zonas sobrantes con «Quitar». Con teclado, mueve el punto con las flechas y pulsa Intro.",
        )}
      </p>
      <div className={s.guidedModes}>
        <button
          type="button"
          aria-pressed={keep}
          disabled={busy || phase === "error"}
          onClick={() => setKeep(true)}
        >
          {t("Conservar")}
        </button>
        <button
          type="button"
          aria-pressed={!keep}
          disabled={
            busy || phase === "error" || !marks.some((mark) => mark.keep)
          }
          onClick={() => setKeep(false)}
        >
          {t("Quitar")}
        </button>
      </div>
      <button
        type="button"
        className={s.guidedSource}
        aria-label={
          keep
            ? t("Marcar una zona para conservar")
            : t("Marcar una zona para quitar")
        }
        aria-describedby={hint}
        aria-disabled={!canMark}
        autoFocus
        onKeyDown={(event) => {
          const step = event.shiftKey ? 0.005 : 0.02;
          const dx =
            event.key === "ArrowRight"
              ? step
              : event.key === "ArrowLeft"
                ? -step
                : 0;
          const dy =
            event.key === "ArrowDown"
              ? step
              : event.key === "ArrowUp"
                ? -step
                : 0;
          if (!dx && !dy) return;
          event.preventDefault();
          setCursor({
            x: withinImage(cursor.x + dx),
            y: withinImage(cursor.y + dy),
          });
        }}
        onClick={(event) => {
          if (!canMark) return;
          const frame = event.currentTarget.getBoundingClientRect();
          const point =
            event.detail === 0
              ? cursor
              : {
                  x: withinImage((event.clientX - frame.left) / frame.width),
                  y: withinImage((event.clientY - frame.top) / frame.height),
                };
          refine([...marks, { ...point, keep }]);
        }}
      >
        <img
          alt=""
          src={source}
          onLoad={(event) => prepare(event.currentTarget)}
          onError={fail}
        />
        {marks.map((mark, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={s.guidedPoint}
            data-kind={mark.keep ? "keep" : "remove"}
            style={{ left: mark.x * 100 + "%", top: mark.y * 100 + "%" }}
          >
            {mark.keep ? "+" : "−"}
          </span>
        ))}
        <span
          aria-hidden="true"
          className={s.guidedCursor}
          style={{ left: cursor.x * 100 + "%", top: cursor.y * 100 + "%" }}
        />
      </button>
      <button
        type="button"
        className={s.trySample}
        disabled={busy || !marks.length || phase === "error"}
        onClick={() => refine(marks.slice(0, -1))}
      >
        {t("Deshacer punto")}
      </button>
      <p role="status" className={s.busyStatus}>
        {busy && <span className={s.spinner} aria-hidden="true" />}
        {t(statusText[phase] ?? "") ||
          (choices.length
            ? t("Recorte listo para revisar.")
            : marks.length === limit
              ? t("Deshaz un punto para seguir ajustando.")
              : marks.length
                ? t("Prueba a marcar otro punto de la prenda.")
                : "")}
      </p>
      {choices.length > 0 && (
        <div>
          <img
            className={s.guidedPreview}
            src={choices[selection]}
            alt={t("Vista previa del recorte seleccionado")}
          />
          {choices.length > 1 && (
            <div
              className={s.guidedChoices}
              role="group"
              aria-label={t("Opciones de recorte")}
            >
              {choices.map((photo, index) => (
                <button
                  type="button"
                  key={index}
                  aria-label={t("Recorte ") + (index + 1)}
                  aria-pressed={selection === index}
                  onClick={() => setSelection(index)}
                >
                  <img src={photo} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className={s.footer}>
        <button type="button" onClick={onCancel}>
          {t("Volver a la foto")}
        </button>
        <button
          type="button"
          className={s.primary}
          disabled={busy || !choices[selection]}
          onClick={() => onApply(choices[selection])}
        >
          {t("Usar este recorte")}
        </button>
      </div>
    </fieldset>
  );
}
