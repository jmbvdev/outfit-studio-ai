import { kinds, normalize, type Garment } from "./garments";
import type { Outfit, OutfitCriteria, PendingGarment } from "./storage";
import { rankedSwaps, type Request } from "./outfits";
import { outfitIdeas } from "./outfitIdeas";

export type OutfitPiece = { item: Garment; owned: boolean };
type SavedPiece =
  | { item: Garment; owned: true; pendingId?: string }
  | { item: PendingGarment; owned: false };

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
  const criteria =
    request &&
    (request.rules.length ||
      request.contexts.length ||
      request.style ||
      request.gender !== undefined)
      ? {
          rules: request.rules.map(({ exclude, kind, color, details }) => ({
            exclude,
            kind,
            color,
            details: details ? [...details] : undefined,
          })),
          contexts: [...request.contexts],
          style: request.style,
          gender: request.gender,
        }
      : undefined;
  return {
    id,
    name,
    garmentIds,
    ...(pending.length ? { pending } : {}),
    ...(criteria ? { criteria } : {}),
  };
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
): SavedPiece[] {
  const linked = new Set(outfit.garmentIds);
  const owned = outfit.garmentIds.flatMap<SavedPiece>((id) => {
    const item = wardrobe.get(id);
    return item ? [{ item, owned: true }] : [];
  });
  const pending = (outfit.pending ?? []).map<SavedPiece>((suggestion) => {
    for (const garment of wardrobe.values()) {
      if (!linked.has(garment.id) && samePiece(garment, suggestion)) {
        linked.add(garment.id);
        return { item: garment, owned: true, pendingId: suggestion.id };
      }
    }
    return { item: suggestion, owned: false };
  });
  return [...owned, ...pending];
}

function savedRequest(outfit: Outfit): Request {
  return {
    rules: [],
    style: "",
    contexts: [],
    ...outfit.criteria,
    sources: {},
    unknown: [],
  };
}

export function pendingAlternatives(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  current: PendingGarment,
) {
  const request = savedRequest(outfit);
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

export function ownedAlternatives(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  id: string,
) {
  const pieces = savedPieces(outfit, wardrobe);
  const current = pieces.find((piece) => piece.owned && piece.item.id === id);
  if (!current) return [];
  const used = new Set(pieces.map(({ item }) => item.id));
  const options = [...wardrobe.values()].filter((item) => !used.has(item.id));
  return rankedSwaps(
    options,
    pieces.map(({ item }) => item),
    current.item,
    savedRequest(outfit),
    [],
  );
}

export function replaceOwnedPiece(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  id: string,
  replacementId: string,
): Outfit {
  const current = savedPieces(outfit, wardrobe).find(
    (piece) => piece.owned && piece.item.id === id,
  );
  if (
    !current?.owned ||
    !ownedAlternatives(outfit, wardrobe, id).some(
      (item) => item.id === replacementId,
    )
  )
    return outfit;
  if (current.pendingId === undefined) {
    return {
      ...outfit,
      garmentIds: outfit.garmentIds.map((garmentId) =>
        garmentId === id ? replacementId : garmentId,
      ),
    };
  }
  // An exact match can appear owned without being linked. Save the new
  // wardrobe reference and remove only the suggestion it replaces.
  const pending = outfit.pending?.filter(
    (piece) => piece.id !== current.pendingId,
  );
  return {
    ...outfit,
    garmentIds: [...outfit.garmentIds, replacementId],
    pending: pending?.length ? pending : undefined,
  };
}
