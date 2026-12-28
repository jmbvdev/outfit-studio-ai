import { expect, it } from "vitest";
import { parseGarment } from "../../../domain/garments";
import { resumeReview, changed } from "./reviewDraft";

it("preserves corrections by line across insertions, repeats and reordering", () => {
  const first = { ...parseGarment("Camisa"), name: "Camisa de verano" };
  const second = { ...parseGarment("Camisa"), size: "M" };
  const result = resumeReview(" Pantalón\n Camisa\n\nCamisa", [first, second]);
  expect(result.items.slice(1)).toEqual([first, second]);
  expect(result.losesEdits).toBe(false);
  expect(resumeReview("Camisa", result.items).losesEdits).toBe(true);
});

it("only warns for actual changes, including a removed field", () => {
  const original = parseGarment("Camisa blanca");
  expect(resumeReview("Polo", [original]).losesEdits).toBe(false);
  expect(changed({ ...original, size: "" }, original)).toBe(false);
  expect(changed(original, { ...original, size: "S" })).toBe(true);
});
