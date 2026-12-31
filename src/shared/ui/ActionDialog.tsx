import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslator } from "../i18n/language";
import { Modal } from "./Modal";
import s from "./Studio.module.css";

type Props = {
  title: string;
  children: ReactNode;
  close: () => void;
  action?: { label: string; run: () => void; busy?: boolean };
};

export function ActionDialog({ title, children, close, action }: Props) {
  const t = useTranslator();
  const description = useId();
  const dismiss = useRef<HTMLButtonElement>(null);
  // The dialog must be open before a child can receive focus.
  useLayoutEffect(() => {
    dismiss.current?.focus();
  }, []);
  return (
    <Modal
      title={title}
      describedBy={description}
      close={() => {
        if (!action?.busy) close();
      }}
      garmentLayout="sheet"
      actions={
        <>
          <button
            type="button"
            ref={dismiss}
            disabled={action?.busy}
            onClick={close}
          >
            {t(action ? "Cancelar" : "Listo")}
          </button>
          {action && (
            <button
              type="button"
              className={s.primary}
              disabled={action.busy}
              onClick={action.run}
            >
              {action.label}
            </button>
          )}
        </>
      }
    >
      <p id={description}>{children}</p>
    </Modal>
  );
}
