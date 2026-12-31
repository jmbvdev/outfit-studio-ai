import { kinds, type Garment, type Slot } from "../../domain/garments";
import { outfitIdeas } from "../../domain/outfitIdeas";
import type { Request } from "../../domain/outfits";
import type { Gender } from "../../domain/preferences";
import { createRanker } from "../../domain/ranking";
import { contextScore, type Situation } from "../../domain/situations";

const slot = (item: Garment) => kinds[item.kind][0];
const catalog = outfitIdeas([]);
const groups = ["top", "bottom", "shoes", "outer", "dress", "extra"] as const;
export type Group = (typeof groups)[number];

export function compatibleGroups(anchor: Garment) {
  const base = slot(anchor);
  return groups.filter((group) => {
    if (group === base) return false;
    if (base === "dress") return group !== "top" && group !== "bottom";
    if (base === "top" || base === "bottom") return group !== "dress";
    return true;
  });
}

export function catalogMatches(
  wardrobe: Garment[],
  anchorId: string,
  group: Group,
  contexts: Situation[],
  preferences: Gender[],
) {
  const anchor = wardrobe.find((item) => item.id === anchorId);
  if (!anchor || !compatibleGroups(anchor).includes(group)) return;
  const request: Request = {
    rules: [],
    style: "",
    contexts,
    sources: {},
    unknown: [],
  };
  const rank = createRanker([...wardrobe, ...catalog], request, preferences);
  const owned = [anchor];
  const bestOwned = (target: Slot) =>
    wardrobe
      .filter((item) => slot(item) === target)
      .sort((a, b) => rank([...owned, b]) - rank([...owned, a]))[0];
  const dress = group === "dress" || slot(anchor) === "dress";
  const basics: Slot[] = dress ? ["shoes"] : ["top", "bottom", "shoes"];
  for (const target of basics) {
    if (target === group || target === slot(anchor)) continue;
    const piece = bestOwned(target);
    if (piece) owned.push(piece);
  }
  const reuse = bestOwned(group);
  const ideas = catalog
    .filter(
      (item) =>
        slot(item) === group &&
        !wardrobe.some(
          (other) => other.kind === item.kind && other.color === item.color,
        ),
    )
    .filter(
      (item) =>
        !contexts.includes("Calor") || contextScore(item, ["Calor"]) >= 0,
    )
    .sort((a, b) => rank([...owned, b]) - rank([...owned, a]))
    .slice(0, 3);
  return { owned, ideas, reuse, request };
}
