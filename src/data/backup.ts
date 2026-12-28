import { validAlternatives } from "../domain/filters";
import { genders } from "../domain/preferences";
import catalogIndex from "../catalog/catalogIndex.json";
import { situationNames } from "../domain/situations";
import { styleCues, seasons } from "../domain/garments";
import { kinds, colors, referencePatterns, type Garment } from "../domain/garments";
import type { Wardrobe, Outfit, PendingGarment } from "../domain/wardrobeModel";

function needsVersion2(outfit: Outfit) {
  return (
    outfit.pending !== undefined ||
    outfit.criteria !== undefined ||
    outfit.variantOf !== undefined ||
    outfit.pieceSlots !== undefined ||
    outfit.garmentIds.length < 2 ||
    outfit.garmentIds.length > 5
  );
}

export function downloadBackup(data: Wardrobe) {
  const file = new Blob([serialize(data)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "vesti-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function serialize(data: Wardrobe) {
  return JSON.stringify(
    {
      version: data.outfits.some(needsVersion2) ? 2 : 1,
      garments: data.garments,
      outfits: data.outfits,
      distinct: data.distinct,
    },
    null,
    2,
  );
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function filled(value: unknown): value is string {
  return typeof value === "string" && !!value.trim();
}
function validReference(reference: unknown) {
  return (
    reference === undefined ||
    (record(reference) &&
      typeof reference.kind === "string" &&
      Object.hasOwn(kinds, reference.kind) &&
      reference.kind !== "Otra" &&
      reference.kind !== "Complemento" &&
      (reference.approximate === undefined || reference.approximate === true) &&
      (reference.texture === undefined ||
        (typeof reference.texture === "string" &&
          reference.texture.length <= 24576 &&
          /^data:image\/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABA[A-Za-z0-9+/]+={0,2}$/.test(
            reference.texture,
          ))) &&
      typeof reference.color === "string" &&
      Object.hasOwn(colors, reference.color) &&
      (reference.base === undefined ||
        (typeof reference.base === "number" &&
          Number.isInteger(reference.base) &&
          reference.base >= 0 &&
          reference.base < catalogIndex.length)) &&
      (reference.pattern === undefined ||
        referencePatterns.some((pattern) => pattern === reference.pattern)) &&
      (reference.secondaryColor === undefined ||
        (typeof reference.secondaryColor === "string" &&
          reference.secondaryColor !== reference.color &&
          Object.hasOwn(colors, reference.secondaryColor))))
  );
}
function garment(value: unknown): value is Garment {
  return (
    record(value) &&
    (value.photo === undefined ||
      (typeof value.photo === "string" &&
        value.photo.length < 6000000 &&
        /^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/.test(
          value.photo,
        ))) &&
    validReference(value.imageReference) &&
    (value.size === undefined ||
      (typeof value.size === "string" && value.size.length <= 40)) &&
    (value.composition === undefined ||
      (typeof value.composition === "string" &&
        value.composition.length <= 160)) &&
    filled(value.id) &&
    filled(value.original) &&
    filled(value.name) &&
    (value.gender === undefined || genders.some((g) => g === value.gender)) &&
    (value.style === undefined ||
      (typeof value.style === "string" &&
        Object.hasOwn(styleCues, value.style))) &&
    (value.season === undefined ||
      seasons.some((season) => season === value.season)) &&
    typeof value.details === "string" &&
    filled(value.kind) &&
    Object.hasOwn(kinds, value.kind) &&
    typeof value.color === "string" &&
    (value.color === "" || Object.hasOwn(colors, value.color)) &&
    (value.secondaryColor === undefined ||
      (value.color !== "" &&
        typeof value.secondaryColor === "string" &&
        value.secondaryColor !== value.color &&
        Object.hasOwn(colors, value.secondaryColor)))
  );
}
function outfit(value: unknown): value is Outfit {
  return (
    record(value) &&
    filled(value.id) &&
    filled(value.name) &&
    Array.isArray(value.garmentIds) &&
    value.garmentIds.every(filled) &&
    new Set(value.garmentIds).size === value.garmentIds.length &&
    pendingValid(value.pending, value.garmentIds) &&
    (value.criteria === undefined || savedCriteria(value.criteria)) &&
    (value.variantOf === undefined ||
      (filled(value.variantOf) && value.variantOf !== value.id)) &&
    slotsValid(value.pieceSlots, [
      ...value.garmentIds,
      ...(value.pending ?? []).map(({ id }) => id),
    ])
  );
}
function pendingValid(
  pending: unknown,
  garmentIds: string[],
): pending is PendingGarment[] | undefined {
  if (pending === undefined) return garmentIds.length > 0;
  if (!Array.isArray(pending) || !pending.length) return false;
  const ids = new Set(garmentIds);
  for (const item of pending) {
    if (!garment(item) || item.photo !== undefined || ids.has(item.id))
      return false;
    ids.add(item.id);
  }
  return true;
}
function slotsValid(slots: unknown, ids: string[]) {
  if (slots === undefined) return true;
  if (!record(slots)) return false;
  const pieceIds = new Set(ids);
  const entries = Object.entries(slots);
  return (
    entries.every(([id, slot]) => pieceIds.has(id) && filled(slot)) &&
    new Set(ids.map((id) => (Object.hasOwn(slots, id) ? slots[id] : id)))
      .size === ids.length
  );
}
function savedCriteria(value: unknown) {
  return (
    record(value) &&
    typeof value.style === "string" &&
    (value.style === "" || Object.hasOwn(styleCues, value.style)) &&
    (value.gender === undefined ||
      value.gender === "" ||
      genders.some((gender) => gender === value.gender)) &&
    Array.isArray(value.contexts) &&
    value.contexts.every((context) =>
      situationNames.some((name) => name === context),
    ) &&
    Array.isArray(value.rules) &&
    value.rules.every(
      (rule) =>
        record(rule) &&
        typeof rule.exclude === "boolean" &&
        validAlternatives(rule) &&
        (rule.kind === undefined ||
          (filled(rule.kind) && Object.hasOwn(kinds, rule.kind))) &&
        (rule.color === undefined ||
          (filled(rule.color) && Object.hasOwn(colors, rule.color))) &&
        (rule.details === undefined ||
          (Array.isArray(rule.details) && rule.details.every(filled))) &&
        (rule.kind ||
          rule.color ||
          (Array.isArray(rule.details) && rule.details.length)),
    )
  );
}
export function parseBackup(text: string): Wardrobe {
  const value: unknown = JSON.parse(text);
  if (
    !record(value) ||
    (value.version !== 1 && value.version !== 2) ||
    !Array.isArray(value.garments) ||
    !value.garments.every(garment) ||
    !Array.isArray(value.outfits) ||
    !value.outfits.every(outfit) ||
    (value.version === 1 && value.outfits.some(needsVersion2))
  )
    throw new Error("Invalid backup format");

  const { garments, outfits } = value;
  const garmentIds = new Set(garments.map((item) => item.id));
  const outfitIds = new Set(outfits.map((item) => item.id));
  if (
    garmentIds.size !== garments.length ||
    outfitIds.size !== outfits.length ||
    outfits.some((item) => item.garmentIds.some((id) => !garmentIds.has(id)))
  )
    throw new Error("Invalid references");
  const distinct = value.distinct;
  if (distinct === undefined) return { garments, outfits };
  if (
    !Array.isArray(distinct) ||
    !distinct.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair[0] !== pair[1] &&
        pair.every((id) => typeof id === "string" && garmentIds.has(id)),
    )
  )
    throw new Error("Invalid garment comparison");
  return { garments, outfits, distinct };
}
