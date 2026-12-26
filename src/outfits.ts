import {
  kinds,
  tokenize,
  hasDetail,
  type Kind,
  type Color,
  type Garment,
  type Slot,
} from "./garments";

import { matchesColor } from "./colors";
import { matchesKind } from "./vocabulary";

export type Rule = {
  exclude: boolean;
  kind?: Kind;
  color?: Color;
  details?: string[];
};
const styles = {
  Casual: ["Vaquero", "Cargo", "Zapatillas", "Camiseta", "Sudadera", "Shorts"],
  Formal: [
    "Camisa",
    "Pantalón de vestir",
    "Blazer",
    "Chino",
    "Mocasines",
    "Blusa",
    "Zapatos",
    "Vestido",
  ],
  Deportivo: [
    "Jogger",
    "Leggings",
    "Top deportivo",
    "Zapatillas",
    "Sudadera",
    "Shorts",
    "Camiseta",
  ],
} satisfies Record<string, Kind[]>;
export type Style = keyof typeof styles | "";
export const styleNames = Object.keys(styles) as Style[];
export type Request = { rules: Rule[]; style: Style; unknown: string[] };

const fillers = new Set(
  "algo color colores tono tonos prenda prendas un una unos unas para ir a la el las los con de del mi mis quiero usar llevar poner ponerme necesito que sea y en combina combinar ponerle llevarme look conjunto ropa outfit por favor me gustaria hoy manana".split(
    " ",
  ),
);
export function interpret(text: string): Request {
  const rules: Rule[] = [];
  const unknown: string[] = [];
  let exclude = false;
  let pending: Rule | undefined;
  let style: Style = "";
  let occasion: Style = "";
  for (const { word, kind, color, detail } of tokenize(text)) {
    if (
      [
        "sin",
        "no",
        "excepto",
        "evitar",
        "ni",
        "con",
        "incluye",
        "incluir",
      ].includes(word)
    ) {
      exclude = !["con", "incluye", "incluir"].includes(word);
      pending = undefined;
    } else if (kind || color || detail) {
      if (!pending || (kind && pending.kind) || (color && pending.color)) {
        pending = { exclude };
        rules.push(pending);
      }
      if (kind) pending.kind = kind;
      if (color) pending.color = color;
      if (detail) pending.details = [...(pending.details ?? []), detail];
    } else if (word === "y") {
      pending = undefined;
    } else if (["casual", "informal", "diario"].includes(word))
      style = "Casual";
    else if (["formal", "elegante"].includes(word)) style = "Formal";
    else if (["deportivo", "deporte", "gimnasio"].includes(word))
      style = "Deportivo";
    else if (["cena", "cenar", "oficina", "trabajo", "boda"].includes(word))
      occasion = "Formal";
    else if (!fillers.has(word)) unknown.push(word);
  }
  return { rules, style: style || occasion, unknown };
}

function matches(item: Garment, rule: Rule) {
  return (
    (!rule.kind || matchesKind(item.kind, rule.kind)) &&
    (!rule.color || matchesColor(item, rule.color)) &&
    (!rule.details || rule.details.every((detail) => hasDetail(item, detail)))
  );
}
export function accepts(items: Garment[], rules: Rule[]) {
  return rules.every(
    (rule) => items.some((item) => matches(item, rule)) !== rule.exclude,
  );
}
export function swapOptions(
  garments: Garment[],
  items: Garment[],
  current: Garment,
  rules: Rule[],
) {
  const rest = items.filter((item) => item.id !== current.id);
  return garments.filter(
    (item) =>
      item.id !== current.id &&
      kinds[item.kind][0] === kinds[current.kind][0] &&
      accepts([...rest, item], rules),
  );
}
export function describe(rule: Rule) {
  return [rule.kind, rule.color, ...(rule.details ?? [])]
    .filter(Boolean)
    .join(" · ");
}

const slotNames: Record<Slot, string> = {
  top: "una parte de arriba",
  bottom: "una parte de abajo",
  shoes: "calzado",
  dress: "un vestido o mono",
  extra: "un complemento",
  outer: "una prenda de abrigo",
  unknown: "una categoría válida",
};
export function suggest(garments: Garment[], { rules, style }: Request) {
  const required = rules.filter((r) => !r.exclude);
  const allowed = garments.filter(
    (item) =>
      item.kind !== "Otra" &&
      !rules.some((rule) => rule.exclude && matches(item, rule)),
  );
  const missing = required.find(
    (rule) => !allowed.some((item) => matches(item, rule)),
  );
  if (missing)
    return {
      error:
        "Falta una prenda que cumpla «" +
        describe(missing) +
        "». Revisa también las exclusiones.",
    };

  const slots = required.flatMap((rule) =>
    rule.kind ? [kinds[rule.kind][0]] : [],
  );
  const options: Slot[][] = [
    ["top", "bottom", "shoes"],
    ["dress", "shoes"],
  ];
  const extras: Slot[] = ["outer", "extra"];
  const layouts = options
    .map((base) => [...base, ...extras.filter((slot) => slots.includes(slot))])
    .filter((layout) => slots.every((slot) => layout.includes(slot)));
  const favorites: Kind[] = style ? styles[style] : [];
  const score = (item: Garment) =>
    Number(
      (style === "Formal" && item.kind === "Pantalón") ||
        favorites.some((kind) => matchesKind(item.kind, kind)),
    );
  let best: Garment[] = [];
  let bestScore = -1;
  let gap = "";
  for (const layout of layouts) {
    const groups = layout.map((slot) =>
      allowed.filter((item) => kinds[item.kind][0] === slot),
    );
    const empty = groups.findIndex((group) => !group.length);
    if (empty !== -1) {
      gap ||=
        "Para completar el conjunto falta " +
        slotNames[layout[empty]] +
        " que encaje con tus filtros.";
      continue;
    }
    gap = "";
    // Keep the highest scoring partial outfit for each set of unmet requirements.
    let states = new Map<
      string,
      { items: Garment[]; remaining: Rule[]; points: number }
    >();
    states.set("", { items: [], remaining: required, points: 0 });
    for (const group of groups) {
      const next: typeof states = new Map();
      for (const state of states.values()) {
        for (const item of group) {
          const remaining = state.remaining.filter(
            (rule) => !matches(item, rule),
          );
          const key = remaining.map(describe).join("|");
          const points = state.points + score(item);
          if (points > (next.get(key)?.points ?? -1))
            next.set(key, { items: [...state.items, item], remaining, points });
        }
      }
      states = next;
    }
    const choice = states.get("");
    if (choice && choice.points / layout.length > bestScore) {
      bestScore = choice.points / layout.length;
      best = choice.items;
    }
  }
  if (!best.length)
    return {
      error:
        gap ||
        "No se pueden combinar todos los requisitos. Revisa si pides dos prendas del mismo tipo.",
    };
  return { items: best };
}
