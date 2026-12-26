import { expect, it } from "vitest";
import { kindNames } from "./vocabulary";
import { colorNames } from "./colors";
import { parseGarment } from "./garments";
import { silhouette, fabric } from "./silhouettes";
const files = import.meta.glob("/public/catalog/base-*.webp", {
  query: "?url",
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
