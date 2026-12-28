import { spanish, type Translator } from "../../../shared/i18n/translation";
import { normalize, type Garment } from "../../../domain/garments";
import { displayName } from "../../../domain/garmentName";
import { isSampleGarment } from "../../../domain/sampleWardrobe";
import { savedPieces } from "../../../domain/savedOutfits";
import type { GarmentMerge, Outfit, Wardrobe } from "../../../domain/wardrobeModel";
import { photoIndex, selectedPhoto, type ReviewGarment } from "./photoReview";

export type DuplicateGroup = {
  reason: "photo" | "name";
  items: Garment[];
};

function nameKey(item: Garment) {
  return [
    item.kind,
    item.color,
    item.secondaryColor,
    normalize(displayName(item)),
  ].join("|");
}

export function duplicateGroups(garments: Garment[]): DuplicateGroup[] {
  const photos = new Map<string, Garment[]>();
  const names = new Map<string, Garment[]>();
  const groups: DuplicateGroup[] = [];
  for (const item of garments) {
    if (isSampleGarment(item.id)) continue;
    if (item.photo) {
      const matches = photos.get(item.photo) ?? [];
      matches.push(item);
      photos.set(item.photo, matches);
    }
    if (!normalize(item.name)) continue;
    const key = nameKey(item);
    const matches = names.get(key) ?? [];
    matches.push(item);
    names.set(key, matches);
  }
  for (const items of photos.values())
    if (items.length > 1) groups.push({ reason: "photo", items });
  for (const items of names.values()) {
    if (items.length < 2) continue;
    const photo = items[0].photo;
    if (photo && items.every((item) => item.photo === photo)) continue;
    groups.push({ reason: "name", items });
  }
  return groups;
}

export type Comparison = {
  reason: DuplicateGroup["reason"];
  items: [Garment, Garment];
};

function pairKey(a: string, b: string) {
  return JSON.stringify([a, b].sort());
}

// Show one decision per extra item. Rebuild the remaining pairs after each
// decision, including groups where only some pairs have been dismissed.
export function comparisons(data: Wardrobe) {
  const ignored = new Set(data.distinct?.map(([a, b]) => pairKey(a, b)));
  const pairs: Comparison[] = [];
  for (const { items, reason } of duplicateGroups(data.garments)) {
    for (let i = 1; i < items.length; i++) {
      const b = items[i];
      for (let j = 0; j < i; j++) {
        const a = items[j];
        if (reason === "name" && a.photo && a.photo === b.photo) continue;
        if (ignored.has(pairKey(a.id, b.id))) continue;
        pairs.push({ reason, items: [a, b] });
        break;
      }
    }
  }
  return pairs;
}

export function withoutComparisons(data: Wardrobe, ids: Set<string>): Wardrobe {
  return {
    ...data,
    distinct: data.distinct?.filter(([a, b]) => !ids.has(a) && !ids.has(b)),
  };
}

export function mostComplete([a, b]: Comparison["items"]) {
  const score = (item: Garment) =>
    [
      item.photo,
      item.color,
      item.secondaryColor,
      item.size,
      item.composition,
      item.details,
      item.style,
      item.gender,
      item.season,
      item.kind !== "Otra",
      normalize(item.name) !== normalize(item.kind),
    ].filter(Boolean).length;
  return score(a) > score(b) ? a : b;
}

// Reuse the wardrobe indexes while typing. The draft checks below never mutate them.
export function reviewIndex(saved: Garment[]) {
  return {
    ...photoIndex(saved),
    names: new Set(saved.map(nameKey)),
    records: new Map(saved.map((item) => [item.id, item])),
  };
}

