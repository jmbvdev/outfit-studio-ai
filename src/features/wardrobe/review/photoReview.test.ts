import { expect, it } from "vitest";
import {
  changeReview,
  completeReview,
  intakeMatch,
  photoIndex,
  photoReview,
  reviewPhotoIntake,
} from "./photoReview";
import { referenceFor, referencesFor } from "../../../catalog/catalogReference";
import { translateEnglish } from "../../../shared/i18n/language";

it.each([
  ["Parte de arriba", "Upper garment"],
  ["Prenda inferior", "Lower garment"],
])(
  "localizes %s without guessing a category for a partial crop",
  (name, label) => {
    const item = photoReview(
      "original",
      { name, partial: true, photo: "crop" },
      translateEnglish,
    );
    expect(item).toMatchObject({ name: label, original: name, kind: "Otra" });
    expect(referencesFor(item)).toEqual([]);
    expect(changeReview(item, { kind: "Camisa" }, translateEnglish).name).toBe(
      "Shirt",
    );
  },
);

it("names only confirmed details and respects manual names", () => {
  const shirt = photoReview("full", {
    name: "Camisa",
    photo: "crop",
    colors: { color: "Blanco" },
    suggestedDetails: ["rayas"],
  });
  expect(shirt.name).toBe("Camisa blanca");
  expect(changeReview(shirt, { details: "lino" }).name).toBe(
    "Camisa blanca de lino",
  );
  expect(changeReview(shirt, { kind: "Zapatos", color: "Negro" }).name).toBe(
    "Zapatos negros",
  );
  expect(
    changeReview(shirt, { kind: "Pantalón", color: "Beige", details: "rectos" })
      .name,
  ).toBe("Pantalón beige recto");
  const custom = changeReview(shirt, { name: "Mi camisa" });
  expect(changeReview(custom, { color: "Azul" }).name).toBe("Mi camisa");
});

it("allows different photos but cannot dismiss an exact match", () => {
  const shirt = photoReview("full", {
    name: "Camisa",
    photo: "crop",
    colors: { color: "Blanco" },
  });
  const other = {
    ...completeReview(shirt),
    id: "previous",
    photo: "different",
  };
  expect(intakeMatch(shirt, photoIndex([other]))?.exact).toBe(false);
  const dismissed = changeReview(shirt, {
    review: { ...shirt.review!, compared: other.id },
  });
  expect(intakeMatch(dismissed, photoIndex([other]))).toBeUndefined();
  expect(
    intakeMatch(dismissed, photoIndex([{ ...other, photo: "crop" }]))?.exact,
  ).toBe(true);
});

it("prefers the same name among garments with matching colors and reuses the index across edits", () => {
  const shirt = photoReview("full", {
    name: "Camisa",
    photo: "crop",
    colors: { color: "Blanco" },
  });
  const saved = { ...completeReview(shirt), id: "a", photo: "1" };
  const first = { ...saved, id: "b", name: "Camisa de lino", photo: "2" };
  const index = photoIndex([first, saved]);
  expect(intakeMatch(shirt, index)?.existing.id).toBe("a");
  expect(
    intakeMatch({ ...shirt, name: "Nueva camisa" }, index)?.existing.id,
  ).toBe("b");
  expect(
    intakeMatch({ ...shirt, photo: "2", kind: "Botas" }, index)?.exact,
  ).toBe(true);
});

it("keeps gender independent across detected and manually added cards", () => {
  const intake = {
    original: "original",
    garments: [
      { photo: "top", name: "Camiseta" },
      { photo: "bottom", name: "Shorts" },
    ],
  };
  const [tee, shorts] = reviewPhotoIntake(intake);
  expect(tee.gender).toBeUndefined();
  expect(completeReview({ ...tee, gender: "Femenina" }).gender).toBe(
    "Femenina",
  );
  expect(completeReview(shorts).gender).toBeUndefined();
  expect(completeReview({ ...shorts, gender: "Unisex" }).gender).toBe("Unisex");
  expect(photoReview(intake.original).gender).toBeUndefined();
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

it("retains a fabric sample only when a textured reference is chosen", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Camisa",
    texture: "sample",
  });
  const review = item.review!;
  expect(completeReview(item).imageReference?.texture).toBe("sample");
  expect(
    completeReview({ ...item, review: { ...review, useTexture: false } })
      .imageReference?.texture,
  ).toBeUndefined();
  for (const choice of ["original", "cutout"] as const) {
    const saved = completeReview({ ...item, review: { ...review, choice } });
    expect(saved.photo).toBe(choice);
    expect(JSON.stringify(saved)).not.toContain("sample");
  }
});

