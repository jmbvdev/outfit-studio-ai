import { normalize, type Garment } from "./garments";

function description(item: Garment) {
  const name = normalize(item.name);
  const details = [
    item.color,
    item.secondaryColor,
    item.details.split(",")[0].trim(),
    item.style,
    item.size && "Talla " + item.size,
  ];
  return details
    .filter((value) => value && !name.includes(normalize(value)))
    .slice(0, 2)
    .join(" · ");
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

export function wardrobeDisplay(garments: Garment[]) {
  const names = new Map<string, number>();
  const references = new Map<string, number>();
  const counts = new Map<string, number>();
  const rows = garments.map((item) => {
    const name = normalize(item.name);
    const reference = referenceKey(item);
    const detail = description(item);
    const key = name + "|" + normalize(detail);
    names.set(name, (names.get(name) ?? 0) + 1);
    if (reference)
      references.set(reference, (references.get(reference) ?? 0) + 1);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return { item, name, reference, detail, key };
  });
  const labels = new Map<string, string>();
  const shared = new Set<string>();
  const positions = new Map<string, number>();
  // The closet prepends new items. Count from the oldest so adding or
  // filtering items doesn't change the numbers on existing cards.
  for (const { item, name, reference, detail, key } of rows.reverse()) {
    if (reference && item.photo && (references.get(reference) ?? 0) > 1)
      shared.add(item.id);
    if (names.get(name) === 1) continue;
    const position = (positions.get(key) ?? 0) + 1;
    positions.set(key, position);
    const number = counts.get(key) === 1 ? "" : "N.º " + position;
    labels.set(item.id, [detail, number].filter(Boolean).join(" · "));
  }
  return { labels, shared };
}
