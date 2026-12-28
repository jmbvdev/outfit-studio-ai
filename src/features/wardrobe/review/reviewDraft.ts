import { parseGarment, type Garment } from "../../../domain/garments";

// Keep each correction attached to its source line, including repeated lines.
export function resumeReview(text: string, previous: Garment[]) {
  const pending = new Map<string, Garment[]>();
  for (const item of previous) {
    const list = pending.get(item.original) ?? [];
    list.push(item);
    pending.set(item.original, list);
  }
  const items = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => pending.get(line)?.shift() ?? parseGarment(line));
  const losesEdits = [...pending.values()].some((list) =>
    list.some((item) => changed(item, parseGarment(item.original))),
  );
  return { items, losesEdits };
}

export function changed(item: Garment, original: Garment) {
  return (Object.keys({ ...item, ...original }) as (keyof Garment)[]).some(
    (key) => key !== "id" && (item[key] ?? "") !== (original[key] ?? ""),
  );
}
