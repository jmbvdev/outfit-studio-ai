import { silhouette, fabric } from "./silhouettes";
import { Tag } from "lucide-react";
import { colors, type Color, type Kind, type Garment } from "./garments";
import s from "./Studio.module.css";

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
export function Photo({ item }: { item: Garment }) {
  if (item.photo)
    return <img loading="lazy" decoding="async" src={item.photo} alt="" />;
  const images: Images = catalog[item.kind] ?? {};
  const exact = item.color && images[item.color];
  const id = silhouette(item);
  if (id === undefined)
    return (
      <Tag
        size={60}
        fill={item.color ? colors[item.color][0] : "#ddd"}
        strokeWidth={1}
      />
    );
  const original =
    exact &&
    !item.gender &&
    !item.secondaryColor &&
    !/rayas|cuadros|lunares|baggy|skinny|oversize|slim fit|wide leg|acampanado/.test(
      item.details,
    );
  const url = "/catalog/" + (original ? exact : "base-" + id) + ".webp";
  if (!original && item.color)
    return (
      <span
        className={s.tint}
        style={{
          background: fabric(item),
          maskImage: "url(" + url + ")",
        }}
      >
        <img decoding="async" src={url} alt="" />
      </span>
    );
  return (
    <img
      src={url}
      alt=""
      style={{ filter: item.color ? undefined : "grayscale(1)" }}
    />
  );
}
