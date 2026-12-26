import { expect, it } from "vitest";
import { completeReview, photoReview, referenceFor } from "./photoReview";

it("keeps the detected cutout as the fallback behind the chosen reference", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta",
    colors: { color: "Azul" },
    suggestedDetails: ["botones"],
  });
  const review = item.review!;
  expect(review.choice).toBe("cutout");
  expect(review.suggestions).toEqual(["botones"]);
  const saved = completeReview({
    ...item,
    size: " M ",
    composition: " Algodón ",
    review: { ...review, choice: "reference" },
  });
  expect(saved).toMatchObject({
    photo: "cutout",
    imageReference: { kind: "Chaqueta", color: "Azul" },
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
