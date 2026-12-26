import { useState } from "react";
import type { Learning } from "./learning";
import s from "./Studio.module.css";

export function LearningSettings({
  learning,
  configure,
}: {
  learning: Learning;
  configure: (setting: { enabled: boolean } | { reset: true }) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function change(setting: Parameters<typeof configure>[0]) {
    setBusy(true);
    setMessage("");
    try {
      await configure(setting);
      if ("reset" in setting) setMessage("Aprendizaje borrado.");
    } catch {
      setMessage("No se pudo actualizar el aprendizaje en este navegador.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className={s.learningSettings}>
      <legend>Aprendizaje local</legend>
      <p>
        Usa tus conjuntos guardados y cambios de prenda para afinar futuras
        propuestas. Tus elecciones se guardan en este navegador.
      </p>
      <label className={s.row}>
        Aprender de mis elecciones
        <input
          type="checkbox"
          checked={learning.enabled}
          disabled={busy}
          onChange={(event) => void change({ enabled: event.target.checked })}
        />
      </label>
      {learning.history.length > 0 && (
        <button
          type="button"
          className={s.trySample}
          disabled={busy}
          onClick={() => {
            if (
              window.confirm(
                "¿Borrar lo aprendido? Conservarás tus prendas y conjuntos.",
              )
            )
              void change({ reset: true });
          }}
        >
          Borrar aprendizaje
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
