import { useTranslator } from "../i18n/language";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { findChoices, type Choice } from "./choiceSearch";
import { Modal } from "./Modal";
import s from "./ChoiceField.module.css";

type Props<T extends string> = {
  label: string;
  placeholder: string;
  choices: Choice<T>[];
  selected: T[];
  onChange: (selection: T[]) => void;
  multiple?: boolean;
  showPlaceholder?: boolean;
  clearable?: boolean;
  id?: string;
  describedBy?: string;
  autoFocus?: boolean;
};

function Swatch({ color }: { color?: string }) {
  return color ? (
    <i
      aria-hidden="true"
      className={s.swatch}
      style={{ backgroundColor: color }}
    />
  ) : null;
}

export function ChoiceField<T extends string>(props: Props<T>) {
  const t = useTranslator();
  const { label, placeholder, choices, selected, id, describedBy, autoFocus } =
    props;
  const [open, setOpen] = useState(false);
  const first = choices.find((choice) => choice.value === selected[0]);
  const names = selected.map((value) => {
    const label =
      choices.find((choice) => choice.value === value)?.label ?? value;
    return label === value ? t(label) : label;
  });
  const visible = props.showPlaceholder
    ? placeholder
    : (names[0] ?? placeholder);
  const count =
    !props.showPlaceholder && names.length > 1
      ? "+" + (names.length - 1)
      : undefined;
  const visibleName = count ? visible + " " + count : visible;
  const accessibleName = [
    ...new Set([label, visibleName]),
    ...names.filter((name) => name !== visible && name !== label),
  ].join(", ");
  return (
    <>
      <button
        type="button"
        className={s.trigger}
        id={id}
        autoFocus={autoFocus}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={describedBy}
        aria-label={accessibleName}
        onClick={() => setOpen(true)}
      >
        {!props.showPlaceholder && <Swatch color={first?.swatch} />}
        <b>{visible}</b>
        {count && <small>{count}</small>}
        <ChevronDown aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <ChoiceDialog {...props} close={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}

function ChoiceDialog<T extends string>({
  label,
  placeholder,
  selected,
  choices,
  onChange,
  multiple,
  clearable,
  close,
}: Props<T> & { close: () => void }) {
  const t = useTranslator();

  const keyboardHelp = useId();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(selected);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Only the applied selection determines order. Pending edits change the checks in place.
  const matches = findChoices(choices, query, selected, t);
  const chosen = new Set(pending);
  useEffect(() => {
    input.current?.focus();
  }, []);
  function commit(values: T[]) {
    onChange(values);
    close();
  }
  function toggle(value: T) {
    if (!multiple) return commit([value]);
    setPending(
      chosen.has(value)
        ? pending.filter((v) => v !== value)
        : [...pending, value],
    );
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing) return;
    const target = event.target;
    if (target === input.current && event.key === "Enter") {
      event.preventDefault();
      if (query.trim() && matches.length) toggle(matches[0].value);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (target !== input.current && !list.current?.contains(target as Node))
      return;
    const rows = Array.from(list.current?.querySelectorAll("button") ?? []);
    const index = rows.indexOf(target as HTMLButtonElement);
    event.preventDefault();
    if (event.key === "ArrowDown") rows[index + 1]?.focus();
    else if (index === 0) input.current?.focus();
    else rows[index === -1 ? rows.length - 1 : index - 1]?.focus();
  }
  return (
    <Modal title={label} close={close} fitKeyboard>
      <div className={s.body} onKeyDown={navigate}>
        <div className={s.search}>
          <Search aria-hidden="true" />
          <input
            ref={input}
            aria-label={t("Buscar opciones")}
            aria-describedby={keyboardHelp}
            type="search"
            value={query}
            placeholder={t("Buscar…")}
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value);
              if (list.current) list.current.scrollTop = 0;
            }}
          />
        </div>
        <p id={keyboardHelp} className={s.keyboardHelp}>
          {t("Usa las flechas arriba y abajo para recorrer las opciones.")}
        </p>
        <div
          className={s.results}
          ref={list}
          role="group"
          aria-label={t("Opciones")}
          aria-describedby={keyboardHelp}
        >
          {!matches.length && (
            <p role="status">
              {t("Sin coincidencias. Prueba con otra palabra.")}
            </p>
          )}
          {matches.map(({ value, label, group, swatch }, index) => (
            <div key={value}>
              {group && matches[index - 1]?.group !== group && (
                <h3>{t(group)}</h3>
              )}
              <button
                type="button"
                tabIndex={index === 0 ? 0 : -1}
                aria-pressed={chosen.has(value)}
                onClick={() => toggle(value)}
              >
                <Swatch color={swatch} />
                {label === value ? t(label) : label}
                {multiple ? (
                  <i className={s.box} aria-hidden="true">
                    {chosen.has(value) && <Check />}
                  </i>
                ) : (
                  chosen.has(value) && <Check aria-hidden="true" />
                )}
              </button>
            </div>
          ))}
        </div>
        {multiple ? (
          <div className={s.actions}>
            <button
              type="button"
              disabled={!pending.length}
              onClick={() => setPending([])}
            >
              {t("Limpiar")}
            </button>
            <button type="button" onClick={() => commit(pending)}>
              {t("Aplicar")}
              {pending.length ? " (" + pending.length + ")" : ""}
            </button>
          </div>
        ) : (
          clearable && (
            <button
              className={s.clear}
              type="button"
              onClick={() => commit([])}
            >
              {placeholder}
            </button>
          )
        )}
      </div>
    </Modal>
  );
}
