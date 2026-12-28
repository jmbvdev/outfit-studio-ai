import { spanish, type Translator } from "../../shared/i18n/translation";
import { normalize, tokenize, type Garment, type Color } from "../../domain/garments";
import { catalogKey } from "../../catalog/catalogAsset";
import { displayName } from "../../domain/garmentName";

function description(item: Garment, t: Translator) {
  const name = normalize(displayName(item));
  const named = new Set(tokenize(name).map((t) => t.color));
  const swatch = item.color && !named.has(item.color) ? item.color : undefined;
  const details = [
    swatch,
    !named.has(item.secondaryColor) && item.secondaryColor,
    item.details.split(",")[0].trim(),
    item.style,
    item.size && t("Talla ") + item.size,
  ];
  return {
    swatch,
    detail: details
      .filter((value) => value && !name.includes(normalize(value)))
      .slice(0, 2)
      .map((value) => (typeof value === "string" ? t(value) : value))
      .join(" · "),
  };
}

function referenceKey(item: Garment) {
  const ref = item.imageReference;
  if (!ref) return;
  return [
    ref.base ?? ref.kind,
    ref.color,
    ref.secondaryColor,
    ref.pattern,
  ].join("|");
}

export function wardrobeDisplay(garments: Garment[], t: Translator = spanish) {
  const names = new Map<string, number>();
  const references = new Map<string, number>();
  const counts = new Map<string, number>();
  const rows = garments.map((item) => {
    const name = normalize(displayName(item));
    const reference = referenceKey(item);
    const { detail, swatch } = description(item, t);
    const key = name + "|" + normalize(detail);
    names.set(name, (names.get(name) ?? 0) + 1);
    if (reference)
      references.set(reference, (references.get(reference) ?? 0) + 1);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return { item, name, reference, detail, key, swatch };
  });
  const swatches = new Map<string, Color>();
  const labels = new Map<string, string>();
  const shared = new Set<string>();
  const positions = new Map<string, number>();
  // The closet prepends new items. Count from the oldest so adding or
  // filtering items doesn't change the numbers on existing cards.
  for (const { item, name, reference, detail, key, swatch } of rows.reverse()) {
    if (reference && item.photo && (references.get(reference) ?? 0) > 1)
      shared.add(item.id);
    if (swatch) swatches.set(item.id, swatch);
    if (names.get(name) === 1) {
      if (swatch) labels.set(item.id, t(swatch));
      continue;
    }
    const position = (positions.get(key) ?? 0) + 1;
    positions.set(key, position);
    const number = counts.get(key) === 1 ? "" : t("N.º ") + position;
    labels.set(item.id, [detail, number].filter(Boolean).join(" · "));
  }
  return { labels, shared, swatches };
}

// Keep every record accessible while showing each stored photo only once.
export function photoStacks(garments: Garment[]) {
  const rows: Garment[][] = [];
  const photos = new Map<string, Garment[]>();
  for (const item of garments) {
    const key = item.photo ?? catalogKey(item);
    const row = key && photos.get(key);
    if (row) row.push(item);
    else {
      const next = [item];
      rows.push(next);
      if (key) photos.set(key, next);
    }
  }
  return rows;
}
