import { colors, matchesColor, type Color } from "./colors";
import { kinds, matchesKind, type Kind } from "./vocabulary";
import { hasDetail, type Garment } from "./garments";
import type { Rule } from "./outfits";

export function ruleKinds(rule: Rule) {
  return rule.kind ? [rule.kind, ...(rule.otherKinds ?? [])] : [];
}

export function ruleColors(rule: Rule) {
  return rule.color ? [rule.color, ...(rule.otherColors ?? [])] : [];
}

export function matchesChoices(
  item: Garment,
  categories: Kind[],
  shades: Color[],
) {
  return (
    (!categories.length ||
      categories.some((kind) => matchesKind(item.kind, kind))) &&
    (!shades.length || shades.some((color) => matchesColor(item, color)))
  );
}

export function matches(item: Garment, rule: Rule) {
  return (
    matchesChoices(item, ruleKinds(rule), ruleColors(rule)) &&
    (!rule.details || rule.details.every((detail) => hasDetail(item, detail)))
  );
}

function validOptions(first: unknown, rest: unknown, vocabulary: object) {
  return (
    rest === undefined ||
    (typeof first === "string" &&
      Array.isArray(rest) &&
      rest.length < Object.keys(vocabulary).length &&
      new Set([first, ...rest]).size === rest.length + 1 &&
      rest.every(
        (value) =>
          typeof value === "string" && Object.hasOwn(vocabulary, value),
      ))
  );
}

export function validAlternatives(rule: {
  kind?: unknown;
  color?: unknown;
  otherKinds?: unknown;
  otherColors?: unknown;
}) {
  return (
    validOptions(rule.kind, rule.otherKinds, kinds) &&
    validOptions(rule.color, rule.otherColors, colors)
  );
}
