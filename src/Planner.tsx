import { useState } from "react";
import { Bookmark, ArrowRight, Plus, Trash2, X, Sparkles } from "lucide-react";
import type { ScreenProps } from "./Closet";
import { colorNames, kindNames, colors, type Garment } from "./garments";
import {
  interpret,
  suggest,
  swapOptions,
  styleNames,
  type Rule,
  type Request,
} from "./outfits";
import { Modal } from "./Modal";
import type { Outfit } from "./storage";
import s from "./Studio.module.css";

type Props = ScreenProps & { navigate: (page: string) => void };
function Filters({
  request,
  change,
}: {
  request: Request;
  change: (request: Request) => void;
}) {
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
    <>
      <h2>Revisa los filtros</h2>
      {unknown.length > 0 && (
        <p role="status">
          No he reconocido «{unknown.join(" ")}». Solo se aplicarán los filtros
          que ves aquí.
        </p>
      )}
      <label className={s.row}>
        Estilo preferido
        <select
          value={style}
          onChange={(event) =>
            change({
              ...request,
              style: event.target.value as Request["style"],
            })
          }
        >
          <option value="">Cualquiera</option>
          {styleNames.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {rules.map((rule, index) => (
        <div className={s.rule} key={index}>
          <select
            aria-label={"Condición " + (index + 1)}
            value={rule.exclude ? "sin" : "con"}
            onChange={(e) =>
              patch(index, { exclude: e.target.value === "sin" })
            }
          >
            <option value="con">Incluir</option>
            <option value="sin">Excluir</option>
          </select>
          <select
            aria-label={"Prenda " + (index + 1)}
            value={rule.kind ?? ""}
            onChange={(e) =>
              patch(index, {
                kind: (e.target.value || undefined) as Rule["kind"],
              })
            }
          >
            <option value="">Categoría</option>
            {kindNames
              .filter((kind) => kind !== "Otra")
              .map((k) => (
                <option key={k}>{k}</option>
              ))}
          </select>
          <select
            aria-label={"Color " + (index + 1)}
            value={rule.color ?? ""}
            onChange={(e) =>
              patch(index, {
                color: (e.target.value || undefined) as Rule["color"],
              })
            }
          >
            <option value="">Color</option>
            {colorNames.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            type="button"
            aria-label={"Quitar filtro " + (index + 1)}
            onClick={() =>
              change({ ...request, rules: rules.filter((_, i) => i !== index) })
            }
          >
            <X />
          </button>
        </div>
      ))}
      <button
        className={s.link}
        type="button"
        onClick={() =>
          change({ ...request, rules: [...rules, { exclude: false }] })
        }
      >
        <Plus />
        Añadir filtro
      </button>
    </>
  );
}

function Item({ item }: { item: Garment }) {
  return (
    <div>
      <strong>{item.name}</strong>
      <div className={s.meta}>
        {item.color && <i style={{ background: colors[item.color][0] }} />}
        {[item.kind, item.color, item.details].filter(Boolean).join(" · ")}
      </div>
    </div>
  );
}

export function Planner({ data, update, navigate }: Props) {
  const [text, setText] = useState("");
  const [request, setRequest] = useState<Request>();
  const [error, setError] = useState("");
  const [items, setItems] = useState<Garment[]>([]);
  const [name, setName] = useState("");
  async function save() {
    const outfit = {
      id: crypto.randomUUID(),
      name: name.trim(),
      garmentIds: items.map((item) => item.id),
    };
    if (await update({ ...data, outfits: [outfit, ...data.outfits] }))
      navigate("Guardados");
  }
  function review() {
    if (!request) {
      setRequest(interpret(text));
      return;
    }
    if (request.rules.some((rule) => !rule.kind && !rule.color)) {
      setError("Elige una categoría o un color en cada filtro.");
      return;
    }
    const result = suggest(data.garments, request);
    if (result.error) {
      setError(result.error);
      return;
    }
    setItems(result.items ?? []);
    setError("");
  }
  return (
    <div className={s.panel}>
      <h1>Crear conjunto</h1>
      {!data.garments.length ? (
        <>
          <p>Guarda prendas en tu armario para poder combinarlas.</p>
          <button className={s.primary} onClick={() => navigate("Mi armario")}>
            Ir al armario
          </button>
        </>
      ) : items.length && request ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <button type="button" className={s.link} onClick={() => setItems([])}>
            ← Ajustar filtros
          </button>
          {items.map((item, index) => {
            const options = swapOptions(
              data.garments,
              items,
              item,
              request.rules,
            );
            return (
              <article className={s.row} key={item.id}>
                <Item item={item} />
                {options.length > 0 ? (
                  <select
                    aria-label={"Cambiar " + item.name}
                    value=""
                    onChange={(e) => {
                      const replacement = options.find(
                        (option) => option.id === e.target.value,
                      );
                      if (replacement)
                        setItems(
                          items.map((entry, i) =>
                            i === index ? replacement : entry,
                          ),
                        );
                    }}
                  >
                    <option disabled value="">
                      Cambiar
                    </option>
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className={s.meta}>Sin alternativas</span>
                )}
              </article>
            );
          })}
          <label>
            Nombre del conjunto
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cena del viernes"
            />
          </label>
          <button disabled={!name.trim()} className={s.primary}>
            <Bookmark />
            Guardar conjunto
          </button>
        </form>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            review();
          }}
        >
          <label>
            ¿Qué te apetece llevar?
            <textarea
              rows={3}
              value={text}
              placeholder="Algo casual para cenar con mi camisa blanca y sin zapatillas"
              onChange={(event) => {
                setText(event.target.value);
                setRequest(undefined);
                setError("");
              }}
            />
          </label>
          {request && (
            <Filters
              request={request}
              change={(next) => {
                setRequest(next);
                setError("");
              }}
            />
          )}
          {error && <p role="alert">{error}</p>}
          <button className={s.primary}>
            {request ? (
              <>
                <Sparkles />
                Ver propuesta
              </>
            ) : (
              <>
                Revisar filtros <ArrowRight />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

export function Saved({ data, update, navigate }: Props) {
  const [open, setOpen] = useState<Outfit>();
  const byId = new Map(data.garments.map((item) => [item.id, item]));
  function remove(outfit: Outfit) {
    if (
      window.confirm(
        "¿Eliminar el conjunto «" + outfit.name + "»? Conservarás las prendas.",
      )
    )
      void update({
        ...data,
        outfits: data.outfits.filter((entry) => entry.id !== outfit.id),
      });
  }
  return (
    <>
      <div className={s.toolbar}>
        <h1>Guardados</h1>
        <button
          className={s.primary}
          onClick={() => navigate("Crear conjunto")}
        >
          <Plus />
          Crear conjunto
        </button>
      </div>
      {!data.outfits.length ? (
        <div className={s.empty}>
          <Bookmark />
          <strong>Aún no hay conjuntos guardados</strong>
        </div>
      ) : (
        <div className={s.grid}>
          {data.outfits.map((outfit) => (
            <article key={outfit.id}>
              <div className={s.row}>
                <strong>{outfit.name}</strong>
                <button
                  aria-label={"Eliminar " + outfit.name}
                  onClick={() => remove(outfit)}
                >
                  <Trash2 />
                </button>
              </div>
              <p className={s.meta}>
                {outfit.garmentIds.map((id) => byId.get(id)?.name).join(" · ")}
              </p>
              <button className={s.link} onClick={() => setOpen(outfit)}>
                Abrir <ArrowRight />
              </button>
            </article>
          ))}
        </div>
      )}
      {open && (
        <Modal title={open.name} close={() => setOpen(undefined)}>
          <div className={s.list}>
            {open.garmentIds.map((id) => (
              <article key={id}>
                <Item item={byId.get(id)!} />
              </article>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
