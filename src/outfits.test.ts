import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import { interpret, suggest, swapOptions } from "./outfits";

const wardrobe = [
  "Blusa rosa",
  "Camisa blanca",
  "Tejanos azules",
  "Pantalón beige",
  "Bambas blancas",
  "Mocasines negros",
  "Vestido verde",
].map(parseGarment);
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
