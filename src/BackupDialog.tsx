import { useTranslator } from "./language";
import { useState } from "react";
import { Download, HardDrive } from "lucide-react";
import { parseBackup, downloadBackup } from "./backup";
import { Modal } from "./Modal";
import type { ScreenProps } from "./Closet";
import type { Wardrobe } from "./storage";
import s from "./Studio.module.css";

export function Backup({ data, update }: ScreenProps) {
  const t = useTranslator();

  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Wardrobe>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function review(file: File) {
    setPreview(undefined);
    setBusy(true);
    setError(false);
    try {
      const backup = parseBackup(await file.text());
      for (const garment of backup.garments) {
        if (!garment.photo) continue;
        const preview = new Image();
        preview.src = garment.photo;
        await preview.decode();
        if (preview.naturalWidth > 1024 || preview.naturalHeight > 1024)
          throw new Error("Invalid photo dimensions");
      }
      setPreview(backup);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  function close() {
    setPreview(undefined);
    setError(false);
    setOpen(false);
  }
  async function restore() {
    if (!preview) return;
    setBusy(true);
    if (await update(preview)) close();
    setBusy(false);
  }
  return (
    <>
      <button
        aria-label={t("Copia de seguridad")}
        title={t("Copia de seguridad")}
        onClick={() => setOpen(true)}
      >
        <HardDrive /> {t("Copia de seguridad")}
      </button>
      {open && (
        <Modal title={t("Copia de seguridad")} close={close}>
          <div className={s.list}>
            <p>
              {t(
                "Tu armario se guarda en este navegador. Descarga una copia para llevarlo a otro dispositivo.",
              )}
            </p>
            <button className={s.primary} onClick={() => downloadBackup(data)}>
              <Download />
              {t("Exportar JSON")}
            </button>
            <label>
              {t("Importar copia JSON")}
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void review(file);
                  event.target.value = "";
                }}
              />
            </label>
            {busy && (
              <p role="status" className={s.busyStatus}>
                <span className={s.spinner} aria-hidden="true" />
                {t("Procesando copia…")}
              </p>
            )}
            {error && (
              <p role="alert">
                {t("La copia no es válida. Tu armario sigue intacto.")}
              </p>
            )}
            {preview && (
              <>
                <p>
                  {t("Se reemplazará todo el armario actual por")}{" "}
                  {preview.garments.length} {t("prendas y")}{" "}
                  {preview.outfits.length}{" "}
                  {t(
                    "conjuntos de la copia. Esta acción no se puede deshacer.",
                  )}
                </p>
                <button className={s.primary} disabled={busy} onClick={restore}>
                  {t("Reemplazar armario")}
                </button>
                <button onClick={close}>{t("Cancelar")}</button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
