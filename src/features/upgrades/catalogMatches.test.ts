import { describe, expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { catalogMatches, compatibleGroups } from "./catalogMatches";
import { shopSearch } from "./storeSearch";

describe("visual catalog", () => {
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
