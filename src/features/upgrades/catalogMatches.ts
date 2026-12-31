import { kinds, type Garment, type Slot } from "../../domain/garments";
import { outfitIdeas } from "../../domain/outfitIdeas";
import { accepts, type Request } from "../../domain/outfits";
import type { OutfitPiece } from "../../domain/savedOutfits";
import type { Gender } from "../../domain/preferences";
import { createRanker } from "../../domain/ranking";
import { contextScore, type Situation } from "../../domain/situations";

const slot = (item: Garment) => kinds[item.kind][0];
const catalog = outfitIdeas([]);
const groups = ["top", "bottom", "shoes", "outer", "dress", "extra"] as const;
export type Group = (typeof groups)[number];
export type OutfitSource = { pieces: OutfitPiece[]; request: Request };

export function compatibleGroups(anchor: Garment, source?: OutfitSource) {
  const base = slot(anchor);
  const present = source?.pieces.map(({ item }) => slot(item)) ?? [base];
  return groups.filter((group) => {
    if (group === base) return false;
    if (group === "dress")
      return !present.includes("top") && !present.includes("bottom");
    if (group === "top" || group === "bottom")
      return !present.includes("dress");
    return true;
  });
}

export function catalogMatches(
  wardrobe: Garment[],
  anchorId: string,
  group: Group,
  contexts: Situation[],
  preferences: Gender[],
  source?: OutfitSource,
) {
  const anchor = wardrobe.find((item) => item.id === anchorId);
  if (!anchor || !compatibleGroups(anchor, source).includes(group)) return;
  if (
    source &&
    !source.pieces.some((piece) => piece.owned && piece.item.id === anchorId)
  )
    return;
  const request: Request = {
    rules: [],
    style: "",
    sources: {},
    unknown: [],
    ...source?.request,
    contexts,
  };
  const retained = source?.pieces.filter(({ item }) => slot(item) !== group);
  const owned = retained
    ? retained.flatMap(({ owned, item }) => {
        if (!owned) return [];
        return wardrobe.find((current) => current.id === item.id) ?? [];
      })
    : [anchor];
  const pending =
    retained?.filter((piece) => !piece.owned).map((piece) => piece.item) ?? [];
  const rank = createRanker(
    [...wardrobe, ...catalog, ...pending],
    request,
    preferences,
  );
  const bestOwned = (target: Slot) =>
    wardrobe
      .filter(
        (item) =>
          slot(item) === target &&
          (!source || accepts([...owned, ...pending, item], request.rules)),
      )
      .sort((a, b) => rank([...owned, b]) - rank([...owned, a]))[0];
  const dress = group === "dress" || slot(anchor) === "dress";
  const basics: Slot[] = dress ? ["shoes"] : ["top", "bottom", "shoes"];
  for (const target of source ? [] : basics) {
    if (target === group || target === slot(anchor)) continue;
    const piece = bestOwned(target);
    if (piece) owned.push(piece);
  }
  const fixed = [...owned, ...pending];
  const fits = (item: Garment) => accepts([...fixed, item], request.rules);
  const reuse =
    source?.pieces.find((piece) => piece.owned && slot(piece.item) === group)
      ?.item ?? bestOwned(group);
  const ideas = catalog
    .filter(
      (item) =>
        slot(item) === group &&
        fits(item) &&
        !wardrobe.some(
          (other) => other.kind === item.kind && other.color === item.color,
        ),
    )
    .filter(
      (item) =>
        !contexts.includes("Calor") || contextScore(item, ["Calor"]) >= 0,
    )
    .sort((a, b) => rank([...fixed, b]) - rank([...fixed, a]))
    .slice(0, 3);
  return { owned, pending, ideas, reuse, request };
}
