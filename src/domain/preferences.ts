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
export function normalizePreferences(values: readonly unknown[]): Gender[] {
  const selected = genders.filter((g) => values.includes(g));
  return selected.length === genders.length ? [] : selected;
}
