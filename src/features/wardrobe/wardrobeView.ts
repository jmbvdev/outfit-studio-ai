import { matchesChoices } from "../../domain/filters";
import { displayName } from "../../domain/garmentName";
import {
  kinds,
  searchWardrobe,
  type Color,
  type Garment,
  type Kind,
} from "../../domain/garments";
import { itemName, spanish, type Translator } from "../../shared/i18n/translation";

export const groups = [
  ["Todo", ""],
  ["Tops", "top"],
  ["Pantalones y faldas", "bottom"],
  ["Calzado", "shoes"],
  ["Abrigos", "outer"],
  ["Vestidos y monos", "dress"],
  ["Accesorios", "extra"],
] as const;
export type Group = (typeof groups)[number][1];
export type Filters = { categories: Kind[]; shades: Color[]; gender: string };
export const emptyFilters: Filters = { categories: [], shades: [], gender: "" };

export function searchGroup(garments: Garment[], group: Group, query: string) {
  const matches = searchWardrobe(query);
  return garments.filter(
    (item) => (!group || group === kinds[item.kind][0]) && matches(item),
  );
}

export function filterGarments(
  garments: Garment[],
  { categories, shades, gender }: Filters,
) {
  return garments.filter(
    (item) =>
      (!gender || (item.gender ?? "unknown") === gender) &&
      matchesChoices(item, categories, shades),
  );
}

export const orders = {
  recent: "Recientes",
  oldest: "Antiguas",
  name: "Nombre",
  color: "Color",
};
export type Order = keyof typeof orders;

// The wardrobe stores new batches first. Never reorder the saved records.
export function orderGarments(
  garments: Garment[],
  order: Order,
  t: Translator,
  demo: boolean,
) {
  if (order === "recent") return garments;
  if (order === "oldest") return [...garments].reverse();
  const collator = new Intl.Collator(t === spanish ? "es" : "en", {
    sensitivity: "base",
    numeric: true,
  });
  return garments
    .map((item) => ({
      item,
      label:
        order === "color"
          ? t(item.color)
          : demo
            ? itemName(item, t)
            : displayName(item, t),
    }))
    .sort(
      (a, b) =>
        Number(!a.label) - Number(!b.label) ||
        collator.compare(a.label, b.label),
    )
    .map((entry) => entry.item);
}
