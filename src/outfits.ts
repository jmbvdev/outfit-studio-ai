import type { Learning } from "./learning";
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
  readWeather,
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
import { createRanker, type Style } from "./ranking";
export { styleNames, type Style } from "./ranking";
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
  const { normalized, temperatures } = readWeather(text);
  const tokens = tokenize(normalized);
  const { contexts, consumed, sources } = detectSituations(
    tokens.map((token) =>
      token.kind || token.detail || token.color ? "" : token.word,
    ),
    temperatures,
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
export function rankedSwaps(
  garments: Garment[],
  items: Garment[],
  current: Garment,
  request: Request,
  preferences: Gender[],
  learning?: Learning,
) {
  const options = swapOptions(garments, items, current, request.rules);
  const rest = items.filter((item) => item.id !== current.id);
  const rank = createRanker(
    [...options, ...rest],
    request,
    preferences,
    learning,
  );
  return options
    .map((item) => ({ item, score: rank([...rest, item]) }))
    .sort((a, b) => b.score - a.score)
    .map((candidate) => candidate.item);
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
  request: Request,
  preferences: Gender[] = [],
  learning?: Learning,
) {
  const { rules, contexts } = request;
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
  const rank = createRanker(allowed, request, preferences, learning);
  const addLayer =
    wantsLayer(contexts) && !slots.includes("outer") && !skipsCoat(rules);
  const layouts = options
    .map((base) => [...base, ...extras.filter((slot) => slots.includes(slot))])
    .filter((layout) => slots.every((slot) => layout.includes(slot)));
  if (
    addLayer &&
    allowed.some(
      (item) =>
        kinds[item.kind][0] === "outer" &&
        contextScore(
          item,
          contexts.filter((c) => wantsLayer([c])),
        ) > 0,
    )
  ) {
    for (const layout of layouts) layout.push("outer");
  }
  let best: Garment[] = [];
  let bestScore = -Infinity;
  const missingLayouts: Slot[][] = [];
  let checkedCompleteLayout = false;
  for (const layout of layouts) {
    const groups = layout.map((slot) =>
      allowed.filter((item) => kinds[item.kind][0] === slot),
    );
    const missingSlots = layout.filter((_, index) => !groups[index].length);
    if (missingSlots.length) {
      missingLayouts.push(missingSlots);
      continue;
    }
    checkedCompleteLayout = true;
    // Each requirement set keeps its own shortlist. A strong palette can
    // never evict the only path that satisfies an explicit filter.
    type Candidate = { items: Garment[]; remaining: Rule[]; points: number };
    let states = new Map<string, Candidate[]>([
      ["", [{ items: [], remaining: required, points: 0 }]],
    ]);
    for (const group of groups) {
      const next: typeof states = new Map();
      for (const candidates of states.values())
        for (const item of group) {
          const remaining = candidates[0].remaining.filter(
            (rule) => !matches(item, rule),
          );
          const key = remaining.map(describe).join("|");
          const shortlist = next.get(key) ?? [];
          for (const state of candidates) {
            const items = [...state.items, item];
            const points = rank(items);
            const index = shortlist.findIndex((other) => other.points < points);
            if (index < 0 && shortlist.length >= 12) continue;
            shortlist.splice(index < 0 ? shortlist.length : index, 0, {
              items,
              remaining,
              points,
            });
            if (shortlist.length > 12) shortlist.pop();
          }
          next.set(key, shortlist);
        }
      states = next;
    }
    const choice = states.get("")?.[0];
    if (choice && choice.points > bestScore) {
      bestScore = choice.points;
      best = choice.items;
    }
  }
  if (!best.length) {
    if (!checkedCompleteLayout && missingLayouts.length) {
      const matched = new Set(
        allowed
          .filter((item) => required.some((rule) => matches(item, rule)))
          .map((item) => item.name),
      );
      const simplest = missingLayouts.filter(
        (slots, index) =>
          !missingLayouts.some(
            (other, otherIndex) =>
              (other.length < slots.length ||
                (other.length === slots.length && otherIndex < index)) &&
              other.every((slot) => slots.includes(slot)),
          ),
      );
      const list = new Intl.ListFormat("es", { type: "conjunction" });
      const [first, ...alternatives] = simplest.map((slots) =>
        list.format(slots.map((slot) => slotNames[slot])),
      );
      const names = [...matched].slice(0, 3).map((name) => "«" + name + "»");
      if (matched.size > names.length)
        names.push(String(matched.size - names.length) + " más");
      const found = names.length ? "Encontré " + list.format(names) + ". " : "";
      const option = alternatives.length
        ? " Otra opción es añadir " + alternatives.join(" o ") + "."
        : "";
      return {
        error:
          found +
          "Para completar el conjunto falta " +
          first +
          " que encaje con tus filtros." +
          option,
      };
    }
    return {
      error:
        "No se pueden combinar todos los requisitos. Revisa si pides dos prendas del mismo tipo.",
    };
  }
  return { items: best };
}
