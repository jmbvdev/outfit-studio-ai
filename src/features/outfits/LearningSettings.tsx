import l from "./LearningSettings.module.css";
import { useTranslator } from "../../shared/i18n/language";
import { useState, useRef } from "react";
import { ActionDialog } from "../../shared/ui/ActionDialog";
import type { Learning } from "../../domain/learning";
import s from "../../shared/ui/Studio.module.css";

export function LearningSettings({
  learning,
  configure,
}: {
  learning: Learning;
  configure: (setting: { enabled: boolean } | { reset: true }) => Promise<void>;
}) {
  const t = useTranslator();

  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const toggle = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  async function change(setting: Parameters<typeof configure>[0]) {
    setBusy(true);
    setMessage("");
    try {
      await configure(setting);
      if ("reset" in setting) {
        setMessage(t("Aprendizaje borrado."));
        requestAnimationFrame(() => toggle.current?.focus());
      }
    } catch {
      setMessage(t("No se pudo actualizar el aprendizaje en este navegador."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className={l.learningSettings}>
      <legend>{t("Aprendizaje local")}</legend>
      <p>
        {t(
          "Usa tus conjuntos guardados y cambios de prenda para afinar futuras propuestas. Tus elecciones se guardan en este navegador.",
        )}
      </p>
      <label className={s.row}>
        {t("Aprender de mis elecciones")}
        <input
          ref={toggle}
          name="rememberPreferences"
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
          onClick={() => setConfirming(true)}
        >
          {t("Borrar aprendizaje")}
        </button>
      )}
      {confirming && (
        <ActionDialog
          title={t("Borrar aprendizaje")}
          close={() => setConfirming(false)}
          action={{
            label: t("Borrar aprendizaje"),
            run: () => {
              setConfirming(false);
              void change({ reset: true });
            },
          }}
        >
          {t("¿Borrar lo aprendido? Conservarás tus prendas y conjuntos.")}
        </ActionDialog>
      )}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
