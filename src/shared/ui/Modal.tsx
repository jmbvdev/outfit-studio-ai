import { useTranslator } from "../i18n/language";
import { useId, useRef, type MouseEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import s from "./Studio.module.css";

function open(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

function openAboveKeyboard(dialog: HTMLDialogElement | null) {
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

function onBackdrop(event: MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return false;
  const { left, top, right, bottom } = dialog.getBoundingClientRect();
  return (
    event.clientX < left ||
    event.clientX >= right ||
    event.clientY < top ||
    event.clientY >= bottom
  );
}

export function Modal({
  title,
  children,
  close,
  garmentLayout,
  fitKeyboard,
  actions,
  actionsClassName,
  describedBy,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  garmentLayout?: boolean | "sheet";
  fitKeyboard?: boolean;
  actions?: ReactNode;
  actionsClassName?: string;
  describedBy?: string;
}) {
  const t = useTranslator();

  const heading = useId();
  const pressedOutside = useRef(false);
  return (
    <dialog
      ref={garmentLayout || fitKeyboard ? openAboveKeyboard : open}
      className={garmentLayout ? s.garmentDialog : undefined}
      data-sheet={garmentLayout === "sheet" || undefined}
      aria-labelledby={heading}
      aria-describedby={describedBy}
      onPointerDown={(event) => {
        pressedOutside.current = event.button === 0 && onBackdrop(event);
      }}
      onPointerCancel={() => {
        pressedOutside.current = false;
      }}
      onClick={(event) => {
        const dismiss = pressedOutside.current && onBackdrop(event);
        pressedOutside.current = false;
        if (dismiss) close();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
    >
      <div className={s.row}>
        <h2 id={heading}>{title}</h2>
        <button type="button" aria-label={t("Cerrar")} onClick={close}>
          <X />
        </button>
      </div>
      {garmentLayout ? (
        <div className={s.garmentDialogBody}>{children}</div>
      ) : (
        children
      )}
      {actions && (
        <div
          className={[s.garmentActions, actionsClassName]
            .filter(Boolean)
            .join(" ")}
        >
          {actions}
        </div>
      )}
    </dialog>
  );
}
