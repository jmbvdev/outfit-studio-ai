import { parseGarment, type Garment } from "./garments";
import type { Rule } from "./outfits";
import { matches, ruleColors, ruleKinds } from "./filters";
import { matchesKind } from "./vocabulary";
import { matchesColor } from "./colors";

const examples = [
  "Camiseta blanca de algodón",
  "Camiseta negra lisa",
  "Camisa blanca de algodón",
  "Camisa celeste de lino",
  "Camisa negra de lino",
  "Blusa marfil",
  "Jersey gris de lana",
  "Jersey beige de punto",
  "Polo blanco",
  "Sudadera gris",
  "Vaqueros azules",
  "Vaqueros negros",
  "Chinos beige",
  "Pantalón de vestir gris",
  "Pantalón de vestir negro",
  "Cargo verde oliva",
  "Falda midi negra",
  "Shorts beige de lino",
  "Zapatillas blancas",
  "Zapatillas negras",
  "Mocasines negros",
  "Mocasines marrones",
  "Botines marrones",
  "Botas negras",
  "Sandalias negras",
  "Alpargatas beige",
  "Vestido midi beige",
  "Vestido midi negro",
  "Vestido camisero blanco de lino",
  "Vestido de fiesta burdeos",
  "Blazer negro",
  "Abrigo camel",
  "Chubasquero negro",
  "Bolso negro",
].map((name, index) => ({ ...parseGarment(name), id: "idea-" + index }));

export function outfitIdeas(rules: Rule[]): Garment[] {
  const tailored = new Map<string, Garment>();
  const exclusions = rules.filter((rule) => rule.exclude);
  for (const rule of rules) {
    const { details, exclude } = rule;
    if (exclude || details?.length) continue;
    const categories = ruleKinds(rule);
    const shades = ruleColors(rule);
    if (categories.length) {
      for (const kind of categories) {
        if (kind === "Otra") continue;
        // A single eligible shade per kind keeps long selections manageable.
        for (const color of shades.length ? shades : ([""] as const)) {
          const name = color ? kind + " · " + color : kind;
          const item = {
            id: "idea-kind-" + name,
            name,
            original: name,
            kind,
            color,
            details: "",
          };
          if (exclusions.some((exclusion) => matches(item, exclusion)))
            continue;
          if (
            !examples.some(
              (example) =>
                matchesKind(example.kind, kind) &&
                (!color || matchesColor(example, color)),
            )
          )
            tailored.set(item.id, item);
          break;
        }
      }
    } else {
      for (const color of shades) {
        if (examples.some((item) => matchesColor(item, color))) continue;
        for (const kind of ["Camiseta", "Chino", "Zapatillas"] as const) {
          const name = kind + " · " + color;
          const id = "idea-kind-" + name;
          tailored.set(id, {
            id,
            name,
            original: name,
            kind,
            color,
            details: "",
          });
        }
      }
    }
  }
  return [...examples, ...tailored.values()];
}
