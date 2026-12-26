import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import s from "./Studio.module.css";

function open(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

function openGarmentDialog(dialog: HTMLDialogElement | null) {
  const close = open(dialog);
  const viewport = window.visualViewport;
  if (!dialog || !viewport) return close;

  const fitViewport = () => {
    if (viewport.scale !== 1) {
      dialog.style.removeProperty("--garment-viewport-height");
      dialog.style.removeProperty("--garment-viewport-top");
      return;
    }
    dialog.style.setProperty(
      "--garment-viewport-height",
      `${viewport.height}px`,
    );
    dialog.style.setProperty(
      "--garment-viewport-top",
      `${viewport.offsetTop}px`,
    );
  };

  fitViewport();
  viewport.addEventListener("resize", fitViewport);
  viewport.addEventListener("scroll", fitViewport);
  return () => {
    viewport.removeEventListener("resize", fitViewport);
    viewport.removeEventListener("scroll", fitViewport);
    close?.();
  };
}

export function Modal({
  title,
  children,
  close,
  garmentLayout,
  actions,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  garmentLayout?: boolean;
  actions?: ReactNode;
}) {
  const heading = useId();
  return (
    <dialog
      ref={garmentLayout ? openGarmentDialog : open}
      className={garmentLayout ? s.garmentDialog : undefined}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className={s.row}>
        <h2 id={heading}>{title}</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {garmentLayout ? (
        <div className={s.garmentDialogBody}>{children}</div>
      ) : (
        children
      )}
      {actions && <div className={s.garmentActions}>{actions}</div>}
    </dialog>
  );
}
