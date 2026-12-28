import { useTranslator } from "../../shared/i18n/language";
import { detailText } from "./review/detailText";
import { removeGarments } from "./review/deletion";
import { changed, resumeReview } from "./review/reviewDraft";
import { GuidedPhoto } from "./photo/GuidedPhoto";
import { PhotoCrop } from "./photo/PhotoCrop";
import { PhotoEntry } from "./photo/PhotoEntry";
import { PhotoReviewPicture } from "./review/PhotoReviewPicture";
import { fabricSample } from "./photo/fabricSample";
import { samplePhoto } from "./photo/photo";
import { visualSignature } from "../../catalog/visualMatch";
import {
  completeReview,
  photoReview,
  reviewPhotoIntake,
  selectedPhoto,
  changeReview,
  intakeMatch,
  type ReviewGarment,
} from "./review/photoReview";
import { ReviewCard, focusReviewField } from "./review/ReviewCard";
import {
  GarmentClassification,
  GarmentFields,
  GarmentGender,
} from "./review/GarmentFields";
import { genders, type Gender } from "../../domain/preferences";
import {
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isSampleGarment } from "../../domain/sampleWardrobe";
import {
  Copy,
  ChevronDown,
  ChevronRight,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  colors,
  kinds,
  parseGarment,
  type Garment,
} from "../../domain/garments";
import { WardrobeControls } from "./WardrobeControls";
import {
  emptyFilters,
  groups,
  filterGarments,
  searchGroup,
  orderGarments,
  type Order,
  type Group,
} from "./wardrobeView";
import { ChoiceField } from "../../shared/ui/ChoiceField";
import { palette } from "../../domain/choices";
import { needsCategoryConfirmation } from "../../catalog/catalogReference";

import { WardrobeGallery } from "./WardrobeGallery";
import { Photo } from "../../catalog/Catalog";
import { photoStacks, wardrobeDisplay } from "./wardrobeDisplay";
import { displayName, suggestedName } from "../../domain/garmentName";
import {
  DuplicateReview,
  IntakeComparison,
  type ResolvePair,
} from "./review/DuplicateReview";
import { comparisons, entryIssues, reviewIndex } from "./review/duplicates";
import type { WardrobeScreenProps } from "../../domain/wardrobeModel";
import { Modal } from "../../shared/ui/Modal";
import s from "../../shared/ui/Studio.module.css";

