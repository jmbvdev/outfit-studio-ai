import type { Color, Kind, Garment } from "../domain/garments";
import { silhouette, fabric } from "../domain/silhouettes";

type Images = Partial<Record<Color, string>>;
const catalog: Partial<Record<Kind, Images>> = {
  Camisa: { Blanco: "shirt", Azul: "blue-shirt" },
  Camiseta: { Blanco: "white-tee", Negro: "tee" },
  Blusa: { Blanco: "blouse" },
  Polo: { Azul: "polo" },
  Jersey: { Gris: "sweater" },

  Vaquero: { Azul: "jeans" },
  Pantalón: { Burdeos: "burgundy", Beige: "chinos", Negro: "trousers" },
  Shorts: { Beige: "shorts" },
  Falda: { Marrón: "skirt" },
  Vestido: { Negro: "dress" },
  Mono: { Verde: "jumpsuit" },
  Zapatillas: { Blanco: "sneakers", Negro: "trainers" },
  Mocasines: { Negro: "loafers" },
  Botas: { Marrón: "boots" },
  Sandalias: { Negro: "sandals" },

  Chaqueta: { Camel: "blazer", Negro: "black-blazer" },
  Abrigo: { Azul: "coat" },
  Bolso: { Negro: "bag" },

  Blazer: { Camel: "blazer", Negro: "black-blazer" },
  Chino: { Beige: "chinos" },
  Bufanda: { Beige: "scarf" },
  Tacones: { Negro: "pumps" },
  Botines: { Marrón: "boots" },

  "Sudadera con capucha": { Verde: "hoodie" },
  "Pantalón de vestir": { Negro: "trousers", Burdeos: "burgundy" },
  "Zapatillas de running": { Negro: "trainers" },
};
export type CatalogItem = Pick<
  Garment,
  "kind" | "color" | "secondaryColor" | "name" | "details" | "gender"
>;
export function catalogAsset(item: CatalogItem, base?: number) {
  const images: Images = catalog[item.kind] ?? {};
  const exact = item.color && images[item.color];
  const id = base ?? silhouette(item);
  if (id === undefined) return;
  const original =
    base === undefined &&
    exact &&
    !item.gender &&
    !item.secondaryColor &&
    !/rayas|cuadros|lunares|baggy|skinny|oversize|slim fit|wide leg|acampanado/.test(
      item.details,
    );
  const url = "/catalog/" + (original ? exact : "base-" + id) + ".webp";
  return { url, original };
}
export function catalogKey(item: CatalogItem) {
  const asset = catalogAsset(item);
  if (!asset) return;
  return asset.original || !item.color
    ? asset.url
    : asset.url + "|" + fabric(item);
}
