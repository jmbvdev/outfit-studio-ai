import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import { ChoiceField } from "./ChoiceField";
import { Photo } from "./Catalog";
import type { Garment } from "./garments";
import {
  compareSavedOutfits,
  outfitAncestors,
  type OutfitPiece,
} from "./savedOutfits";
import type { Outfit } from "./storage";
import s from "./Studio.module.css";

type Props = {
  outfit: Outfit;
  outfits: Outfit[];
  wardrobe: Map<string, Garment>;
  compareWith?: string;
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

export function OutfitComparison({
  outfit,
  outfits,
  wardrobe,
  compareWith,
  back,
}: Props) {
  const options = outfits.filter(({ id }) => id !== outfit.id);
  const outfitsById = new Map(outfits.map((entry) => [entry.id, entry]));
  const ancestors = outfitAncestors(outfit, outfitsById);
  const [selectedId, setSelectedId] = useState(
    () =>
      compareWith ??
      ancestors[0] ??
      options.find(({ variantOf }) => variantOf === outfit.id)?.id ??
      "",
  );
  const selected = options.find(({ id }) => id === selectedId);
  const selectedIsVariant =
    !!selected && outfitAncestors(selected, outfitsById).includes(outfit.id);
  const original = selectedIsVariant ? outfit : selected;
  const variant = selectedIsVariant ? selected : outfit;
  const related = selectedIsVariant || ancestors.includes(selectedId);
  const diff =
    original &&
    variant &&
    compareSavedOutfits(original, variant, wardrobe, related);

  return (
    <div className={s.list}>
      <button type="button" className={s.comparisonBack} onClick={back}>
        <ArrowLeft />{" "}
        {compareWith ? "Volver a Guardados" : "Volver al conjunto"}
      </button>
      <label>
        Comparar con
        {options.length > 8 ? (
          <ChoiceField
            label="Comparar con"
            placeholder="Elige otro conjunto"
            autoFocus
            clearable
            choices={options.map(({ id, name }) => ({
              value: id,
              label: name,
            }))}
            selected={selected ? [selected.id] : []}
            onChange={([id]) => setSelectedId(id ?? "")}
          />
        ) : (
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
        )}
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
