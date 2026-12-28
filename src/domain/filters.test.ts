import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import {
  accepts,
  describe,
  interpret,
  suggest,
  suggestWithIdeas,
  swapOptions,
  type Rule,
} from "./outfits";
import { makeSavedOutfit } from "./savedOutfits";
import { parseBackup, serialize } from "../data/backup";
import { attributes, categories, palette } from "./choices";
import { findChoices } from "../shared/ui/choiceSearch";
import { matchesChoices } from "./filters";

const rule: Rule = {
  exclude: false,
  kind: "Camisa",
  otherKinds: ["Camiseta"],
  color: "Azul",
  otherColors: ["Blanco"],
};

it("finds partial labels, aliases and unaccented words", () => {
  expect(findChoices(attributes, "algodon")[0].label).toBe("algodón");
  expect(findChoices(categories, "pantalon").map((c) => c.value)).toContain(
    "Pantalón",
  );
  expect(findChoices(categories, "shirt").map((c) => c.value)).toContain(
    "Camisa",
  );
  expect(findChoices(palette, "marin azul").map((c) => c.value)).toContain(
    "Azul marino",
  );
  expect(findChoices(palette, "zzzz")).toEqual([]);
});

it("puts applied choices first once, keeping the rest in catalog order", () => {
  const applied = ["Azul marino", "Blanco"] as const;
  const ordered = findChoices(palette, "", applied);
  expect(ordered.slice(0, 2).map((c) => c.value)).toEqual(applied);
  expect(ordered.slice(2)).toEqual(
    palette.filter((c) => c.value !== "Azul marino" && c.value !== "Blanco"),
  );
  expect(ordered[0].swatch).toBe(
    palette.find((c) => c.value === "Azul marino")?.swatch,
  );
  expect(findChoices(palette, "azul", applied)[0].value).toBe("Azul");
  expect(findChoices(palette, "", [])).toEqual(palette);
});

it("matches alternatives within each filter on the same garment, including secondary colors", () => {
  const shirt = parseGarment("camisa roja");
  expect(
    matchesChoices(
      { ...shirt, secondaryColor: "Azul marino" },
      ["Camisa", "Camiseta"],
      ["Azul", "Blanco"],
    ),
  ).toBe(true);
  expect(accepts([shirt, parseGarment("pantalón blanco")], [rule])).toBe(false);
  expect(accepts([parseGarment("camiseta blanca")], [rule])).toBe(true);
  expect(describe(rule)).toBe("Camisa o Camiseta · Azul o Blanco");
  expect(
    accepts([parseGarment("camiseta blanca")], [{ ...rule, exclude: true }]),
  ).toBe(false);
});

it("keeps alternatives through ranking, swapping and saved criteria", () => {
  const clothes = ["camiseta blanca", "pantalón negro", "botas negras"].map(
    parseGarment,
  );
  const request = { ...interpret(""), rules: [rule] };
  const { items } = suggest(clothes, request);
  expect(items).toContain(clothes[0]);
  const blue = parseGarment("camisa azul");
  expect(
    swapOptions([blue, parseGarment("camisa roja")], items!, clothes[0], [
      rule,
    ]),
  ).toEqual([blue]);
  const saved = makeSavedOutfit(
    "look",
    "Cena",
    clothes.map((item) => ({ item, owned: true })),
    request,
  );
  const data = { garments: clothes, outfits: [saved] };
  expect(parseBackup(serialize(data)).outfits[0].criteria?.rules).toEqual([
    rule,
  ]);
  for (const otherKinds of [["Camisa"], ["invalid"], [true], "Camisa"]) {
    expect(() =>
      parseBackup(
        JSON.stringify({
          version: 2,
          ...data,
          outfits: [
            {
              ...saved,
              criteria: { ...saved.criteria, rules: [{ ...rule, otherKinds }] },
            },
          ],
        }),
      ),
    ).toThrow();
  }
});

it("allows alternatives across outfit layouts and skips excluded shades for suggestions", () => {
  const request = {
    ...interpret(""),
    rules: [{ ...rule, otherKinds: ["Vestido" as const] }],
  };
  expect(
    suggest(["vestido blanco", "botas negras"].map(parseGarment), request)
      .items,
  ).toHaveLength(2);
  const idea = suggestWithIdeas(
    [parseGarment("botas negras")],
    { ...request, rules: [rule, { exclude: true, color: "Azul" }] },
    [],
  );
  expect(idea?.some((piece) => piece.item.color === "Blanco")).toBe(true);
});
