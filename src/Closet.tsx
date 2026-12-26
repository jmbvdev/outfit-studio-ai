import { GuidedPhoto } from "./GuidedPhoto";
import { PhotoCrop } from "./PhotoCrop";
import { PhotoEntry } from "./PhotoEntry";
import { GarmentFields } from "./GarmentFields";
import { genders, type Gender } from "./preferences";
import {
  useDeferredValue,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isSampleGarment } from "./sampleWardrobe";
import { Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import {
  kinds,
  type Kind,
  type Color,
  searchWardrobe,
  parseGarment,
  type Garment,
} from "./garments";
import { matchesKind } from "./vocabulary";
import { matchesColor } from "./colors";
import { mergePhotoColors } from "./photoColors";
import { ColorOptions } from "./ColorOptions";
import { KindOptions } from "./KindOptions";
import { Photo } from "./Catalog";
import type { Wardrobe } from "./storage";
import { Modal } from "./Modal";
import s from "./Studio.module.css";

export type ScreenProps = {
  data: Wardrobe;
  update: (next: Wardrobe) => Promise<boolean>;
};
type Props = ScreenProps & {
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
  adding,
  setAdding,
  search,
  query,
  setQuery,
}: Props) {
  const garmentForm = useId();
  const [photograph, setPhotograph] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Garment[]>([]);
  const [gender, setGender] = useState("");
  const [settings, setSettings] = useState(false);
  const [kind, setKind] = useState<Kind | "">("");
  const [group, setGroup] = useState("");
  const [color, setColor] = useState<Color | "">("");
  const [filters, setFilters] = useState(false);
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
  const searchTerm = useDeferredValue(query.trim());
  const searching = query.trim() !== searchTerm;
  const filtered = useMemo(() => {
    const matchesSearch = searchWardrobe(searchTerm);
    return data.garments.filter(
      (item) =>
        (!gender || (item.gender ?? "unknown") === gender) &&
        (!group || group === kinds[item.kind][0]) &&
        (!kind || matchesKind(item.kind, kind)) &&
        (!color || matchesColor(item, color)) &&
        matchesSearch(item),
    );
  }, [searchTerm, data.garments, gender, group, kind, color]);
  const hasFilters = Boolean(group || kind || color || gender);
  function resetFilters() {
    setGender("");
    setQuery("");
    setKind("");
    setColor("");
    setGroup("");
  }
  function change(id: string, patch: Partial<Garment>) {
    setDraft((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }
  function discardPhotoDraft(id: string) {
    const index = draft.findIndex((item) => item.id === id);
    const next = draft[index + 1] ?? draft[index - 1];
    setDraft((items) => items.filter((item) => item.id !== id));
    if (next)
      requestAnimationFrame(() =>
        document.getElementById("review-name-" + next.id)?.focus(),
      );
  }
  async function submit() {
    if (busy || cropping) return;
    setBusy(true);
    const garments = editing
      ? data.garments.map((item) => (item.id === draft[0].id ? draft[0] : item))
      : [...draft, ...data.garments];
    if (await update({ ...data, garments })) {
      setDraft([]);
      setAdding(false);
      if (!editing) {
        setPhotograph(false);
        setText("");
        resetFilters();
      }
      // The form trigger disappears after adding from the welcome screen.
      requestAnimationFrame(() =>
        (
          document.getElementById("garment-" + draft[0].id) ??
          document.getElementById("wardrobe-title")
        )?.focus(),
      );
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
                  aria-pressed={group === slot && !kind}
                  onClick={() => {
                    setGroup(slot);
                    setKind("");
                    if (!slot) setColor("");
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              aria-label="Más filtros"
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal />
            </button>
          </div>
          {(filters || kind || color || gender) && (
            <div className={s.filters}>
              <select
                aria-label="Filtrar por categoría"
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as Kind | "");
                  setGroup("");
                }}
              >
                <option value="">Categoría</option>
                <KindOptions allowUnknown />
              </select>
              <select
                aria-label="Filtrar por color"
                value={color}
                onChange={(e) => setColor(e.target.value as Color | "")}
              >
                <option value="">Color</option>
                <ColorOptions />
              </select>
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
              <button onClick={resetFilters}>Limpiar</button>
            </div>
          )}
          <p role="status" className={s.searchStatus}>
            {searching
              ? "Buscando prendas…"
              : searchTerm || hasFilters
                ? filtered.length +
                  (filtered.length === 1
                    ? " prenda encontrada"
                    : " prendas encontradas")
                : ""}
          </p>
          <div className={s.gallery} aria-busy={searching}>
            {filtered.map((item) =>
              demo ? (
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
                  onClick={() => setDraft([item])}
                  id={"garment-" + item.id}
                  aria-label={"Editar " + item.name}
                >
                  <div className={s.picture}>
                    <Photo item={item} />
                  </div>
                  <span>
                    {item.name}
                    {isSampleGarment(item.id) && <small>De ejemplo</small>}
                  </span>
                </button>
              ),
            )}
          </div>
          {!searching && !filtered.length && (
            <div className={s.empty}>
              <p>
                {searchTerm
                  ? "No hay prendas que coincidan con «" + searchTerm + "»."
                  : "No hay prendas con estos filtros."}
              </p>
              <button onClick={resetFilters}>Limpiar búsqueda y filtros</button>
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
      {settings && (
        <Modal title="Preferencias de moda" close={() => setSettings(false)}>
          <div className={s.list}>
            <p>
              Prioriza estas prendas al crear conjuntos. Tu armario seguirá
              mostrando todas.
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
            <>
              <PhotoEntry
                accept={(photos) => {
                  setDraft(
                    photos.map(({ photo, name, colors: detected }) => {
                      const item = parseGarment(name);
                      return {
                        ...item,
                        ...mergePhotoColors(item, detected),
                        photo,
                        original: name || "Fotografía",
                        gender:
                          item.gender ??
                          (preferences.length === 1
                            ? preferences[0]
                            : undefined),
                      };
                    }),
                  );
                }}
              />
            </>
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
                    .map((line) => {
                      const garment = parseGarment(line);
                      return {
                        ...garment,
                        gender:
                          garment.gender ??
                          (preferences.length === 1
                            ? preferences[0]
                            : undefined),
                      };
                    }),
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
      {draft.length > 0 && (
        <Modal
          title={editing ? "Editar prenda" : "Revisar prendas"}
          garmentLayout
          actions={
            !cropping && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDraft([])}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  form={garmentForm}
                  className={s.primary}
                  disabled={busy}
                >
                  {busy && <span className={s.spinner} aria-hidden="true" />}
                  {editing ? "Guardar cambios" : "Guardar prendas"}
                </button>
              </>
            )
          }
          close={() => {
            if (busy) return;
            setCropping(undefined);
            setDraft([]);
          }}
        >
          <form
            id={garmentForm}
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {draft.map((item) => (
              <fieldset key={item.id}>
                <legend>Original · {item.original}</legend>
                {item.photo && cropping?.id !== item.id && (
                  <img
                    className={s.preview}
                    src={item.photo}
                    alt="Fotografía de la prenda"
                  />
                )}
                {item.photo &&
                  (cropping?.id === item.id ? (
                    cropping.mode === "frame" ? (
                      <PhotoCrop
                        source={item.photo}
                        onCancel={closeCrop}
                        onApply={(photo) => {
                          change(item.id, { photo });
                          closeCrop();
                        }}
                      />
                    ) : (
                      <GuidedPhoto
                        source={item.photo}
                        onCancel={closeCrop}
                        onApply={(photo) => {
                          change(item.id, { photo });
                          closeCrop();
                        }}
                      />
                    )
                  ) : (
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
                      {editing && (
                        <>
                          <button
                            type="button"
                            className={s.trySample}
                            id={`crop-${item.id}-points`}
                            onClick={() =>
                              setCropping({ id: item.id, mode: "points" })
                            }
                          >
                            Aislar prenda por puntos
                          </button>
                          <p>
                            La primera vez se descargan 44 MB para el recorte
                            por puntos.
                          </p>
                        </>
                      )}
                    </div>
                  ))}
                <label>
                  Nombre
                  <input
                    id={"review-name-" + item.id}
                    required
                    pattern=".*\S.*"
                    value={item.name}
                    onChange={(e) => change(item.id, { name: e.target.value })}
                  />
                </label>
                <label>
                  Categoría
                  <select
                    value={item.kind}
                    onChange={(e) =>
                      change(item.id, {
                        kind: e.target.value as Garment["kind"],
                      })
                    }
                  >
                    <KindOptions allowUnknown />
                  </select>
                </label>
                <label>
                  Color
                  <select
                    value={item.color}
                    onChange={(e) =>
                      change(item.id, {
                        color: e.target.value as Garment["color"],
                        secondaryColor:
                          e.target.value &&
                          e.target.value !== item.secondaryColor
                            ? item.secondaryColor
                            : undefined,
                      })
                    }
                  >
                    <option value="">Sin definir</option>
                    <ColorOptions />
                  </select>
                </label>
                {item.color && (
                  <label className={s.secondary}>
                    Segundo color
                    <select
                      value={item.secondaryColor ?? ""}
                      onChange={(e) =>
                        change(item.id, {
                          secondaryColor: (e.target.value || undefined) as
                            Color | undefined,
                        })
                      }
                    >
                      <option value="">Ninguno</option>
                      <ColorOptions except={item.color} />
                    </select>
                  </label>
                )}
                <GarmentFields
                  item={item}
                  change={(patch) => change(item.id, patch)}
                />
                <label>
                  Detalles
                  <input
                    value={item.details}
                    onChange={(e) =>
                      change(item.id, { details: e.target.value })
                    }
                  />
                </label>
                {(editing || item.photo) && (
                  <button
                    type="button"
                    className={s.link}
                    onClick={() => {
                      const { kind, color, secondaryColor, details } =
                        parseGarment(item.name);
                      change(item.id, { kind, color, secondaryColor, details });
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
                {draft.length > 1 && item.photo && !cropping && (
                  <button
                    type="button"
                    className={s.trySample}
                    aria-label={`Quitar ${item.name} de la revisión`}
                    onClick={() => discardPhotoDraft(item.id)}
                  >
                    Quitar de la revisión
                  </button>
                )}
              </fieldset>
            ))}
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
