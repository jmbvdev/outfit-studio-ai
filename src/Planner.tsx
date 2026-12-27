import { useTranslator, itemName } from "./language";
import {
  addablePieces,
  addSavedPiece,
  duplicateSavedOutfit,
  groupSavedOutfits,
  makeSavedOutfit,
  removeSavedPiece,
  ownedAlternatives,
  pendingAlternatives,
  replaceOwnedPiece,
  replacePendingPiece,
  savedPieces,
  type OutfitPiece,
} from "./savedOutfits";
import {
  learningScore,
  outfitFeedback,
  swapFeedback,
  type Feedback,
  type Learning,
} from "./learning";
import { reasons } from "./ranking";
import { genders, type Gender } from "./preferences";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  ChevronDown,
  Bookmark,
  Trash2,
  X,
  Send,
  ArrowLeft,
  Check,
  ArrowRightLeft,
  SlidersHorizontal,
  Plus,
} from "lucide-react";
import {
  newDraft,
  resolveChosen,
  reviseText,
  sampleRequest,
  sameFilters,
  type Draft,
} from "./draft";
import { ChoiceField } from "./ChoiceField";
import { outfitCategories, palette, attributes, occasions } from "./choices";
import { ruleKinds, ruleColors } from "./filters";
import { situations } from "./situations";
import type { ScreenProps } from "./Closet";
import { Photo } from "./Catalog";
import { kinds, searchWardrobe, type Garment } from "./garments";
import {
  interpret,
  suggest,
  ideaOptions,
  nextCombination,
  optionalJacket,
  rankedSwaps,
  describe,
  styleNames,
  type Rule,
  type Request,
} from "./outfits";
import { Modal } from "./Modal";
import { OutfitComparison } from "./OutfitComparison";
import type { Outfit } from "./storage";
import s from "./Studio.module.css";

