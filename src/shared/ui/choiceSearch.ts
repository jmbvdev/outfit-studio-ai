import { spanish, type Translator } from "../i18n/translation";
import { normalize } from "../text/normalize";

export type Choice<T extends string = string> = {
  value: T;
  label: string;
  group?: string;
  swatch?: string;
  aliases?: string;
};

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
