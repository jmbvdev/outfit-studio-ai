import { GuidedPhoto } from "./GuidedPhoto";
import { PhotoCrop } from "./PhotoCrop";
import { PhotoEntry } from "./PhotoEntry";
import { PhotoReviewPicture } from "./PhotoReviewPicture";
import { fabricSample } from "./fabricSample";
import { samplePhoto } from "./photo";
import { visualSignature } from "./visualMatch";
import {
  completeReview,
  photoReview,
  reviewPhotoIntake,
  selectedPhoto,
  changeReview,
  intakeMatch,
  type ReviewGarment,
} from "./photoReview";
import { GarmentClassification, GarmentFields } from "./GarmentFields";
import { genders, type Gender } from "./preferences";
import {
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isSampleGarment } from "./sampleWardrobe";
import {
  Copy,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  colors,
  kinds,
  type Kind,
  type Color,
  searchWardrobe,
  parseGarment,
  type Garment,
} from "./garments";
import { matchesChoices } from "./filters";
import { ChoiceField } from "./ChoiceField";
import { categories, palette } from "./choices";
import { needsCategoryConfirmation } from "./catalogReference";

import { Photo } from "./Catalog";
import { photoStacks, wardrobeDisplay } from "./wardrobeDisplay";
import { displayName, suggestedName } from "./garmentName";
import {
  DuplicateReview,
  IntakeComparison,
  type ResolvePair,
} from "./DuplicateReview";
import {
  comparisons,
  entryIssues,
  reviewIndex,
  withoutComparisons,
} from "./duplicates";
import type { Wardrobe } from "./storage";
import { Modal } from "./Modal";
import s from "./Studio.module.css";

