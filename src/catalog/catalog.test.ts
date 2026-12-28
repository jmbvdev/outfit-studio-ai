import { expect, it } from "vitest";
import { kindNames } from "../domain/vocabulary";
import { colorNames } from "../domain/colors";
import { parseGarment } from "../domain/garments";
import { silhouette, fabric } from "../domain/silhouettes";
import { finishes } from "./catalogFinishes";
import { referencesFor } from "./catalogReference";
import index from "./catalogIndex.json";
const files = import.meta.glob("/public/catalog/base-*.webp", {
  query: "?url",
});

it("offers three existing references for every concrete garment category", () => {
  for (const kind of kindNames.filter(
    (k) => k !== "Otra" && k !== "Complemento",
  )) {
    const item = { ...parseGarment(kind), kind, color: "Azul" as const };
    const ids = referencesFor(item).map((ref) => ref.base);
    expect(new Set(ids).size, kind).toBe(3);
    for (const id of ids)
      expect(files).toHaveProperty(["/public/catalog/base-" + id + ".webp"]);
  }
});

it("offers three local alternatives even for unknown colors, categories and prints", () => {
  for (const kind of kindNames) {
    const options = referencesFor({
      ...parseGarment(kind),
      kind,
      color: "",
      details: "flores",
    });
    expect(new Set(options.map((o) => o.base)).size, kind).toBe(3);
    for (const option of options) {
      expect(option.approximate).toBe(true);
      expect(files).toHaveProperty([
        "/public/catalog/base-" + option.base + ".webp",
      ]);
    }
  }
});

it("indexes all local variants and makes them reachable by finish", () => {
  const found = new Set<number>();
  const materials = new Set(
    [...finishes.values()].flatMap((options) => [...options.values()]),
  );
  for (const kind of kindNames) {
    const item = { ...parseGarment(kind), kind, color: "Gris" as const };
    for (const details of materials)
      for (const match of referencesFor({ ...item, details }))
        found.add(match.base);
  }
  const ids = [...finishes.values()].flatMap((options) => [...options.keys()]);
  expect(new Set(ids).size).toBe(309);
  expect(Object.keys(files)).toHaveLength(index.length);
  expect(ids.filter((id) => !found.has(id))).toEqual([]);
  for (const id of ids) {
    expect(files).toHaveProperty(["/public/catalog/base-" + id + ".webp"]);
    expect(index[id]).toHaveLength(10);
  }
});
it("covers every classified type in all shades", () => {
  const ids = new Set();
  for (const kind of kindNames.filter((k) => k !== "Otra")) {
    const garment = parseGarment(kind);
    const id = silhouette(garment);
    ids.add(id);
    expect(files).toHaveProperty(["/public/catalog/base-" + id + ".webp"]);
    for (const color of colorNames)
      expect(fabric({ ...garment, color })).toMatch(/^#/);
  }
  expect(ids.size).toBe(105);
});
it("distinguishes different cuts and prints", () => {
  expect(silhouette(parseGarment("jeans skinny"))).not.toBe(
    silhouette(parseGarment("jeans baggy")),
  );
  expect(fabric(parseGarment("camisa blanca de rayas azules"))).toContain(
    "gradient",
  );
});