type EntryIssue = { field: "photo" | "name"; message: string };
export function entryIssues(
  drafts: ReviewGarment[],
  index: ReturnType<typeof reviewIndex>,
  t: Translator = spanish,
) {
  const errors = new Map<string, EntryIssue>();
  const names = new Set<string>();
  const photos = new Map<string, string>();
  for (const item of drafts) {
    if (item.review?.selected === false) continue;
    const previous = index.records.get(item.id);
    const image = selectedPhoto(item);
    const key = nameKey(item);
    const match = image && index.photos.get(image);
    const other = image && photos.get(image);
    if (image && previous?.photo !== image && (match || other)) {
      errors.set(item.id, {
        field: "photo",
        message: match
          ? t("Esta imagen ya está en «") +
            displayName(match) +
            t("». Elige otro recorte.")
          : t("Ya elegiste esta imagen para «") +
            other +
            t("». Cambia el recorte o desmarca una de las prendas."),
      });
    } else if (!previous || nameKey(previous) !== key) {
      if (!/\p{L}/u.test(item.name))
        errors.set(item.id, {
          field: "name",
          message: t("Escribe un nombre con al menos una letra."),
        });
      else if (normalize(item.name) && (index.names.has(key) || names.has(key)))
        errors.set(item.id, {
          field: "name",
          message: t(
            "Ya hay otra prenda con ese nombre y color. Añade la marca o el corte para distinguirlas.",
          ),
        });
    }
    names.add(key);
    if (image) photos.set(image, item.name.trim() || item.kind);
  }
  return errors;
}

function relink(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  merge: GarmentMerge,
) {
  const { removeId, keep } = merge;
  const pieces = savedPieces(outfit, wardrobe);
  const source = pieces.find(
    (piece) => piece.owned && piece.item.id === removeId,
  );
  if (!source?.owned) return outfit;
  const alreadyLinked = outfit.garmentIds.includes(keep.id);
  const resolvedKeep = pieces.find(
    (piece) => piece.owned && piece.item.id === keep.id,
  );
  const alsoPending = resolvedKeep?.owned ? resolvedKeep.pendingId : undefined;
  const previous = source.pendingId ?? removeId;
  const slots = { ...outfit.pieceSlots };
  // Slot values describe historical positions used for variant comparisons.
  // Preserve the position even if the item that originally occupied it goes.
  const slot = Object.hasOwn(slots, previous) ? slots[previous] : previous;
  delete slots[previous];
  if (alsoPending) delete slots[alsoPending];
  const ids = outfit.garmentIds
    .filter((id) => !alreadyLinked || id !== removeId)
    .map((id) => (id === removeId ? keep.id : id));
  if (!alreadyLinked) {
    if (source.pendingId) ids.push(keep.id);
    if (slot !== keep.id) slots[keep.id] = slot;
  }
  const pending = outfit.pending?.filter(
    (piece) => piece.id !== source.pendingId && piece.id !== alsoPending,
  );
  if (pending?.some((piece) => piece.id === keep.id))
    throw new Error(
      "Una sugerencia pendiente usa ese identificador. No se ha modificado el armario.",
    );
  return {
    ...outfit,
    garmentIds: ids,
    pending: pending?.length ? pending : undefined,
    pieceSlots: Object.keys(slots).length ? slots : undefined,
  };
}

export function planMerge(data: Wardrobe, keepId: string, removeId: string) {
  const wardrobe = new Map(data.garments.map((item) => [item.id, item]));
  const keep = wardrobe.get(keepId);
  const remove = wardrobe.get(removeId);
  if (
    !keep ||
    !remove ||
    keepId === removeId ||
    !duplicateGroups([keep, remove]).length
  )
    throw new Error(
      "Estas fichas no coinciden. No se ha modificado el armario.",
    );
  const merge = { keep, removeId };
  const outfits = data.outfits.map((outfit) => relink(outfit, wardrobe, merge));
  const affected = outfits.filter(
    (outfit, index) => outfit !== data.outfits[index],
  );
  return {
    merge,
    affected,
    data: {
      ...withoutComparisons(data, new Set([removeId])),
      garments: data.garments.filter((item) => item.id !== removeId),
      outfits,
    },
  };
}
