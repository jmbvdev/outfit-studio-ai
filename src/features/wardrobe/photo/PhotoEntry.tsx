import { useTranslator } from "../../../shared/i18n/language";
import { useEffect, useRef, useState } from "react";
import { Check, Camera, Image, SwitchCamera } from "lucide-react";
import { cameraError, requestCamera, type CameraSide } from "./camera";
import { cameraFrame, encodePhoto, thumbnail, type PhotoIntake } from "./photo";
import s from "../../../shared/ui/Studio.module.css";

export function PhotoEntry({
  accept,
}: {
  accept: (intake: PhotoIntake) => void;
}) {
  const t = useTranslator();

  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [skipRefinement, setSkipRefinement] = useState<() => void>();
  const [message, setMessage] = useState("");
  const [camera, setCamera] = useState<CameraSide>();
  const [stream, setStream] = useState<MediaStream>();
  const [ready, setReady] = useState(false);
  const [canSwitch, setCanSwitch] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const [retry, setRetry] = useState<{
    intake: PhotoIntake;
    side?: CameraSide;
    failed: boolean;
  }>();

  useEffect(() => () => active.current?.abort(), []);

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream;
  }, [stream]);

  function closeCamera(message = "") {
    active.current?.abort();
    setCamera(undefined);
    setStream(undefined);
    setReady(false);
    setMessage(message);
    requestAnimationFrame(() => cameraButton.current?.focus());
  }

  async function openCamera(side: CameraSide) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage(
        t(
          "La cámara no está disponible en este navegador. Elige una foto de la galería.",
        ),
      );
      return;
    }
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    const { signal } = request;
    setMessage("");
    setCamera(side);
    setStream(undefined);
    setReady(false);
    setCanSwitch(false);
    try {
      const live = await requestCamera(signal, side);
      if (!live || signal.aborted) return;
      setStream(live);
      live
        .getVideoTracks()[0]
        ?.addEventListener(
          "ended",
          () =>
            closeCamera(
              t("Se desconectó la cámara. Vuelve a abrirla o usa la galería."),
            ),
          { signal },
        );
      navigator.mediaDevices
        .enumerateDevices?.()
        .then((devices) => {
          if (!signal.aborted)
            setCanSwitch(
              devices.filter((d) => d.kind === "videoinput").length > 1,
            );
        })
        .catch(() => {});
    } catch (error) {
      if (!signal.aborted) closeCamera(cameraError(error));
    }
  }

  async function load(input: File | HTMLCanvasElement, side?: CameraSide) {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setSkipRefinement(undefined);
    setMessage("");
    try {
      const source =
        input instanceof File
          ? await thumbnail(input).catch(() => undefined)
          : input;
      if (request.signal.aborted) return;
      if (!source) {
        setMessage(t("Elige una imagen JPG, PNG o WebP de hasta 20 MB."));
        return;
      }
      const original = encodePhoto(source);
      const garments = await import("./recognizePhoto")
        .then(({ recognizePhoto }) =>
          recognizePhoto(source, request.signal, (skip) =>
            setSkipRefinement(() => skip),
          ),
        )
        .catch(() => undefined);
      if (request.signal.aborted) return;
      if (!garments?.length || garments[0].partial) {
        setRetry({
          intake: { original, garments: garments ?? [] },
          side,
          failed: !garments,
        });
        return;
      }
      accept({ original, garments });
    } catch {
      if (!request.signal.aborted)
        setMessage(
          t(
            "No se pudo abrir la foto. Prueba otra imagen o añade la prenda por texto.",
          ),
        );
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }

  if (camera)
    return (
      <div className={s.camera}>
        {ready && (
          <p className={s.cameraHint}>
            {t("Deja espacio alrededor de la prenda. Evita la luz de fondo.")}
          </p>
        )}
        {!ready && (
          <p role="status" className={s.busyStatus}>
            <span className={s.spinner} aria-hidden="true" />{" "}
            {t("Abriendo la cámara…")}
          </p>
        )}
        {stream && (
          <video
            ref={video}
            muted
            autoPlay
            playsInline
            aria-label={t("Vista de la cámara")}
            onPlaying={() => setReady(true)}
            onError={() => closeCamera(cameraError(undefined))}
          />
        )}
        <div className={s.cameraActions}>
          <button type="button" autoFocus onClick={() => closeCamera()}>
            {t("Cancelar")}
          </button>
          {canSwitch && (
            <button
              type="button"
              aria-label={t("Cambiar cámara")}
              onClick={() =>
                void openCamera(
                  camera === "environment" ? "user" : "environment",
                )
              }
            >
              <SwitchCamera aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className={s.primary}
            disabled={!ready}
            onClick={() => {
              if (!video.current) return;
              try {
                const frame = cameraFrame(video.current);
                closeCamera();
                void load(frame, camera);
              } catch {
                closeCamera(
                  t("No se pudo hacer la foto. Vuelve a abrir la cámara."),
                );
              }
            }}
          >
            {t("Hacer foto")}
          </button>
        </div>
      </div>
    );
  if (retry && !busy) {
    const partial = retry.intake.garments[0];
    return (
      <div className={s.list}>
        <p role="status">
          {partial
            ? t(
                "La prenda se sale del encuadre. Puedes usar la parte visible o repetir la foto desde más lejos.",
              )
            : retry.failed && !navigator.onLine
              ? t(
                  "No se pudo analizar la foto sin conexión. Puedes completar la ficha a mano.",
                )
              : retry.failed
                ? t(
                    "No se pudo analizar la foto. Puedes volver a intentarlo o completar la ficha a mano.",
                  )
                : t(
                    "No se pudo aislar una prenda. Prueba con la prenda entera y con luz de frente.",
                  )}
        </p>
        <img
          className={s.preview}
          alt={
            partial ? t("Recorte parcial de la prenda") : t("Foto sin recortar")
          }
          src={partial?.photo ?? retry.intake.original}
        />
        <button
          type="button"
          className={s.primary}
          autoFocus
          onClick={() =>
            retry.side ? void openCamera(retry.side) : setRetry(undefined)
          }
        >
          {retry.side ? t("Repetir foto") : t("Elegir otra foto")}
        </button>
        <button
          type="button"
          className={s.upload}
          onClick={() => accept(retry.intake)}
        >
          {partial ? t("Usar parte visible") : t("Completar a mano")}
        </button>
        {retry.side && (
          <button
            type="button"
            className={s.trySample}
            onClick={() => {
              setRetry(undefined);
              setMessage("");
            }}
          >
            {t("Volver a la galería")}
          </button>
        )}
        {message && <p role="alert">{t(message)}</p>}
      </div>
    );
  }
  return (
    <div className={s.list}>
      <p>{t("Podrás revisar cada recorte antes de guardar.")}</p>
      <label className={s.upload}>
        <Image size={19} aria-hidden="true" /> {t("Galería o archivo")}
        <input
          type="file"
          name="garmentPhoto"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void load(file);
          }}
        />
      </label>
      <button
        ref={cameraButton}
        className={s.upload}
        type="button"
        disabled={busy}
        onClick={() => void openCamera("environment")}
      >
        <Camera size={19} aria-hidden="true" /> {t("Cámara")}
      </button>
      {!busy && (
        <div className={s.photoTips}>
          <strong>{t("Para una foto más clara")}</strong>
          <p>
            <Check aria-hidden="true" size={16} />
            {t("Deja un margen alrededor de cada prenda.")}
          </p>
          <p>
            <Check aria-hidden="true" size={16} />
            {t("Busca luz de frente y evita las sombras.")}
          </p>
          <p>
            <Check aria-hidden="true" size={16} />
            {t("Separa las prendas para que no se tapen.")}
          </p>
          <small>{t("Tus fotos se procesan en este dispositivo.")}</small>
        </div>
      )}
      {busy && skipRefinement ? (
        <div>
          <p role="status" className={s.busyStatus}>
            <span className={s.spinner} aria-hidden="true" />
            {t(
              "Identificando la parte de arriba… La primera vez se descargan 51 MB.",
            )}
          </p>
          <button
            type="button"
            className={s.trySample}
            onClick={skipRefinement}
          >
            {t("Continuar sin esperar")}
          </button>
        </div>
      ) : (
        busy && (
          <p role="status" className={s.busyStatus}>
            <span className={s.spinner} aria-hidden="true" />
            {t("Detectando prendas…")}
          </p>
        )
      )}
      {message && <p role="alert">{t(message)}</p>}
    </div>
  );
}
