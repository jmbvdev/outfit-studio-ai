import { useState } from "react";
import { useTranslator } from "../../shared/i18n/language";
import { ActionDialog } from "../../shared/ui/ActionDialog";
import type { Garment } from "../../domain/garments";
import type { WardrobeScreenProps } from "../../domain/wardrobeModel";
import { removeGarments } from "./review/deletion";

export function RemovalDialog({
  items: removing,
  data,
  onRemove,
  close,
  onDeleted,
}: {
  items: Garment[];
  data: WardrobeScreenProps["data"];
  onRemove: WardrobeScreenProps["update"];
  close: () => void;
  onDeleted: () => void;
}) {
  const t = useTranslator();
  const [deleting, setDeleting] = useState(false);
  const removal = removeGarments(
    data,
    new Set(removing.map((item) => item.id)),
  );
  const affectedOutfits = data.outfits.length - removal.outfits.length;
  async function confirmRemoval() {
    if (deleting) return;
    setDeleting(true);
    try {
      if (await onRemove(removal)) {
        onDeleted();
        requestAnimationFrame(() => {
          if (document.activeElement === document.body)
            (
              document.getElementById("undo-notice") ??
              document.getElementById("wardrobe-title")
            )?.focus();
        });
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ActionDialog
      title={t(removing.length === 1 ? "Eliminar prenda" : "Eliminar prendas")}
      close={close}
      action={{
        label: t(deleting ? "Eliminando…" : "Eliminar"),
        busy: deleting,
        run: confirmRemoval,
      }}
    >
      {t("¿Eliminar ")}
      {removing.length === 1
        ? t("«") + removing[0].name + t("»")
        : removing.length + t(" prendas de ejemplo")}
      {t(" del armario?")}
      {affectedOutfits > 0 &&
        t(" También se eliminarán los conjuntos que usan esas prendas (") +
          affectedOutfits +
          ")."}
    </ActionDialog>
  );
}
