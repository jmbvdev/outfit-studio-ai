import { describe, expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { recommend, type Options } from "./recommend";
import {
  localMatches,
  shops,
  storeLinks,
  townName,
  type Quote,
} from "./storeSearch";

describe("local catalog searches", () => {
  it("limits the two handoffs to public product terms and a town, respectively", () => {
    for (const [name, host] of shops) {
      const links = storeLinks(
        name,
        "coat",
        "  L’Hospitalet   de Llobregat ",
        4390,
      )!;
      const catalog = new URL(links.catalog),
        stores = new URL(links.stores);
      expect(catalog.origin).toBe("https://www.google.com");
      expect(catalog.searchParams.get("q")).toBe(
        "site:" + host + " Abrigo recto negro hasta 43,90 €",
      );
      expect(stores.pathname).toBe("/maps/search/");
      expect(stores.searchParams.get("query")).toBe(
        name + ", L’Hospitalet de Llobregat, España",
      );
    }
    for (const bad of [
      "",
      "Calle 123",
      "Málaga&query=foo",
      "https://example.com",
      "  ",
    ])
      expect(townName(bad)).toBe("");
    expect(storeLinks("Mango", "parka", "Madrid", -1)).toBeNull();
  });
  it("sorts only matching in-budget estimates without modifying the list", () => {
    const entries: Quote[] = [
      { shop: "A", layer: "coat", town: "Madrid", price: 4500 },
      { shop: "B", layer: "coat", town: "Madrid", price: 3690 },
      { shop: "C", layer: "coat", town: "Toledo", price: 2200 },
      { shop: "D", layer: "parka", town: "Madrid", price: 1000 },
    ];
    expect(
      localMatches(entries, "Madrid", "coat", 4500).map((e) => e.shop),
    ).toEqual(["B", "A"]);
    expect(
      localMatches(entries, "Madrid", "coat", 4499).map((e) => e.shop),
    ).toEqual(["B"]);
    expect(entries[0].shop).toBe("A");
  });
  it("does not require a demo snapshot, prioritizes reuse, and respects locks and filters", () => {
    const items = ["Camisa blanca", "Vaqueros azules", "Chaqueta vaquera"].map(
      parseGarment,
    );
    const day = "2027-01-03";
    const options: Options = {
      weather: "Frío",
      occasion: "Paseo",
      budget: 4400,
      day,
      channel: "local",
      locked: [],
      rules: [{ exclude: true, color: "Negro" }],
    };
    expect(recommend(items, items, options, null, day)).toMatchObject({
      status: "local",
      layers: ["parka"],
    });
    expect(
      recommend(items, items, { ...options, budget: 0 }, null, day).status,
    ).toBe("keepBudget");
    expect(
      recommend(items, items, { ...options, locked: [items[2].id] }, null, day)
        .status,
    ).toBe("locked");
    expect(
      recommend(
        items,
        [...items, parseGarment("Abrigo verde")],
        options,
        null,
        day,
      ).status,
    ).toBe("reuse");
  });
});
