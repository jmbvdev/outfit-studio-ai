import { colorNames, colors } from "./colors";
import { kinds, kindNames, slots } from "./vocabulary";
import { details } from "./details";
import { situationNames, situations } from "./situations";

export const categories = kindNames.map((value) => ({
  value,
  label: value,
  group: slots[kinds[value][0]],
  aliases: kinds[value][1],
}));
export const outfitCategories = categories.filter(
  ({ value }) => value !== "Otra",
);
export const palette = colorNames.map((value) => ({
  value,
  label: value,
  group: colors[value][1],
  swatch: colors[value][0],
  aliases: colors[value][2],
}));
export const attributes = Object.entries(details).flatMap(([group, entries]) =>
  entries.map((aliases) => {
    const value = aliases.split("|")[0];
    return { value, label: value, group, aliases };
  }),
);
export const occasions = situationNames.map((value) => ({
  value,
  label: value,
  aliases: situations[value],
}));
