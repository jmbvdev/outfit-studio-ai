import { normalizePreferences, type Gender } from "../domain/preferences";

const key = "vesti.collections";
export function readPreferences(): Gender[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(saved)) return normalizePreferences(saved);
  } catch {
    return [];
  }
  return [];
}
export function storePreferences(values: Gender[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
    return true;
  } catch {
    return false;
  }
}
