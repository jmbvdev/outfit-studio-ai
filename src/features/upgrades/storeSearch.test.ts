import { describe, expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { recommend, type Options } from "./recommend";
import {
  compareQuotes,
  onlineSearch,
  shopMap,
  shopSearch,
  shops,
  storeLinks,
  townName,
  type Quote,
} from "./storeSearch";

describe("local catalog searches", () => {
  it("offers a public shop directory without wardrobe data, prices or a location", () => {
    for (const [shop, host] of shops) {
      expect(new URL(shopSearch(shop, "")!).searchParams.get("q")).toBe(
        "site:" + host + " ropa",
      );
      expect(shopMap(shop, "")).toBeNull();
      expect(
        new URL(shopSearch(shop, "  pantalón  azul ", 3020)!).searchParams.get(
          "q",
        ),
      ).toBe("site:" + host + " pantalón azul hasta 30,20 €");
      expect(new URL(shopMap(shop, "Málaga")!).searchParams.get("query")).toBe(
        shop + ", Málaga, España",
      );
    }
    expect(shopSearch("Zara", "site:example.org")).toBeNull();
    expect(shopSearch("Zara", "abrigo", 0)).toBeNull();
  });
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
      {
        shop: "Mango",
        layer: "coat",
        town: "Madrid",
        price: 4500,
        shipping: 0,
      },
      { shop: "Zara", layer: "coat", town: "Madrid", price: 3690, shipping: 0 },
      { shop: "H&M", layer: "coat", town: "Toledo", price: 2200, shipping: 0 },
      {
        shop: "Primark",
        layer: "parka",
        town: "Madrid",
        price: 1000,
        shipping: 0,
      },
    ];
    expect(
      compareQuotes(entries, "Madrid", "coat", 4500).matches.map((e) => e.shop),
    ).toEqual(["Zara", "Mango"]);
    expect(
      compareQuotes(entries, "Madrid", "coat", 4499).matches.map((e) => e.shop),
    ).toEqual(["Zara"]);
    expect(entries[0].shop).toBe("Mango");
  });
  it("counts delivery once and never ranks an unknown total as affordable", () => {
    const entries: Quote[] = [
      { shop: "Mango", layer: "coat", town: null, price: 3995, shipping: 395 },
      { shop: "Zara", layer: "coat", town: null, price: 4200, shipping: 0 },
      { shop: "H&M", layer: "coat", town: null, price: 3000, shipping: null },
      {
        shop: "Primark",
        layer: "coat",
        town: "Madrid",
        price: 2000,
        shipping: 0,
      },
    ];
    const result = compareQuotes(entries, null, "coat", 4390);
    expect(result.matches.map((entry) => entry.total)).toEqual([4200, 4390]);
    expect(result.pending).toEqual([entries[2]]);
    expect(compareQuotes(entries, null, "coat", 4389).tooHigh).toBe(1);
    expect(compareQuotes(entries, null, "coat", 2999).tooHigh).toBe(3);
  });
  it("narrows online searches to the remaining item budget without sending location", () => {
    const link = onlineSearch("Mango", "coat", 4390, 395)!;
    expect(new URL(link.catalog).searchParams.get("q")).toBe(
      "site:shop.mango.com/es Abrigo recto negro hasta 39,95 €",
    );
    expect(onlineSearch("Zara", "coat", 4390, null)?.ceiling).toBe(4390);
    expect(onlineSearch("Primark", "coat", 4390, 0)).toBeNull();
    for (const amount of [-1, 0.1, 4390, 4500])
      expect(onlineSearch("Zara", "coat", 4390, amount)).toBeNull();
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
      status: "search",
      channel: "local",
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
