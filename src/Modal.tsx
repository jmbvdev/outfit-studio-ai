import type { ReactNode } from "react";
import { X } from "lucide-react";
import s from "./Studio.module.css";

function open(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <dialog ref={open} aria-labelledby="modal-heading" onCancel={close}>
      <div className={s.row}>
        <h2 id="modal-heading">{title}</h2>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
