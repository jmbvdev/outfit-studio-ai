import { useTranslator } from "../../shared/i18n/language";
import { useId, useRef, useState } from "react";
import { Download, HardDrive } from "lucide-react";
import { parseBackup, downloadBackup } from "../../data/backup";
import { Modal } from "../../shared/ui/Modal";
import type { WardrobeScreenProps } from "../../domain/wardrobeModel";
import type { Wardrobe } from "../../domain/wardrobeModel";
import s from "../../shared/ui/Studio.module.css";

const largeBackupBytes = 128 * 1024 * 1024;

export function Backup({ data, update }: WardrobeScreenProps) {
  const t = useTranslator();
  const summaryId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const reviewRequest = useRef<AbortController | null>(null);

  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Wardrobe>();
  const [error, setError] = useState(false);
  const [largeFile, setLargeFile] = useState<File>();
  const [busy, setBusy] = useState<"review" | "restore">();

  function choose(file: File) {
    setPreview(undefined);
    setError(false);
    if (file.size > largeBackupBytes) setLargeFile(file);
    else void review(file);
  }
  async function review(file: File) {
    setLargeFile(undefined);
    const request = new AbortController();
    reviewRequest.current = request;
    setBusy("review");
    try {
      const contents = await file.text();
      if (request.signal.aborted) return;
      const backup = parseBackup(contents);
      for (const garment of backup.garments) {
        if (!garment.photo) continue;
        const preview = new Image();
        preview.src = garment.photo;
        await preview.decode();
        if (request.signal.aborted) return;
        if (preview.naturalWidth > 1024 || preview.naturalHeight > 1024)
          throw new Error("Invalid photo dimensions");
      }
      setPreview(backup);
    } catch {
      if (!request.signal.aborted) setError(true);
    } finally {
      if (reviewRequest.current === request) {
        reviewRequest.current = null;
        setBusy(undefined);
      }
    }
  }
  function close() {
    reviewRequest.current?.abort();
    reviewRequest.current = null;
    setPreview(undefined);
    setError(false);
    setLargeFile(undefined);
    setBusy(undefined);
    setOpen(false);
  }
  async function restore() {
    if (!preview || busy) return;
    setBusy("restore");
    try {
      if (await update(preview)) close();
    } finally {
      setBusy(undefined);
    }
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
        <Modal
          title={t("Copia de seguridad")}
          close={() => {
            if (busy !== "restore") close();
          }}
        >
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
                ref={fileInput}
                type="file"
                accept=".json,application/json"
                aria-disabled={!!busy}
                onClick={(event) => {
                  if (busy) event.preventDefault();
                }}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file && !busy) choose(file);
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
            <div role="status" aria-atomic="true">
              {largeFile && (
                <p id={summaryId}>
                  {t("La copia supera los 128 MiB y puede tardar en abrirse.")}
                </p>
              )}
              {preview && (
                <p id={summaryId}>
                  {t("Se reemplazará todo el armario actual por")}{" "}
                  {preview.garments.length} {t("prendas y")}{" "}
                  {preview.outfits.length}{" "}
                  {t(
                    "conjuntos de la copia. Esta acción no se puede deshacer.",
                  )}
                </p>
              )}
            </div>
            {largeFile && (
              <button
                type="button"
                aria-describedby={summaryId}
                onClick={() => {
                  fileInput.current?.focus();
                  void review(largeFile);
                }}
              >
                {t("Revisar copia grande")}
              </button>
            )}
            {preview && (
              <>
                <button
                  className={s.primary}
                  disabled={!!busy}
                  aria-describedby={summaryId}
                  onClick={restore}
                >
                  {t("Reemplazar armario")}
                </button>
                <button disabled={busy === "restore"} onClick={close}>{t("Cancelar")}</button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
