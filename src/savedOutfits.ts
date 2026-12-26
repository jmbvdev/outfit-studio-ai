import { kinds, normalize, type Garment } from "./garments";
import type { Outfit, OutfitCriteria, PendingGarment } from "./storage";
import { rankedSwaps, type Request } from "./outfits";
import { outfitIdeas } from "./outfitIdeas";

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
  request?: OutfitCriteria,
): Outfit {
  const garmentIds = pieces
    .filter((piece) => piece.owned)
    .map(({ item }) => item.id);
  const pending = pieces
    .filter((piece) => !piece.owned)
    .map(({ item }) => pendingSnapshot(item));
  if (!pending.length) return { id, name, garmentIds };
  const criteria = request && {
    rules: request.rules.map(({ exclude, kind, color, details }) => ({
      exclude,
      kind,
      color,
      details: details ? [...details] : undefined,
    })),
    contexts: [...request.contexts],
    style: request.style,
    gender: request.gender,
  };
  return { id, name, garmentIds, pending, ...(criteria ? { criteria } : {}) };
}

function samePiece(garment: Garment, suggestion: Garment) {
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

export function pendingAlternatives(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  current: PendingGarment,
) {
  const request: Request = {
    rules: [],
    style: "",
    contexts: [],
    ...outfit.criteria,
    sources: {},
    unknown: [],
  };
  const pieces = savedPieces(outfit, wardrobe);
  if (!pieces.some((piece) => piece.item === current && !piece.owned))
    return [];
  const items = pieces.map(({ item }) => item);
  const owned = [...wardrobe.values()];
  const candidates = outfitIdeas(request.rules).filter(
    (candidate) =>
      !wardrobe.has(candidate.id) &&
      !items.some(
        (item) => item.id === candidate.id || samePiece(item, candidate),
      ) &&
      !owned.some((item) => samePiece(item, candidate)),
  );
  return rankedSwaps(candidates, items, current, request, []);
}

export function replacePendingPiece(
  outfit: Outfit,
  id: string,
  replacement: Garment,
): Outfit {
  const current = outfit.pending?.find((piece) => piece.id === id);
  if (
    !current ||
    kinds[current.kind][0] !== kinds[replacement.kind][0] ||
    outfit.garmentIds.includes(replacement.id) ||
    outfit.pending?.some(
      (piece) => piece.id === replacement.id || samePiece(piece, replacement),
    )
  )
    return outfit;
  return {
    ...outfit,
    pending: outfit.pending?.map((piece) =>
      piece === current ? pendingSnapshot(replacement) : piece,
    ),
  };
}
