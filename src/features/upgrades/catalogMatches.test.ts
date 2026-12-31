import { describe, expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { interpret } from "../../domain/outfits";
import { catalogMatches, compatibleGroups } from "./catalogMatches";
import { shopSearch } from "./storeSearch";

describe("visual catalog", () => {
  it("only replaces the chosen category and respects the planner filters", () => {
    const wardrobe = [
      "Camisa rosa",
      "Camisa blanca",
      "Vaqueros azules",
      "Mocasines negros",
      "Chaqueta verde",
    ].map(parseGarment);
    const source = {
      pieces: wardrobe.slice(1).map((item) => ({ item, owned: true })),
      request: interpret("Para cenar con mi camisa blanca y sin zapatillas"),
    };
    const before = structuredClone(source);
    const result = catalogMatches(
      wardrobe,
      wardrobe[1].id,
      "shoes",
      ["Cena"],
      [],
      source,
    )!;
    expect(result.owned).toEqual([wardrobe[1], wardrobe[2], wardrobe[4]]);
    expect(result.reuse).toBe(wardrobe[3]);
    expect(result.ideas.length).toBeGreaterThan(0);
    expect(result.ideas.some((item) => item.kind === "Zapatillas")).toBe(false);
    expect(
      catalogMatches(wardrobe, wardrobe[2].id, "top", ["Cena"], [], source)
        ?.ideas,
    ).toEqual([]);
    expect(
      catalogMatches(wardrobe, wardrobe[0].id, "shoes", [], [], source),
    ).toBeUndefined();
    expect(source).toEqual(before);
  });

  it("keeps other missing pieces separate from personal clothes", () => {
    const anchor = parseGarment("Camisa blanca");
    const shoes = parseGarment("Botines negros");
    const source = {
      pieces: [
        { item: anchor, owned: true },
        { item: shoes, owned: false },
      ],
      request: interpret(""),
    };
    const result = catalogMatches(
      [anchor],
      anchor.id,
      "bottom",
      [],
      [],
      source,
    )!;
    expect(result.owned).toEqual([anchor]);
    expect(result.pending).toEqual([shoes]);
    expect(result.ideas.length).toBeGreaterThan(0);
  });
  it("keeps the selected garment and fills other slots from the real wardrobe", () => {
    const wardrobe = [
      "Camiseta gris",
      "Camisa blanca",
      "Vaqueros azules",
      "Mocasines negros",
    ].map(parseGarment);
    const original = structuredClone(wardrobe);
    const result = catalogMatches(
      wardrobe,
      wardrobe[1].id,
      "bottom",
      ["Oficina"],
      [],
    )!;
    expect(result.owned).toEqual([wardrobe[1], wardrobe[3]]);
    expect(result.reuse).toBe(wardrobe[2]);
    expect(result.ideas).toHaveLength(3);
    expect(
      result.ideas.every(
        (item) =>
          item.id.startsWith("idea-") && item.name !== "Vaqueros azules",
      ),
    ).toBe(true);
    expect(wardrobe).toEqual(original);
  });
  it("works with one personal item and never uses its private name in retailer searches", () => {
    const anchor = {
      ...parseGarment("Camisa blanca"),
      name: "Private 123",
      photo: "data:image/png;base64,abc",
    };
    for (const group of compatibleGroups(anchor)) {
      const result = catalogMatches([anchor], anchor.id, group, ["Paseo"], [])!;
      expect(result.owned).toEqual([anchor]);
      expect(result.ideas.length).toBeGreaterThan(0);
      for (const item of result.ideas) {
        const url = shopSearch("Mango", item.name, 3500);
        expect(url).toBeTruthy();
        expect(url).not.toContain("Private");
      }
    }
  });
  it("respects the garment category and requires a valid anchor", () => {
    const dress = parseGarment("Vestido negro");
    expect(compatibleGroups(dress)).toEqual(["shoes", "outer", "extra"]);
    expect(catalogMatches([dress], dress.id, "top", [], [])).toBeUndefined();
    expect(catalogMatches([], "missing", "shoes", [], [])).toBeUndefined();
  });
});
