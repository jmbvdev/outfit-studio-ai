import { afterEach, expect, it, vi } from "vitest";
import {
  newDraft,
  sameFilters,
  sampleActive,
  readDraft,
  resolveChosen,
  reviseText,
  writeDraft,
} from "./draft";
import { parseGarment } from "../../domain/garments";

afterEach(() => vi.unstubAllGlobals());

it("preserves a removed weather cue until its phrase changes", () => {
  const draft = reviseText(newDraft(), "una tarde soleada");
  draft.request.contexts = [];
  draft.applied = true;
  const punctuation = reviseText(draft, draft.text + ".");
  expect(punctuation.applied).toBe(true);
  expect(punctuation.request.contexts).toEqual([]);
  const dinner = reviseText(
    punctuation,
    "una tarde soleada de invierno con cena de trabajo",
  );
  expect(dinner.request.contexts).toEqual(["Frío", "Cena de trabajo"]);
  expect(
    reviseText(dinner, "una tarde con sol de invierno").request.contexts,
  ).toEqual(["Sol", "Frío"]);
});

it("keeps manual inclusions, edits and removals by phrase across reordered rules", () => {
  const draft = reviseText(newDraft(), "camisa blanca sin botas");
  draft.request.rules[0].color = "Celeste";
  draft.request.rules.pop();
  draft.request.rules.push({ kind: "Cargo", exclude: false });
  const next = reviseText(draft, "sin botas con camisa blanca para cenar");
  expect(next.request.rules.map((r) => r.kind)).toEqual(["Camisa", "Cargo"]);
  expect(next.request.rules[0].color).toBe("Celeste");
  expect(reviseText(next, "camisa roja sin botas").request.rules[0].color).toBe(
    "Rojo",
  );
  expect(reviseText(next, "").request.rules).toEqual([]);
});

it("restores swaps by stable IDs and rechecks edits against the wardrobe", () => {
  const clothes = ["camisa", "vaqueros", "botines"].map(parseGarment);
  const draft = reviseText(newDraft(), "sin zapatillas");
  draft.applied = true;
  draft.name = "Prueba";
  draft.chosen = [
    { id: clothes[0].id, slot: "top" },
    { id: clothes[1].id, slot: "bottom" },
    { id: clothes[2].id, slot: "shoes" },
  ];
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
  });
  expect(writeDraft(draft, false)).toBe(true);
  expect(readDraft(false)).toEqual(draft);
  expect(readDraft(true)).toEqual(newDraft(true));
  expect(resolveChosen(readDraft(false), clothes)).toEqual(clothes);
  expect(resolveChosen(draft, clothes.slice(1))).toBeUndefined();
  clothes[2].kind = "Zapatillas";
  expect(resolveChosen(draft, clothes)).toBeUndefined();
});

it("keeps a selected idea across reloads until the filters change", () => {
  const draft = reviseText(newDraft(), "con mi chaqueta azul");
  draft.applied = true;
  draft.ideaIds = ["jacket", "idea-2", "idea-3"];
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
  });
  expect(writeDraft(draft, false)).toBe(true);
  const restored = readDraft(false);
  expect(restored.ideaIds).toEqual(draft.ideaIds);
  expect(reviseText(restored, draft.text + ".").ideaIds).toEqual(draft.ideaIds);
  expect(
    reviseText(restored, draft.text + " sin zapatillas").ideaIds,
  ).toBeUndefined();
});

it("falls back safely when storage is corrupt or blocked", () => {
  vi.stubGlobal("sessionStorage", {
    getItem: () => "{",
    setItem: () => {
      throw new Error();
    },
  });
  expect(readDraft(false)).toEqual(newDraft());
  expect(writeDraft(newDraft(), false)).toBe(false);
});

it("only resumes examples after opting in and keeps the personal draft separate", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
    removeItem: store.delete.bind(store),
  });
  expect(sampleActive()).toBe(false);
  store.set(
    "vesti.planner.v1",
    JSON.stringify({ demo: true, draft: newDraft(true) }),
  );
  expect(sampleActive()).toBe(false);
  const personal = { ...newDraft(), name: "Cena" };
  writeDraft(personal, false);
  writeDraft(newDraft(true), true);
  expect(sampleActive()).toBe(true);
  expect(readDraft(false)).toEqual(personal);
  writeDraft(personal, false);
  expect(sampleActive()).toBe(false);
});

it("detects partial overrides and restores the original request without losing text", () => {
  const draft = newDraft(true);
  const original = draft.request;
  expect(original.rules.length).toBe(2);
  const changed = {
    ...original,
    rules: original.rules.filter((rule) => !rule.exclude),
  };
  expect(sameFilters(original, changed)).toBe(false);
  expect(sameFilters(original, { ...original, contexts: [] })).toBe(false);
  expect(sameFilters(original, { ...original, gender: "Unisex" })).toBe(false);
  expect(
    sameFilters(original, {
      ...original,
      rules: original.rules.map((rule) => ({ ...rule, source: undefined })),
    }),
  ).toBe(true);
  const edited = reviseText({ ...draft, request: changed }, draft.text + " ");
  expect(sameFilters(edited.request, changed)).toBe(true);
  const restored = reviseText(newDraft(), edited.text);
  expect(sameFilters(original, restored.request)).toBe(true);
});
