import { spanish, type Translator } from "../shared/i18n/translation";
import { normalize, type Garment } from "./garments";
import { details } from "./details";

const materials = new Set(details.Material.map((x) => x.split("|")[0]));
const cuts = new Set(details["Corte y largo"].map((x) => x.split("|")[0]));

// Agreement follows the noun, independently of the garment's fashion preference.
function adjective(value: string, noun: string) {
  const plural = noun.endsWith("s");
  const feminine = /as?$/.test(noun) || ["Blazer", "Bomber"].includes(noun);
  if (
    /^(blanco|negro|rojo|amarillo|morado|crudo|dorado|plateado|recto|largo|corto|acampanado|asimétrico)$/.test(
      value,
    )
  )
    return (feminine ? value.slice(0, -1) + "a" : value) + (plural ? "s" : "");
  if (plural) {
    if (value === "marrón") return "marrones";
    if (/^(azul|gris)$/.test(value)) return value + "es";
    if (/^(verde|beige|rosa)$/.test(value)) return value + "s";
  }
  return value;
}

export function suggestedName(item: Garment, t: Translator = spanish) {
  if (item.kind === "Otra") return item.name;
  const noun = item.kind.split(" ")[0];
  const attributes = item.details
    .toLowerCase()
    .split(",")
    .map((x) => x.trim());
  const material = attributes.find((value) => materials.has(value));
  const cut = attributes.find((value) => cuts.has(value));
  if (t !== spanish) {
    const kind = t(item.kind);
    const fabric = material || cut;
    const words = [
      t(item.color),
      fabric && !kind.toLowerCase().includes(t(fabric).toLowerCase())
        ? t(fabric)
        : "",
      kind === "T-shirt" ? kind : kind.toLowerCase(),
    ]
      .filter(Boolean)
      .join(" ");
    return words[0].toUpperCase() + words.slice(1);
  }
  const extra = material
    ? "de " + material
    : cut
      ? adjective(cut === "rectos" ? "recto" : cut, noun)
      : "";
  return [
    item.kind,
    adjective(item.color.toLowerCase(), noun),
    extra && !item.kind.toLowerCase().includes(extra) ? extra : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function displayName(item: Garment, t: Translator = spanish) {
  return normalize(item.name) === normalize(item.kind)
    ? suggestedName(item, t)
    : item.name;
}
