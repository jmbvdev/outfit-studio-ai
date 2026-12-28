import { details } from "../../../domain/details";
import { spanish, translateEnglish, type Translator } from "../../../shared/i18n/language";

// Only known, comma-separated tags have a stored representation. Leave notes
// and spacing alone while editing, including an unfinished last tag.
const tags = [
  ...Object.values(details)
    .flat()
    .map((entry) => entry.split("|")[0]),
  "textura lisa",
  "textura rugosa",
  "rayas verticales",
];
const englishTags = new Map(tags.map((tag) => [tag, translateEnglish(tag)]));
const storedTags = new Map(
  [...englishTags].map(([key, value]) => [value, key]),
);

export function detailText(
  value: string,
  t: Translator,
  direction: "display" | "store",
) {
  if (t === spanish) return value;
  const dictionary = direction === "display" ? englishTags : storedTags;
  return value.replace(/[^,]+/g, (part) => {
    const tag = part.trim();
    const replacement = dictionary.get(tag);
    return replacement ? part.replace(tag, replacement) : part;
  });
}
