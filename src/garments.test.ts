import { vocabularySize } from "./garments";
import { expect, it } from "vitest";
import { colorNames, colors } from "./colors";
import { kindNames } from "./vocabulary";
import { parseGarment, searchWardrobe } from "./garments";
it("recognizes accents, aliases and details", () => {
  expect(parseGarment("Vaqueros azules rectos")).toMatchObject({
    kind: "Vaquero",
    color: "Azul",
    details: "rectos",
  });
  expect(parseGarment("pantalón corto beige")).toMatchObject({
    kind: "Shorts",
  });
});
it("leaves conflicting or unknown labels for review", () => {
  expect(parseGarment("camisa o blusa roja y blanca")).toMatchObject({
    kind: "Otra",
    color: "",
  });
  expect(parseGarment("mi favorita")).toMatchObject({
    kind: "Otra",
    original: "mi favorita",
  });
});

it("recognizes all selectable types, including old backup labels", () => {
  for (const kind of kindNames) expect(parseGarment(kind).kind).toBe(kind);
});

it.each([
  ["Pantalón cargo de algodón oversize", "Cargo", "algodón, oversize"],
  ["Cazadora vaquera", "Chaqueta vaquera", ""],
  ["T-shirt de rayas manga larga", "Camiseta", "rayas, manga larga"],
  ["botines CHELSEA de ante", "Botas Chelsea", "ante"],
  ["Vestido midi de animal print", "Vestido midi", "animal print"],
  ["Americana de lino", "Blazer", "lino"],
  ["Vaqueros wide-leg de tiro alto", "Vaquero", "wide leg, tiro alto"],
  ["Chaleco de punto", "Chaleco de punto", ""],
  ["sudadera con capucha", "Sudadera con capucha", ""],
])("reads %s", (text, kind, details) => {
  expect(parseGarment(text)).toMatchObject({ kind, details });
});

it("finds synonyms, family names and loose text", () => {
  const shoes = parseGarment("bambas de lona blancas favoritas");
  expect(searchWardrobe("zapatillas blancas fav")(shoes)).toBe(true);
  expect(searchWardrobe("botas")(parseGarment("botines Chelsea"))).toBe(true);
  expect(searchWardrobe("americana")(parseGarment("cárdigan"))).toBe(false);
});

it("round-trips every shade through the vocabulary and its family", () => {
  for (const color of colorNames) {
    const item = parseGarment("camisa " + color);
    expect(item.color).toBe(color);
    expect(searchWardrobe(colors[color][1])(item)).toBe(true);
  }
});
it.each([
  ["cargo verde oliva de algodón oversize", "Verde oliva"],
  ["camisetas blancas rotas", "Blanco roto"],
  ["vaqueros azules marinos", "Azul marino"],
  ["hoodie navy blue", "Azul marino"],
  ["botines color coñac", "Coñac"],
  ["pantalón de vestir gris antracita", "Antracita"],
  ["blusa rosa palo", "Rosa palo"],
  ["blazer color vino tinto", "Burdeos"],
  ["jersey azul denim", "Azul denim"],
  ["falda azul o verde", ""],
])("resolves the shade of %s", (text, color) =>
  expect(parseGarment(text).color).toBe(color),
);

it("searches both colors of a patterned item without conflating shades", () => {
  const item = parseGarment("camisa de rayas blancas y azul marino");
  expect(item).toMatchObject({
    kind: "Camisa",
    color: "Blanco",
    secondaryColor: "Azul marino",
    details: "rayas",
  });
  expect(searchWardrobe("camisa azul de rayas")(item)).toBe(true);
  expect(searchWardrobe("celeste")(item)).toBe(false);
});

it("expands the original 1140 unique normalized phrases by at least 80%", () => {
  expect(vocabularySize).toBeGreaterThanOrEqual(2052);
  expect(parseGarment("camisa de mujer navy blue de linen")).toMatchObject({
    gender: "Femenina",
    color: "Azul marino",
    details: "lino",
  });
  expect(parseGarment("red or blue blouse").color).toBe("");
});

it("finds the visible garment name even when its editable fields differ", () => {
  const item = { ...parseGarment("bomber negra"), name: "Mi chaqueta azul" };
  expect(searchWardrobe("Chaqueta azul")(item)).toBe(true);
  expect(searchWardrobe("chaq az")(item)).toBe(true);
  expect(searchWardrobe("chaqueta roja")(item)).toBe(false);
  expect(searchWardrobe("black bomber")(item)).toBe(true);
});