type Props = WardrobeScreenProps & {
  onRemove: WardrobeScreenProps["update"];
  recentIds?: Set<string>;
  onSaved: (ids: Set<string>) => void;
  resolvePair: ResolvePair;
  preferences: Gender[];
  prefer: (next: Gender[]) => void;
  demo: boolean;
  welcome?: ReactNode;
  learningSettings: ReactNode;
  adding: boolean;
  setAdding: (show: boolean) => void;
  search: boolean;
  query: string;
  setQuery: (value: string) => void;
};
export function Closet({
  onRemove,
  recentIds,
  onSaved,
  data,
  update,
  demo,
  welcome,
  learningSettings,
  preferences,
  prefer,
  resolvePair,
  adding,
  setAdding,
  search,
  query,
  setQuery,
}: Props) {
  const t = useTranslator();

  const garmentForm = useId();
  const [photograph, setPhotograph] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<ReviewGarment[]>([]);
  const [corrections, setCorrections] = useState<Garment[]>([]);
  const [discard, setDiscard] = useState<{ proceed: () => void }>();
  const [savedInBatch, setSavedInBatch] = useState(0);
  const [settings, setSettings] = useState(false);
  const [group, setGroup] = useState<Group>("");
  const [filters, setFilters] = useState(emptyFilters);
  const { categories: selectedKinds, shades: selectedColors, gender } = filters;
  const [order, setOrder] = useState<Order>("recent");
  const filterToggle = useRef<HTMLButtonElement>(null);
  const [stack, setStack] = useState<Garment[]>();
  const [sample, setSample] = useState<Garment>();
  const [removing, setRemoving] = useState<Garment[]>();
  const [deleting, setDeleting] = useState(false);
  const removalDescription = useId();
  const [reviewDuplicates, setReviewDuplicates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cropping, setCropping] = useState<{
    id: string;
    mode: "frame" | "points";
  }>();
  function closeCrop() {
    setCropping(undefined);
    if (cropping) {
      const trigger = `crop-${cropping.id}-${cropping.mode}`;
      requestAnimationFrame(() => focusReviewField(trigger));
    }
  }
  const editing =
    draft.length === 1 && data.garments.some((item) => item.id === draft[0].id);
  const cropItem = cropping && draft.find((item) => item.id === cropping.id);
  const cropSource = cropItem?.photo ?? cropItem?.review?.original;
  const photoReviewSource = draft.find((item) => item.review)?.review;
  const partialSave = !!photoReviewSource && savedInBatch > 0;
  function clearText() {
    setCorrections([]);
    setText("");
  }
  function confirmLoss(dirty: boolean, proceed: () => void) {
    if (dirty) setDiscard({ proceed });
    else proceed();
  }
  function finishReview() {
    setDraft([]);
    if (partialSave) {
      setPhotograph(false);
      setAdding(false);
      resetFilters();
      requestAnimationFrame(() =>
        document.getElementById("wardrobe-title")?.focus(),
      );
    }
  }
  function closeReview() {
    if (busy) return;
    if (!editing && !photoReviewSource) {
      setCorrections(draft);
      finishReview();
      return;
    }
    const original =
      editing && data.garments.find((item) => item.id === draft[0].id);
    confirmLoss(
      original ? changed(draft[0], original) : !allRepeated,
      finishReview,
    );
  }
  const reviewing = draft.length > 0;
  const lookup = useMemo(
    () => reviewIndex(reviewing ? data.garments : []),
    [reviewing, data.garments],
  );
  const matches = useMemo(
    () => new Map(draft.map((item) => [item.id, intakeMatch(item, lookup)])),
    [draft, lookup],
  );
  const allRepeated =
    draft.length > 0 &&
    draft.every(
      (item) => matches.get(item.id)?.exact && !item.review?.selected,
    );
  const selectedDrafts = draft.filter(
    (item) => item.review?.selected !== false,
  );
  const issues = useMemo(
    () => entryIssues(draft, lookup, t),
    [draft, lookup, t],
  );
  const firstIssue = issues.entries().next().value;
  function focusIssue() {
    if (!firstIssue) return;
    const [id, issue] = firstIssue;
    focusReviewField((issue.field === "name" ? "review-name-" : "issue-") + id);
  }
  const searchTerm = useDeferredValue(query.trim());
  const searching = query.trim() !== searchTerm;
  const allMatches = useMemo(
    () => searchGroup(data.garments, "", searchTerm),
    [data.garments, searchTerm],
  );
  const candidates = useMemo(
    () =>
      group
        ? allMatches.filter((item) => kinds[item.kind][0] === group)
        : allMatches,
    [allMatches, group],
  );
  const filtered = useMemo(
    () => filterGarments(candidates, filters),
    [candidates, filters],
  );
  const activeFilters: {
    key: string;
    label: string;
    swatch?: string;
    remove: () => void;
  }[] = [];
  if (group) {
    const category = groups.find(([, slot]) => slot === group);
    if (category)
      activeFilters.push({
        key: "group",
        label: t(category[0]),
        remove: () => setGroup(""),
      });
  }
  for (const kind of selectedKinds) {
    activeFilters.push({
      key: "kind-" + kind,
      label: t(kind),
      remove: () =>
        setFilters({
          ...filters,
          categories: selectedKinds.filter((value) => value !== kind),
        }),
    });
  }
  for (const color of selectedColors) {
    activeFilters.push({
      key: "color-" + color,
      label: t(color),
      swatch: colors[color][0],
      remove: () =>
        setFilters({
          ...filters,
          shades: selectedColors.filter((value) => value !== color),
        }),
    });
  }
  if (gender)
    activeFilters.push({
      key: "gender",
      label: gender === "unknown" ? t("Sin clasificar") : t(gender),
      remove: () => setFilters({ ...filters, gender: "" }),
    });
  if (query.trim())
    activeFilters.push({
      key: "search",
      label: t("«") + query.trim() + t("»"),
      remove: () => setQuery(""),
    });
  const { labels, shared, swatches } = useMemo(
    () => wardrobeDisplay(data.garments, t),
    [data.garments, t],
  );
  const rows = useMemo(() => {
    const ordered = orderGarments(filtered, order, t, demo);
    return demo ? ordered.map((item) => [item]) : photoStacks(ordered);
  }, [filtered, order, t, demo]);
  const pairs = useMemo(() => (demo ? [] : comparisons(data)), [data, demo]);
  function resetFilters() {
    setFilters(emptyFilters);
    setQuery("");
    setGroup("");
  }
  function change(id: string, patch: Partial<ReviewGarment>) {
    setDraft((items) =>
      items.map((item) =>
        item.id === id ? changeReview(item, patch, t) : item,
      ),
    );
  }
  function reuse(item: ReviewGarment, existing: Garment) {
    const remaining = draft.filter((other) => other.id !== item.id);
    setDraft(remaining);
    if (!remaining.length) {
      setAdding(false);
      setPhotograph(false);
      resetFilters();
      requestAnimationFrame(() =>
        (
          document.getElementById("garment-" + existing.id) ??
          document.getElementById("wardrobe-title")
        )?.focus(),
      );
    } else
      requestAnimationFrame(() =>
        focusReviewField("review-select-" + remaining[0].id),
      );
  }
  function applyCrop(item: ReviewGarment, photo: string) {
    closeCrop();
    if (!item.review) {
      change(item.id, { photo, imageReference: undefined });
      return;
    }
    change(item.id, {
      photo,
      review: {
        ...item.review,
        selected: true,
        choice: "cutout",
        texture: undefined,
        signature: undefined,
      },
    });
    const image = new Image();
    image.onload = () => {
      const pixels = samplePhoto(image);
      const signature = pixels && visualSignature(pixels);
      const texture = fabricSample(image);
      // An older decode must not undo changes made while it was loading.
      setDraft((items) =>
        items.map((current) =>
          current.id === item.id && current.photo === photo && current.review
            ? { ...current, review: { ...current.review, texture, signature } }
            : current,
        ),
      );
    };
    image.src = photo;
  }
  async function submit() {
    if (busy || cropping || !selectedDrafts.length) return;
    if (firstIssue) return focusIssue();
    const unconfirmed = selectedDrafts.find(needsCategoryConfirmation);
    if (unconfirmed) {
      focusReviewField("choose-category-" + unconfirmed.id);
      return;
    }
    setBusy(true);
    const confirmed = selectedDrafts.map(completeReview);
    const garments = editing
      ? data.garments.map((item) =>
          item.id === confirmed[0].id ? confirmed[0] : item,
        )
      : [...confirmed, ...data.garments];
    if (await update({ ...data, garments })) {
      const remaining = draft.filter((item) => item.review?.selected === false);
      setDraft(remaining);
      if (remaining.length) {
        setSavedInBatch((total) => total + confirmed.length);
        requestAnimationFrame(() =>
          document.getElementById("batch-result")?.focus(),
        );
      } else {
        onSaved(new Set(confirmed.map((item) => item.id)));
        setAdding(false);
        if (!editing) {
          setPhotograph(false);
          clearText();
          resetFilters();
        }
        // The form trigger disappears after adding from the welcome screen.
        requestAnimationFrame(() =>
          (
            document.getElementById("garment-" + confirmed[0].id) ??
            document.getElementById("wardrobe-title")
          )?.focus(),
        );
      }
    }
    setBusy(false);
  }
  const samples = demo
    ? []
    : data.garments.filter((item) => isSampleGarment(item.id));
  const removal = removing
    ? removeGarments(data, new Set(removing.map((item) => item.id)))
    : undefined;
  const affectedOutfits = removal
    ? data.outfits.length - removal.outfits.length
    : 0;
  async function confirmRemoval() {
    if (!removal || deleting) return;
    setDeleting(true);
    try {
      if (await onRemove(removal)) {
        setRemoving(undefined);
        setDraft([]);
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
    <section className={welcome ? s.onboarding : s.closet} data-panel="Armario">
      {welcome ?? (
        <>
          <div className={s.heading}>
            <div className={s.wardrobeTitle}>
              <h1
                id={demo ? "sample-title" : "wardrobe-title"}
                tabIndex={-1}
                className={demo ? s.sample : undefined}
              >
                {demo ? t("Armario de ejemplo") : t("Mi armario")}
              </h1>
              <span className={s.itemCount} role="status" aria-atomic="true">
                {searching
                  ? t("Buscando prendas…")
                  : activeFilters.length
                    ? filtered.length + t(" de ") + data.garments.length
                    : data.garments.length +
                      t(data.garments.length === 1 ? " prenda" : " prendas")}
              </span>
            </div>
            <div
              className={s.search}
              data-show={search || !!query}
              role="search"
              aria-label={t("Armario")}
            >
              {searching ? (
                <span className={s.spinner} aria-hidden="true" />
              ) : (
                <Search aria-hidden="true" />
              )}
              <input
                id="wardrobe-search"
                type="search"
                aria-label={t("Buscar en mi armario")}
                placeholder={t("Buscar en el armario")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && query) {
                    event.preventDefault();
                    setQuery("");
                  }
                }}
              />
              <button
                type="button"
                disabled={!query}
                aria-label={t("Limpiar búsqueda")}
                onClick={() => {
                  setQuery("");
                  document.getElementById("wardrobe-search")?.focus();
                }}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          </div>
          <WardrobeControls
            group={group}
            setGroup={setGroup}
            value={filters}
            change={setFilters}
            order={order}
            setOrder={setOrder}
            trigger={filterToggle}
            candidates={candidates}
            count={activeFilters.length}
            all={allMatches}
          />
          {activeFilters.length > 0 && (
            <div
              className={s.activeFilters}
              role="group"
              aria-label={t("Filtros activos")}
            >
              {activeFilters.map(({ key, label, swatch, remove }, index) => (
                <button
                  key={key}
                  type="button"
                  className={s.filterTag}
                  aria-label={t("Quitar filtro ") + label}
                  onClick={(event) => {
                    const button = event.currentTarget;
                    const neighbor =
                      index < activeFilters.length - 1
                        ? button.nextElementSibling
                        : button.previousElementSibling;
                    if (neighbor instanceof HTMLButtonElement)
                      neighbor.focus({ preventScroll: true });
                    else filterToggle.current?.focus({ preventScroll: true });
                    remove();
                  }}
                >
                  {swatch && (
                    <i aria-hidden="true" style={{ backgroundColor: swatch }} />
                  )}
                  {label}
                  <X aria-hidden="true" />
                </button>
              ))}
              {activeFilters.length > 1 && (
                <button
                  type="button"
                  className={s.clearFilters}
                  onClick={() => {
                    filterToggle.current?.focus({ preventScroll: true });
                    resetFilters();
                  }}
                >
                  {t("Limpiar todo")}
                </button>
              )}
            </div>
          )}
          {pairs.length > 0 && (
            <button
              type="button"
              className={s.photoComparison}
              onClick={() => setReviewDuplicates(true)}
            >
              <Copy size={18} aria-hidden="true" />
              {pairs.length === 1
                ? t("1 posible duplicado")
                : pairs.length + t(" posibles duplicados")}
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
          <WardrobeGallery
            {...{ rows, swatches, labels, shared, recentIds, demo, searching }}
            openRow={(row) => {
              if (demo) setSample(row[0]);
              else if (row.length > 1) setStack(row);
              else setDraft([row[0]]);
            }}
          />
          {!searching && !filtered.length && (
            <div className={s.empty}>
              <p>
                {searchTerm
                  ? t("No hay prendas que coincidan con «") +
                    searchTerm +
                    t("».")
                  : t("No hay prendas con estos filtros.")}
              </p>
              {group && filterGarments(allMatches, filters).length > 0 ? (
                <button
                  className={s.trySample}
                  onClick={() => {
                    setGroup("");
                    filterToggle.current?.focus();
                  }}
                >
                  {t("Buscar en todos los grupos")}
                </button>
              ) : (
                activeFilters.length > 0 && (
                  <button
                    className={s.trySample}
                    onClick={() => {
                      resetFilters();
                      filterToggle.current?.focus();
                    }}
                  >
                    {t("Quitar filtros y búsqueda")}
                  </button>
                )
              )}
            </div>
          )}
          {samples.length > 0 && (
            <div className={s.legacySamples}>
              <p>
                {t(
                  "Estas prendas de ejemplo se guardaron con una versión anterior.",
                )}
              </p>
              <button
                type="button"
                className={s.trySample}
                onClick={() => setRemoving(samples)}
              >
                {t("Quitar prendas de ejemplo")}
              </button>
            </div>
          )}
          {!demo && (
            <button className={s.link} onClick={() => setSettings(true)}>
              {t("Preferencias de moda")}
            </button>
          )}
        </>
      )}
      {sample && (
        <Modal title={t(sample.name)} close={() => setSample(undefined)}>
          <div className={s.list}>
            <div className={s.preview + " " + s.photoReviewImage}>
              <Photo item={sample} />
            </div>
            <p>{t("Prenda de ejemplo · Solo lectura")}</p>
            <p>
              <strong>{t("Categoría")}</strong> · {t(sample.kind)}
            </p>
            {sample.color && (
              <p>
                <strong>{t("Color")}</strong> · {t(sample.color)}
                {sample.secondaryColor && " / " + t(sample.secondaryColor)}
              </p>
            )}
            {sample.details && (
              <p>
                <strong>{t("Detalles")}</strong> ·{" "}
                {detailText(sample.details, t, "display")}
              </p>
            )}
          </div>
        </Modal>
      )}
      {stack && (
        <Modal title={t("Misma imagen")} close={() => setStack(undefined)}>
          <div className={s.list}>
            {stack[0].photo ? (
              <img className={s.preview} alt="" src={stack[0].photo} />
            ) : (
              <div className={s.preview + " " + s.photoReviewImage}>
                <Photo item={stack[0]} />
              </div>
            )}
            <p>{t("Elige la prenda que quieres editar.")}</p>
            {stack.map((item) => (
              <button
                key={item.id}
                className={s.distinct}
                onClick={() => {
                  setStack(undefined);
                  setDraft([item]);
                }}
              >
                {displayName(item, t)} {labels.get(item.id)}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {reviewDuplicates && (
        <DuplicateReview
          data={data}
          pairs={pairs}
          resolvePair={resolvePair}
          close={() => {
            setReviewDuplicates(false);
            if (!pairs.length)
              requestAnimationFrame(() =>
                document.getElementById("wardrobe-title")?.focus(),
              );
          }}
        />
      )}
      {settings && (
        <Modal
          title={t("Preferencias de moda")}
          close={() => setSettings(false)}
        >
          <div className={s.list}>
            <p>
              {t(
                "Elige qué prendas priorizar al crear conjuntos. Con «Todas» se incluyen por igual las prendas sin clasificar. Puedes asignar el género en cada ficha.",
              )}
            </p>
            <label className={s.row}>
              {t("Todas")}
              <input
                type="checkbox"
                checked={!preferences.length}
                onChange={() => prefer([])}
              />
            </label>
            {genders.map((g) => (
              <label key={g} className={s.row}>
                {t("Moda " + g.toLowerCase())}
                <input
                  type="checkbox"
                  checked={preferences.includes(g)}
                  onChange={(e) =>
                    prefer(
                      e.target.checked
                        ? [...preferences, g]
                        : preferences.filter((p) => p !== g),
                    )
                  }
                />
              </label>
            ))}
            {learningSettings}
            <button className={s.primary} onClick={() => setSettings(false)}>
              {t("Listo")}
            </button>
          </div>
        </Modal>
      )}
      {!demo && adding && !draft.length && (
        <Modal
          title={t("Añadir prendas")}
          garmentLayout
          actions={
            !photograph && (
              <button
                type="submit"
                form={garmentForm}
                className={s.primary}
                disabled={!text.trim()}
              >
                {t("Revisar prendas")}
              </button>
            )
          }
          close={() =>
            confirmLoss(!!text.trim() || corrections.length > 0, () => {
              clearText();
              setPhotograph(false);
              setAdding(false);
              if (!data.garments.length && !data.outfits.length) {
                requestAnimationFrame(() =>
                  document
                    .getElementById("welcome-add")
                    ?.focus({ preventScroll: true }),
                );
              }
            })
          }
        >
          <div
            className={s.methods}
            role="group"
            aria-label={t("Cómo añadir prendas")}
          >
            <button
              type="button"
              aria-pressed={!photograph}
              onClick={() => setPhotograph(false)}
            >
              {t("Por texto")}
            </button>
            <button
              type="button"
              aria-pressed={photograph}
              onClick={() =>
                confirmLoss(!!text.trim() || corrections.length > 0, () => {
                  clearText();
                  setPhotograph(true);
                })
              }
            >
              {t("Por foto")}
            </button>
          </div>
          {photograph ? (
            <PhotoEntry
              accept={(intake) => {
                setSavedInBatch(0);
                setDraft(reviewPhotoIntake(intake, data.garments, t));
              }}
            />
          ) : (
            <form
              id={garmentForm}
              className={s.list}
              onSubmit={(event) => {
                event.preventDefault();
                const { items, losesEdits } = resumeReview(text, corrections);
                confirmLoss(losesEdits, () => setDraft(items));
              }}
            >
              <label>
                {t("Escribe una prenda por línea")}
                <textarea
                  rows={4}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={t(
                    "Camisa blanca de lino\nVaqueros azules\nMocasines negros",
                  )}
                />
              </label>
            </form>
          )}
        </Modal>
      )}
      {cropping &&
        cropItem &&
        cropSource &&
        (cropping.mode === "frame" ? (
          <PhotoCrop
            source={
              cropItem.review?.choice === "original"
                ? cropItem.review.original
                : cropSource
            }
            onCancel={closeCrop}
            onApply={(photo) => applyCrop(cropItem, photo)}
          />
        ) : (
          <Modal title={t("Recorte guiado")} garmentLayout close={closeCrop}>
            <GuidedPhoto
              source={cropItem.review?.original ?? cropSource}
              onCancel={closeCrop}
              onApply={(photo) => applyCrop(cropItem, photo)}
            />
          </Modal>
        ))}
      {draft.length > 0 && !cropping && (
        <Modal
          title={editing ? t("Editar prenda") : t("Revisar prendas")}
          garmentLayout
          actions={
            <>
              {!(partialSave && allRepeated) && (
                <button type="button" disabled={busy} onClick={closeReview}>
                  {partialSave
                    ? t("Listo")
                    : editing
                      ? t("Cancelar")
                      : t("Volver")}
                </button>
              )}
              {allRepeated ? (
                <button
                  className={s.primary}
                  type="button"
                  onClick={() => {
                    setDraft([]);
                    setPhotograph(false);
                    setAdding(false);
                  }}
                >
                  {t("Volver al armario")}
                </button>
              ) : firstIssue ? (
                <button
                  type="button"
                  className={s.primary}
                  onClick={focusIssue}
                >
                  {firstIssue[1].field === "name"
                    ? t("Corregir nombre")
                    : t("Revisar imagen")}
                </button>
              ) : (
                <button
                  type="submit"
                  form={garmentForm}
                  className={s.primary}
                  disabled={busy || selectedDrafts.length === 0}
                >
                  {busy && <span className={s.spinner} aria-hidden="true" />}
                  {busy
                    ? t("Guardando…")
                    : editing
                      ? t("Guardar cambios")
                      : !selectedDrafts.length
                        ? t("Selecciona prendas")
                        : selectedDrafts.length === 1
                          ? t("Guardar prenda")
                          : t("Guardar ") +
                            selectedDrafts.length +
                            t(" prendas")}
                </button>
              )}
            </>
          }
          close={closeReview}
        >
          <form
            id={garmentForm}
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {partialSave && (
              <p
                className={s.validationIssue}
                id="batch-result"
                tabIndex={-1}
                role="status"
              >
                {savedInBatch === 1
                  ? t("Has guardado una prenda.")
                  : t("Has guardado ") + savedInBatch + t(" prendas.")}{" "}
                {allRepeated
                  ? draft.length === 1
                    ? t("La otra foto ya está en tu armario.")
                    : t("Las demás fotos ya están en tu armario.")
                  : t(
                      "Puedes revisar el resto o cerrar sin añadir más prendas.",
                    )}
              </p>
            )}
            {draft.map((item, index) => {
              const review = item.review;
              const match = matches.get(item.id);
              const issue = issues.get(item.id);
              const compact =
                match?.exact && review && !review.expanded && !review.selected;
              const source = item.photo ?? review?.original;
              const classification = (
                <GarmentClassification
                  item={item}
                  change={(patch) => change(item.id, patch)}
                />
              );
              const detailField = (
                <label>
                  {t("Detalles")}
                  <input
                    value={detailText(item.details, t, "display")}
                    placeholder={
                      review
                        ? t("Ej. Cuello alto, cremallera, rayas")
                        : undefined
                    }
                    onChange={(e) =>
                      change(item.id, {
                        details: detailText(e.target.value, t, "store"),
                      })
                    }
                  />
                </label>
              );

              return (
                <ReviewCard
                  key={item.id}
                  item={item}
                  first={index === 0}
                  busy={busy}
                  needsReview={
                    !!issue ||
                    (review?.selected !== false &&
                      needsCategoryConfirmation(item))
                  }
                  select={
                    review && !compact
                      ? (selected) =>
                          change(item.id, { review: { ...review, selected } })
                      : undefined
                  }
                >
                  {match && review && (
                    <IntakeComparison
                      existing={match.existing}
                      item={{ ...item, photo: selectedPhoto(item) }}
                      exact={match.exact}
                      data={data}
                      reuse={() => reuse(item, match.existing)}
                      separate={() => {
                        if (match.exact)
                          return setCropping({ id: item.id, mode: "frame" });
                        change(item.id, {
                          review: { ...review, compared: match.existing.id },
                        });
                        const field =
                          issue?.field === "name"
                            ? "review-name-"
                            : "review-select-";
                        requestAnimationFrame(() =>
                          document.getElementById(field + item.id)?.focus(),
                        );
                      }}
                    />
                  )}
                  {compact ? (
                    <button
                      type="button"
                      id={"review-select-" + item.id}
                      className={s.nameSuggestion}
                      onClick={() => {
                        change(item.id, {
                          review: { ...review, expanded: true },
                        });
                        requestAnimationFrame(() =>
                          document
                            .getElementById("review-select-" + item.id)
                            ?.focus(),
                        );
                      }}
                    >
                      {t("Revisar datos y recorte")}
                    </button>
                  ) : (
                    <>
                      {issue?.field === "photo" && (
                        <p
                          className={s.validationIssue}
                          tabIndex={-1}
                          role="status"
                          id={"issue-" + item.id}
                        >
                          {issue.message}
                        </p>
                      )}
                      {review && (
                        <PhotoReviewPicture
                          item={item}
                          review={review}
                          onTexture={(useTexture) =>
                            change(item.id, {
                              review: { ...review, useTexture },
                            })
                          }
                          onConfirmKind={(kind, chosenBase) =>
                            change(item.id, {
                              kind,
                              name:
                                !item.name.trim() || item.name === item.original
                                  ? kind
                                  : item.name,
                              review: {
                                ...review,
                                chosenBase,
                                detectedKind: undefined,
                              },
                            })
                          }
                          onChoice={(choice, chosenBase = review.chosenBase) =>
                            change(item.id, {
                              review: { ...review, choice, chosenBase },
                            })
                          }
                        />
                      )}
                      {!review && item.imageReference && (
                        <div className={s.preview + " " + s.photoReviewImage}>
                          <Photo item={item} />
                        </div>
                      )}
                      {!review && !item.imageReference && item.photo && (
                        <img
                          className={s.preview}
                          src={item.photo}
                          alt={t("Fotografía de la prenda")}
                        />
                      )}
                      <label>
                        {t("Nombre")}
                        <input
                          id={"review-name-" + item.id}
                          aria-invalid={issue?.field === "name" || undefined}
                          aria-describedby={
                            issue?.field === "name"
                              ? "issue-" + item.id
                              : undefined
                          }
                          required={review?.selected !== false}
                          pattern={
                            review?.selected === false ? undefined : ".*\\S.*"
                          }
                          value={item.name}
                          onChange={(e) =>
                            change(item.id, { name: e.target.value })
                          }
                        />
                      </label>
                      {issue?.field === "name" && (
                        <p
                          className={s.validationIssue}
                          id={"issue-" + item.id}
                          role="status"
                        >
                          {issue.message}
                        </p>
                      )}
                      {item.kind !== "Otra" &&
                        suggestedName(item, t) !== item.name &&
                        suggestedName(item, t) !== t(item.kind) && (
                          <button
                            className={s.nameSuggestion}
                            type="button"
                            onClick={() =>
                              change(item.id, { name: suggestedName(item, t) })
                            }
                          >
                            {t("Usar «")}
                            {suggestedName(item, t)}
                            {t("»")}
                          </button>
                        )}
                      <div className={s.essentialFields}>
                        {classification}
                        <label>
                          {t("Color")}
                          <ChoiceField
                            label={t("Color")}
                            placeholder={t("Sin definir")}
                            choices={palette}
                            clearable
                            selected={item.color ? [item.color] : []}
                            onChange={([color]) =>
                              change(item.id, {
                                color: color ?? "",
                                secondaryColor:
                                  color && color !== item.secondaryColor
                                    ? item.secondaryColor
                                    : undefined,
                              })
                            }
                          />
                        </label>
                      </div>
                      {item.kind === "Otra" && (
                        <span>
                          {t(
                            "Elige una categoría para incluirla en sugerencias.",
                          )}
                        </span>
                      )}
                      {source && (
                        <div className={s.guidedEntry}>
                          <button
                            type="button"
                            className={s.trySample}
                            id={`crop-${item.id}-frame`}
                            onClick={() =>
                              setCropping({ id: item.id, mode: "frame" })
                            }
                          >
                            {t("Ajustar encuadre")}
                          </button>
                          {(editing || review) && (
                            <>
                              <button
                                type="button"
                                className={s.trySample}
                                id={`crop-${item.id}-points`}
                                onClick={() =>
                                  setCropping({ id: item.id, mode: "points" })
                                }
                              >
                                {t("Recorte guiado")}
                              </button>
                              <p>
                                {t(
                                  "La primera vez, el recorte guiado descarga 44 MB.",
                                )}
                              </p>
                            </>
                          )}
                        </div>
                      )}
                      {review && (!item.photo || item.kind === "Otra") && (
                        <p className={s.reviewNote}>
                          {t(
                            "Si la prenda está tapada o se mezcla con otra, puedes aislarla con el recorte guiado y completar la ficha.",
                          )}
                        </p>
                      )}
                      <details className={s.moreFields}>
                        <summary>
                          {t("Más detalles")}
                          <ChevronDown aria-hidden="true" />
                        </summary>
                        <div className={s.optionalFields}>
                          <GarmentGender
                            item={item}
                            change={(patch) => change(item.id, patch)}
                          />
                          {item.color && (
                            <label>
                              {t("Segundo color")}
                              <ChoiceField
                                label={t("Segundo color")}
                                placeholder={t("Ninguno")}
                                clearable
                                choices={palette.filter(
                                  (c) => c.value !== item.color,
                                )}
                                selected={
                                  item.secondaryColor
                                    ? [item.secondaryColor]
                                    : []
                                }
                                onChange={([secondaryColor]) =>
                                  change(item.id, { secondaryColor })
                                }
                              />
                            </label>
                          )}
                          <GarmentFields
                            item={item}
                            change={(patch) => change(item.id, patch)}
                          />
                          <label>
                            {t("Talla")}
                            <input
                              maxLength={40}
                              value={item.size ?? ""}
                              onChange={(e) =>
                                change(item.id, { size: e.target.value })
                              }
                            />
                          </label>
                          <label>
                            {t("Composición")}
                            <input
                              maxLength={160}
                              value={item.composition ?? ""}
                              placeholder={t("Ej. 95 % algodón")}
                              onChange={(e) =>
                                change(item.id, { composition: e.target.value })
                              }
                            />
                          </label>
                          {review && (
                            <div className={s.photoTraits}>
                              {detailField}
                              {!!review?.suggestions.length && (
                                <div className={s.detailSuggestions}>
                                  <p>
                                    {t(
                                      "Sugerencias para la imagen. Toca para añadirlas a la ficha.",
                                    )}
                                  </p>
                                  {review.suggestions.map((detail) => {
                                    const applied = item.details
                                      .split(",")
                                      .some((value) => value.trim() === detail);
                                    return (
                                      <button
                                        key={detail}
                                        type="button"
                                        aria-pressed={applied}
                                        onClick={() =>
                                          change(item.id, {
                                            details: applied
                                              ? item.details
                                                  .split(",")
                                                  .map((value) => value.trim())
                                                  .filter(
                                                    (value) =>
                                                      value && value !== detail,
                                                  )
                                                  .join(", ")
                                              : [item.details.trim(), detail]
                                                  .filter(Boolean)
                                                  .join(", "),
                                          })
                                        }
                                      >
                                        {t(detail)}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                          {!review && (
                            <div className={s.photoTraits}>{detailField}</div>
                          )}
                          {(editing || item.photo) && (
                            <button
                              type="button"
                              className={s.link}
                              onClick={() => {
                                const { kind, color, secondaryColor, details } =
                                  parseGarment(item.name);
                                change(item.id, {
                                  kind,
                                  color,
                                  secondaryColor,
                                  details,
                                });
                              }}
                            >
                              {t("Volver a interpretar el nombre")}
                            </button>
                          )}
                        </div>
                      </details>
                    </>
                  )}
                </ReviewCard>
              );
            })}
            {photoReviewSource && (
              <button
                type="button"
                className={s.trySample}
                onClick={() => {
                  const item = photoReview(photoReviewSource.original);
                  setDraft((items) => [...items, item]);
                  requestAnimationFrame(() =>
                    focusReviewField("review-name-" + item.id),
                  );
                }}
              >
                {t("Añadir otra ficha de esta foto")}
              </button>
            )}
            {editing && (
              <button type="button" onClick={() => setRemoving([draft[0]])}>
                <Trash2 />
                {t("Eliminar prenda")}
              </button>
            )}
          </form>
        </Modal>
      )}
      {removing && (
        <Modal
          title={t(
            removing.length === 1 ? "Eliminar prenda" : "Eliminar prendas",
          )}
          describedBy={removalDescription}
          close={() => {
            if (!deleting) setRemoving(undefined);
          }}
          garmentLayout="sheet"
          actions={
            <>
              <button
                type="button"
                autoFocus
                disabled={deleting}
                onClick={() => setRemoving(undefined)}
              >
                {t("Cancelar")}
              </button>
              <button
                type="button"
                className={s.primary}
                disabled={deleting}
                onClick={confirmRemoval}
              >
                {t(deleting ? "Eliminando…" : "Eliminar")}
              </button>
            </>
          }
        >
          <p id={removalDescription}>
            {t("¿Eliminar ")}
            {removing.length === 1
              ? t("«") + removing[0].name + t("»")
              : removing.length + t(" prendas de ejemplo")}
            {t(" del armario?")}
            {affectedOutfits > 0 &&
              t(
                " También se eliminarán los conjuntos que usan esas prendas (",
              ) +
                affectedOutfits +
                ")."}
          </p>
        </Modal>
      )}
      {discard && (
        <Modal
          title={t("¿Descartar los cambios?")}
          close={() => setDiscard(undefined)}
          garmentLayout="sheet"
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  setDiscard(undefined);
                  discard.proceed();
                }}
              >
                {t("Descartar cambios")}
              </button>
              <button
                type="button"
                className={s.primary}
                onClick={() => setDiscard(undefined)}
              >
                {t("Seguir editando")}
              </button>
            </>
          }
        >
          <p>
            {t(
              "Se perderán los cambios sin guardar. Las prendas ya guardadas se conservarán.",
            )}
          </p>
        </Modal>
      )}
    </section>
  );
}
