import { describe, expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { sampleGarments } from "../../domain/sampleWardrobe";
import raw from "./active.json";
import { reviewCatalog } from "./catalog";
import { expense, parseBudget, recommend, type Options } from "./recommend";

const catalog = reviewCatalog(raw, Date.parse(raw.updated));
const garment = (name: string) => ({ ...parseGarment(name), id: name });
const original = [
  "Camisa blanca",
  "Vaqueros azules",
  "Mocasines negros",
  "Chaqueta vaquera",
].map(garment);
const today = "2026-12-31";
const settings: Options = {
  weather: "Frío",
  occasion: "Oficina",
  budget: 4390,
  day: "2027-01-05",
  channel: "online",
  locked: [],
};
function plan(
  change: Partial<Options> = {},
  wardrobe = original,
  snapshot = catalog,
) {
  return recommend(
    original,
    wardrobe,
    { ...settings, ...change },
    snapshot,
    today,
  );
}

describe("Winter pilot", () => {
  it("replaces only the jacket within the exact limit and never writes to the original", () => {
    const before = structuredClone(original);
    const result = plan();
    expect(result.status).toBe("options");
    if (result.status !== "options") throw new Error(result.status);
    expect(result.replace).toEqual(original[3]);
    expect(result.choices.map((item) => item.id)).toEqual(["coat-online"]);
    expect(expense(result.choices[0], 4390)).toEqual({
      subtotal: 3995,
      shipping: 395,
      total: 4390,
      remaining: 0,
    });
    expect(plan({ budget: 4389 }).status).toBe("budget");
    expect(original).toEqual(before);
  });
  it("keeps a working outfit, respects locks and finds warmer clothes already owned", () => {
    expect(plan({ locked: [original[3].id] }).status).toBe("locked");
    expect(plan({ occasion: "Paseo", weather: "Entretiempo" }).status).toBe(
      "keep",
    );
    expect(
      plan({ budget: 0 }, [...original, garment("Abrigo negro")]).status,
    ).toBe("reuse");
    expect(
      recommend(original.slice(0, 3), original, settings, catalog, today),
    ).toMatchObject({ status: "options", replace: undefined });
    expect(plan({ occasion: "Paseo" })).toMatchObject({
      choices: [{ style: "parka" }, { style: "coat" }],
    });
    expect(plan({ weather: "Lluvia", channel: "local" })).toMatchObject({
      choices: [{ style: "raincoat", shipping: 0 }],
    });
  });
  it("rejects samples, missing items, old dates and out-of-season requests", () => {
    expect(
      recommend(sampleGarments, sampleGarments, settings, catalog, today)
        .status,
    ).toBe("invalid");
    expect(plan({}, original.slice(1)).status).toBe("invalid");
    expect(plan({ day: "2026-12-24" }).status).toBe("invalid");
    expect(plan({ day: "2027-06-01" }).status).toBe("season");
  });
  it("excludes unknown costs and unavailable options", () => {
    expect(
      recommend(original, original, settings, catalog, today, false).status,
    ).toBe("unknown");
    const item = catalog.items[0];
    for (const missing of [{ shipping: null }, { price: null }]) {
      expect(
        plan({}, original, { ...catalog, items: [{ ...item, ...missing }] })
          .status,
      ).toBe("unknown");
      expect(expense({ ...item, ...missing }, 5000).remaining).toBeNull();
    }
    expect(
      plan({}, original, {
        ...catalog,
        items: [{ ...item, stock: "unavailable" }],
      }).status,
    ).toBe("unavailable");
    expect(plan({}, original, { ...catalog, items: [] }).status).toBe("empty");
  });
  it("parses euros without floating-point multiplication", () => {
    expect(parseBudget("43,90")).toBe(4390);
    expect(parseBudget("1.2")).toBe(120);
    for (const value of ["", "-2", "1.999", "1e8", "9999999999999999999"])
      expect(parseBudget(value)).toBeNull();
  });
  it("rejects duplicate IDs, unsafe metadata, bad dates and permission escalation", () => {
    const item = raw.items[0];
    for (const patch of [
      { price: -1 },
      { shipping: 1.2 },
      { checked: "2027-02-30T00:00:00.000Z" },
      { image: "x" },
      { link: "https://example.org" },
      { style: "constructor" },
    ])
      expect(() =>
        reviewCatalog(
          { ...raw, items: [{ ...item, ...patch }] },
          Date.parse(raw.updated),
        ),
      ).toThrow();
    for (const flag of ["storage", "display", "generation"])
      expect(() =>
        reviewCatalog(
          { ...raw, permissions: { ...raw.permissions, [flag]: true } },
          Date.parse(raw.updated),
        ),
      ).toThrow();
    expect(() =>
      reviewCatalog(
        { ...raw, items: [item, { ...item, id: " COAT-ONLINE " }] },
        Date.parse(raw.updated),
      ),
    ).toThrow(/duplicate/);
    expect(() => reviewCatalog(raw, 0)).toThrow(/date/);
  });
});
