import { genderOf, type Gender } from "./preferences";
import {
  kinds,
  normalize,
  tokenize,
  detectStyle,
  hasDetail,
  type Kind,
  type Color,
  type Garment,
  type Slot,
} from "./garments";

import {
  contextScore,
  detectSituations,
  wantsLayer,
  type Situation,
} from "./situations";
import { matchesColor } from "./colors";
import { matchesKind } from "./vocabulary";

export type Rule = {
  source?: string;
  exclude: boolean;
  kind?: Kind;
  color?: Color;
  details?: string[];
};
const styles = {
  Minimalista: [
    "Camisa",
    "Camiseta",
    "Chino",
    "Pantalón de vestir",
    "Mocasines",
    "Blazer",
    "Zapatos",
    "Vestido midi",
  ],
  Streetwear: [
    "Cargo",
    "Vaquero",
    "Sudadera",
    "Zapatillas",
    "Camiseta",
    "Bomber",
    "Jogger",
  ],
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
export type Request = {
  rules: Rule[];
  gender?: Gender | "";
  style: Style;
  contexts: Situation[];
  sources: Partial<Record<Situation, string>>;
  unknown: string[];
};

const fillers = new Set(
  "s something some i would like wear wearing my for the and an in of to please today tomorrow me need want this that afternoon morning evening night day out at on colleagues coworkers friends with style estilo algo tipo quiero busco ponme hazme dame rollo plan dia tarde noche hace hara hay mucho mucha muy bastante esta este fin semana salir fuera al aire libre companeros companeras companera companero amigos amigas pasar tiempo clima cuando algo color colores tono tonos prenda prendas un una unos unas para ir a la el las los con de del mi mis quiero usar llevar poner ponerme necesito que sea y en combina combinar ponerle llevarme look conjunto ropa outfit por favor me gustaria hoy manana".split(
    " ",
  ),
);
export function interpret(text: string): Request {
  const rules: Rule[] = [];
  const unknown: string[] = [];
  let exclude = false;
  let pending: Rule | undefined;
  let style: Style = "";
  const tokens = tokenize(text);
  const { contexts, consumed, sources } = detectSituations(
    tokens.map((token) =>
      token.kind || token.detail || token.color ? "" : token.word,
    ),
  );
  for (const [i, { word, kind, color, detail }] of tokens.entries()) {
    if (consumed.has(i)) {
      pending = undefined;
      continue;
    }
    if (
      [
        "sin",
        "without",
        "except",
        "avoid",
        "excluding",
        "nor",
        "with",
        "include",
        "including",
        "no",
        "excepto",
        "evitar",
        "ni",
        "con",
        "incluye",
        "incluir",
      ].includes(word)
    ) {
      exclude = ![
        "con",
        "incluye",
        "incluir",
        "with",
        "include",
        "including",
      ].includes(word);
      pending = undefined;
    } else if (kind || color || detail) {
      if (!pending || (kind && pending.kind) || (color && pending.color)) {
        pending = { exclude, source: exclude ? "exclude" : "include" };
        rules.push(pending);
      }
      pending.source += " " + word;
      if (kind) pending.kind = kind;
      if (color) pending.color = color;
      if (detail) pending.details = [...(pending.details ?? []), detail];
    } else if (word === "y" || word === "and") {
      pending = undefined;
    } else if (genderOf(word)) continue;
    else if (detectStyle(word)) style = detectStyle(word)!;
    else if (!fillers.has(word)) unknown.push(word);
  }
  return {
    rules,
    style,
    contexts,
    unknown,
    sources,
    gender: genderOf(normalize(text)),
  };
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
function skipsCoat(rules: Rule[]) {
  return rules.some(
    (rule) =>
      rule.exclude &&
      rule.kind === "Abrigo" &&
      !rule.color &&
      !rule.details?.length,
  );
}

export function optionalJacket(
  garments: Garment[],
  items: Garment[],
  { contexts, rules }: Request,
) {
  if (
    !contexts.includes("Frío") ||
    skipsCoat(rules) ||
    items.some((item) => kinds[item.kind][0] === "outer")
  )
    return;
  return garments.find(
    (item) =>
      kinds[item.kind][0] === "outer" && accepts([...items, item], rules),
  );
}

export function suggest(
  garments: Garment[],
  { rules, style, contexts, gender }: Request,
  preferences: Gender[] = [],
) {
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
  const weights = new Map(
    allowed.map((item) => [item, contextScore(item, contexts)]),
  );
  const addLayer =
    wantsLayer(contexts) && !slots.includes("outer") && !skipsCoat(rules);
  const layouts = options
    .map((base) => [...base, ...extras.filter((slot) => slots.includes(slot))])
    .filter((layout) => slots.every((slot) => layout.includes(slot)));
  if (
    addLayer &&
    allowed.some(
      (item) => kinds[item.kind][0] === "outer" && weights.get(item)! > 0,
    )
  ) {
    for (const layout of layouts) layout.push("outer");
  }
  const favorites: Kind[] = style ? styles[style] : [];
  const score = (item: Garment) =>
    weights.get(item)! +
    (item.gender &&
    (gender
      ? item.gender === gender
      : gender !== "" && preferences.includes(item.gender))
      ? 4
      : 0) +
    (style && item.style === style ? 6 : 0) +
    5 *
      Number(
        (style === "Formal" && item.kind === "Pantalón") ||
          favorites.some((kind) => matchesKind(item.kind, kind)),
      );
  let best: Garment[] = [];
  let bestScore = -Infinity;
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
          if (points > (next.get(key)?.points ?? -Infinity))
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
