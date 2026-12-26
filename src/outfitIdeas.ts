import { parseGarment, type Garment } from "./garments";
import type { Rule } from "./outfits";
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
  for (const { kind, color, details, exclude } of rules) {
    if (exclude || details?.length) continue;
    if (kind && kind !== "Otra") {
      const covered = examples.some(
        (item) =>
          matchesKind(item.kind, kind) && (!color || matchesColor(item, color)),
      );
      if (!covered) {
        const name = color ? kind + " · " + color : kind;
        const id = "idea-kind-" + name;
        tailored.set(id, {
          id,
          name,
          original: name,
          kind,
          color: color ?? "",
          details: "",
        });
      }
    } else if (
      color &&
      !kind &&
      !examples.some((item) => matchesColor(item, color))
    ) {
      // Supply a few simple ways to use an explicitly requested shade.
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
  return [...examples, ...tailored.values()];
}
