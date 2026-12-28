import { spanish, type Translator } from "../shared/i18n/translation";
import type { OutfitPiece } from "./savedOutfits";
import { outfitIdeas } from "./outfitIdeas";
import type { Learning } from "./learning";
import { genderOf, type Gender } from "./preferences";
import {
  kinds,
  normalize,
  tokenize,
  detectStyle,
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
import { colors } from "./colors";
import { matches, ruleKinds, ruleColors } from "./filters";

export type Rule = {
  source?: string;
  exclude: boolean;
  kind?: Kind;
  otherKinds?: Kind[];
  color?: Color;
  otherColors?: Color[];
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

export function describe(rule: Rule, t: Translator = spanish) {
  return [
    ruleKinds(rule).map(t).join(t(" o ")),
    ruleColors(rule).map(t).join(t(" o ")),
    ...(rule.details ?? []).map(t),
  ]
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
      ruleKinds(rule).includes("Abrigo") &&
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
  t?: Translator,
) {
  return recommend(garments, request, preferences, learning, undefined, t);
}

export type OutfitIdea = OutfitPiece[];

export function suggestWithIdeas(
  garments: Garment[],
  request: Request,
  preferences: Gender[],
  learning?: Learning,
): OutfitIdea | undefined {
  return ideaOptions(garments, request, preferences, learning)[0];
}

export function ideaOptions(
  garments: Garment[],
  request: Request,
  preferences: Gender[],
  learning?: Learning,
): OutfitIdea[] {
  const owned = new Set(garments);
  const { combinations = [] } = recommend(
    garments,
    request,
    preferences,
    learning,
    outfitIdeas(request.rules),
  );
  return combinations
    .filter(
      (items) =>
        items.some((item) => owned.has(item)) &&
        items.some((item) => !owned.has(item)),
    )
    .map((items) => items.map((item) => ({ item, owned: owned.has(item) })));
}

// Keep the current outfit when there is no distinct match. A manual swap
// can put it outside the shortlist, in which case return the top match.
export function nextCombination(options: Garment[][], current: Garment[]) {
  if (!options.length) return;
  const ids = new Set(current.map((item) => item.id));
  const index = options.findIndex(
    (items) =>
      items.length === ids.size && items.every((item) => ids.has(item.id)),
  );
  if (index >= 0 && options.length === 1) return;
  return options[(index + 1) % options.length];
}

function recommend(
  garments: Garment[],
  request: Request,
  preferences: Gender[],
  learning?: Learning,
  ideas?: Garment[],
  t: Translator = spanish,
) {
  const { rules, contexts } = request;
  const required = rules.filter((r) => !r.exclude);
  const owned = new Set(garments);
  const allowed = (ideas ? [...garments, ...ideas] : garments).filter(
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
        t("Falta una prenda que cumpla «") +
        describe(missing, t) +
        t("». Revisa también las exclusiones."),
    };

  const preferOwned = new Set(
    ideas
      ? required.filter(
          (rule) =>
            rule.kind &&
            allowed.some((item) => owned.has(item) && matches(item, rule)),
        )
      : [],
  );
  const slotChoices = required
    .filter((rule) => rule.kind)
    .map((rule) => [...new Set(ruleKinds(rule).map((kind) => kinds[kind][0]))]);
  const slots = slotChoices.flatMap((choices) =>
    choices.length === 1 ? choices : [],
  );
  const options: Slot[][] = [
    ["top", "bottom", "shoes"],
    ["dress", "shoes"],
  ];
  const extras: Slot[] = ["outer", "extra"];
  const rank = createRanker(allowed, request, preferences, learning);
  const addLayer =
    wantsLayer(contexts) &&
    !slots.includes("outer") &&
    !skipsCoat(rules) &&
    allowed.some(
      (item) =>
        (!ideas || owned.has(item)) &&
        kinds[item.kind][0] === "outer" &&
        contextScore(
          item,
          contexts.filter((c) => wantsLayer([c])),
        ) > 0,
    );
  const addedSlots = extras.filter(
    (slot) => slots.includes(slot) || (slot === "outer" && addLayer),
  );
  const optionalExtras = extras.filter(
    (slot) =>
      !addedSlots.includes(slot) &&
      (slotChoices.some((choices) => choices.includes(slot)) ||
        (ideas &&
          allowed.some(
            (item) => owned.has(item) && kinds[item.kind][0] === slot,
          ))),
  );
  const variants = [[], ...optionalExtras.map((slot) => [slot])];
  if (optionalExtras.length > 1) variants.push(optionalExtras);
  const layouts = options
    .flatMap((base) =>
      variants.map((variant) => [...base, ...addedSlots, ...variant]),
    )
    .filter((layout) =>
      slotChoices.every((choices) =>
        choices.some((slot) => layout.includes(slot)),
      ),
    );
  const finalists: { items: Garment[]; score: number; ownedCount: number }[] =
    [];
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
    type Candidate = {
      items: Garment[];
      remaining: Rule[];
      points: number;
      ownedCount: number;
    };
    let states = new Map<string, Candidate[]>([
      ["", [{ items: [], remaining: required, points: 0, ownedCount: 0 }]],
    ]);
    for (const group of groups) {
      const next: typeof states = new Map();
      for (const candidates of states.values())
        for (const item of group) {
          const remaining = candidates[0].remaining.filter(
            (rule) =>
              (!owned.has(item) && preferOwned.has(rule)) ||
              !matches(item, rule),
          );
          const key = remaining.map((rule) => describe(rule)).join("|");
          const shortlist = next.get(key) ?? [];
          for (const state of candidates) {
            const items = [...state.items, item];
            // Give the missing pieces a little contrast when the palette
            // would otherwise repeat one color from top to shoes.
            const suggestedColors = ideas
              ? items.flatMap((piece) =>
                  !owned.has(piece) && piece.color
                    ? [colors[piece.color][1]]
                    : [],
                )
              : [];
            const repeats =
              suggestedColors.length >= 3 &&
              new Set(suggestedColors).size === 1;
            const points = rank(items) - (repeats ? 0.45 : 0);
            const ownedCount =
              state.ownedCount + (ideas && owned.has(item) ? 1 : 0);
            const index = shortlist.findIndex(
              (other) =>
                other.ownedCount < ownedCount ||
                (other.ownedCount === ownedCount && other.points < points),
            );
            if (index < 0 && shortlist.length >= 12) continue;
            shortlist.splice(index < 0 ? shortlist.length : index, 0, {
              items,
              remaining,
              points,
              ownedCount,
            });
            if (shortlist.length > 12) shortlist.pop();
          }
          next.set(key, shortlist);
        }
      states = next;
    }
    for (const { items, points, ownedCount } of states.get("") ?? []) {
      const suggestedDress =
        ideas &&
        items.some(
          (item) => !owned.has(item) && kinds[item.kind][0] === "dress",
        ) &&
        !slots.includes("dress");
      finalists.push({
        items,
        ownedCount,
        score: points - (suggestedDress ? 0.8 : 0),
      });
    }
  }
  if (!finalists.length) {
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
      const list = new Intl.ListFormat(t === spanish ? "es" : "en", {
        type: "conjunction",
      });
      const [first, ...alternatives] = simplest.map((slots) =>
        list.format(slots.map((slot) => t(slotNames[slot]))),
      );
      const names = [...matched]
        .slice(0, 3)
        .map((name) => t("«") + name + t("»"));
      if (matched.size > names.length)
        names.push(String(matched.size - names.length) + t(" más"));
      const found = names.length
        ? t("Encontré ") + list.format(names) + ". "
        : "";
      const option = alternatives.length
        ? t(" Otra opción es añadir ") + alternatives.join(t(" o ")) + "."
        : "";
      return {
        error:
          found +
          t("Para completar el conjunto falta ") +
          first +
          t(" que encaje con tus filtros.") +
          option,
      };
    }
    return {
      error: t(
        "No se pueden combinar todos los requisitos. Revisa si pides dos prendas del mismo tipo.",
      ),
    };
  }
  // Cycling through suggestions must never trade available clothes for
  // more missing items. The same bounded search powers the first and next looks.
  finalists.sort((a, b) => b.ownedCount - a.ownedCount || b.score - a.score);
  const combinations = finalists
    .filter((entry) => entry.ownedCount === finalists[0].ownedCount)
    .map((entry) => entry.items);
  return { items: combinations[0], combinations };
}
