import { spanish, type Translator } from "./translation";
import { colorNames, colors } from "./colors";
import { kinds, kindNames, slots } from "./vocabulary";
import { normalize } from "./garments";
import { details } from "./details";
import { situationNames, situations } from "./situations";

export type Choice<T extends string = string> = {
  value: T;
  label: string;
  group?: string;
  swatch?: string;
  aliases?: string;
};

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

export function findChoices<T extends string>(
  choices: Choice<T>[],
  query: string,
  applied: readonly T[] = [],
  translate: Translator = spanish,
) {
  const search = normalize(query);
  if (!search) {
    if (!applied.length) return choices;
    const remaining = new Map(choices.map((choice) => [choice.value, choice]));
    const first: Choice<T>[] = [];
    for (const value of applied) {
      const choice = remaining.get(value);
      if (!choice) continue;
      first.push({ ...choice, group: "Selección inicial" });
      remaining.delete(value);
    }
    return [
      ...first,
      ...Array.from(remaining.values(), (choice) =>
        choice.group ? choice : { ...choice, group: "Más opciones" },
      ),
    ];
  }
  const terms = search.split(" ");
  const found = choices.filter(({ label, group, aliases, value }) => {
    const text = normalize(
      [
        label,
        group,
        aliases,
        label === value ? translate(label) : "",
        group && translate(group),
      ].join(" "),
    );
    return terms.every((term) => text.includes(term));
  });
  const exact = found.findIndex(
    (choice) =>
      normalize(choice.label) === search ||
      (choice.label === choice.value &&
        normalize(translate(choice.label)) === search),
  );
  if (exact > 0) found.unshift(...found.splice(exact, 1));
  return found;
}
