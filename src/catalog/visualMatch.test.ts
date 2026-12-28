import { expect, it } from "vitest";
import { textureHint, visualSignature, visualDistance } from "./visualMatch";
import { needsCategoryConfirmation, referencesFor } from "./catalogReference";
import { completeReview, photoReview } from "../features/wardrobe/review/photoReview";
import index from "./catalogIndex.json";

function signature(shade: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(96 * 96 * 4);
  for (let i = 0; i < 96 * 96; i++) {
    const value = shade(i % 96, Math.floor(i / 96));
    data.set([value, value, value, 255], i * 4);
  }
  return visualSignature({ data, width: 96, height: 96 })!;
}

it("separates fine grain, ribbing and smooth fabric from broad illumination changes", () => {
  expect(textureHint(signature((x, y) => x + y))).toBe("textura lisa");
  expect(textureHint(signature((x) => (x % 2 ? 70 : 85)))).toBe("canalé");
  expect(textureHint(signature((x, y) => ((x + y) % 2 ? 90 : 105)))).toBe(
    "textura rugosa",
  );
  expect(
    visualSignature({
      width: 96,
      height: 96,
      data: new Uint8ClampedArray(96 * 96 * 4),
    }),
  ).toBeUndefined();
});

it("distinguishes a partial zip from a continuous center seam", () => {
  const half = signature((x, y) => (x === 48 && y < 32 ? 10 : 130));
  const full = signature((x) => (x === 48 ? 10 : 130));
  expect(visualDistance(half, half)).toBe(0);
  expect(visualDistance(full, half)).toBeGreaterThan(0.5);
  expect(visualDistance(half, index[128])).toBeLessThan(
    visualDistance(half, index[60]),
  );
});

it("ranks local references and saves the user's alternative without the visual descriptor", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta azul marino",
    suggestedDetails: ["cuello alto", "textura lisa"],
    signature: index[128],
  });
  const options = referencesFor(item);
  expect(new Set(options.map((o) => o.base)).size).toBe(3);
  expect(options[0].base).toBe(128);
  const saved = completeReview({
    ...item,
    review: { ...item.review!, chosenBase: options[2].base },
  });
  expect(saved.imageReference).toEqual(options[2]);
  expect(JSON.stringify(saved)).not.toContain("signature");
  expect(referencesFor({ ...item, details: "solapas, botones" })[0].base).toBe(
    47,
  );
});

it.each([
  ["Masculina", 112],
  ["Femenina", 113],
] as const)(
  "keeps the %s shirt cut and the narrow stripe spacing",
  (gender, base) => {
    const shirt = photoReview("original", {
      name: "Camisa",
      photo: "cutout",
      colors: { color: "Blanco", secondaryColor: "Azul" },
      suggestedDetails: ["rayas finas verticales"],
      signature: [82, 13, 60, 76, 87, 62, 17, 64, 49, 28],
    });
    shirt.gender = gender;
    expect(referencesFor(shirt)[0]).toMatchObject({
      base,
      pattern: "rayas finas verticales",
      secondaryColor: "Azul",
    });
    expect(referencesFor({ ...shirt, details: "manga corta" })[0].base).toBe(
      16,
    );
  },
);

it("respects the chosen trouser fit over the pose and the detected fit", () => {
  const pants = photoReview("original", {
    name: "Pantalón beige",
    photo: "cutout",
    suggestedDetails: ["slim fit"],
    signature: [55, 14, 45, 48, 60, 40, 14, 38, 34, 3],
  });
  pants.gender = "Masculina";
  expect(referencesFor(pants)[0].base).toBe(125);
  expect(referencesFor({ ...pants, details: "wide leg" })[0].base).toBe(124);
});

it("keeps checkered shirts out of the shortlist when only wrinkles are visible", () => {
  const shirt = photoReview("original", {
    name: "Camisa",
    photo: "cutout",
    colors: { color: "Gris perla" },
    suggestedDetails: ["textura rugosa"],
    signature: [133, 17, 59, 76, 68, 56, 30, 45, 83, 26],
  });
  shirt.gender = "Masculina";
  const choices = referencesFor(shirt);
  expect(choices[0].base).toBe(112);
  expect(choices.map((c) => c.base).sort((a, b) => a - b)).toEqual([0, 2, 112]);
  // The catalog includes a denim cut and denim finishes on plain cuts.
  expect([1, 130, 133]).toContain(
    referencesFor({ ...shirt, details: "denim" })[0].base,
  );
  expect(referencesFor({ ...shirt, details: "cuadros" })[0].base).toBe(52);
});

