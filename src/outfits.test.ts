import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import {
  accepts,
  nextCombination,
  optionalJacket,
  interpret,
  suggest,
  swapOptions,
} from "./outfits";

const wardrobe = [
  "Blusa rosa",
  "Camisa blanca",
  "Tejanos azules",
  "Pantalón beige",
  "Bambas blancas",
  "Mocasines negros",
  "Vestido verde",
].map(parseGarment);
it("cycles through distinct matches without dropping a required shirt or allowing sneakers", () => {
  const request = interpret("con mi camisa blanca sin zapatillas");
  const { items, combinations = [] } = suggest(wardrobe, request);
  expect(combinations).toHaveLength(2);
  const alternative = nextCombination(combinations, [...items!].reverse())!;
  expect(alternative).not.toEqual(items);
  expect(accepts(alternative, request.rules)).toBe(true);
  expect(nextCombination(combinations, alternative)).toEqual(items);
  expect(nextCombination([items!], items!)).toBeUndefined();
  expect(nextCombination([], items!)).toBeUndefined();
});

it("offers both separates and dresses, and resumes after a custom choice", () => {
  const { combinations = [] } = suggest(wardrobe, interpret("para cenar"));
  expect(combinations.some((items) => items.length === 2)).toBe(true);
  expect(combinations.some((items) => items.length === 3)).toBe(true);
  expect(nextCombination(combinations, [parseGarment("Traje")])).toEqual(
    combinations[0],
  );
});
it("applies exclusions and required colors before style preferences and swaps", () => {
  const query = interpret(
    "algo casual para cenar con mi camisa blanca y sin zapatillas",
  );
  const { items } = suggest(wardrobe, query);
  expect(items?.map((item) => item.name)).toEqual([
    "Camisa blanca",
    "Tejanos azules",
    "Mocasines negros",
  ]);
  expect(swapOptions(wardrobe, items!, items![2], query.rules)).toEqual([]);
  expect(swapOptions(wardrobe, items!, items![1], query.rules)).toEqual([
    wardrobe[3],
  ]);
});
it("reports unknown language and unsatisfied constraints", () => {
  const request = interpret("camisa amarilla para un brunch");
  expect(request.unknown).toContain("brunch");
  expect(suggest(wardrobe, request).error).toContain("Amarillo");
  expect(
    suggest(wardrobe, interpret("con camisa y sin camisa")).error,
  ).toBeTruthy();
});
it("can use a dress and exclude multiple kinds", () => {
  expect(
    suggest(wardrobe, interpret("vestido sin bambas ni botas")).items?.map(
      (item) => item.kind,
    ),
  ).toEqual(["Vestido", "Mocasines"]);
});
it("requires footwear and respects a color on its own", () => {
  expect(suggest(wardrobe.slice(0, 4), interpret("casual")).error).toContain(
    "calzado",
  );
  expect(suggest(wardrobe, interpret("algo rosa")).items).toContain(
    wardrobe[0],
  );
});

it("distinguishes a specific cut from its family and enforces details on swaps", () => {
  const clothes = [
    "camisa de algodón",
    "camisa de lino",
    "pantalones cargo",
    "botines chelsea",
    "bambas",
  ].map(parseGarment);
  const request = interpret("con camisa de lino y pantalón sin botas");
  expect(request.unknown).toEqual([]);
  const { items } = suggest(clothes, request);
  expect(items).toEqual([clothes[1], clothes[2], clothes[4]]);
  expect(swapOptions(clothes, items!, clothes[1], request.rules)).toEqual([]);
  expect(suggest(clothes, interpret("con chinos")).error).toContain("Chino");
});

it("understands explicit pattern exclusions and idioms with sin", () => {
  const clothes = [
    "blusa de rayas",
    "camiseta sin mangas",
    "falda midi",
    "botas",
  ].map(parseGarment);
  const request = interpret("sin rayas");
  expect(suggest(clothes, request).items?.[0]).toBe(clothes[1]);
  expect(suggest(clothes, interpret("camiseta sin mangas")).items?.[0]).toBe(
    clothes[1],
  );
});