it("makes the original available for manual review when detection fails", () => {
  const manual = photoReview("original", undefined);
  expect(referencesFor(manual)).toEqual([]);
  expect(completeReview(manual).imageReference).toBeUndefined();
  expect(referenceFor({ ...manual, kind: "Jersey" })?.kind).toBe("Jersey");
  expect(referenceFor({ ...manual, name: "Camisa blanca" })?.kind).toBe(
    "Camisa",
  );
  expect(completeReview({ ...manual, name: "Prenda de prueba" }).photo).toBe(
    "original",
  );
});

it("keeps a partial top as a cutout until a category and reference are chosen", () => {
  const top = photoReview("original", {
    name: "Parte de arriba",
    photo: "partial",
    partial: true,
    colors: { color: "Carbón" },
  });
  expect(referencesFor(top)).toEqual([]);
  expect(completeReview(top)).toMatchObject({
    photo: "partial",
    color: "Carbón",
    imageReference: undefined,
  });
  const sweater = { ...top, kind: "Jersey" as const };
  expect(completeReview(sweater).imageReference).toBeUndefined();
  expect(
    completeReview({
      ...sweater,
      review: { ...sweater.review!, choice: "reference" },
    }).imageReference?.kind,
  ).toBe("Jersey");
});

it("labels an unsupported print as approximate and keeps the cutout", () => {
  const item = photoReview("original", {
    name: "Vestido azul",
    photo: "cutout",
  });
  const saved = completeReview({ ...item, details: "flores" });
  expect(saved.imageReference).toMatchObject({
    kind: "Vestido",
    approximate: true,
  });
  expect(saved.photo).toBe("cutout");
});

it("uses the name as a hint without changing an explicitly unknown category", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta azul",
  });
  const saved = completeReview({
    ...item,
    kind: "Otra",
    review: { ...item.review!, choice: "reference" },
  });
  expect(saved.kind).toBe("Otra");
  expect(saved.imageReference).toMatchObject({
    kind: "Chaqueta",
    approximate: true,
  });
  expect(saved.photo).toBe("cutout");
});

it("keeps three plausible cuts and the chosen one without inventing fields", () => {
  const item = photoReview("original", {
    name: "Parte de arriba",
    photo: "cutout",
    candidates: ["Jersey", "Camisa", "Polo"],
  });
  item.gender = "Masculina";
  const options = referencesFor(item);
  expect(options.map((o) => o.kind)).toEqual(["Jersey", "Camisa", "Polo"]);
  expect(options[1]).toMatchObject({ base: 112, approximate: true });
  const saved = completeReview({
    ...item,
    review: { ...item.review!, chosenBase: 112 },
  });
  expect(saved.imageReference).toEqual(options[1]);
  expect(saved.kind).toBe("Otra");
  expect(saved.color).toBe("");
  expect(
    referencesFor({ ...item, kind: "Falda", color: "Rojo" }).every(
      (o) => o.kind === "Falda" && !o.approximate,
    ),
  ).toBe(true);
});

it("keeps a family fallback when the classifier has no votes", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Parte de arriba",
    colors: { color: "Blanco" },
  });
  item.gender = "Masculina";
  expect(referencesFor(item).map((r) => r.kind)).toEqual([
    "Camisa",
    "Camiseta",
    "Jersey",
  ]);
  expect(referenceFor(item)).toMatchObject({
    kind: "Camisa",
    color: "Blanco",
    base: 112,
    approximate: true,
  });
  const lower = photoReview("original", {
    photo: "cutout",
    name: "Prenda inferior",
  });
  expect(referencesFor(lower).map((r) => r.kind)).toEqual([
    "Pantalón",
    "Shorts",
    "Falda",
  ]);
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
