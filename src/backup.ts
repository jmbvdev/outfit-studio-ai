import { genders } from "./preferences";
import { situationNames } from "./situations";
import { styleCues, seasons } from "./garments";
import { kinds, colors, type Garment } from "./garments";
import type { Wardrobe, Outfit } from "./storage";

export function serialize(data: Wardrobe) {
  return JSON.stringify(
    {
      version: data.outfits.some(
        (outfit) => outfit.pending?.length || outfit.criteria,
      )
        ? 2
        : 1,
      garments: data.garments,
      outfits: data.outfits,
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
function garment(value: unknown): value is Garment {
  return (
    record(value) &&
    (value.photo === undefined ||
      (typeof value.photo === "string" &&
        value.photo.length < 6000000 &&
        /^data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/.test(
          value.photo,
        ))) &&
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
    value.garmentIds.length >= 1 &&
    value.garmentIds.length <= 5 &&
    value.garmentIds.every(filled) &&
    new Set(value.garmentIds).size === value.garmentIds.length &&
    pendingValid(value.pending, value.garmentIds) &&
    (value.criteria === undefined || savedCriteria(value.criteria))
  );
}
function pendingValid(pending: unknown, garmentIds: string[]) {
  if (pending === undefined) return garmentIds.length >= 2;
  if (
    !Array.isArray(pending) ||
    !pending.length ||
    pending.length + garmentIds.length < 2 ||
    pending.length + garmentIds.length > 5
  )
    return false;
  const ids = new Set(garmentIds);
  for (const item of pending) {
    if (!garment(item) || item.photo !== undefined || ids.has(item.id))
      return false;
    ids.add(item.id);
  }
  return true;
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
    (value.version === 1 &&
      value.outfits.some(
        (item: Outfit) =>
          item.pending !== undefined || item.criteria !== undefined,
      ))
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
  return { garments, outfits };
}
