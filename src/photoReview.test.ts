import { expect, it } from "vitest";
import { completeReview, photoReview, reviewPhotoIntake } from "./photoReview";
import { referenceFor } from "./catalogReference";

it("uses the photo gender as an editable default for each detected garment", () => {
  const intake = {
    original: "original",
    garments: [
      { photo: "top", name: "Camiseta" },
      { photo: "bottom", name: "Shorts" },
    ],
  };
  const [tee, shorts] = reviewPhotoIntake(intake, "Unisex");
  expect(completeReview({ ...tee, gender: "Femenina" }).gender).toBe(
    "Femenina",
  );
  expect(completeReview(shorts).gender).toBe("Unisex");
  expect(
    reviewPhotoIntake(intake).every(({ gender }) => gender === undefined),
  ).toBe(true);
});

it("keeps the detected cutout as the fallback behind the chosen reference", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta",
    colors: { color: "Azul" },
    suggestedDetails: ["botones"],
  });
  const review = item.review!;
  expect(review.choice).toBe("reference");
  expect(review.suggestions).toEqual(["botones"]);
  const saved = completeReview({
    ...item,
    size: " M ",
    composition: " Algodón ",
    review: { ...review, choice: "reference" },
  });
  expect(saved).toMatchObject({
    photo: "cutout",
    imageReference: { kind: "Chaqueta", color: "Azul", base: 49 },
    size: "M",
    composition: "Algodón",
  });
  expect(saved).not.toHaveProperty("review");
});

it("makes the original available for manual review when detection fails", () => {
  const manual = photoReview("original", undefined);
  expect(referenceFor(manual)).toBeUndefined();
  expect(completeReview({ ...manual, name: "Prenda de prueba" }).photo).toBe(
    "original",
  );
});

it("uses the cutout instead of offering a plain substitute for an unsupported print", () => {
  const item = photoReview("original", {
    name: "Vestido azul",
    photo: "cutout",
  });
  const saved = completeReview({ ...item, details: "flores" });
  expect(saved.imageReference).toBeUndefined();
  expect(saved.photo).toBe("cutout");
});

it("falls back to the cutout if an edited category no longer has a reference", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta azul",
  });
  const saved = completeReview({
    ...item,
    kind: "Otra",
    review: { ...item.review!, choice: "reference" },
  });
  expect(saved.imageReference).toBeUndefined();
  expect(saved.photo).toBe("cutout");
});

it.each([
  ["cuello alto, cremallera", 60],
  ["cuello redondo, cremallera", 48],
  ["solapas, cremallera", 50],
  ["solapas, botones", 47],
  ["cuadros, cierre de botones", 52],
  ["cuello camisero, botones", 49],
  ["", 46],
])(
  "selects a matching jacket rather than a black blazer for '%s'",
  (details, base) => {
    const item = photoReview("original", {
      name: "Chaqueta negra",
      photo: "cutout",
    });
    expect(referenceFor({ ...item, details })).toMatchObject({
      base,
      color: "Negro",
      kind: "Chaqueta",
    });
  },
);

it("uses visual hints without adding them to the garment, with edits taking priority", () => {
  const item = photoReview("original", {
    name: "Chaqueta",
    colors: { color: "Azul marino", secondaryColor: "Blanco" },
    photo: "cutout",
    suggestedDetails: ["rayas verticales", "cuello alto"],
  });
  const saved = completeReview(item);
  expect(saved.details).toBe("");
  expect(saved.imageReference).toMatchObject({
    base: 60,
    pattern: "rayas verticales",
    secondaryColor: "Blanco",
  });
  expect(referenceFor({ ...item, details: "lisa, botones, solapas" })).toEqual({
    kind: "Chaqueta",
    color: "Azul marino",
    base: 47,
  });
  expect(
    referenceFor({ ...item, details: "rayas horizontales" }),
  ).toMatchObject({ pattern: "rayas horizontales" });
});

it("keeps an explicit cutout or original choice when the match changes", () => {
  const item = photoReview("original", {
    name: "Jersey rojo",
    photo: "cutout",
  });
  expect(referenceFor({ ...item, details: "cuello alto" })?.base).toBe(12);
  for (const choice of ["cutout", "original"] as const) {
    const saved = completeReview({
      ...item,
      details: "cuello alto",
      review: { ...item.review!, choice },
    });
    expect(saved.photo).toBe(choice);
    expect(saved.imageReference).toBeUndefined();
  }
});
