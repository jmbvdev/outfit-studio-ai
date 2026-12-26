import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import { Photo } from "./Catalog";
import type { Garment } from "./garments";
import { compareSavedOutfits, type OutfitPiece } from "./savedOutfits";
import type { Outfit } from "./storage";
import s from "./Studio.module.css";

type Props = {
  outfit: Outfit;
  outfits: Outfit[];
  wardrobe: Map<string, Garment>;
  back: () => void;
};

function ComparisonPiece({
  piece,
  label,
}: {
  piece: OutfitPiece;
  label?: string;
}) {
  return (
    <div className={s.ideaPiece} data-owned={piece.owned}>
      <div className={s.ideaPicture}>
        <Photo item={piece.item} />
      </div>
      <div className={s.ideaCaption}>
        {label && <span>{label}</span>}
        <strong>{piece.item.name}</strong>
        <span>{piece.owned ? "En tu armario" : "Te falta"}</span>
      </div>
    </div>
  );
}

function ComparisonGroup({
  title,
  pieces,
}: {
  title: string;
  pieces: OutfitPiece[];
}) {
  if (!pieces.length) return null;
  return (
    <section className={s.comparisonGroup}>
      <h3>{title}</h3>
      <ul className={s.ideaGallery}>
        {pieces.map((piece) => (
          <li key={piece.item.id}>
            <ComparisonPiece piece={piece} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OutfitComparison({ outfit, outfits, wardrobe, back }: Props) {
  const options = outfits.filter(({ id }) => id !== outfit.id);
  const [selectedId, setSelectedId] = useState(
    () =>
      options.find(({ id }) => id === outfit.variantOf)?.id ??
      options.find(({ variantOf }) => variantOf === outfit.id)?.id ??
      "",
  );
  const selected = options.find(({ id }) => id === selectedId);
  const selectedIsVariant = selected?.variantOf === outfit.id;
  const original = selectedIsVariant ? outfit : selected;
  const variant = selectedIsVariant ? selected : outfit;
  const related = !!original && variant?.variantOf === original.id;
  const diff =
    original && variant && compareSavedOutfits(original, variant, wardrobe);

  return (
    <div className={s.list}>
      <button type="button" className={s.comparisonBack} onClick={back}>
        <ArrowLeft /> Volver al conjunto
      </button>
      <label>
        Comparar con
        <select
          autoFocus
          value={selected?.id ?? ""}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          <option value="">Elige otro conjunto</option>
          {options.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {original && variant && diff && (
        <>
          <dl className={s.comparisonNames}>
            <div>
              <dt>{related ? "Original" : "Referencia"}</dt>
              <dd>{original.name}</dd>
            </div>
            <div>
              <dt>{related ? "Variante" : "Conjunto actual"}</dt>
              <dd>{variant.name}</dd>
            </div>
          </dl>
          {!!diff.changed.length && (
            <section className={s.comparisonGroup}>
              <h3>Prendas cambiadas</h3>
              {!related && (
                <p>
                  En una comparación manual, se emparejan las prendas si hay una
                  sola diferencia por conjunto en esa categoría.
                </p>
              )}
              <ul className={s.comparisonPairs}>
                {diff.changed.map(({ before, after }) => (
                  <li key={before.item.id}>
                    <ComparisonPiece piece={before} label="Antes" />
                    <ArrowRight aria-hidden="true" />
                    <ComparisonPiece piece={after} label="Después" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ComparisonGroup title="Prendas añadidas" pieces={diff.added} />
          <ComparisonGroup title="Prendas quitadas" pieces={diff.removed} />
          {!diff.changed.length &&
            !diff.added.length &&
            !diff.removed.length && (
              <p role="status">Los dos conjuntos tienen las mismas prendas.</p>
            )}
        </>
      )}
    </div>
  );
}
