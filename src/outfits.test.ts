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
