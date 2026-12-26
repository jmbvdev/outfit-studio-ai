import { genders } from "./preferences";
import { styleCues, seasons } from "./garments";
import { kinds, colors, type Garment } from "./garments";
import type { Wardrobe, Outfit } from "./storage";

export function serialize(data: Wardrobe) {
  return JSON.stringify(
    { version: 1, garments: data.garments, outfits: data.outfits },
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
    value.garmentIds.length >= 2 &&
    value.garmentIds.length <= 5 &&
    value.garmentIds.every(filled) &&
    new Set(value.garmentIds).size === value.garmentIds.length
  );
}
export function parseBackup(text: string): Wardrobe {
  const value: unknown = JSON.parse(text);
  if (
    !record(value) ||
    value.version !== 1 ||
    !Array.isArray(value.garments) ||
    !value.garments.every(garment) ||
    !Array.isArray(value.outfits) ||
    !value.outfits.every(outfit)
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
