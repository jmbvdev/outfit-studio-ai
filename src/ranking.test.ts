import { reasons } from "./ranking";
import { rankedSwaps } from "./outfits";
import { it, expect } from "vitest";
import { interpret, suggest } from "./outfits";
import { parseGarment } from "./garments";

function choose(names: string[], query: string) {
  const wardrobe = names.map(parseGarment);
  return suggest(wardrobe, interpret(query)).items?.map((item) => item.name);
}

it("reconsiders the top once it knows the other colors", () => {
  const closet = [
    "camisa roja",
    "camisa azul",
    "pantalón azul",
    "zapatos negros",
  ];
  expect(choose(closet, "formal")?.[0]).toBe("camisa azul");
  expect(choose(closet, "formal sin camisa azul")?.[0]).toBe("camisa roja");
});
it("picks up a secondary color and avoids competing prints", () => {
  const closet = [
    "camisa verde de rayas azules",
    "camisa verde de rayas rojas",
    "vaquero rojo",
    "botas negras",
  ];
  expect(choose(closet, "casual")?.[0]).toBe(closet[1]);
  expect(
    choose(
      ["camisa de cuadros", "camisa lisa", "pantalón de rayas", "botas"],
      "formal",
    )?.[0],
  ).toBe("camisa lisa");
});
it("keeps a unique hard requirement even when the shortlist fills", () => {
  const many = Array(20).fill("camisa blanca formal");
  expect(
    choose([...many, "blusa rosa", "chinos", "botas"], "formal con rosa")?.[0],
  ).toBe("blusa rosa");
});
it.each([
  ["a 8 grados", "Frío"],
  ["a -2 °C", "Frío"],
  ["at 86°F", "Calor"],
  ["a 18,5 ºC", "Entretiempo"],
])("reads %s", (text, expected) => {
  expect(interpret(text)).toMatchObject({ contexts: [expected], unknown: [] });
});
it("does not mistake sizes for weather", () => {
  expect(interpret("zapatos talla 42").contexts).toEqual([]);
});
it("adjusts fabrics, footwear and layers to temperature and rain", () => {
  const closet = [
    "camisa de lino",
    "jersey de lana",
    "vaqueros",
    "sandalias",
    "botas",
    "abrigo",
    "chubasquero",
  ];
  expect(choose(closet, "a 32°C")).toEqual([closet[0], closet[2], closet[3]]);
  expect(choose(closet, "a 5 grados")).toEqual([
    closet[1],
    closet[2],
    closet[4],
    closet[5],
  ]);
  expect(choose(closet, "lluvia a 16 grados")).toContain("chubasquero");
});
it("changes the same wardrobe for a walk and a work dinner", () => {
  const closet = [
    "camiseta",
    "camisa",
    "jogger",
    "chinos",
    "zapatillas",
    "mocasines",
  ];
  expect(choose(closet, "paseo deportivo")).toEqual([
    "camiseta",
    "jogger",
    "zapatillas",
  ]);
  expect(choose(closet, "cena de trabajo")).toEqual([
    "camisa",
    "chinos",
    "mocasines",
  ]);
});

it("ranks swaps against the remaining outfit after exclusions", () => {
  const closet = [
    "camisa roja",
    "camisa azul",
    "camisa blanca",
    "camisa negra",
    "pantalón azul",
    "botas negras",
  ].map(parseGarment);
  const selected = [closet[2], closet[4], closet[5]];
  expect(
    rankedSwaps(closet, selected, closet[2], interpret("sin camisa negra"), []),
  ).toEqual([closet[1], closet[0]]);
});
it("explains a forced compromise and updates after a swap", () => {
  const items = ["camisa formal blanca", "chinos", "sandalias blancas"].map(
    parseGarment,
  );
  const request = interpret("formal con lluvia");
  const lines = reasons(items, request).join(" ");
  expect(lines).toContain("Revisa sandalias blancas");
  expect(lines).toContain("Falta una capa");
  expect(lines).toContain("gama de blanco");
  const replaced = [
    items[0],
    items[1],
    parseGarment("botas"),
    parseGarment("chubasquero"),
  ];
  expect(reasons(replaced, request).join(" ")).not.toMatch(
    /Falta|sandalias|gama de blanco/,
  );
});
