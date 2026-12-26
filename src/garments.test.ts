import { expect, it } from "vitest";
import { parseGarment } from "./garments";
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
