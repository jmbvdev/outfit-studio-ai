import { normalize, type Garment } from "./garments";
import { isSampleGarment } from "./sampleWardrobe";
import { savedPieces } from "./savedOutfits";
import type { Outfit, Wardrobe } from "./storage";
import { samePhoto, selectedPhoto, type ReviewGarment } from "./photoReview";

export type DuplicateGroup = {
  reason: "photo" | "name";
  items: Garment[];
};

function nameKey(item: Garment) {
  return [
    item.kind,
    item.color,
    item.secondaryColor,
    normalize(item.name),
  ].join("|");
}

export function duplicateGroups(garments: Garment[]): DuplicateGroup[] {
  const photos = new Map<string, Map<string, Garment[]>>();
  const names = new Map<string, Garment[]>();
  const groups: DuplicateGroup[] = [];
  for (const item of garments) {
    if (isSampleGarment(item.id)) continue;
    if (item.photo) {
      const byImage = photos.get(item.kind) ?? new Map<string, Garment[]>();
      photos.set(item.kind, byImage);
      const matches = byImage.get(item.photo) ?? [];
      matches.push(item);
      byImage.set(item.photo, matches);
    }
    if (!normalize(item.name)) continue;
    const key = nameKey(item);
    const matches = names.get(key) ?? [];
    matches.push(item);
    names.set(key, matches);
  }
  for (const byImage of photos.values())
    for (const items of byImage.values())
      if (items.length > 1) groups.push({ reason: "photo", items });
  for (const items of names.values()) {
    if (items.length < 2) continue;
    const photo = items[0].photo;
    if (photo && items.every((item) => item.photo === photo)) continue;
    groups.push({ reason: "name", items });
  }
  return groups;
}

// Keep existing records editable even if they predate these checks.
export function entryIssues(drafts: ReviewGarment[], saved: Garment[]) {
  const errors = new Map<string, string>();
  if (!drafts.length) return errors;
  const names = new Set(saved.map(nameKey));
  const seen: Garment[] = [...saved];
  for (const item of drafts) {
    if (item.review?.selected === false) continue;
    const previous = saved.find((other) => other.id === item.id);
    const image = selectedPhoto(item);
    const key = nameKey(item);
    const match = samePhoto(item, seen);
    if (
      match &&
      (!previous || previous.photo !== image || previous.kind !== item.kind)
    ) {
      errors.set(
        item.id,
        "Esta imagen ya está guardada en «" +
          match.name +
          "» para la misma categoría. Usa otra imagen o desmarca la ficha.",
      );
    } else if (!previous || nameKey(previous) !== key) {
      if (!/\p{L}/u.test(item.name))
        errors.set(item.id, "Escribe un nombre con al menos una letra.");
      else if (normalize(item.name) && names.has(key))
        errors.set(
          item.id,
          "Ya hay una prenda con ese nombre, categoría y color. Añade un detalle al nombre, como la marca o el corte.",
        );
    }
    names.add(key);
    seen.push({ ...item, photo: image });
  }
  return errors;
}

export type GarmentMerge = { removeId: string; keep: Garment };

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
      garments: data.garments.filter((item) => item.id !== removeId),
      outfits,
    },
  };
}
