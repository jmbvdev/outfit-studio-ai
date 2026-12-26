import { silhouette, fabric } from "./silhouettes";
import { Tag } from "lucide-react";
import { useState } from "react";
import {
  colors,
  type CatalogReference,
  type Color,
  type Kind,
  type Garment,
} from "./garments";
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
function CatalogImage({
  item,
  base,
  alt = "",
  onError,
}: {
  item: Pick<
    Garment,
    "kind" | "color" | "secondaryColor" | "name" | "details" | "gender"
  >;
  base?: number;
  alt?: string;
  onError?: () => void;
}) {
  const images: Images = catalog[item.kind] ?? {};
  const exact = item.color && images[item.color];
  const id = base ?? silhouette(item);
  if (id === undefined)
    return (
      <Tag
        size={60}
        fill={item.color ? colors[item.color][0] : "#ddd"}
        strokeWidth={1}
      />
    );
  const original =
    base === undefined &&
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
        <img decoding="async" src={url} alt={alt} onError={onError} />
      </span>
    );
  return (
    <img
      src={url}
      alt={alt}
      onError={onError}
      style={{ filter: item.color ? undefined : "grayscale(1)" }}
    />
  );
}

export function ReferenceImage({
  reference,
  onError,
}: {
  reference: CatalogReference;
  onError?: () => void;
}) {
  // These assets already have a woven pattern. Avoid overlaying a
  // second grid or stripe when there is no accent color to reproduce.
  const woven =
    reference.base === 52 || reference.base === 62 || reference.base === 63;
  const pattern = woven && !reference.secondaryColor ? "" : reference.pattern;
  return (
    <CatalogImage
      base={reference.base}
      item={{ ...reference, name: "", details: pattern ?? "" }}
      alt="Imagen de referencia"
      onError={onError}
    />
  );
}

function SavedReference({
  item,
  reference,
}: {
  item: Garment;
  reference: CatalogReference;
}) {
  const [unavailable, setUnavailable] = useState(false);
  if (!unavailable)
    return (
      <ReferenceImage
        reference={reference}
        onError={() => setUnavailable(true)}
      />
    );
  if (item.photo)
    return <img loading="lazy" decoding="async" src={item.photo} alt="" />;
  return <CatalogImage item={item} />;
}

export function Photo({ item }: { item: Garment }) {
  if (item.imageReference)
    return (
      <SavedReference
        key={JSON.stringify(item.imageReference)}
        item={item}
        reference={item.imageReference}
      />
    );
  if (item.photo)
    return <img loading="lazy" decoding="async" src={item.photo} alt="" />;
  return <CatalogImage item={item} />;
}