export type ScreenProps = {
  data: Wardrobe;
  update: (next: Wardrobe) => Promise<boolean>;
};
type Props = ScreenProps & {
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
const groups = [
  ["Todo", ""],
  ["Tops", "top"],
  ["Pantalones y faldas", "bottom"],
  ["Calzado", "shoes"],
  ["Abrigos", "outer"],
  ["Vestidos y monos", "dress"],
  ["Accesorios", "extra"],
];
export function Closet({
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
  const garmentForm = useId();
  const [photograph, setPhotograph] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<ReviewGarment[]>([]);
  const [savedInBatch, setSavedInBatch] = useState(0);
  const [gender, setGender] = useState("");
  const [settings, setSettings] = useState(false);
  const [selectedKinds, setKinds] = useState<Kind[]>([]);
  const [group, setGroup] = useState("");
  const [selectedColors, setColors] = useState<Color[]>([]);
  const [filters, setFilters] = useState(false);
  const filterToggle = useRef<HTMLButtonElement>(null);
  const [stack, setStack] = useState<Garment[]>();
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
      requestAnimationFrame(() => document.getElementById(trigger)?.focus());
    }
  }
  const editing =
    draft.length === 1 && data.garments.some((item) => item.id === draft[0].id);
  const cropItem = cropping && draft.find((item) => item.id === cropping.id);
  const cropSource = cropItem?.photo ?? cropItem?.review?.original;
  const photoReviewSource = draft.find((item) => item.review)?.review;
  const partialSave = !!photoReviewSource && savedInBatch > 0;
  function closeReview() {
    if (busy) return;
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
  const issues = useMemo(() => entryIssues(draft, lookup), [draft, lookup]);
  const firstIssue = issues.entries().next().value;
  function focusIssue() {
    if (!firstIssue) return;
    const [id, issue] = firstIssue;
    document
      .getElementById((issue.field === "name" ? "review-name-" : "issue-") + id)
      ?.focus();
  }
  const searchTerm = useDeferredValue(query.trim());
  const searching = query.trim() !== searchTerm;
  const filtered = useMemo(() => {
    const matchesSearch = searchWardrobe(searchTerm);
    return data.garments.filter(
      (item) =>
        (!gender || (item.gender ?? "unknown") === gender) &&
        (!group || group === kinds[item.kind][0]) &&
        matchesChoices(item, selectedKinds, selectedColors) &&
        matchesSearch(item),
    );
  }, [searchTerm, data.garments, gender, group, selectedKinds, selectedColors]);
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
        label: category[0],
        remove: () => setGroup(""),
      });
  }
  for (const kind of selectedKinds) {
    activeFilters.push({
      key: "kind-" + kind,
      label: kind,
      remove: () => setKinds(selectedKinds.filter((value) => value !== kind)),
    });
  }
  for (const color of selectedColors) {
    activeFilters.push({
      key: "color-" + color,
      label: color,
      swatch: colors[color][0],
      remove: () =>
        setColors(selectedColors.filter((value) => value !== color)),
    });
  }
  if (gender)
    activeFilters.push({
      key: "gender",
      label: gender === "unknown" ? "Sin clasificar" : gender,
      remove: () => setGender(""),
    });
  if (query.trim())
    activeFilters.push({
      key: "search",
      label: "«" + query.trim() + "»",
      remove: () => setQuery(""),
    });
  const { labels, shared } = useMemo(
    () => wardrobeDisplay(data.garments),
    [data.garments],
  );
  const rows = useMemo(
    () => (demo ? filtered.map((item) => [item]) : photoStacks(filtered)),
    [filtered, demo],
  );
  const pairs = useMemo(() => (demo ? [] : comparisons(data)), [data, demo]);
  function resetFilters() {
    setGender("");
    setQuery("");
    setKinds([]);
    setColors([]);
    setGroup("");
  }
  function change(id: string, patch: Partial<ReviewGarment>) {
    setDraft((items) =>
      items.map((item) => (item.id === id ? changeReview(item, patch) : item)),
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
        document.getElementById("review-select-" + remaining[0].id)?.focus(),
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
      document.getElementById("choose-category-" + unconfirmed.id)?.focus();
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
        setAdding(false);
        if (!editing) {
          setPhotograph(false);
          setText("");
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
  async function remove(items: Garment[]) {
    const ids = new Set(items.map((item) => item.id));
    const outfits = data.outfits.filter(
      (outfit) => !outfit.garmentIds.some((id) => ids.has(id)),
    );
    const count = data.outfits.length - outfits.length;
    const subject =
      items.length === 1
        ? "«" + items[0].name + "»"
        : items.length + " prendas de ejemplo";
    const warning = count
      ? " También se eliminarán los conjuntos que usan esas prendas (" +
        count +
        ")."
      : "";
    if (!window.confirm("¿Eliminar " + subject + " del armario?" + warning))
      return;
    if (
      await update({
        ...withoutComparisons(data, ids),
        outfits,
        garments: data.garments.filter((item) => !ids.has(item.id)),
      })
    )
      setDraft([]);
  }
  return (
    <section className={welcome ? s.onboarding : s.closet}>
      {welcome ?? (
        <>
          <div className={s.heading}>
            <h1
              id={demo ? "sample-title" : "wardrobe-title"}
              tabIndex={-1}
              className={demo ? s.sample : undefined}
            >
              {demo ? "Armario de ejemplo" : "Mi armario"}
            </h1>
            <div
              className={s.search}
              data-show={search || !!query}
              role="search"
              aria-label="Armario"
            >
              {searching ? (
                <span className={s.spinner} aria-hidden="true" />
              ) : (
                <Search aria-hidden="true" />
              )}
              <input
                id="wardrobe-search"
                type="search"
                aria-label="Buscar en mi armario"
                placeholder="Buscar en el armario"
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
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  setQuery("");
                  document.getElementById("wardrobe-search")?.focus();
                }}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className={s.tabs}>
            <div>
              {groups.map(([name, slot]) => (
                <button
                  key={name}
                  aria-pressed={group === slot && !selectedKinds.length}
                  onClick={() => {
                    setGroup(slot);
                    setKinds([]);
                    if (!slot) setColors([]);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              ref={filterToggle}
              aria-label="Más filtros"
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal />
            </button>
          </div>
          {filters && (
            <div className={s.filters}>
              <ChoiceField
                label="Filtrar por categoría"
                placeholder="Categoría"
                showPlaceholder
                choices={categories}
                selected={selectedKinds}
                multiple
                onChange={(values) => {
                  setKinds(values);
                  if (values.length) setGroup("");
                }}
              />
              <ChoiceField
                label="Filtrar por color"
                placeholder="Color"
                showPlaceholder
                choices={palette}
                selected={selectedColors}
                multiple
                onChange={setColors}
              />
              <select
                aria-label="Filtrar por moda"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="">Toda la moda</option>
                {genders.map((g) => (
                  <option key={g}>{g}</option>
                ))}
                <option value="unknown">Sin clasificar</option>
              </select>
            </div>
          )}
          {activeFilters.length > 0 && (
            <div
              className={s.activeFilters}
              role="group"
              aria-label="Filtros activos"
            >
              {activeFilters.map(({ key, label, swatch, remove }, index) => (
                <button
                  key={key}
                  type="button"
                  className={s.filterTag}
                  aria-label={"Quitar filtro " + label}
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
                  Limpiar todo
                </button>
              )}
            </div>
          )}
          <p role="status" className={s.searchStatus}>
            {searching
              ? "Buscando prendas…"
              : activeFilters.length
                ? filtered.length +
                  (filtered.length === 1
                    ? " prenda encontrada"
                    : " prendas encontradas")
                : ""}
          </p>
          {pairs.length > 0 && (
            <button
              type="button"
              className={s.photoComparison}
              onClick={() => setReviewDuplicates(true)}
            >
              <Copy size={18} aria-hidden="true" />
              {pairs.length === 1
                ? "1 posible duplicado"
                : pairs.length + " posibles duplicados"}
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
          <div className={s.gallery} aria-busy={searching}>
            {rows.map((row) => {
              const item = row[0];
              return demo ? (
                <div className={s.card} key={item.id}>
                  <div className={s.picture}>
                    <Photo item={item} />
                  </div>
                  <span>{item.name}</span>
                </div>
              ) : (
                <button
                  key={item.id}
                  className={s.card}
                  onClick={() =>
                    row.length > 1 ? setStack(row) : setDraft([item])
                  }
                  id={"garment-" + item.id}
                  aria-label={
                    row.length > 1
                      ? "Ver " +
                        row.length +
                        " fichas con esta imagen de " +
                        displayName(item)
                      : ["Editar " + displayName(item), labels.get(item.id)]
                          .filter(Boolean)
                          .join(", ")
                  }
                >
                  <div className={s.picture}>
                    {item.photo && (shared.has(item.id) || row.length > 1) ? (
                      <img
                        src={item.photo}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <Photo item={item} />
                    )}
                  </div>
                  <span>
                    {displayName(item)}
                    {row.length > 1 ? (
                      <small className={s.cardDetail}>
                        {row.length} fichas con esta imagen
                      </small>
                    ) : (
                      labels.get(item.id) && (
                        <small className={s.cardDetail}>
                          {labels.get(item.id)}
                        </small>
                      )
                    )}
                    {isSampleGarment(item.id) && <small>De ejemplo</small>}
                  </span>
                </button>
              );
            })}
          </div>
          {!searching && !filtered.length && (
            <div className={s.empty}>
              <p>
                {searchTerm
                  ? "No hay prendas que coincidan con «" + searchTerm + "»."
                  : "No hay prendas con estos filtros."}
              </p>
            </div>
          )}
          {samples.length > 0 && (
            <div className={s.legacySamples}>
              <p>
                Estas prendas de ejemplo se guardaron con una versión anterior.
              </p>
              <button
                type="button"
                className={s.trySample}
                onClick={() => void remove(samples)}
              >
                Quitar prendas de ejemplo
              </button>
            </div>
          )}
          {!demo && (
            <button className={s.link} onClick={() => setSettings(true)}>
              Preferencias de moda
            </button>
          )}
        </>
      )}
      {stack && (
        <Modal title="Misma imagen" close={() => setStack(undefined)}>
          <div className={s.list}>
            {stack[0].photo ? (
              <img className={s.preview} alt="" src={stack[0].photo} />
            ) : (
              <div className={s.preview + " " + s.photoReviewImage}>
                <Photo item={stack[0]} />
              </div>
            )}
            <p>Elige la prenda que quieres editar.</p>
            {stack.map((item) => (
              <button
                key={item.id}
                className={s.distinct}
                onClick={() => {
                  setStack(undefined);
                  setDraft([item]);
                }}
              >
                {displayName(item)} {labels.get(item.id)}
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
        <Modal title="Preferencias de moda" close={() => setSettings(false)}>
          <div className={s.list}>
            <p>
              Elige qué prendas priorizar al crear conjuntos. Con «Todas» se
              incluyen por igual las prendas sin clasificar. Puedes asignar el
              género en cada ficha.
            </p>
            <label className={s.row}>
              Todas
              <input
                type="checkbox"
                checked={!preferences.length}
                onChange={() => prefer([])}
              />
            </label>
            {genders.map((g) => (
              <label key={g} className={s.row}>
                Moda {g.toLowerCase()}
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
              Listo
            </button>
          </div>
        </Modal>
      )}
      {!demo && adding && !draft.length && (
        <Modal
          title="Añadir prendas"
          garmentLayout
          actions={
            !photograph && (
              <button
                type="submit"
                form={garmentForm}
                className={s.primary}
                disabled={!text.trim()}
              >
                Revisar prendas
              </button>
            )
          }
          close={() => {
            setPhotograph(false);
            setAdding(false);
          }}
        >
          <div
            className={s.methods}
            role="group"
            aria-label="Cómo añadir prendas"
          >
            <button
              type="button"
              aria-pressed={!photograph}
              onClick={() => setPhotograph(false)}
            >
              Por texto
            </button>
            <button
              type="button"
              aria-pressed={photograph}
              onClick={() => setPhotograph(true)}
            >
              Por foto
            </button>
          </div>
          {photograph ? (
            <PhotoEntry
              accept={(intake) => {
                setSavedInBatch(0);
                setDraft(reviewPhotoIntake(intake, data.garments));
              }}
            />
          ) : (
            <form
              id={garmentForm}
              className={s.list}
              onSubmit={(event) => {
                event.preventDefault();
                setDraft(
                  text
                    .split("\n")
                    .filter((line) => line.trim())
                    .map(parseGarment),
                );
              }}
            >
              <label>
                Escribe una prenda por línea
                <textarea
                  rows={4}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={
                    "Camisa blanca de lino\nVaqueros azules\nMocasines negros"
                  }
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
          <Modal title="Recorte guiado" garmentLayout close={closeCrop}>
            <GuidedPhoto
              source={cropItem.review?.original ?? cropSource}
              onCancel={closeCrop}
              onApply={(photo) => applyCrop(cropItem, photo)}
            />
          </Modal>
        ))}
      {draft.length > 0 && !cropping && (
        <Modal
          title={editing ? "Editar prenda" : "Revisar prendas"}
          garmentLayout
          actions={
            <>
              {!(partialSave && allRepeated) && (
                <button type="button" disabled={busy} onClick={closeReview}>
                  {partialSave ? "Listo" : "Cancelar"}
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
                  Volver al armario
                </button>
              ) : firstIssue ? (
                <button
                  type="button"
                  className={s.primary}
                  onClick={focusIssue}
                >
                  {firstIssue[1].field === "name"
                    ? "Corregir nombre"
                    : "Revisar imagen"}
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
                    ? "Guardando…"
                    : editing
                      ? "Guardar cambios"
                      : !selectedDrafts.length
                        ? "Selecciona prendas"
                        : selectedDrafts.length === 1
                          ? "Guardar prenda"
                          : "Guardar " + selectedDrafts.length + " prendas"}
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
                  ? "Has guardado una prenda."
                  : "Has guardado " + savedInBatch + " prendas."}{" "}
                {allRepeated
                  ? draft.length === 1
                    ? "La otra foto ya está en tu armario."
                    : "Las demás fotos ya están en tu armario."
                  : "Puedes revisar el resto o cerrar sin añadir más prendas."}
              </p>
            )}
            {photoReviewSource && draft.length > 1 && (
              <div
                className={s.reviewJump}
                role="group"
                aria-label="Ir a una ficha"
              >
                {draft.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const target = document.getElementById(
                        "review-select-" + item.id,
                      );
                      target?.focus({ preventScroll: true });
                      target
                        ?.closest("fieldset")
                        ?.scrollIntoView({ block: "start" });
                    }}
                  >
                    {index + 1}. {item.name.trim() || item.original}
                    {issues.has(item.id) && " (revisar)"}
                  </button>
                ))}
              </div>
            )}
            {draft.map((item) => {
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
                  Detalles
                  <input
                    value={item.details}
                    placeholder={
                      review ? "Ej. Cuello alto, cremallera, rayas" : undefined
                    }
                    onChange={(e) =>
                      change(item.id, { details: e.target.value })
                    }
                  />
                </label>
              );

              return (
                <fieldset key={item.id} disabled={busy}>
                  <legend>{item.original}</legend>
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
                      Revisar datos y recorte
                    </button>
                  ) : (
                    <>
                      {review && (
                        <label className={s.reviewSelection}>
                          <input
                            type="checkbox"
                            id={"review-select-" + item.id}
                            checked={review.selected}
                            onChange={(event) =>
                              change(item.id, {
                                review: {
                                  ...review,
                                  selected: event.target.checked,
                                },
                              })
                            }
                          />
                          Guardar {item.name || "esta ficha"}
                        </label>
                      )}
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
                      {review && classification}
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
                      {review && (
                        <div className={s.photoTraits}>
                          {detailField}
                          {!!review?.suggestions.length && (
                            <div className={s.detailSuggestions}>
                              <p>
                                Sugerencias para la imagen. Toca para añadirlas
                                a la ficha.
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
                                    {detail}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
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
                          alt="Fotografía de la prenda"
                        />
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
                            Ajustar encuadre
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
                                Recorte guiado
                              </button>
                              <p>
                                La primera vez, el recorte guiado descarga 44
                                MB.
                              </p>
                            </>
                          )}
                        </div>
                      )}
                      {review && (!item.photo || item.kind === "Otra") && (
                        <p className={s.reviewNote}>
                          Si la prenda está tapada o se mezcla con otra, puedes
                          aislarla con el recorte guiado y completar la ficha.
                        </p>
                      )}
                      <label>
                        Nombre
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
                        suggestedName(item) !== item.name &&
                        suggestedName(item) !== item.kind && (
                          <button
                            className={s.nameSuggestion}
                            type="button"
                            onClick={() =>
                              change(item.id, { name: suggestedName(item) })
                            }
                          >
                            Usar «{suggestedName(item)}»
                          </button>
                        )}
                      {!review && classification}
                      <div className={s.colorFields}>
                        <label>
                          Color
                          <ChoiceField
                            label="Color"
                            placeholder="Sin definir"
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
                        {item.color && (
                          <label>
                            Segundo color
                            <ChoiceField
                              label="Segundo color"
                              placeholder="Ninguno"
                              clearable
                              choices={palette.filter(
                                (c) => c.value !== item.color,
                              )}
                              selected={
                                item.secondaryColor ? [item.secondaryColor] : []
                              }
                              onChange={([secondaryColor]) =>
                                change(item.id, { secondaryColor })
                              }
                            />
                          </label>
                        )}
                      </div>
                      <GarmentFields
                        item={item}
                        change={(patch) => change(item.id, patch)}
                      />
                      <label>
                        Talla
                        <input
                          maxLength={40}
                          value={item.size ?? ""}
                          onChange={(e) =>
                            change(item.id, { size: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Composición
                        <input
                          maxLength={160}
                          value={item.composition ?? ""}
                          placeholder="Ej. 95 % algodón"
                          onChange={(e) =>
                            change(item.id, { composition: e.target.value })
                          }
                        />
                      </label>
                      {!review && detailField}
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
                          Volver a interpretar el nombre
                        </button>
                      )}
                      {item.kind === "Otra" && (
                        <span>
                          Elige una categoría para incluirla en sugerencias.
                        </span>
                      )}
                    </>
                  )}
                </fieldset>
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
                    document.getElementById("review-name-" + item.id)?.focus(),
                  );
                }}
              >
                Añadir otra ficha de esta foto
              </button>
            )}
            {editing && (
              <button type="button" onClick={() => void remove([draft[0]])}>
                <Trash2 />
                Eliminar prenda
              </button>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}
