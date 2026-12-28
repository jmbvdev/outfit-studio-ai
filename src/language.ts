import { createContext, useContext } from "react";
import english from "./english.json";
import { spanish, type Translator } from "./translation";
export { spanish, itemName, type Translator } from "./translation";
export type Language = "es" | "en";

const messages = new Map(Object.entries(english));
export const translateEnglish: Translator = (text) =>
  messages.get(text) ?? text;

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
