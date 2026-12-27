import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { findChoices, type Choice } from "./choices";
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
  const { label, placeholder, choices, selected, id, describedBy, autoFocus } =
    props;
  const [open, setOpen] = useState(false);
  const first = choices.find((choice) => choice.value === selected[0]);
  const names = selected.map(
    (value) => choices.find((choice) => choice.value === value)?.label ?? value,
  );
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
        aria-label={names.length ? label + ", " + names.join(", ") : label}
        onClick={() => setOpen(true)}
      >
        {!props.showPlaceholder && <Swatch color={first?.swatch} />}
        <b>
          {props.showPlaceholder ? placeholder : (first?.label ?? placeholder)}
        </b>
        {!props.showPlaceholder && selected.length > 1 && (
          <small>+{selected.length - 1}</small>
        )}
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
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(selected);
  const input = useRef<HTMLInputElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const matches = findChoices(choices, query);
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
            aria-label="Buscar opciones"
            type="search"
            value={query}
            placeholder="Buscar…"
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value);
              const area = scrollArea.current;
              if (!area || !list.current) return;
              // Keep matches in view when several rows of tags fill the picker.
              const tagsHeight = list.current.offsetTop;
              area.scrollTop =
                event.target.value && tagsHeight > area.clientHeight / 2
                  ? tagsHeight
                  : 0;
            }}
          />
        </div>
        <div className={s.scrollArea} ref={scrollArea}>
          {multiple && pending.length > 0 && (
            <div
              className={s.selection}
              role="group"
              aria-label="Opciones seleccionadas"
            >
              {pending.map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-label={"Quitar " + value}
                  onClick={(event) => {
                    if (event.detail === 0) {
                      const button = event.currentTarget;
                      const next =
                        button.nextElementSibling ??
                        button.previousElementSibling;
                      if (next instanceof HTMLButtonElement) next.focus();
                      else input.current?.focus();
                    }
                    toggle(value);
                  }}
                >
                  {value}
                  <X aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          <div
            className={s.results}
            ref={list}
            role="group"
            aria-label="Opciones"
          >
            {!matches.length && (
              <p role="status">Sin coincidencias. Prueba con otra palabra.</p>
            )}
            {matches.map(({ value, label, group, swatch }, index) => (
              <div key={value}>
                {group && matches[index - 1]?.group !== group && (
                  <h3>{group}</h3>
                )}
                <button
                  type="button"
                  tabIndex={index === 0 ? 0 : -1}
                  aria-pressed={chosen.has(value)}
                  onClick={() => toggle(value)}
                >
                  <Swatch color={swatch} />
                  {label}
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
        </div>
        {multiple ? (
          <div className={s.actions}>
            <button
              type="button"
              disabled={!pending.length}
              onClick={() => setPending([])}
            >
              Limpiar
            </button>
            <button type="button" onClick={() => commit(pending)}>
              Aplicar{pending.length ? " (" + pending.length + ")" : ""}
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