it("applies broad and exact exclusions to both colors and swaps", () => {
  const closet = [
    "camisa celeste",
    "camisa azul marino",
    "camisa blanca y verde oliva",
    "vaqueros negros",
    "botas",
  ].map(parseGarment);
  const request = interpret("algo azul sin prendas verdes");
  expect(request.unknown).toEqual([]);
  const { items } = suggest(closet, request);
  expect(items?.[0]).toBe(closet[0]);
  expect(swapOptions(closet, items!, closet[0], request.rules)).toEqual([
    closet[1],
  ]);
  expect(suggest(closet, interpret("camisa azul marino")).items?.[0]).toBe(
    closet[1],
  );
  expect(suggest(closet, interpret("sin azul ni verde")).error).toBeTruthy();
  expect(suggest(closet, interpret("sin celeste")).items?.[0]).toBe(closet[1]);
});

const seasonal = [
  "Sudadera gris",
  "Camisa blanca de lino",
  "Jersey de lana",
  "Shorts beige",
  "Chinos azul marino",
  "Sandalias",
  "Botas",
  "Mocasines",
  "Plumífero verde oliva",
  "Gabardina",
  "Chubasquero",
  "Zapatillas",
].map(parseGarment);
it.each([
  ["una tarde soleada", ["Sol"], ["Camisa", "Shorts", "Sandalias"]],
  ["un día de invierno", ["Frío"], ["Jersey", "Chino", "Botas", "Plumífero"]],
  ["un dia de inveierno", ["Frío"], ["Jersey", "Chino", "Botas", "Plumífero"]],
  [
    "cena con compañeros del trabajo",
    ["Cena de trabajo"],
    ["Camisa", "Chino", "Mocasines"],
  ],
  [
    "una tarde soleada de invierno",
    ["Sol", "Frío"],
    ["Jersey", "Chino", "Botas", "Plumífero"],
  ],
  [
    "una cena de empresa con lluvia",
    ["Cena de trabajo", "Lluvia"],
    ["Camisa", "Chino", "Botas", "Chubasquero"],
  ],
] as const)("ranks the wardrobe for %s", (text, contexts, expected) => {
  const request = interpret(text);
  expect(request.unknown).toEqual([]);
  expect(new Set(request.contexts)).toEqual(new Set(contexts));
  expect(suggest(seasonal, request).items?.map((item) => item.kind)).toEqual(
    expected,
  );
});

it("keeps context soft even if every candidate scores below zero", () => {
  const clothes = ["Camiseta de tirantes", "Shorts", "Sandalias"].map(
    parseGarment,
  );
  expect(suggest(clothes, interpret("día de invierno")).items).toEqual(clothes);
  expect(
    suggest(
      seasonal,
      interpret("invierno con sandalias sin abrigo"),
    ).items?.map((g) => g.kind),
  ).toEqual(["Jersey", "Chino", "Sandalias"]);
  expect(
    suggest(seasonal, interpret("cena con compañeros de trabajo sin mocasines"))
      .items,
  ).not.toContain(seasonal[7]);
});
it("keeps garment phrases separate from the weather", () => {
  expect(interpret("con mis gafas de sol").contexts).toEqual([]);
  expect(interpret("vestido de fiesta").contexts).toEqual([]);
  expect(interpret("una cena de trabajo en tonos tierra").contexts).toContain(
    "Tonos tierra",
  );
});

it("offers an uncertain layer without treating it as warm or overriding exclusions", () => {
  const closet = ["camisa", "vaqueros", "botines", "chaqueta camel"].map(
    parseGarment,
  );
  const request = interpret("un día de invierno");
  const { items } = suggest(closet, request);
  expect(items).toEqual(closet.slice(0, 3));
  expect(optionalJacket(closet, items!, request)).toBe(closet[3]);
  for (const query of [
    "invierno sin chaqueta",
    "invierno sin camel",
    "frío sin abrigo",
    "verano",
  ]) {
    expect(optionalJacket(closet, items!, interpret(query))).toBeUndefined();
  }
  expect(optionalJacket(closet, closet, request)).toBeUndefined();
});

