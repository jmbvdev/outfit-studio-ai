import { parseGarment, type Garment, type Kind } from "./garments";
import { referenceFor } from "./catalogReference";
import type { PhotoDraft, PhotoIntake } from "./photo";
import { mergePhotoColors } from "./photoColors";

export type PhotoChoice = "cutout" | "original" | "reference";
export type ReviewGarment = Garment & {
  review?: {
    original: string;
    choice: PhotoChoice;
    selected: boolean;
    suggestions: string[];
    signature?: number[];
    candidates?: Kind[];
    detectedKind?: Kind;
    needsCategory?: boolean;
    texture?: string;
    useTexture?: boolean;
    chosenBase?: number;
  };
};

export function photoReview(
  original: string,
  photo?: PhotoDraft,
): ReviewGarment {
  const garment = parseGarment(photo?.name ?? "");
  return {
    ...garment,
    ...mergePhotoColors(garment, photo?.colors),
    original: garment.name || "Fotografía",
    photo: photo?.photo,
    review: {
      original,
      choice: photo?.partial ? "cutout" : "reference",
      selected: true,
      suggestions: photo?.suggestedDetails ?? [],
      signature: photo?.signature,
      candidates: photo?.candidates,
      detectedKind: garment.kind,
      needsCategory: !photo || photo.partial,
      texture: photo?.texture,
    },
  };
}

export function reviewPhotoIntake({ original, garments }: PhotoIntake) {
  return (garments.length ? garments : [undefined]).map((photo) =>
    photoReview(original, photo),
  );
}

export function completeReview({ review, ...garment }: ReviewGarment): Garment {
  const size = garment.size?.trim() || undefined;
  const composition = garment.composition?.trim() || undefined;
  if (!review) return { ...garment, size, composition };
  const reference =
    review.choice === "reference"
      ? referenceFor({ ...garment, review })
      : undefined;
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