it.each(["Vestido", "Vestido camisero", "Falda", "Minifalda"])(
  "holds back a detected %s in menswear until the category is confirmed",
  (name) => {
    const item = photoReview("original", { name, photo: "cutout" });
    expect(referencesFor(item).length).toBeGreaterThan(0);
    item.gender = "Masculina";
    expect(needsCategoryConfirmation(item)).toBe(true);
    expect(referencesFor(item)).toEqual([]);
    expect(
      referencesFor({ ...item, kind: "Otra" }).map((ref) => ref.kind),
    ).toEqual(["Camisa", "Pantalón", "Camiseta"]);
    expect(completeReview(item).photo).toBe("cutout");
    const corrected = referencesFor({ ...item, kind: "Camisa" });
    expect(corrected.map((ref) => ref.kind)).toEqual([
      "Camisa",
      "Camisa",
      "Camisa",
    ]);
    item.review!.detectedKind = undefined;
    expect(needsCategoryConfirmation(item)).toBe(false);
    expect(completeReview(item).imageReference?.kind).toBe(name);
  },
);

it("favors neutral cuts for unisex garments and keeps unclassified options open", () => {
  const item = photoReview("original", { name: "Blazer", photo: "cutout" });
  expect(referencesFor(item).map(({ base }) => base)).toContain(117);
  item.gender = "Unisex";
  const references = referencesFor(item);
  expect(references[0].base).toBe(47);
  expect(references.some(({ base }) => [117, 118].includes(base))).toBe(false);
  const unknown = photoReview("original", {
    name: "Prenda",
    photo: "crop",
    candidates: ["Vestido largo", "Falda midi", "Minifalda"],
  });
  for (const gender of ["Masculina", "Unisex"] as const) {
    expect(
      referencesFor({ ...unknown, gender }).map(({ kind }) => kind),
    ).toEqual(["Camisa", "Pantalón", "Camiseta"]);
  }
});

it("filters every fallback and variant by the selected cut while keeping explicit categories", () => {
  const item = photoReview("original", {
    name: "Prenda",
    photo: "cutout",
    candidates: ["Camisa", "Vestido", "Falda"],
  });
  item.gender = "Masculina";
  expect(referencesFor(item).map(({ kind }) => kind)).toEqual([
    "Camisa",
    "Pantalón",
    "Camiseta",
  ]);
  expect(
    referencesFor({ ...item, gender: "Femenina" }).map(({ kind }) => kind),
  ).toContain("Vestido");
  expect(referencesFor({ ...item, kind: "Vestido" })[0].kind).toBe("Vestido");
  const cuts = (gender: "Masculina" | "Femenina") =>
    referencesFor({ ...item, kind: "Blazer", gender }).map(({ base }) => base);
  expect(cuts("Masculina")).not.toContain(117);
  expect(cuts("Femenina")).not.toContain(118);
});

it("uses the actual image to break a tie between high collars", () => {
  const jacket = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta azul",
    suggestedDetails: ["cuello alto"],
  });
  for (const base of [60, 128]) {
    const item = {
      ...jacket,
      review: { ...jacket.review!, signature: index[base] },
    };
    expect(referencesFor(item)[0].base).toBe(base);
  }
});

it("does not turn a smooth blazer into a half zip", () => {
  const item = photoReview("original", {
    name: "Chaqueta negra",
    photo: "cutout",
    suggestedDetails: ["textura lisa"],
    signature: [81, 43, 75, 81, 87, 93, 71, 10, 6, 0],
  });
  expect(referencesFor(item)[0].base).toBe(47);
});

it.each([
  ["canalé", 246],
  ["lana", 247],
  ["nailon", 248],
] as const)(
  "applies a %s finish to a half zip without changing the cut",
  (finish, base) => {
    const item = photoReview("original", {
      name: "Chaqueta azul marino",
      photo: "cutout",
      suggestedDetails: ["textura lisa", "cuello alto"],
      signature: index[128],
    });
    const details = "media cremallera, " + finish;
    expect(completeReview({ ...item, details }).imageReference?.base).toBe(
      base,
    );
  },
);
