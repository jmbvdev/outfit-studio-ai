import { parseGarment, type Garment, type Kind } from "./garments";
import { referenceFor } from "./catalogReference";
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
    signature?: number[];
    candidates?: Kind[];
    texture?: string;
    useTexture?: boolean;
    chosenBase?: number;
    initialGender?: Gender;
  };
};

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
      choice: "reference",
      selected: true,
      suggestions: photo?.suggestedDetails ?? [],
      signature: photo?.signature,
      candidates: photo?.candidates,
      texture: photo?.texture,
      initialGender: gender,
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
