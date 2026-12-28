import { useTranslator, itemName } from "../../shared/i18n/language";
import { type OutfitPiece } from "../../domain/savedOutfits";
import { useState } from "react";
import { Check, ArrowRightLeft } from "lucide-react";
import { Photo } from "../../catalog/Catalog";
import { kinds, searchWardrobe, type Garment } from "../../domain/garments";
import s from "../../shared/ui/Studio.module.css";

export function OutfitPieces({
  pieces,
  onChangePiece,
  onRemovePiece,
}: {
  pieces: OutfitPiece[];
  onChangePiece?: (item: OutfitPiece) => void;
  onRemovePiece?: (item: OutfitPiece) => void;
}) {
  const t = useTranslator();

  const ordered = [
    ...pieces.filter((piece) => piece.owned),
    ...pieces.filter((piece) => !piece.owned),
  ];
  return (
    <ul className={s.ideaGallery}>
      {ordered.map(({ item, owned }) => (
        <li
          key={(owned ? "owned-" : "pending-") + item.id}
          className={s.ideaPiece}
          data-owned={owned}
        >
          <div className={s.ideaPicture}>
            <Photo item={item} />
          </div>
          <div className={s.ideaCaption}>
            <span>{owned ? t("En tu armario") : t("Te falta")}</span>
            <strong>{itemName(item, t)}</strong>
            {(onChangePiece || onRemovePiece) && (
              <div className={s.pieceActions}>
                {onChangePiece && (
                  <button
                    type="button"
                    className={s.trySample}
                    aria-label={t("Cambiar ") + itemName(item, t)}
                    onClick={() => onChangePiece({ item, owned })}
                  >
                    {t("Cambiar")}
                  </button>
                )}
                {onRemovePiece && (
                  <button
                    type="button"
                    className={s.trySample}
                    aria-label={
                      t("Quitar ") + itemName(item, t) + t(" del conjunto")
                    }
                    disabled={pieces.length <= 1}
                    onClick={() => onRemovePiece({ item, owned })}
                  >
                    {t("Quitar")}
                  </button>
                )}
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Composition({
  items,
  swap,
}: {
  items: Garment[];
  swap?: (item: Garment) => void;
}) {
  const t = useTranslator();

  return (
    <div
      className={s.composition}
      data-count={items.length}
      data-grid={
        new Set(items.map((item) => kinds[item.kind][0])).size !==
          items.length ||
        (items.some((item) => kinds[item.kind][0] === "dress") &&
          items.some((item) =>
            ["top", "bottom"].includes(kinds[item.kind][0]),
          )) ||
        undefined
      }
    >
      {items.map((item) => (
        <div
          key={item.id}
          data-slot={kinds[item.kind][0]}
          title={itemName(item, t)}
          role="group"
          aria-label={itemName(item, t)}
        >
          <Photo item={item} />
          {swap && (
            <button
              type="button"
              aria-label={t("Cambiar ") + itemName(item, t)}
              onClick={() => swap(item)}
            >
              <ArrowRightLeft />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
export function SwapOptions({
  options,
  apply,
  close,
  emptyMessage,
  addMode = false,
}: {
  options: Garment[];
  apply: (item: Garment) => void;
  close?: () => void;
  emptyMessage: string;
  addMode?: boolean;
}) {
  const t = useTranslator();

  const [selectedId, select] = useState(options[0]?.id);
  const [query, setQuery] = useState("");
  const filtered =
    addMode && query.trim() ? options.filter(searchWardrobe(query)) : options;
  const selected =
    filtered.find((option) => option.id === selectedId) ?? filtered[0];
  return (
    <>
      {addMode && options.length > 0 && (
        <label>
          {t("Buscar en mi armario")}
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {filtered.length ? (
        <div className={s.options}>
          {filtered.map((option, index) => (
            <button
              type="button"
              key={option.id}
              className={s.card}
              aria-pressed={option === selected}
              autoFocus={!addMode && index === 0}
              onClick={() => select(option.id)}
            >
              <div className={s.picture}>
                <Photo item={option} />
              </div>
              <span>{itemName(option, t)}</span>
              {option === selected && <Check />}
            </button>
          ))}
        </div>
      ) : (
        <p>
          {options.length
            ? t("No hay prendas que coincidan con la búsqueda.")
            : emptyMessage}
        </p>
      )}
      {(selected || close) && (
        <div className={s.footer}>
          {close && (
            <button type="button" onClick={close}>
              {t("Volver al conjunto")}
            </button>
          )}
          {selected && (
            <button
              type="button"
              className={s.primary}
              onClick={() => apply(selected)}
            >
              {addMode ? t("Añadir") : t("Usar")}{" "}
              {itemName(selected, t).toLowerCase()}
            </button>
          )}
        </div>
      )}
    </>
  );
}
