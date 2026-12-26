export type CameraSide = "user" | "environment";

export async function requestCamera(signal: AbortSignal, side: CameraSide) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: side },
      width: { ideal: 1280 },
      height: { ideal: 960 },
    },
    audio: false,
  });
  const stop = () => stream.getTracks().forEach((track) => track.stop());
  // A permission prompt can outlive the dialog that opened it.
  if (signal.aborted) {
    stop();
    return;
  }
  signal.addEventListener("abort", stop, { once: true });
  return stream;
}

export function cameraError(error: unknown) {
  switch (error instanceof Error && error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Permite el acceso a la cámara en tu navegador o elige una foto de la galería.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No se encontró una cámara disponible. Puedes elegir una foto de la galería.";
    case "NotReadableError":
      return "La cámara está ocupada. Cierra las otras aplicaciones que la usan y vuelve a intentarlo.";
    default:
      return "No se pudo abrir la cámara. Inténtalo de nuevo o elige una foto de la galería.";
  }
}