type Props = ScreenProps & { navigate: (page: string) => void };
function incomplete(rule: Rule) {
  return !rule.kind && !rule.color && !rule.details?.length;
}
function Filters({
  initial,
  reset,
  apply,
  close,
}: {
  initial: Request;
  reset?: Request;
  apply: (next: Request) => void;
  close: () => void;
}) {
  const t = useTranslator();
  const [request, change] = useState(initial);
  const [expanded, setExpanded] = useState<number>();
  const root = useRef<HTMLDivElement>(null);
  const focus = useRef<string>(null);
  useLayoutEffect(() => {
    if (!focus.current) return;
    root.current?.querySelector<HTMLElement>(focus.current)?.focus();
    focus.current = null;
  }, [request]);
  const { rules, unknown, style } = request;
  function patch(index: number, fields: Partial<Rule>) {
    change({
      ...request,
      rules: rules.map((rule, i) =>
        i === index ? { ...rule, ...fields } : rule,
      ),
    });
  }
  return (
    <Modal
      title={t("Editar filtros")}
      close={close}
      garmentLayout
      actions={
        <>
          {reset && (
            <button
              type="button"
              title={t("Volver a interpretar el texto")}
              onClick={() => {
                change(reset);
                setExpanded(undefined);
              }}
            >
              {t("Restablecer")}
            </button>
          )}
          <button
            type="button"
            className={s.primary}
            disabled={rules.some(incomplete)}
            onClick={() => apply(request)}
          >
            {t("Aplicar filtros")}
          </button>
        </>
      }
    >
      <div ref={root} className={s.filterEditor}>
        {unknown.length > 0 && (
          <p role="status">
            {t("No he reconocido «")}
            {unknown.join(" ")}
            {t("». Solo se aplicarán los filtros que ves aquí.")}
          </p>
        )}
        <div className={s.preferences}>
          <label>
            {t("Estilo preferido")}
            <select
              value={style}
              onChange={(event) =>
                change({
                  ...request,
                  style: event.target.value as Request["style"],
                })
              }
            >
              <option value="">{t("Cualquiera")}</option>
              {styleNames.map((name) => (
                <option key={name} value={name}>
                  {t(name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Moda preferida")}
            <select
              value={request.gender ?? "default"}
              onChange={(e) =>
                change({
                  ...request,
                  gender:
                    e.target.value === "default"
                      ? undefined
                      : (e.target.value as Gender | ""),
                })
              }
            >
              <option value="default">{t("Mis preferencias")}</option>
              <option value="">{t("Todas")}</option>
              {genders.map((g) => (
                <option key={g} value={g}>
                  {t(g)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t("Situación")}
          <ChoiceField
            label={t("Situación")}
            placeholder={t("Añadir situación")}
            multiple
            choices={occasions}
            selected={request.contexts}
            onChange={(contexts) => change({ ...request, contexts })}
          />
        </label>
        {request.contexts.map((context) => (
          <div className={s.row} key={context}>
            <span>{t(situations[context])}</span>
            <button
              type="button"
              aria-label={t("Quitar ") + t(context)}
              onClick={() =>
                change({
                  ...request,
                  contexts: request.contexts.filter((c) => c !== context),
                })
              }
            >
              <X size={18} />
            </button>
          </div>
        ))}
        {rules.map((rule, index) => (
          <div className={s.condition} key={index}>
            <div className={s.conditionHeader}>
              <button
                data-rule={index}
                type="button"
                aria-expanded={expanded === index}
                onClick={() =>
                  setExpanded(expanded === index ? undefined : index)
                }
              >
                <span>
                  <small>{rule.exclude ? t("Excluir") : t("Incluir")}</small>
                  {describe(rule, t) || t("Nueva condición")}
                </span>
                <ChevronDown aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                aria-label={t("Quitar filtro ") + (index + 1)}
                onClick={() => {
                  focus.current =
                    rules.length === 1
                      ? "[data-add]"
                      : '[data-rule="' +
                        Math.min(index, rules.length - 2) +
                        '"]';
                  setExpanded((current) =>
                    current === undefined || current === index
                      ? undefined
                      : current > index
                        ? current - 1
                        : current,
                  );
                  change({
                    ...request,
                    rules: rules.filter((_, i) => i !== index),
                  });
                }}
              >
                <X size={18} />
              </button>
            </div>
            {incomplete(rule) && (
              <p role="status">
                {t(
                  "Elige una categoría, un color o un detalle para aplicar los filtros.",
                )}
              </p>
            )}
            {expanded === index && (
              <div className={s.conditionFields}>
                <select
                  data-condition={index}
                  aria-label={t("Condición ") + (index + 1)}
                  value={rule.exclude ? "sin" : "con"}
                  onChange={(e) =>
                    patch(index, { exclude: e.target.value === "sin" })
                  }
                >
                  <option value="con">{t("Incluir")}</option>
                  <option value="sin">{t("Excluir")}</option>
                </select>
                <ChoiceField
                  label={t("Categoría ") + (index + 1)}
                  placeholder={t("Categoría")}
                  multiple
                  choices={outfitCategories}
                  selected={ruleKinds(rule)}
                  onChange={([kind, ...rest]) =>
                    patch(index, {
                      kind,
                      otherKinds: rest.length ? rest : undefined,
                    })
                  }
                />
                <ChoiceField
                  label={t("Color ") + (index + 1)}
                  placeholder={t("Color")}
                  multiple
                  choices={palette}
                  selected={ruleColors(rule)}
                  onChange={([color, ...rest]) =>
                    patch(index, {
                      color,
                      otherColors: rest.length ? rest : undefined,
                    })
                  }
                />
                <div className={s.attributes}>
                  {rule.details?.map((detail, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={t("Quitar ") + t(detail)}
                      onClick={() =>
                        patch(index, {
                          details: rule.details?.filter((_, j) => i !== j),
                        })
                      }
                    >
                      {t(detail)}
                      <X size={15} />
                    </button>
                  ))}
                  <ChoiceField
                    label={t("Detalles ") + (index + 1)}
                    placeholder={t("+ Detalle")}
                    multiple
                    choices={attributes}
                    selected={rule.details ?? []}
                    onChange={(details) => patch(index, { details })}
                  />
                </div>
              </div>
            )}
          </div>
        ))}
        <button
          className={s.link}
          data-add
          type="button"
          onClick={() => {
            focus.current = '[data-condition="' + rules.length + '"]';
            setExpanded(rules.length);
            change({ ...request, rules: [...rules, { exclude: false }] });
          }}
        >
          <Plus />
          {t("Añadir condición")}
        </button>
      </div>
    </Modal>
  );
}

function OutfitPieces({
  pieces,
  onChangePiece,
  onRemovePiece,
}: {
  pieces: OutfitPiece[];
  onChangePiece?: (item: OutfitPiece) => void;
  onRemovePiece?: (item: OutfitPiece) => void;
}) {
  const t = useTranslator();

  const ordered = [
    ...pieces.filter((piece) => piece.owned),
    ...pieces.filter((piece) => !piece.owned),
  ];
  return (
    <ul className={s.ideaGallery}>
      {ordered.map(({ item, owned }) => (
        <li
          key={(owned ? "owned-" : "pending-") + item.id}
          className={s.ideaPiece}
          data-owned={owned}
        >
          <div className={s.ideaPicture}>
            <Photo item={item} />
          </div>
          <div className={s.ideaCaption}>
            <span>{owned ? t("En tu armario") : t("Te falta")}</span>
            <strong>{itemName(item, t)}</strong>
            {(onChangePiece || onRemovePiece) && (
              <div className={s.pieceActions}>
                {onChangePiece && (
                  <button
                    type="button"
                    className={s.trySample}
                    aria-label={t("Cambiar ") + itemName(item, t)}
                    onClick={() => onChangePiece({ item, owned })}
                  >
                    {t("Cambiar")}
                  </button>
                )}
                {onRemovePiece && (
                  <button
                    type="button"
                    className={s.trySample}
                    aria-label={
                      t("Quitar ") + itemName(item, t) + t(" del conjunto")
                    }
                    disabled={pieces.length <= 1}
                    onClick={() => onRemovePiece({ item, owned })}
                  >
                    {t("Quitar")}
                  </button>
                )}
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Composition({
  items,
  swap,
}: {
  items: Garment[];
  swap?: (item: Garment) => void;
}) {
  const t = useTranslator();

  return (
    <div
      className={s.composition}
      data-count={items.length}
      data-grid={
        new Set(items.map((item) => kinds[item.kind][0])).size !==
          items.length ||
        (items.some((item) => kinds[item.kind][0] === "dress") &&
          items.some((item) =>
            ["top", "bottom"].includes(kinds[item.kind][0]),
          )) ||
        undefined
      }
    >
      {items.map((item) => (
        <div
          key={item.id}
          data-slot={kinds[item.kind][0]}
          title={itemName(item, t)}
          role="group"
          aria-label={itemName(item, t)}
        >
          <Photo item={item} />
          {swap && (
            <button
              type="button"
              aria-label={t("Cambiar ") + itemName(item, t)}
              onClick={() => swap(item)}
            >
              <ArrowRightLeft />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
function SwapOptions({
  options,
  apply,
  close,
  emptyMessage,
  addMode = false,
}: {
  options: Garment[];
  apply: (item: Garment) => void;
  close?: () => void;
  emptyMessage: string;
  addMode?: boolean;
}) {
  const t = useTranslator();

  const [selectedId, select] = useState(options[0]?.id);
  const [query, setQuery] = useState("");
  const filtered =
    addMode && query.trim() ? options.filter(searchWardrobe(query)) : options;
  const selected =
    filtered.find((option) => option.id === selectedId) ?? filtered[0];
  return (
    <>
      {addMode && options.length > 0 && (
        <label>
          {t("Buscar en mi armario")}
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {filtered.length ? (
        <div className={s.options}>
          {filtered.map((option, index) => (
            <button
              type="button"
              key={option.id}
              className={s.card}
              aria-pressed={option === selected}
              autoFocus={!addMode && index === 0}
              onClick={() => select(option.id)}
            >
              <div className={s.picture}>
                <Photo item={option} />
              </div>
              <span>{itemName(option, t)}</span>
              {option === selected && <Check />}
            </button>
          ))}
        </div>
      ) : (
        <p>
          {options.length
            ? t("No hay prendas que coincidan con la búsqueda.")
            : emptyMessage}
        </p>
      )}
      {(selected || close) && (
        <div className={s.footer}>
          {close && (
            <button type="button" onClick={close}>
              {t("Volver al conjunto")}
            </button>
          )}
          {selected && (
            <button
              type="button"
              className={s.primary}
              onClick={() => apply(selected)}
            >
              {addMode ? t("Añadir") : t("Usar")}{" "}
              {itemName(selected, t).toLowerCase()}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Swap({
  item,
  options,
  apply,
  editFilters,
  add,
  demo,
  close,
}: {
  item: Garment;
  options: Garment[];
  apply: (item: Garment) => void;
  editFilters: () => void;
  add: () => void;
  demo: boolean;
  close: () => void;
}) {
  const t = useTranslator();

  return (
    <Modal
      title={
        kinds[item.kind][0] === "shoes"
          ? t("Cambiar calzado")
          : t("Cambiar prenda")
      }
      close={close}
    >
      <div className={s.current}>
        <Photo item={item} />
      </div>
      <SwapOptions
        options={options}
        apply={apply}
        emptyMessage={t(
          "No hay otra prenda que cumpla los filtros. Ajusta la petición o añade más prendas.",
        )}
      />
      {!options.length && (
        <div className={s.swapRecovery}>
          <button type="button" className={s.primary} onClick={editFilters}>
            {t("Editar filtros")}
          </button>
          <button type="button" className={s.trySample} onClick={add}>
            <Plus size={18} aria-hidden="true" />
            {demo ? t("Añadir mis prendas") : t("Añadir prenda")}
          </button>
        </div>
      )}
    </Modal>
  );
}

export function Planner({
  onSaved,
  data,
  update,
  navigate,
  demo,
  startWardrobe,
  draft,
  setDraft,
  draftWarning,
  learning,
  learningWarning,
  storeSwap,
  preferences,
}: Props & {
  onSaved: (id: string) => void;
  demo: boolean;
  startWardrobe: () => void;
  draft: Draft;
  setDraft: (next: Draft, sample?: boolean) => void;
  draftWarning: boolean;
  learning?: Learning;
  learningWarning: boolean;
  storeSwap: (feedback: Feedback) => Promise<void>;
  update: (data: Props["data"], feedback?: Feedback) => Promise<boolean>;
  preferences: Gender[];
}) {
  const t = useTranslator();

  const { text, request, applied, name } = draft;
  const original = useMemo(() => interpret(text), [text]);
  const edited = Boolean(text.trim()) && !sameFilters(original, request);
  const filterCount =
    request.rules.length +
    request.contexts.length +
    Number(!!request.style) +
    Number(
      !!request.gender ||
        (request.gender === undefined && preferences.length > 0),
    );
  const chips = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | "edit" | null>(null);
  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    const buttons = chips.current?.querySelectorAll("button");
    if (buttons) {
      const index =
        focusIndex.current === "edit" ? buttons.length - 1 : focusIndex.current;
      buttons[index]?.focus();
    }
    focusIndex.current = null;
  }, [request]);
  const [filters, setFilters] = useState<Request>();
  const [swapping, setSwapping] = useState<Garment>();
  const chosen = resolveChosen(draft, data.garments);
  const [saving, setSaving] = useState(false);
  const [storing, setStoring] = useState(false);
  const [pending, startTransition] = useTransition();
  const focusResult = useRef(false);
  const { garments } = data;
  // Keep the shortlist stable while naming, swapping or cycling through outfits.
  const { result, ideas } = useMemo(() => {
    const result = applied
      ? suggest(garments, request, preferences, learning, t)
      : undefined;
    const ideas =
      !demo && result?.error
        ? ideaOptions(garments, request, preferences, learning)
        : [];
    return { result, ideas };
  }, [applied, garments, request, preferences, learning, t, demo]);
  const ideaIndex = Math.max(
    0,
    ideas.findIndex(
      (option) =>
        option.length === draft.ideaIds?.length &&
        option.every(({ item }, index) => item.id === draft.ideaIds?.[index]),
    ),
  );
  const idea = !chosen ? ideas[ideaIndex] : undefined;
  const items = chosen ?? result?.items;
  const next = items && nextCombination(result?.combinations ?? [], items);
  const pieces = items ? items.map((item) => ({ item, owned: true })) : idea;
  const suggestedCount = idea?.filter((piece) => !piece.owned).length;
  const familiar =
    !chosen &&
    items?.filter((item) => learningScore(item, request, learning) >= 0.35);
  const feedback = useRef<HTMLParagraphElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    // Let long proposals scroll with the wardrobe before pinning the panel.
    const element = panel.current!;
    const observer = new ResizeObserver(() => {
      element.style.setProperty("--panel-height", element.offsetHeight + "px");
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!pending && focusResult.current && feedback.current) {
      focusResult.current = false;
      feedback.current.focus();
    }
  }, [pending, result]);
  function propose() {
    if (pending) return;
    focusResult.current = true;
    startTransition(() => change(request, true));
  }
  const jacket = items && optionalJacket(data.garments, items, request);
  function choose(next: Garment[], focus = true) {
    setDraft({
      ...draft,
      ideaIds: undefined,
      chosen: next.map((item) => ({ id: item.id, slot: kinds[item.kind][0] })),
    });
    if (focus) requestAnimationFrame(() => feedback.current?.focus());
  }
  function cycle() {
    if (next) choose(next, false);
    else if (idea && ideas.length > 1) {
      const alternative = ideas[(ideaIndex + 1) % ideas.length];
      setDraft({
        ...draft,
        chosen: undefined,
        ideaIds: alternative.map(({ item }) => item.id),
      });
    }
  }
  function change(next: Request, apply = false) {
    const buttons = chips.current?.querySelectorAll("button");
    if (buttons && !apply) {
      const index = Array.from(buttons).findIndex(
        (button) => button === document.activeElement,
      );
      if (index >= 0) focusIndex.current = index;
    }
    setDraft({
      ...draft,
      request: next,
      applied: apply,
      chosen: undefined,
      ideaIds: undefined,
    });
  }
  async function save() {
    if (storing || !pieces || !name.trim()) return;
    setStoring(true);
    const outfit = makeSavedOutfit(
      crypto.randomUUID(),
      name.trim(),
      pieces,
      request,
    );
    if (
      await update(
        { ...data, outfits: [outfit, ...data.outfits] },
        outfitFeedback(
          pieces.filter((piece) => piece.owned).map(({ item }) => item),
          request,
        ),
      )
    ) {
      setDraft(newDraft(), false);
      onSaved(outfit.id);
      navigate("Guardados");
    }
    setStoring(false);
  }
  function remove(index: number) {
    change({ ...request, rules: request.rules.filter((_, i) => index !== i) });
  }
  return (
    <section className={s.panel} ref={panel} data-panel="Crear">
      <div className={s.heading}>
        <button
          className={s.mobile}
          aria-label={
            demo ? t("Volver a las prendas de ejemplo") : t("Volver al armario")
          }
          onClick={() => navigate("Armario")}
        >
          <ArrowLeft />
        </button>
        <h1>{t("Crear conjunto")}</h1>
        {!demo && (
          <button
            aria-label={t("Ver guardados")}
            onClick={() => navigate("Guardados")}
          >
            <Bookmark />
          </button>
        )}
      </div>
      <form
        className={s.prompt}
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim()) propose();
        }}
      >
        <textarea
          id="request"
          aria-describedby={edited ? "filter-changes" : undefined}
          aria-label={t("Petición de conjunto")}
          rows={2}
          placeholder={t("Ej. Un conjunto con mi chaqueta azul")}
          value={demo && text === sampleRequest ? t(text) : text}
          onChange={(event) => {
            setDraft(reviseText(draft, event.target.value));
          }}
        />
        <button
          type="submit"
          aria-label={t("Ver propuesta")}
          disabled={pending || !text.trim()}
        >
          {pending ? (
            <span className={s.spinner} aria-hidden="true" />
          ) : (
            <Send aria-hidden="true" />
          )}
        </button>
      </form>
      {pending && (
        <p className={s.searchStatus} role="status">
          {t("Preparando el conjunto…")}
        </p>
      )}
      <div
        className={s.chips}
        ref={chips}
        data-compact={(!!items && filterCount > 1) || undefined}
      >
        {request.rules.map((rule, index) => (
          <button
            key={index}
            onClick={() => remove(index)}
            aria-label={
              t("Quitar filtro ") +
              (rule.exclude
                ? t("Sin ") + describe(rule, t).toLowerCase()
                : describe(rule, t))
            }
          >
            {rule.exclude
              ? t("Sin ") + describe(rule, t).toLowerCase()
              : describe(rule, t)}{" "}
            <X />
          </button>
        ))}
        {request.contexts.map((context) => (
          <button
            key={context}
            aria-label={t("Quitar ") + t(context)}
            onClick={() =>
              change({
                ...request,
                contexts: request.contexts.filter((c) => c !== context),
              })
            }
          >
            {t(context)} <X />
          </button>
        ))}
        {(request.gender ||
          (request.gender === undefined && preferences.length > 0)) && (
          <button onClick={() => change({ ...request, gender: "" })}>
            {t("Moda")}{" "}
            {request.gender
              ? t(request.gender)
              : preferences.map(t).join(" / ")}{" "}
            <X />
          </button>
        )}
        {request.style && (
          <button
            aria-label={t("Quitar estilo ") + t(request.style)}
            onClick={() => change({ ...request, style: "" })}
          >
            {t(request.style)}
            <X />
          </button>
        )}
        <button
          aria-label={t("Editar filtros")}
          onClick={() => setFilters(request)}
        >
          <span className={s.filterSummary}>
            {t("Filtros")} ({filterCount})
          </span>
          <SlidersHorizontal />
        </button>
      </div>
      <div role="status" className={s.filterNotice}>
        {edited && (
          <>
            <span id="filter-changes">
              {t("Filtros distintos a los del texto.")}
            </span>
            <button
              type="button"
              className={s.trySample}
              onClick={() => {
                if (!applied) focusIndex.current = "edit";
                focusResult.current = applied;
                startTransition(() => change(original, applied));
              }}
              disabled={pending}
            >
              {t("Restaurar filtros del texto")}
            </button>
          </>
        )}
      </div>
      {draftWarning && (
        <p role="status">
          {t("No se puede conservar el borrador al recargar esta pestaña.")}
        </p>
      )}
      {draft.chosen && !chosen && (
        <p role="status">
          {t("Ha cambiado el armario. He vuelto a comprobar la propuesta.")}
        </p>
      )}
      {request.unknown.length > 0 && (
        <p role="status">
          {t("No se aplicará «")}
          {request.unknown.join(" ")}
          {t("». Puedes editar los filtros.")}
        </p>
      )}
      {learningWarning && (
        <p role="status">
          {t("No se pudo recordar el último cambio en este navegador.")}
        </p>
      )}
      {idea && (
        <section
          className={s.outfitIdea}
          aria-label={t("Propuesta para completar tu conjunto")}
        >
          <h2>{t("Completa el conjunto")}</h2>
          <p ref={feedback} tabIndex={-1} role="status">
            {suggestedCount === 1
              ? t("Una prenda sugerida para combinar con tu ropa.")
              : suggestedCount +
                t(" prendas sugeridas para combinar con tu ropa.")}
          </p>
          <div aria-live="polite" aria-atomic="true">
            <OutfitPieces pieces={idea} />
          </div>
          <details className={s.reasons}>
            <summary>{t("Por qué combinan")}</summary>
            <ul>
              {reasons(
                idea.map(({ item }) => item),
                request,
                t,
              ).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
          <button type="button" className={s.trySample} onClick={startWardrobe}>
            {t("Añadir prendas que ya tengo")}
          </button>
        </section>
      )}
      {result?.error && !idea && !chosen && (
        <div className={s.proposalGap}>
          <p ref={feedback} tabIndex={-1} role="alert">
            {result.error}
          </p>
          {!demo && (
            <button
              type="button"
              className={s.trySample}
              onClick={startWardrobe}
            >
              {t("Añadir prendas al armario")}
            </button>
          )}
        </div>
      )}
      {items ? (
        <>
          <Composition items={items} swap={setSwapping} />
          <p
            ref={feedback}
            tabIndex={-1}
            role="status"
            aria-atomic="true"
            className={s.summary}
          >
            {items.map((item) => itemName(item, t)).join(" · ")}
          </p>
          <details className={s.reasons}>
            <summary>{t("Por qué este conjunto")}</summary>
            <ul>
              {familiar && familiar.length > 0 && (
                <li>
                  {t("Tus elecciones anteriores favorecen")}{" "}
                  {familiar.map((item) => itemName(item, t)).join(" · ")}.
                </li>
              )}
              {reasons(items, request, t).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
          {jacket && (
            <div className={s.layer}>
              <span>{t("No sé cuánto abriga esta prenda.")}</span>
              <button type="button" onClick={() => choose([...items, jacket])}>
                {t("Añadir")} {itemName(jacket, t)}
              </button>
            </div>
          )}
        </>
      ) : (
        !applied && (
          <button className={s.primary} disabled={pending} onClick={propose}>
            {pending ? <span className={s.spinner} aria-hidden="true" /> : null}
            {t("Crear propuesta")}
          </button>
        )
      )}
      {pieces && (
        <div className={s.proposalActions}>
          {(next || (idea && ideas.length > 1)) && (
            <button type="button" className={s.alternative} onClick={cycle}>
              <span className={s.longLabel}>{t("Otra combinación")}</span>
              <span className={s.shortLabel}>{t("Otra opción")}</span>
            </button>
          )}
          <button
            type="button"
            className={s.primary}
            onClick={demo ? startWardrobe : () => setSaving(true)}
          >
            {demo ? (
              t("Añadir mis prendas")
            ) : (
              <>
                <span className={s.longLabel}>{t("Guardar conjunto")}</span>
                <span className={s.shortLabel}>{t("Guardar")}</span>
              </>
            )}
          </button>
        </div>
      )}
      {filters && (
        <Filters
          initial={filters}
          reset={text.trim() ? original : undefined}
          close={() => setFilters(undefined)}
          apply={(next) => {
            change(next, true);
            setFilters(undefined);
          }}
        />
      )}
      {swapping && items && (
        <Swap
          item={swapping}
          demo={demo}
          add={() => {
            setSwapping(undefined);
            startWardrobe();
          }}
          options={rankedSwaps(
            data.garments,
            items,
            swapping,
            request,
            preferences,
            learning,
          )}
          close={() => setSwapping(undefined)}
          editFilters={() => {
            setSwapping(undefined);
            setFilters(request);
          }}
          apply={(replacement) => {
            const next = items.map((item) =>
              item.id === swapping.id ? replacement : item,
            );
            choose(next);
            void storeSwap(swapFeedback(swapping, replacement, request));
            setSwapping(undefined);
          }}
        />
      )}
      {saving && pieces && (
        <Modal title={t("Guardar conjunto")} close={() => setSaving(false)}>
          <form
            className={s.list}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <p>
              {pieces
                .filter((piece) => piece.owned)
                .map(({ item }) => itemName(item, t))
                .join(" · ")}
            </p>
            {!!suggestedCount && (
              <p>
                {suggestedCount === 1
                  ? t("Una prenda quedará pendiente en Guardados.")
                  : suggestedCount +
                    t(" prendas quedarán pendientes en Guardados.")}
              </p>
            )}
            <label>
              {t("Nombre del conjunto")}
              <input
                required
                value={name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder={t("Cena del viernes")}
              />
            </label>
            <button className={s.primary} disabled={storing || !name.trim()}>
              {storing && <span className={s.spinner} aria-hidden="true" />}
              {storing ? t("Guardando…") : t("Guardar")}
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}

function SavedOutfitCard({
  variantCount = 0,
  justSaved,
  outfit,
  wardrobe,
  open,
  remove,
  comparison,
}: {
  variantCount?: number;
  justSaved?: boolean;
  outfit: Outfit;
  wardrobe: Map<string, Garment>;
  open: () => void;
  remove: () => void;
  comparison?: { originalName: string; open: () => void };
}) {
  const t = useTranslator();

  const pieces = savedPieces(outfit, wardrobe);
  const missing = pieces.filter((piece) => !piece.owned).length;
  return (
    <article className={comparison ? s.savedVariant : undefined}>
      <button type="button" className={s.card} onClick={open}>
        {justSaved && <Check className={s.saveMark} aria-hidden="true" />}
        {comparison ? (
          <div className={s.thumbs}>
            {pieces.slice(0, 3).map(({ item, owned }) => (
              <Photo
                key={(owned ? "owned-" : "pending-") + item.id}
                item={item}
              />
            ))}
          </div>
        ) : (
          <div className={s.savedLook} aria-hidden="true">
            <Composition
              items={pieces.slice(0, 5).map((piece) => piece.item)}
            />
          </div>
        )}
        <span>
          {outfit.name}
          <small className={s.savedCounts}>
            {missing ? (
              <>
                {pieces.length - missing} {t("en tu armario ·")} {missing}{" "}
                {t(missing === 1 ? "pendiente" : "pendientes")}
              </>
            ) : (
              <>
                {pieces.length}
                {t(pieces.length === 1 ? " prenda" : " prendas")}
              </>
            )}
            {variantCount > 0 && (
              <>
                {" "}
                · {variantCount}
                {t(variantCount === 1 ? " variante" : " variantes")}
              </>
            )}
          </small>
        </span>
      </button>
      {comparison && (
        <button
          type="button"
          className={s.trySample}
          aria-label={
            t("Comparar ") + outfit.name + t(" con ") + comparison.originalName
          }
          onClick={comparison.open}
        >
          {t("Comparar")}
        </button>
      )}
      <button
        type="button"
        className={s.savedDelete}
        aria-label={t("Eliminar ") + outfit.name}
        onClick={remove}
      >
        <Trash2 />
      </button>
    </article>
  );
}

export function Saved({
  onRemove,
  data,
  update,
  navigate,
  recentId,
}: Props & { recentId?: string; onRemove: ScreenProps["update"] }) {
  const t = useTranslator();

  const [selection, setSelection] = useState<{
    id: string;
    startEditing?: boolean;
    compareWith?: string;
  }>();
  const open = data.outfits.find((outfit) => outfit.id === selection?.id);
  const byId = new Map(data.garments.map((item) => [item.id, item]));
  const groups = groupSavedOutfits(data.outfits);
  async function duplicate(outfit: Outfit) {
    const copy = duplicateSavedOutfit(
      outfit,
      data.outfits,
      crypto.randomUUID(),
      t("copia"),
    );
    if (await update({ ...data, outfits: [copy, ...data.outfits] })) {
      setSelection({ id: copy.id, startEditing: true });
    }
  }

  function remove(outfit: Outfit) {
    const hasVariants = data.outfits.some(
      ({ variantOf }) => variantOf === outfit.id,
    );
    if (
      window.confirm(
        t("¿Eliminar el conjunto «") +
          outfit.name +
          t("»? Conservarás las prendas.") +
          (hasVariants ? t(" Sus variantes seguirán en Guardados.") : ""),
      )
    )
      void onRemove({
        ...data,
        outfits: data.outfits.filter((entry) => entry.id !== outfit.id),
      });
  }
  return (
    <section className={s.saved}>
      <div className={s.heading}>
        <h1 id="saved-title" tabIndex={-1}>
          {t("Guardados")}
        </h1>
        {!!data.outfits.length && (
          <button onClick={() => navigate("Crear")}>
            <Plus />
            {t("Crear conjunto")}
          </button>
        )}
      </div>
      {!data.outfits.length ? (
        <div className={s.empty}>
          <p>{t("Aún no hay conjuntos guardados.")}</p>
          <button className={s.trySample} onClick={() => navigate("Crear")}>
            {t("Crear mi primer conjunto")}
          </button>
        </div>
      ) : (
        <div className={s.gallery}>
          {groups.map(({ original, variants }) => (
            <div className={s.savedGroup} key={original.id}>
              <SavedOutfitCard
                outfit={original}
                variantCount={variants.length}
                justSaved={original.id === recentId}
                wardrobe={byId}
                open={() => setSelection({ id: original.id })}
                remove={() => remove(original)}
              />
              {variants.length > 0 && (
                <div className={s.savedVariants}>
                  <h2>{t("Variantes")}</h2>
                  <ul aria-label={t("Variantes de ") + original.name}>
                    {variants.map((variant) => (
                      <li key={variant.id}>
                        <SavedOutfitCard
                          outfit={variant}
                          wardrobe={byId}
                          open={() => setSelection({ id: variant.id })}
                          remove={() => remove(variant)}
                          comparison={{
                            originalName: original.name,
                            open: () =>
                              setSelection({
                                id: variant.id,
                                compareWith: original.id,
                              }),
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {open && (
        <SavedOutfitDetail
          key={open.id}
          outfit={open}
          outfits={data.outfits}
          wardrobe={byId}
          startEditing={selection?.startEditing}
          compareWith={selection?.compareWith}
          close={() => setSelection(undefined)}
          duplicate={() => duplicate(open)}
          save={(next) =>
            update({
              ...data,
              outfits: data.outfits.map((item) =>
                item.id === next.id ? next : item,
              ),
            })
          }
        />
      )}
    </section>
  );
}

function SavedOutfitDetail({
  outfit,
  outfits,
  wardrobe,
  startEditing,
  compareWith,
  close,
  duplicate,
  save,
}: {
  outfit: Outfit;
  outfits: Outfit[];
  wardrobe: Map<string, Garment>;
  startEditing?: boolean;
  compareWith?: string;
  close: () => void;
  duplicate: () => Promise<void>;
  save: (next: Outfit) => Promise<boolean>;
}) {
  const t = useTranslator();

  const [draft, setDraft] = useState(() => (startEditing ? outfit : undefined));
  const [comparing, setComparing] = useState(!!compareWith);
  const [picker, setPicker] = useState<
    { type: "add" } | { type: "swap"; piece: OutfitPiece }
  >();
  const [operation, setOperation] = useState<"save" | "duplicate">();
  const [message, setMessage] = useState(
    startEditing ? t("Copia guardada. Puedes editarla aquí.") : "",
  );
  const saving = operation !== undefined;
  const editButton = useRef<HTMLButtonElement>(null);
  const compareButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const displayed = draft ?? outfit;
  const pieces = savedPieces(displayed, wardrobe);
  const target =
    draft && picker?.type === "swap"
      ? pieces.find(
          (piece) =>
            piece.item.id === picker.piece.item.id &&
            piece.owned === picker.piece.owned,
        )
      : undefined;
  const changed =
    !!draft &&
    (draft.name.trim() !== outfit.name ||
      draft.garmentIds !== outfit.garmentIds ||
      draft.pending !== outfit.pending);

  function backToEditor(preferSave = false) {
    setPicker(undefined);
    requestAnimationFrame(() => {
      if (preferSave && saveButton.current && !saveButton.current.disabled)
        saveButton.current.focus();
      else addButton.current?.focus();
    });
  }
  function finishEditing() {
    setPicker(undefined);
    setDraft(undefined);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function submit() {
    if (!draft || saving || !draft.name.trim() || !changed) return;
    setOperation("save");
    try {
      if (await save({ ...draft, name: draft.name.trim() })) {
        setMessage(t("Cambios guardados."));
        finishEditing();
      }
    } finally {
      setOperation(undefined);
    }
  }

  async function createCopy() {
    if (saving) return;
    setOperation("duplicate");
    try {
      await duplicate();
    } finally {
      setOperation(undefined);
    }
  }

  function exit() {
    if (saving) return;
    if (compareWith) {
      close();
      return;
    }
    if (comparing) {
      setComparing(false);
      requestAnimationFrame(() => compareButton.current?.focus());
      return;
    }
    if (picker) {
      backToEditor();
      return;
    }
    if (draft) {
      finishEditing();
      return;
    }
    close();
  }

  return (
    <Modal
      title={
        comparing
          ? t("Comparar conjuntos")
          : picker?.type === "add"
            ? t("Añadir prenda al conjunto")
            : target
              ? target.owned
                ? t("Cambiar prenda del armario")
                : t("Cambiar prenda pendiente")
              : draft
                ? t("Editar conjunto")
                : outfit.name
      }
      close={exit}
    >
      {comparing ? (
        <OutfitComparison
          outfit={outfit}
          outfits={outfits}
          wardrobe={wardrobe}
          compareWith={compareWith}
          back={exit}
        />
      ) : draft && picker?.type === "add" ? (
        <div className={s.list}>
          <SwapOptions
            addMode
            key="add-piece"
            options={addablePieces(draft, wardrobe)}
            emptyMessage={t(
              "No hay más prendas de tu armario que cumplan los filtros del conjunto.",
            )}
            close={() => backToEditor()}
            apply={(item) => {
              setDraft(addSavedPiece(draft, wardrobe, item.id));
              backToEditor(true);
            }}
          />
        </div>
      ) : target && draft ? (
        <div className={s.list}>
          <p>
            {t("Reemplaza «")}
            {itemName(target.item, t)}
            {t("» por")}{" "}
            {target.owned
              ? t("otra prenda de tu armario")
              : t("otra sugerencia para el conjunto")}
            .
          </p>
          <SwapOptions
            key={target.item.id}
            options={
              target.owned
                ? ownedAlternatives(draft, wardrobe, target.item.id)
                : pendingAlternatives(draft, wardrobe, target.item)
            }
            emptyMessage={
              target.owned
                ? t(
                    "No hay otra prenda de este tipo en tu armario que cumpla los filtros.",
                  )
                : t(
                    "El catálogo no tiene otra sugerencia que encaje con el conjunto y sus filtros.",
                  )
            }
            close={() => backToEditor()}
            apply={(replacement) => {
              setDraft(
                target.owned
                  ? replaceOwnedPiece(
                      draft,
                      wardrobe,
                      target.item.id,
                      replacement.id,
                    )
                  : replacePendingPiece(draft, target.item.id, replacement),
              );
              backToEditor(true);
            }}
          />
        </div>
      ) : draft ? (
        <form
          className={s.list}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {message && <p role="status">{message}</p>}
          <label>
            {t("Nombre del conjunto")}
            <input
              autoFocus
              required
              value={draft.name}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </label>
          <OutfitPieces
            pieces={pieces}
            onChangePiece={
              saving ? undefined : (piece) => setPicker({ type: "swap", piece })
            }
            onRemovePiece={
              saving
                ? undefined
                : (piece) => {
                    setDraft(removeSavedPiece(draft, wardrobe, piece));
                    requestAnimationFrame(() => saveButton.current?.focus());
                  }
            }
          />
          {(draft.criteria?.rules.length ?? 0) <
            (outfit.criteria?.rules.length ?? 0) && (
            <p role="status">
              {t("Se actualizarán los filtros de las prendas quitadas.")}
            </p>
          )}
          {pieces.length === 1 && (
            <p>{t("Deja al menos una prenda en el conjunto.")}</p>
          )}
          <button
            type="button"
            className={s.trySample}
            ref={addButton}
            disabled={saving}
            onClick={() => setPicker({ type: "add" })}
          >
            <Plus /> {t("Añadir prenda")}
          </button>
          <div className={s.footer}>
            <button type="button" disabled={saving} onClick={finishEditing}>
              {t("Cancelar")}
            </button>
            <button
              className={s.primary}
              ref={saveButton}
              disabled={saving || !changed || !draft.name.trim()}
            >
              {saving && <span className={s.spinner} aria-hidden="true" />}
              {saving ? t("Guardando…") : t("Guardar cambios")}
            </button>
          </div>
        </form>
      ) : (
        <div className={s.list + " " + s.savedDetail}>
          {message && <p role="status">{message}</p>}
          <OutfitPieces pieces={pieces} />
          <div className={s.savedActions}>
            <button
              type="button"
              className={s.primary}
              ref={editButton}
              disabled={saving}
              onClick={() => {
                setMessage("");
                setDraft(outfit);
              }}
            >
              {t("Editar conjunto")}
            </button>
            <button
              type="button"
              className={s.trySample}
              disabled={saving}
              onClick={() => void createCopy()}
            >
              {operation === "duplicate" && (
                <span className={s.spinner} aria-hidden="true" />
              )}
              {operation === "duplicate"
                ? t("Duplicando…")
                : t("Duplicar conjunto")}
            </button>
            {outfits.length > 1 && (
              <button
                type="button"
                className={s.trySample}
                ref={compareButton}
                disabled={saving}
                onClick={() => setComparing(true)}
              >
                {t("Comparar conjuntos")}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
