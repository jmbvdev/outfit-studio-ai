import { Tag } from "lucide-react";
import { colors, type Color, type Kind, type Garment } from "./garments";
import s from "./Studio.module.css";

type Images = Partial<Record<Color, string>>;
const catalog: Record<Kind, Images> = {
  Camisa: { Blanco: "shirt", Azul: "blue-shirt" },
  Camiseta: { Blanco: "white-tee", Negro: "tee" },
  Blusa: { Blanco: "blouse" },
  Polo: { Azul: "polo" },
  Jersey: { Gris: "sweater" },
  Sudadera: { Verde: "hoodie" },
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
  Zapatos: { Negro: "pumps" },
  Chaqueta: { Camel: "blazer", Negro: "black-blazer" },
  Abrigo: { Azul: "coat" },
  Bolso: { Negro: "bag" },
  Complemento: { Beige: "scarf" },
  Otra: {},
};
export function Photo({ item }: { item: Garment }) {
  const images = catalog[item.kind];
  const exact = item.color && images[item.color];
  const image = exact || Object.values(images)[0];
  if (
    !image ||
    (item.kind === "Complemento" && !/bufanda/i.test(item.original))
  )
    return (
      <Tag
        size={60}
        fill={item.color ? colors[item.color][0] : "#ddd"}
        strokeWidth={1}
      />
    );
  const url = "/catalog/" + image + ".webp";
  if (!exact && item.color)
    return (
      <span
        className={s.tint}
        style={{
          backgroundColor: colors[item.color][0],
          maskImage: "url(" + url + ")",
        }}
      >
        <img src={url} alt="" />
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
