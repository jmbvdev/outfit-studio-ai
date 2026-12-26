import { useState } from "react";
import {
  ArrowRight,
  Pencil,
  Search,
  Shirt,
  Trash2,
  WandSparkles,
} from "lucide-react";
import {
  kindNames,
  colorNames,
  colors,
  normalize,
  parseGarment,
  type Garment,
} from "./garments";
import type { Wardrobe } from "./storage";
import { Modal } from "./Modal";
import s from "./Studio.module.css";

const examples = [
  "Camisa blanca de lino",
  "Vaqueros azules rectos",
  "Zapatillas negras",
  "Mocasines marrones",
  "Pantalón beige",
  "Camiseta verde",
];
export type ScreenProps = {
  data: Wardrobe;
  update: (next: Wardrobe) => Promise<boolean>;
};

export function Closet({ data, update }: ScreenProps) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Garment[]>([]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [color, setColor] = useState("");
  const [busy, setBusy] = useState(false);
  const editing =
    draft.length === 1 && data.garments.some((item) => item.id === draft[0].id);
  const filtered = data.garments.filter(
    (item) =>
      (!kind || kind === item.kind) &&
      (!color || color === item.color) &&
      normalize(
        [item.name, item.kind, item.color, item.details].join(" "),
      ).includes(normalize(query)),
  );
  function resetFilters() {
    setQuery("");
    setKind("");
    setColor("");
  }
  function change(id: string, patch: Partial<Garment>) {
    setDraft((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }
  async function submit() {
    setBusy(true);
    const garments = editing
      ? data.garments.map((item) => (item.id === draft[0].id ? draft[0] : item))
      : [...draft, ...data.garments];
    if (await update({ ...data, garments })) {
      setDraft([]);
      if (!editing) {
        setText("");
        resetFilters();
      }
    }
    setBusy(false);
  }
  async function remove(item: Garment) {
    const outfits = data.outfits.filter(
      (outfit) => !outfit.garmentIds.includes(item.id),
    );
    const count = data.outfits.length - outfits.length;
    const warning = count
      ? " También se eliminarán los conjuntos que la usan (" + count + ")."
      : "";
    if (!window.confirm("¿Eliminar «" + item.name + "» del armario?" + warning))
      return;
    await update({
      ...data,
      garments: data.garments.filter((g) => g.id !== item.id),
      outfits,
    });
  }
  return (
    <>
      <section className={s.hero}>
        <form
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
          <h1>Añadir prendas</h1>
          <label htmlFor="clothes">Escribe una prenda por línea.</label>
          <textarea
            id="clothes"
            rows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={examples.slice(0, 3).join("\n")}
          />
          <div className={s.actions}>
            <button className={s.primary} disabled={!text.trim()}>
              Revisar prendas <ArrowRight />
            </button>
            <button
              type="button"
              className={s.link}
              onClick={() =>
                setText([text.trim(), ...examples].filter(Boolean).join("\n"))
              }
            >
              <WandSparkles />
              Usar ejemplo
            </button>
          </div>
        </form>
        <img src="/rack.png" alt="" />
      </section>
      <div className={s.toolbar}>
        <h2>
          Mi armario <span className={s.count}>{data.garments.length}</span>
        </h2>
        <div className={s.filters}>
          <label className={s.search}>
            <Search />
            <input
              type="search"
              aria-label="Buscar prendas"
              placeholder="Buscar prendas…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Filtrar por categoría"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="">Categoría</option>
            {kindNames.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar por color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          >
            <option value="">Color</option>
            {colorNames.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      {!filtered.length ? (
        <div className={s.empty}>
          <Shirt />
          {data.garments.length ? (
            <>
              <strong>Sin coincidencias</strong>
              <button className={s.link} onClick={resetFilters}>
                Quitar filtros
              </button>
            </>
          ) : (
            <>
              <strong>Tu armario está vacío</strong>
              <span>Las prendas que guardes aparecerán aquí.</span>
            </>
          )}
        </div>
      ) : (
        <div className={s.grid}>
          {filtered.map((item) => (
            <article key={item.id}>
              <div className={s.row}>
                <strong>{item.name}</strong>
                <button
                  onClick={() => setDraft([item])}
                  aria-label={"Editar " + item.name}
                >
                  <Pencil />
                </button>
              </div>
              <div className={s.row}>
                <span className={s.meta}>
                  {item.color && (
                    <i style={{ background: colors[item.color][0] }} />
                  )}
                  {[item.kind, item.color, item.details]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <button
                  onClick={() => remove(item)}
                  aria-label={"Eliminar " + item.name}
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {draft.length > 0 && (
        <Modal
          title={editing ? "Editar prenda" : "Revisar prendas"}
          close={() => setDraft([])}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {draft.map((item) => (
              <fieldset key={item.id}>
                <legend>Original · {item.original}</legend>
                <label>
                  Nombre
                  <input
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
                    {kindNames.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Color
                  <select
                    value={item.color}
                    onChange={(e) =>
                      change(item.id, {
                        color: e.target.value as Garment["color"],
                      })
                    }
                  >
                    <option value="">Sin definir</option>
                    {colorNames.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Detalles
                  <input
                    value={item.details}
                    onChange={(e) =>
                      change(item.id, { details: e.target.value })
                    }
                  />
                </label>
                {item.kind === "Otra" && (
                  <span>
                    Elige una categoría para incluirla en sugerencias.
                  </span>
                )}
              </fieldset>
            ))}
            <div className={s.footer}>
              <button type="button" onClick={() => setDraft([])}>
                Cancelar
              </button>
              <button className={s.primary} disabled={busy}>
                {editing ? "Guardar cambios" : "Guardar prendas"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
