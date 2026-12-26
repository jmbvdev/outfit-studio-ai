import { useEffect, useRef, useState } from "react";
import { Camera, Image, SwitchCamera } from "lucide-react";
import { cameraError, requestCamera, type CameraSide } from "./camera";
import { cameraFrame, encodePhoto, thumbnail, type PhotoIntake } from "./photo";
import { recognizePhoto } from "./recognizePhoto";
import s from "./Studio.module.css";

export function PhotoEntry({
  accept,
}: {
  accept: (intake: PhotoIntake) => void;
}) {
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
        "La cámara no está disponible en este navegador. Elige una foto de la galería.",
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
              "Se desconectó la cámara. Vuelve a abrirla o usa la galería.",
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

  async function load(input: File | HTMLCanvasElement) {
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
        setMessage("Elige una imagen JPG, PNG o WebP de hasta 20 MB.");
        return;
      }
      const original = encodePhoto(source);
      const garments = await recognizePhoto(source, request.signal, (skip) =>
        setSkipRefinement(() => skip),
      ).catch(() => []);
      if (request.signal.aborted) return;
      accept({ original, garments });
    } catch {
      if (!request.signal.aborted)
        setMessage(
          "No se pudo abrir la foto. Prueba otra imagen o añade la prenda por texto.",
        );
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }

  if (camera)
    return (
      <div className={s.camera}>
        {!ready && (
          <p role="status" className={s.busyStatus}>
            <span className={s.spinner} aria-hidden="true" /> Abriendo la
            cámara…
          </p>
        )}
        {stream && (
          <video
            ref={video}
            muted
            autoPlay
            playsInline
            aria-label="Vista de la cámara"
            onPlaying={() => setReady(true)}
            onError={() => closeCamera(cameraError(undefined))}
          />
        )}
        <div className={s.cameraActions}>
          <button type="button" autoFocus onClick={() => closeCamera()}>
            Cancelar
          </button>
          {canSwitch && (
            <button
              type="button"
              aria-label="Cambiar cámara"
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
                void load(frame);
              } catch {
                closeCamera(
                  "No se pudo hacer la foto. Vuelve a abrir la cámara.",
                );
              }
            }}
          >
            Hacer foto
          </button>
        </div>
      </div>
    );
  return (
    <div className={s.list}>
      <p>
        Encuadra las prendas completas. Podrás revisar cada recorte antes de
        guardar.
      </p>
      <label className={s.upload}>
        <Image size={19} aria-hidden="true" /> Galería o archivo
        <input
          type="file"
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
        <Camera size={19} aria-hidden="true" /> Cámara
      </button>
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
