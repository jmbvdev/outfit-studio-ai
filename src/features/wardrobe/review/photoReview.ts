import { spanish, type Translator } from "../../../shared/i18n/translation";
import { parseGarment, type Garment, type Kind } from "../../../domain/garments";
import { referenceFor } from "../../../catalog/catalogReference";
import type { PhotoDraft, PhotoIntake } from "../photo/photo";
import { mergePhotoColors } from "../photo/photoColors";
import { displayName, suggestedName } from "../../../domain/garmentName";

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
  t: Translator = spanish,
): ReviewGarment {
  const parsed = parseGarment(photo?.name ?? "");
  const garment = { ...parsed, ...mergePhotoColors(parsed, photo?.colors) };
  return {
    ...garment,
    name:
      garment.name === "Parte de arriba" || garment.name === "Prenda inferior"
        ? t(garment.name)
        : displayName(garment, t),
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
  t: Translator = spanish,
): ReviewGarment {
  const next = { ...item, ...patch };
  if (!next.review?.automaticName) return next;
  if (patch.name !== undefined && !patch.kind)
    return { ...next, review: { ...next.review, automaticName: false } };
  if (next.kind !== "Otra") next.name = suggestedName(next, t);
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

function attributes(item: Garment) {
  return [item.kind, item.color, item.secondaryColor].join("|");
}

export function photoIndex(garments: Garment[]) {
  const photos = new Map<string, Garment>();
  const first = new Map<string, Garment>();
  const named = new Map<string, Garment>();
  for (const item of garments) {
    if (!item.photo) continue;
    if (!photos.has(item.photo)) photos.set(item.photo, item);
    const key = attributes(item);
    if (!first.has(key)) first.set(key, item);
    const name = key + "|" + item.name;
    if (!named.has(name)) named.set(name, item);
  }
  return { photos, first, named };
}

export function intakeMatch(
  item: ReviewGarment,
  index: ReturnType<typeof photoIndex>,
) {
  if (!item.review) return;
  const image = selectedPhoto(item);
  const exact = image && index.photos.get(image);
  if (exact && exact.id !== item.id) return { existing: exact, exact: true };
  if (!item.photo || item.kind === "Otra" || !item.color) return;
  const key = attributes(item);
  const existing =
    index.named.get(key + "|" + item.name) ?? index.first.get(key);
  if (
    existing &&
    existing.id !== item.id &&
    existing.id !== item.review.compared
  )
    return { existing, exact: false };
}
export function reviewPhotoIntake(
  { original, garments }: PhotoIntake,
  saved: Garment[] = [],
  t: Translator = spanish,
) {
  return (garments.length ? garments : [undefined]).map((photo) => {
    const item = photoReview(original, photo, t);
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
