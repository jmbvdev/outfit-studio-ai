import { validAlternatives } from "../../domain/filters";
import { colors, kinds, type Garment, type Slot } from "../../domain/garments";
import {
  accepts,
  interpret,
  styleNames,
  type Request,
  type Rule,
} from "../../domain/outfits";
import { situationNames } from "../../domain/situations";

export type Draft = {
  text: string;
  request: Request;
  name: string;
  applied: boolean;
  chosen?: { id: string; slot: Slot }[];
  ideaIds?: string[];
};

const key = "vesti.planner.v1";
const sampleKey = "vesti.sample.v1";

export function sampleActive() {
  try {
    return (
      JSON.parse(sessionStorage.getItem(sampleKey) ?? "null")?.demo === true
    );
  } catch {
    return false;
  }
}

export const sampleRequest = "Para cenar con mi camisa blanca y sin zapatillas";

export function newDraft(demo = false): Draft {
  const text = demo ? sampleRequest : "";
  return { text, request: interpret(text), applied: demo, name: "" };
}

// Compare effective filters, ignoring the phrases used to recognize them.
export function sameFilters(a: Request, b: Request) {
  const rules = (request: Request) =>
    request.rules.map((rule) => [
      rule.exclude,
      rule.kind,
      rule.color,
      rule.otherKinds ?? [],
      rule.otherColors ?? [],
      rule.details ?? [],
    ]);
  return (
    a.gender === b.gender &&
    a.style === b.style &&
    JSON.stringify([...a.contexts].sort()) ===
      JSON.stringify([...b.contexts].sort()) &&
    JSON.stringify(rules(a)) === JSON.stringify(rules(b))
  );
}

function validRule(rule: Rule) {
  return (
    typeof rule.exclude === "boolean" &&
    validAlternatives(rule) &&
    (!rule.kind || Object.hasOwn(kinds, rule.kind)) &&
    (!rule.color || Object.hasOwn(colors, rule.color)) &&
    (!rule.details ||
      (Array.isArray(rule.details) &&
        rule.details.every((value) => typeof value === "string")))
  );
}

export function readDraft(demo: boolean): Draft {
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(demo ? sampleKey : key) ?? "null",
    );
    if (saved?.demo !== demo) return newDraft(demo);
    const draft: Draft = saved.draft;
    const { request } = draft;
    if (
      typeof draft.text === "string" &&
      typeof draft.name === "string" &&
      typeof draft.applied === "boolean" &&
      (request.style === "" || styleNames.includes(request.style)) &&
      Array.isArray(request.rules) &&
      request.rules.every(validRule) &&
      Array.isArray(request.contexts) &&
      request.contexts.every((c) => situationNames.includes(c)) &&
      (!draft.ideaIds ||
        (Array.isArray(draft.ideaIds) &&
          draft.ideaIds.every((id) => typeof id === "string"))) &&
      (!draft.chosen ||
        (Array.isArray(draft.chosen) &&
          draft.chosen.every((c) => typeof c.id === "string")))
    ) {
      return {
        ...draft,
        request: {
          ...interpret(draft.text),
          gender: request.gender,
          style: request.style,
          rules: request.rules,
          contexts: request.contexts,
        },
      };
    }
  } catch {
    // A blocked or stale session store must not prevent opening the wardrobe.
  }
  return newDraft(demo);
}

export function writeDraft(draft: Draft, demo: boolean) {
  try {
    sessionStorage.setItem(
      demo ? sampleKey : key,
      JSON.stringify({ draft, demo }),
    );
    if (!demo && sampleActive()) sessionStorage.removeItem(sampleKey);
    return true;
  } catch {
    return false;
  }
}

// Reuse edits by source phrase, never by position. Missing phrases were removed
// manually. Filters added in the dialog have no source and survive text edits.
export function reviseText(draft: Draft, text: string): Draft {
  if (!text.trim()) return { ...newDraft(), text, name: draft.name };
  const before = interpret(draft.text);
  const next = interpret(text);
  const current = draft.request;
  if (next.gender === before.gender) next.gender = current.gender;
  if (next.style === before.style) next.style = current.style;
  const added = current.contexts.filter((c) => !before.contexts.includes(c));
  next.contexts = [
    ...new Set([
      ...next.contexts.filter(
        (c) =>
          current.contexts.includes(c) || next.sources[c] !== before.sources[c],
      ),
      ...added,
    ]),
  ];
  const remaining = [...current.rules];
  const rules: Rule[] = [];
  for (const rule of next.rules) {
    const index = remaining.findIndex((r) => r.source === rule.source);
    if (index !== -1) rules.push(...remaining.splice(index, 1));
    else if (!before.rules.some((r) => r.source === rule.source))
      rules.push(rule);
  }
  next.rules = [...rules, ...remaining.filter((r) => !r.source)];
  const same =
    next.gender === current.gender &&
    next.style === current.style &&
    JSON.stringify(next.contexts) === JSON.stringify(current.contexts) &&
    JSON.stringify(next.rules) === JSON.stringify(current.rules);
  return {
    ...draft,
    text,
    request: next,
    applied: same && draft.applied,
    chosen: same ? draft.chosen : undefined,
    ideaIds: same ? draft.ideaIds : undefined,
  };
}

export function resolveChosen(draft: Draft, garments: Garment[]) {
  if (!draft.chosen?.length) return;
  const resolved: Garment[] = [];
  for (const { id, slot } of draft.chosen) {
    const item = garments.find((g) => g.id === id);
    if (!item || kinds[item.kind][0] !== slot) return;
    resolved.push(item);
  }
  if (accepts(resolved, draft.request.rules)) return resolved;
}
