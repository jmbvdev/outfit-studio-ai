import { kinds, normalize, type Garment } from "./garments";
import type { Outfit, OutfitCriteria, PendingGarment } from "./wardrobeModel";
import { accepts, rankedSwaps, type Request } from "./outfits";
import { createRanker } from "./ranking";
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
          rules: request.rules.map(
            ({ exclude, kind, color, otherKinds, otherColors, details }) => ({
              exclude,
              kind,
              color,
              otherKinds: otherKinds?.slice(),
              otherColors: otherColors?.slice(),
              details: details ? [...details] : undefined,
            }),
          ),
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

export function duplicateSavedOutfit(
  outfit: Outfit,
  outfits: readonly Outfit[],
  id: string,
  suffix = "copia",
): Outfit {
  const names = new Set(outfits.map(({ name }) => name));
  let name = `${outfit.name} (${suffix})`;
  for (let number = 2; names.has(name); number++) {
    name = `${outfit.name} (${suffix} ${number})`;
  }
  return { ...structuredClone(outfit), id, name, variantOf: outfit.id };
}

export function outfitAncestors(
  outfit: Outfit,
  byId: ReadonlyMap<string, Outfit>,
): string[] {
  const seen = new Set([outfit.id]);
  const ancestors: string[] = [];
  let parentId = outfit.variantOf;
  while (parentId) {
    const parent = byId.get(parentId);
    if (!parent) break;
    if (seen.has(parentId)) return [];
    seen.add(parentId);
    ancestors.push(parentId);
    parentId = parent.variantOf;
  }
  return ancestors;
}

export function groupSavedOutfits(outfits: Outfit[]) {
  const byId = new Map(outfits.map((outfit) => [outfit.id, outfit]));
  const originals: Outfit[] = [];
  const variantsByOriginal = new Map<string, Outfit[]>();
  for (const outfit of outfits) {
    const ancestors = outfitAncestors(outfit, byId);
    const originalId = ancestors[ancestors.length - 1];
    if (!originalId) {
      originals.push(outfit);
    } else {
      const variants = variantsByOriginal.get(originalId) ?? [];
      variants.push(outfit);
      variantsByOriginal.set(originalId, variants);
    }
  }
  return originals.map((original) => ({
    original,
    variants: variantsByOriginal.get(original.id) ?? [],
  }));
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

function storedPieceId(piece: SavedPiece) {
  return (piece.owned ? piece.pendingId : undefined) ?? piece.item.id;
}

function slotFor(outfit: Outfit, id: string) {
  const slots = outfit.pieceSlots;
  return slots && Object.hasOwn(slots, id) ? slots[id] : id;
}

function updateSlots(outfit: Outfit, id: string, replacementId?: string) {
  const slots = { ...outfit.pieceSlots };
  delete slots[id];
  if (replacementId !== undefined) {
    const slot = slotFor(outfit, id);
    if (slot !== replacementId) {
      return { ...slots, [replacementId]: slot };
    }
  }
  return Object.keys(slots).length ? slots : undefined;
}

export function compareSavedOutfits(
  original: Outfit,
  variant: Outfit,
  wardrobe: Map<string, Garment>,
  related = variant.variantOf === original.id,
) {
  const before = savedPieces(original, wardrobe);
  const after = savedPieces(variant, wardrobe);
  const beforeIds = new Set(before.map(({ item }) => item.id));
  const afterIds = new Set(after.map(({ item }) => item.id));
  const removed = before.filter(({ item }) => !afterIds.has(item.id));
  const added = after.filter(({ item }) => !beforeIds.has(item.id));
  const beforeKey = related
    ? (piece: SavedPiece) => slotFor(original, storedPieceId(piece))
    : (piece: SavedPiece) => kinds[piece.item.kind][0];
  const afterKey = related
    ? (piece: SavedPiece) => slotFor(variant, storedPieceId(piece))
    : beforeKey;
  const matchedBefore = new Set<SavedPiece>();
  const matchedAfter = new Set<SavedPiece>();
  const changed: { before: OutfitPiece; after: OutfitPiece }[] = [];

  for (const piece of removed) {
    const key = beforeKey(piece);
    const options = added.filter((candidate) => afterKey(candidate) === key);
    if (
      options.length === 1 &&
      removed.filter((candidate) => beforeKey(candidate) === key).length === 1
    ) {
      changed.push({ before: piece, after: options[0] });
      matchedBefore.add(piece);
      matchedAfter.add(options[0]);
    }
  }
  return {
    changed,
    added: added.filter((piece) => !matchedAfter.has(piece)),
    removed: removed.filter((piece) => !matchedBefore.has(piece)),
  };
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
    pieceSlots: updateSlots(outfit, id, replacement.id),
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
      pieceSlots: updateSlots(outfit, id, replacementId),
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
    pieceSlots: updateSlots(outfit, current.pendingId, replacementId),
    garmentIds: [...outfit.garmentIds, replacementId],
    pending: pending?.length ? pending : undefined,
  };
}

export function addablePieces(outfit: Outfit, wardrobe: Map<string, Garment>) {
  const request = savedRequest(outfit);
  const items = savedPieces(outfit, wardrobe).map((piece) => piece.item);
  const used = new Set(items.map((item) => item.id));
  const exclusions = request.rules.filter((rule) => rule.exclude);
  const options = [...wardrobe.values()].filter(
    (item) => !used.has(item.id) && accepts([item], exclusions),
  );
  const rank = createRanker([...items, ...options], request, []);
  return options
    .map((item) => ({ item, score: rank([...items, item]) }))
    .sort((a, b) => b.score - a.score)
    .map((option) => option.item);
}

export function addSavedPiece(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  id: string,
): Outfit {
  const item = wardrobe.get(id);
  if (
    !item ||
    savedPieces(outfit, wardrobe).some((piece) => piece.item.id === id) ||
    !accepts(
      [item],
      outfit.criteria?.rules.filter((rule) => rule.exclude) ?? [],
    )
  )
    return outfit;
  return {
    ...outfit,
    garmentIds: [...outfit.garmentIds, id],
    pieceSlots: { ...outfit.pieceSlots, [id]: crypto.randomUUID() },
  };
}

export function removeSavedPiece(
  outfit: Outfit,
  wardrobe: Map<string, Garment>,
  piece: OutfitPiece,
): Outfit {
  const before = savedPieces(outfit, wardrobe);
  const target = before.find(
    (candidate) =>
      candidate.item.id === piece.item.id && candidate.owned === piece.owned,
  );
  if (!target || before.length <= 1) return outfit;
  const pendingId = target.owned ? target.pendingId : target.item.id;
  const next = {
    ...outfit,
    pieceSlots: updateSlots(outfit, storedPieceId(target)),
  };
  if (pendingId !== undefined) {
    const pending = outfit.pending?.filter(
      (candidate) => candidate.id !== pendingId,
    );
    next.pending = pending?.length ? pending : undefined;
  } else {
    next.garmentIds = outfit.garmentIds.filter((id) => id !== target.item.id);
  }
  if (outfit.criteria) {
    const previousItems = before.map(({ item }) => item);
    const remainingItems = savedPieces(next, wardrobe).map(({ item }) => item);
    const rules = outfit.criteria.rules.filter(
      (rule) =>
        rule.exclude ||
        !accepts(previousItems, [rule]) ||
        accepts(remainingItems, [rule]),
    );
    next.criteria = { ...outfit.criteria, rules };
  }
  return next;
}
