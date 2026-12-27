import { parseGarment, type Garment, type Kind } from "./garments";
import { referenceFor } from "./catalogReference";
import type { PhotoDraft, PhotoIntake } from "./photo";
import { mergePhotoColors } from "./photoColors";
import { displayName, suggestedName } from "./garmentName";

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
    automaticName?: boolean;
    compared?: string;
    expanded?: boolean;
  };
};

export function photoReview(
  original: string,
  photo?: PhotoDraft,
): ReviewGarment {
  const parsed = parseGarment(photo?.name ?? "");
  const garment = { ...parsed, ...mergePhotoColors(parsed, photo?.colors) };
  return {
    ...garment,
    name: displayName(garment),
    original: garment.name || "Fotografía",
    photo: photo?.photo,
    review: {
      original,
      automaticName:
        !garment.name ||
        garment.name === garment.kind ||
        garment.kind === "Otra",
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

export function changeReview(
  item: ReviewGarment,
  patch: Partial<ReviewGarment>,
): ReviewGarment {
  const next = { ...item, ...patch };
  if (!next.review?.automaticName) return next;
  if (patch.name !== undefined && !patch.kind)
    return { ...next, review: { ...next.review, automaticName: false } };
  if (next.kind !== "Otra") next.name = suggestedName(next);
  return next;
}

// The same catalog cut is not evidence that the underlying photos match.
export function selectedPhoto(item: ReviewGarment) {
  return item.review?.choice === "original"
    ? item.review.original
    : (item.photo ?? item.review?.original);
}

export function samePhoto(item: ReviewGarment, garments: Garment[]) {
  const photo = selectedPhoto(item);
  if (!photo) return;
  return garments.find(
    (other) => other.id !== item.id && other.photo === photo,
  );
}

export function intakeMatch(item: ReviewGarment, garments: Garment[]) {
  if (!item.review) return;
  const exact = samePhoto(item, garments);
  if (exact) return { existing: exact, exact: true };
  if (!item.photo || item.kind === "Otra" || !item.color) return;
  const similar = garments.filter(
    (other) =>
      other.photo &&
      other.kind === item.kind &&
      other.color === item.color &&
      other.secondaryColor === item.secondaryColor,
  );
  const existing =
    similar.find((other) => other.name === item.name) ?? similar[0];
  if (existing && existing.id !== item.review.compared)
    return { existing, exact: false };
}

export function reviewPhotoIntake(
  { original, garments }: PhotoIntake,
  saved: Garment[] = [],
) {
  return (garments.length ? garments : [undefined]).map((photo) => {
    const item = photoReview(original, photo);
    if (item.review && samePhoto(item, saved)) item.review.selected = false;
    return item;
  });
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
    photo: selectedPhoto({ ...garment, review }),
    imageReference: reference,
  };
}
