export const genders = ["Masculina", "Femenina", "Unisex"] as const;
export type Gender = (typeof genders)[number];
export function genderOf(words: string) {
  const matches = genders.filter((_, i) =>
    [
      /\b(men|mens|man|male|masculine|masculin[oa]s?|hombre|caballero)\b/,
      /\b(women|womens|woman|female|feminine|femenin[oa]s?|mujer|senora)\b/,
      /\bunisex\b/,
    ][i].test(words),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
const key = "vesti.collections";
export function normalizePreferences(values: readonly unknown[]): Gender[] {
  const selected = genders.filter((g) => values.includes(g));
  return selected.length === genders.length ? [] : selected;
}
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
