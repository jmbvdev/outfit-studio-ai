import { createContext, useContext } from "react";
import english from "./english.json";
import { details } from "./details";
import { spanish, type Translator } from "./translation";
export { spanish, itemName, type Translator } from "./translation";
export type Language = "es" | "en";

const messages = new Map(Object.entries(english));
export const translateEnglish: Translator = (text) =>
  messages.get(text) ?? text;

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

const preferenceKey = "vesti.language";
export function readLanguage(): Language {
  try {
    return localStorage.getItem(preferenceKey) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}
export function rememberLanguage(language: Language) {
  try {
    localStorage.setItem(preferenceKey, language);
  } catch {
    // The in-memory choice still works with browser storage disabled.
  }
}
export const Translation = createContext<Translator>(spanish);
export function useTranslator() {
  return useContext(Translation);
}
