import { useTranslator, itemName } from "../../shared/i18n/language";
import { makeSavedOutfit } from "../../domain/savedOutfits";
import {
  learningScore,
  outfitFeedback,
  swapFeedback,
  type Feedback,
  type Learning,
} from "../../domain/learning";
import { reasons } from "../../domain/ranking";
import { genders, type Gender } from "../../domain/preferences";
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
  X,
  Send,
  ArrowLeft,
  SlidersHorizontal,
  Shirt,
  Store,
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
import { ChoiceField } from "../../shared/ui/ChoiceField";
import {
  outfitCategories,
  palette,
  attributes,
  occasions,
} from "../../domain/choices";
import { ruleKinds, ruleColors } from "../../domain/filters";
import { situations } from "../../domain/situations";
import { Photo } from "../../catalog/Catalog";
import { kinds, type Garment } from "../../domain/garments";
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
} from "../../domain/outfits";
import { Modal } from "../../shared/ui/Modal";
import s from "../../shared/ui/Studio.module.css";
import { Composition, OutfitPieces, SwapOptions } from "./OutfitPresentation";
import { UpgradeEntry } from "../upgrades/UpgradeEntry";
import type { OutfitSource } from "../upgrades/catalogMatches";
import type { WardrobeScreenProps } from "../../domain/wardrobeModel";

type Props = WardrobeScreenProps & { navigate: (page: string) => void };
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
  openCatalog,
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
  openCatalog: (source?: OutfitSource) => void;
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
  const [alternatives, setAlternatives] = useState(false);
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
  const canCycle = Boolean(next || (idea && ideas.length > 1));
  const canShop =
    import.meta.env.VITE_LOCAL_CATALOGS === "true" &&
    pieces?.some((piece) => piece.owned);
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
      {import.meta.env.VITE_LOCAL_CATALOGS === "true" && (
        <button
          type="button"
          className={s.trySample}
          aria-haspopup="dialog"
          onClick={() => openCatalog()}
        >
          {t("Combinar con el catálogo")}
        </button>
      )}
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
          {(import.meta.env.VITE_OUTFIT_UPGRADES === "true" ||
            import.meta.env.VITE_LOCAL_CATALOGS === "true") &&
            !demo && (
              <UpgradeEntry
                items={items}
                wardrobe={garments}
                criteria={request}
              />
            )}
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
          {(canCycle || canShop) && (
            <button
              type="button"
              className={s.alternative}
              aria-haspopup={canShop ? "dialog" : undefined}
              onClick={canShop ? () => setAlternatives(true) : cycle}
            >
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
      {alternatives && pieces && canShop && (
        <Modal
          title={t("Otra combinación")}
          close={() => setAlternatives(false)}
        >
          <div className={s.list}>
            {canCycle ? (
              <button
                type="button"
                className={s.alternativeChoice}
                onClick={() => {
                  setAlternatives(false);
                  cycle();
                }}
              >
                <Shirt aria-hidden="true" />
                <span>
                  <strong>
                    {t(
                      idea
                        ? "Ver otra propuesta"
                        : demo
                          ? "Usar el armario de ejemplo"
                          : "Usar mi armario",
                    )}
                  </strong>
                  <small>
                    {t(
                      idea
                        ? "Prueba otra idea con tus filtros actuales."
                        : "Cambia de conjunto con la ropa disponible.",
                    )}
                  </small>
                </span>
              </button>
            ) : (
              <p>{t("No hay otra combinación con tus filtros actuales.")}</p>
            )}
            <button
              type="button"
              className={s.alternativeChoice}
              onClick={() => {
                setAlternatives(false);
                openCatalog({ pieces, request });
              }}
            >
              <Store aria-hidden="true" />
              <span>
                <strong>{t("Buscar en tiendas")}</strong>
                <small>
                  {t(
                    "Prueba otras prendas con este conjunto y busca modelos parecidos en una tienda.",
                  )}
                </small>
              </span>
            </button>
          </div>
        </Modal>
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
