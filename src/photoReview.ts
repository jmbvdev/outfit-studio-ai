import { parseGarment, type CatalogReference, type Garment } from "./garments";
import type { Gender } from "./preferences";
import type { PhotoDraft, PhotoIntake } from "./photo";
import { mergePhotoColors } from "./photoColors";

export type PhotoChoice = "cutout" | "original" | "reference";
export type ReviewGarment = Garment & {
  review?: {
    original: string;
    choice: PhotoChoice;
    selected: boolean;
    suggestions: string[];
  };
};

export function referenceFor(
  item: Pick<Garment, "kind" | "color">,
): CatalogReference | undefined {
  if (!item.color || item.kind === "Otra" || item.kind === "Complemento")
    return;
  return { kind: item.kind, color: item.color };
}

export function photoReview(
  original: string,
  photo: PhotoDraft | undefined,
  gender?: Gender,
): ReviewGarment {
  const garment = parseGarment(photo?.name ?? "");
  return {
    ...garment,
    ...mergePhotoColors(garment, photo?.colors),
    original: garment.name || "Fotografía",
    gender: garment.gender ?? gender,
    photo: photo?.photo,
    review: {
      original,
      choice: photo ? "cutout" : "original",
      selected: true,
      suggestions: photo?.suggestedDetails ?? [],
    },
  };
}

export function reviewPhotoIntake(
  { original, garments }: PhotoIntake,
  gender?: Gender,
) {
  return (garments.length ? garments : [undefined]).map((photo) =>
    photoReview(original, photo, gender),
  );
}

export function completeReview({ review, ...garment }: ReviewGarment): Garment {
  const size = garment.size?.trim() || undefined;
  const composition = garment.composition?.trim() || undefined;
  if (!review) return { ...garment, size, composition };
  const reference =
    review.choice === "reference" ? referenceFor(garment) : undefined;
  return {
    ...garment,
    size,
    composition,
    photo:
      review.choice === "original"
        ? review.original
        : (garment.photo ?? review.original),
    imageReference: reference,
  };
}
