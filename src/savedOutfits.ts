import { normalize, type Garment } from "./garments";
import type { Outfit, PendingGarment } from "./storage";

export type OutfitPiece = { item: Garment; owned: boolean };

function pendingSnapshot({
  id,
  name,
  original,
  kind,
  color,
  secondaryColor,
  details,
  gender,
  style,
  season,
}: Garment): PendingGarment {
  return {
    id,
    name,
    original,
    kind,
    color,
    secondaryColor,
    details,
    gender,
    style,
    season,
  };
}

export function makeSavedOutfit(
  id: string,
  name: string,
  pieces: OutfitPiece[],
): Outfit {
  const garmentIds = pieces
    .filter((piece) => piece.owned)
    .map(({ item }) => item.id);
  const pending = pieces
    .filter((piece) => !piece.owned)
    .map(({ item }) => pendingSnapshot(item));
  return { id, name, garmentIds, ...(pending.length ? { pending } : {}) };
}

function samePiece(garment: Garment, suggestion: PendingGarment) {
  return (
    garment.kind === suggestion.kind &&
    garment.color === suggestion.color &&
    garment.secondaryColor === suggestion.secondaryColor &&
    normalize(garment.name) === normalize(suggestion.name) &&
    normalize(garment.details) === normalize(suggestion.details)
  );
}

export function savedPieces(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
): OutfitPiece[] {
  const linked = new Set(outfit.garmentIds);
  const owned = outfit.garmentIds.flatMap((id) => {
    const item = wardrobe.get(id);
    return item ? [{ item, owned: true }] : [];
  });
  const pending = (outfit.pending ?? []).map((suggestion) => {
    for (const garment of wardrobe.values()) {
      if (!linked.has(garment.id) && samePiece(garment, suggestion)) {
        linked.add(garment.id);
        return { item: garment, owned: true };
      }
    }
    return { item: suggestion, owned: false };
  });
  return [...owned, ...pending];
}
