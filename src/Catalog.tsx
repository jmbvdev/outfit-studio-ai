import { silhouette, fabric } from "./silhouettes";
import { Tag } from "lucide-react";
import { useState } from "react";
import {
  colors,
  kinds,
  type CatalogReference,
  type Color,
  type Kind,
  type Garment,
  type Slot,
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
  texture,
  alt = "",
  onError,
}: {
  item: Pick<
    Garment,
    "kind" | "color" | "secondaryColor" | "name" | "details" | "gender"
  >;
  base?: number;
  texture?: string;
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
          background: texture
            ? `url("${texture}") center / 19% auto repeat, ${fabric(item)}`
            : fabric(item),
          backgroundBlendMode:
            texture && item.details ? "soft-light" : undefined,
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

// A bundled outline remains available even if a catalog asset cannot load.
const outlines: Record<Slot, string> = {
  top: "M36 9Q50 25 64 9L80 16L96 42L78 51L72 40V91H28V40L22 51L4 42L20 16Z",
  outer:
    "M35 6L20 13L4 81L16 84L27 40L23 94H48L49 32ZM65 6L80 13L96 81L84 84L73 40L77 94H52L51 32Z",
  bottom: "M27 5H73L80 95H57L50 40L43 95H20Z",
  dress: "M37 5Q50 28 63 5L74 10L63 41L86 92Q50 99 14 92L37 41L26 10Z",
  shoes: "M9 34Q22 46 36 34L47 24L72 48L90 54Q98 58 96 73H5Z",
  extra:
    "M14 34H31Q31 5 50 5Q69 5 69 34H86L92 91H8ZM38 34H62Q62 12 50 12Q38 12 38 34Z",
  unknown: "M12 12H54L96 54L54 96L12 54Z",
};

export function ReferenceImage({
  reference,
  showNotice = false,
}: {
  reference: CatalogReference;
  showNotice?: boolean;
}) {
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) {
    const path = outlines[kinds[reference.kind][0]];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="${path}"/></svg>`;
    const fill = fabric({ ...reference, details: reference.pattern ?? "" });
    return (
      <>
        <span
          role="img"
          aria-label={`Silueta aproximada · ${reference.kind}`}
          className={s.tint}
          style={{
            maskImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
            background: reference.texture
              ? `url("${reference.texture}") center / 19% auto repeat, ${fill}`
              : fill,
            boxShadow: "inset 0 0 100px #1113",
          }}
        />
        {showNotice && (
          <p role="status">Silueta aproximada · La imagen no ha cargado</p>
        )}
      </>
    );
  }
  // These assets already have a woven pattern. Avoid overlaying a
  // second grid or stripe when there is no accent color to reproduce.
  const woven =
    reference.base === 52 || reference.base === 62 || reference.base === 63;
  const pattern = woven && !reference.secondaryColor ? "" : reference.pattern;
  return (
    <CatalogImage
      base={reference.base}
      texture={reference.texture}
      item={{ ...reference, name: "", details: pattern ?? "" }}
      alt="Imagen de referencia"
      onError={() => setUnavailable(true)}
    />
  );
}

export function Photo({ item }: { item: Garment }) {
  if (item.imageReference)
    return (
      <ReferenceImage
        key={item.imageReference.base ?? item.imageReference.kind}
        reference={item.imageReference}
      />
    );
  if (item.photo)
    return <img loading="lazy" decoding="async" src={item.photo} alt="" />;
  return <CatalogImage item={item} />;
}