it("understands mixed language, gender preferences and temperature cues", () => {
  expect(interpret("Something casual for a rainy afternoon")).toMatchObject({
    style: "Casual",
    contexts: ["Lluvia"],
    unknown: [],
  });
  expect(interpret("Un look oversize con mis black sneakers")).toMatchObject({
    rules: [{ details: ["oversize"] }, { kind: "Zapatillas", color: "Negro" }],
    unknown: [],
  });
  expect(interpret("Un look masculino elegante para una boda")).toMatchObject({
    style: "Formal",
    gender: "Masculina",
    contexts: ["Celebración"],
    unknown: [],
  });
  expect(interpret("Something feminine and minimalist")).toMatchObject({
    style: "Minimalista",
    gender: "Femenina",
    unknown: [],
  });
  expect(interpret("Un outfit unisex estilo streetwear")).toMatchObject({
    gender: "Unisex",
    style: "Streetwear",
    unknown: [],
  });
  const query = interpret(
    "Quiero algo minimalista, sin vaqueros ni colores claros",
  );
  expect(query.unknown).toEqual([]);
  const clothes = [
    "white shirt",
    "black and white shirt",
    "navy shirt",
    "black jeans",
    "black chinos",
    "black loafers",
  ].map(parseGarment);
  expect(suggest(clothes, query).items).toEqual([
    clothes[2],
    clothes[4],
    clothes[5],
  ]);
});
it("ranks unclassified garments equally when every collection is selected", () => {
  const closet = [
    "camisa blanca",
    "camisa blanca de hombre",
    "jeans",
    "botas",
  ].map(parseGarment);
  const request = interpret("casual");
  expect(
    suggest(closet, request, ["Masculina", "Femenina", "Unisex"]).items,
  ).toEqual(suggest(closet, request, []).items);
  expect(suggest(closet, request, ["Masculina"]).items?.[0]).toBe(closet[1]);
});

it("respects explicit restrictions before collection preferences", () => {
  const closet = [
    "camisa de hombre blanca",
    "camisa de mujer negra",
    "jeans",
    "botas",
  ].map(parseGarment);
  expect(suggest(closet, interpret("casual"), ["Femenina"]).items?.[0]).toBe(
    closet[1],
  );
  expect(
    suggest(closet, interpret("without black"), ["Femenina"]).items?.[0],
  ).toBe(closet[0]);
});

it("explains that a requested jacket exists even when the outfit is incomplete", () => {
  const clothes = [parseGarment("Chaqueta azul")];
  const result = suggest(clothes, interpret("Chaqueta azul"));
  expect(result.error).toContain("Encontré «Chaqueta azul»");
  expect(result.error).toContain(
    "falta una parte de arriba, una parte de abajo y calzado",
  );
  expect(result.error).toContain("un vestido o mono y calzado");
});

it("only lists the missing pieces for the simplest outfit", () => {
  const clothes = ["chaqueta azul", "jersey gris", "vaqueros negros"].map(
    parseGarment,
  );
  const result = suggest(clothes, interpret("chaqueta azul"));
  expect(result.error).toContain("falta calzado");
  expect(result.error).not.toContain("vestido");
});

it("does not repeat a shared missing category when either layout can be completed", () => {
  const clothes = [
    "chaqueta azul",
    "jersey gris",
    "vaqueros negros",
    "vestido beige",
  ].map(parseGarment);
  const result = suggest(clothes, interpret("chaqueta azul"));
  expect(result.error).toContain("falta calzado");
  expect(result.error?.match(/calzado/g)).toHaveLength(1);
});

it("lists both matches when two jackets satisfy a request", () => {
  const clothes = ["chaqueta azul Mango", "Chaqueta azul"].map(parseGarment);
  const result = suggest(clothes, interpret("chaqueta azul"));
  expect(result.error).toContain(
    "Encontré «chaqueta azul Mango» y «Chaqueta azul»",
  );
});
