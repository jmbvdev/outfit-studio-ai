import { afterEach, expect, it, vi } from "vitest";
import {
  attributes,
  categories,
  occasions,
  palette,
} from "../domain/choices";
import { findChoices } from "../shared/ui/choiceSearch";
import { detailText } from "../features/wardrobe/review/detailText";
import english from "../shared/i18n/english.json";
import { suggestedName } from "../domain/garmentName";
import { parseGarment } from "../domain/garments";
import {
  itemName,
  readLanguage,
  rememberLanguage,
  spanish,
  translateEnglish as en,
} from "../shared/i18n/language";
import { describe, interpret, suggest } from "../domain/outfits";

afterEach(() => vi.unstubAllGlobals());

it("defaults to Spanish and remembers only supported language choices", () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: saved.get.bind(saved),
    setItem: saved.set.bind(saved),
  });
  expect(readLanguage()).toBe("es");
  rememberLanguage("en");
  expect(readLanguage()).toBe("en");
  rememberLanguage("es");
  expect(readLanguage()).toBe("es");
  saved.set("vesti.language", "unknown");
  expect(readLanguage()).toBe("es");
});

it("keeps the interface usable with storage blocked", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(readLanguage()).toBe("es");
  expect(() => rememberLanguage("en")).not.toThrow();
});

it("covers the selectable vocabulary and searches translated labels without changing their values", () => {
  const labels = [...attributes, ...categories, ...palette, ...occasions].map(
    (option) => option.label,
  );
  expect(labels.filter((label) => !Object.hasOwn(english, label))).toEqual([]);
  expect(findChoices(categories, "shirt", [], en)[0].value).toBe("Camisa");
  expect(findChoices(palette, "navy blue", [], en)[0].value).toBe(
    "Azul marino",
  );
  expect(findChoices(categories, "camisa", [], en)[0].value).toBe("Camisa");
});

it("round-trips known details and preserves spaces and personal notes", () => {
  const stored = [
    ...attributes.map((choice) => choice.value),
    "textura lisa",
    "rayas verticales",
  ].join(", ");
  expect(detailText(detailText(stored, en, "display"), en, "store")).toBe(
    stored,
  );
  expect(detailText("lino,  altered at home, ", en, "display")).toBe(
    "linen,  altered at home, ",
  );
  expect(detailText("linen,  altered at home, ", en, "store")).toBe(
    "lino,  altered at home, ",
  );
  expect(detailText("lino", spanish, "display")).toBe("lino");
});

it("translates generated names without changing personal ones", () => {
  const item = parseGarment("Camisa blanca");
  expect(itemName(item, en)).toBe("Camisa blanca");
  expect(itemName({ ...item, id: "example-1" }, en)).toBe("White shirt");
  expect(suggestedName(parseGarment("White linen shirt"), en)).toBe(
    "White linen shirt",
  );
  expect(parseGarment("Blue jeans")).toMatchObject({
    kind: "Vaquero",
    color: "Azul",
  });
});

it("preserves outfit requirements and recommendations across languages", () => {
  const request = interpret("For dinner with my white shirt and no sneakers");
  const clothes = [
    "White linen shirt",
    "Blue jeans",
    "Black loafers",
    "White sneakers",
  ].map(parseGarment);
  expect(request.rules.map((rule) => describe(rule, en))).toEqual([
    "Shirt · White",
    "Sneakers",
  ]);
  const result = suggest(clothes, request, [], undefined, en);
  expect(result.items).toEqual(suggest(clothes, request).items);
  expect(result.items?.map((item) => item.name)).toContain("Black loafers");
  expect(suggest([], request, [], undefined, en).error).toContain(
    "Shirt · White",
  );
});
