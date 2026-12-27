export type Translator = (text: string) => string;

export const spanish: Translator = (text) => text;
// Translate generated examples and suggestions only. Personal names are free text.
export function itemName(
  { id, name }: { id: string; name: string },
  t: Translator,
) {
  return id.startsWith("example-") || id.startsWith("idea-")
    ? name.split(" · ").map(t).join(" · ")
    : name;
}
