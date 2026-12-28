import { useTranslator, itemName } from "../../shared/i18n/language";
import {
  addablePieces,
  addSavedPiece,
  duplicateSavedOutfit,
  groupSavedOutfits,
  removeSavedPiece,
  ownedAlternatives,
  pendingAlternatives,
  replaceOwnedPiece,
  replacePendingPiece,
  savedPieces,
  type OutfitPiece,
} from "../../domain/savedOutfits";
import { useRef, useState } from "react";
import { Trash2, Check, Plus } from "lucide-react";
import { Photo } from "../../catalog/Catalog";
import { type Garment } from "../../domain/garments";
import { Modal } from "../../shared/ui/Modal";
import { OutfitComparison } from "./OutfitComparison";
import s from "../../shared/ui/Studio.module.css";
import { Composition, OutfitPieces, SwapOptions } from "./OutfitPresentation";
import type { WardrobeScreenProps } from "../../domain/wardrobeModel";
import type { Outfit } from "../../domain/wardrobeModel";

function SavedOutfitCard({
  variantCount = 0,
  justSaved,
  outfit,
  wardrobe,
  open,
  remove,
  comparison,
}: {
  variantCount?: number;
  justSaved?: boolean;
  outfit: Outfit;
  wardrobe: Map<string, Garment>;
  open: () => void;
  remove: () => void;
  comparison?: { originalName: string; open: () => void };
}) {
  const t = useTranslator();

  const pieces = savedPieces(outfit, wardrobe);
  const missing = pieces.filter((piece) => !piece.owned).length;
  return (
    <article className={comparison ? s.savedVariant : undefined}>
      <button type="button" className={s.card} onClick={open}>
        {justSaved && <Check className={s.saveMark} aria-hidden="true" />}
        {comparison ? (
          <div className={s.thumbs}>
            {pieces.slice(0, 3).map(({ item, owned }) => (
              <Photo
                key={(owned ? "owned-" : "pending-") + item.id}
                item={item}
              />
            ))}
          </div>
        ) : (
          <div className={s.savedLook} aria-hidden="true">
            <Composition
              items={pieces.slice(0, 5).map((piece) => piece.item)}
            />
          </div>
        )}
        <span>
          {outfit.name}
          <small className={s.savedCounts}>
            {missing ? (
              <>
                {pieces.length - missing} {t("en tu armario ·")} {missing}{" "}
                {t(missing === 1 ? "pendiente" : "pendientes")}
              </>
            ) : (
              <>
                {pieces.length}
                {t(pieces.length === 1 ? " prenda" : " prendas")}
              </>
            )}
            {variantCount > 0 && (
              <>
                {" "}
                · {variantCount}
                {t(variantCount === 1 ? " variante" : " variantes")}
              </>
            )}
          </small>
        </span>
      </button>
      {comparison && (
        <button
          type="button"
          className={s.trySample}
          aria-label={
            t("Comparar ") + outfit.name + t(" con ") + comparison.originalName
          }
          onClick={comparison.open}
        >
          {t("Comparar")}
        </button>
      )}
      <button
        type="button"
        className={s.savedDelete}
        aria-label={t("Eliminar ") + outfit.name}
        onClick={remove}
      >
        <Trash2 />
      </button>
    </article>
  );
}

export function Saved({
  onRemove,
  data,
  update,
  navigate,
  recentId,
}: WardrobeScreenProps & {
  navigate: (page: string) => void;
  recentId?: string;
  onRemove: WardrobeScreenProps["update"];
}) {
  const t = useTranslator();

  const [selection, setSelection] = useState<{
    id: string;
    startEditing?: boolean;
    compareWith?: string;
  }>();
  const open = data.outfits.find((outfit) => outfit.id === selection?.id);
  const byId = new Map(data.garments.map((item) => [item.id, item]));
  const groups = groupSavedOutfits(data.outfits);
  async function duplicate(outfit: Outfit) {
    const copy = duplicateSavedOutfit(
      outfit,
      data.outfits,
      crypto.randomUUID(),
      t("copia"),
    );
    if (await update({ ...data, outfits: [copy, ...data.outfits] })) {
      setSelection({ id: copy.id, startEditing: true });
    }
  }

  function remove(outfit: Outfit) {
    const hasVariants = data.outfits.some(
      ({ variantOf }) => variantOf === outfit.id,
    );
    if (
      window.confirm(
        t("¿Eliminar el conjunto «") +
          outfit.name +
          t("»? Conservarás las prendas.") +
          (hasVariants ? t(" Sus variantes seguirán en Guardados.") : ""),
      )
    )
      void onRemove({
        ...data,
        outfits: data.outfits.filter((entry) => entry.id !== outfit.id),
      });
  }
  return (
    <section className={s.saved}>
      <div className={s.heading}>
        <h1 id="saved-title" tabIndex={-1}>
          {t("Guardados")}
        </h1>
        {!!data.outfits.length && (
          <button onClick={() => navigate("Crear")}>
            <Plus />
            {t("Crear conjunto")}
          </button>
        )}
      </div>
      {!data.outfits.length ? (
        <div className={s.empty}>
          <p>{t("Aún no hay conjuntos guardados.")}</p>
          <button className={s.trySample} onClick={() => navigate("Crear")}>
            {t("Crear mi primer conjunto")}
          </button>
        </div>
      ) : (
        <div className={s.gallery}>
          {groups.map(({ original, variants }) => (
            <div className={s.savedGroup} key={original.id}>
              <SavedOutfitCard
                outfit={original}
                variantCount={variants.length}
                justSaved={original.id === recentId}
                wardrobe={byId}
                open={() => setSelection({ id: original.id })}
                remove={() => remove(original)}
              />
              {variants.length > 0 && (
                <div className={s.savedVariants}>
                  <h2>{t("Variantes")}</h2>
                  <ul aria-label={t("Variantes de ") + original.name}>
                    {variants.map((variant) => (
                      <li key={variant.id}>
                        <SavedOutfitCard
                          outfit={variant}
                          wardrobe={byId}
                          open={() => setSelection({ id: variant.id })}
                          remove={() => remove(variant)}
                          comparison={{
                            originalName: original.name,
                            open: () =>
                              setSelection({
                                id: variant.id,
                                compareWith: original.id,
                              }),
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {open && (
        <SavedOutfitDetail
          key={open.id}
          outfit={open}
          outfits={data.outfits}
          wardrobe={byId}
          startEditing={selection?.startEditing}
          compareWith={selection?.compareWith}
          close={() => setSelection(undefined)}
          duplicate={() => duplicate(open)}
          save={(next) =>
            update({
              ...data,
              outfits: data.outfits.map((item) =>
                item.id === next.id ? next : item,
              ),
            })
          }
        />
      )}
    </section>
  );
}

function SavedOutfitDetail({
  outfit,
  outfits,
  wardrobe,
  startEditing,
  compareWith,
  close,
  duplicate,
  save,
}: {
  outfit: Outfit;
  outfits: Outfit[];
  wardrobe: Map<string, Garment>;
  startEditing?: boolean;
  compareWith?: string;
  close: () => void;
  duplicate: () => Promise<void>;
  save: (next: Outfit) => Promise<boolean>;
}) {
  const t = useTranslator();

  const [draft, setDraft] = useState(() => (startEditing ? outfit : undefined));
  const [comparing, setComparing] = useState(!!compareWith);
  const [picker, setPicker] = useState<
    { type: "add" } | { type: "swap"; piece: OutfitPiece }
  >();
  const [operation, setOperation] = useState<"save" | "duplicate">();
  const [message, setMessage] = useState(
    startEditing ? t("Copia guardada. Puedes editarla aquí.") : "",
  );
  const saving = operation !== undefined;
  const editButton = useRef<HTMLButtonElement>(null);
  const compareButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const displayed = draft ?? outfit;
  const pieces = savedPieces(displayed, wardrobe);
  const target =
    draft && picker?.type === "swap"
      ? pieces.find(
          (piece) =>
            piece.item.id === picker.piece.item.id &&
            piece.owned === picker.piece.owned,
        )
      : undefined;
  const changed =
    !!draft &&
    (draft.name.trim() !== outfit.name ||
      draft.garmentIds !== outfit.garmentIds ||
      draft.pending !== outfit.pending);

  function backToEditor(preferSave = false) {
    setPicker(undefined);
    requestAnimationFrame(() => {
      if (preferSave && saveButton.current && !saveButton.current.disabled)
        saveButton.current.focus();
      else addButton.current?.focus();
    });
  }
  function finishEditing() {
    setPicker(undefined);
    setDraft(undefined);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function submit() {
    if (!draft || saving || !draft.name.trim() || !changed) return;
    setOperation("save");
    try {
      if (await save({ ...draft, name: draft.name.trim() })) {
        setMessage(t("Cambios guardados."));
        finishEditing();
      }
    } finally {
      setOperation(undefined);
    }
  }

  async function createCopy() {
    if (saving) return;
    setOperation("duplicate");
    try {
      await duplicate();
    } finally {
      setOperation(undefined);
    }
  }

  function exit() {
    if (saving) return;
    if (compareWith) {
      close();
      return;
    }
    if (comparing) {
      setComparing(false);
      requestAnimationFrame(() => compareButton.current?.focus());
      return;
    }
    if (picker) {
      backToEditor();
      return;
    }
    if (draft) {
      finishEditing();
      return;
    }
    close();
  }

  return (
    <Modal
      title={
        comparing
          ? t("Comparar conjuntos")
          : picker?.type === "add"
            ? t("Añadir prenda al conjunto")
            : target
              ? target.owned
                ? t("Cambiar prenda del armario")
                : t("Cambiar prenda pendiente")
              : draft
                ? t("Editar conjunto")
                : outfit.name
      }
      close={exit}
    >
      {comparing ? (
        <OutfitComparison
          outfit={outfit}
          outfits={outfits}
          wardrobe={wardrobe}
          compareWith={compareWith}
          back={exit}
        />
      ) : draft && picker?.type === "add" ? (
        <div className={s.list}>
          <SwapOptions
            addMode
            key="add-piece"
            options={addablePieces(draft, wardrobe)}
            emptyMessage={t(
              "No hay más prendas de tu armario que cumplan los filtros del conjunto.",
            )}
            close={() => backToEditor()}
            apply={(item) => {
              setDraft(addSavedPiece(draft, wardrobe, item.id));
              backToEditor(true);
            }}
          />
        </div>
      ) : target && draft ? (
        <div className={s.list}>
          <p>
            {t("Reemplaza «")}
            {itemName(target.item, t)}
            {t("» por")}{" "}
            {target.owned
              ? t("otra prenda de tu armario")
              : t("otra sugerencia para el conjunto")}
            .
          </p>
          <SwapOptions
            key={target.item.id}
            options={
              target.owned
                ? ownedAlternatives(draft, wardrobe, target.item.id)
                : pendingAlternatives(draft, wardrobe, target.item)
            }
            emptyMessage={
              target.owned
                ? t(
                    "No hay otra prenda de este tipo en tu armario que cumpla los filtros.",
                  )
                : t(
                    "El catálogo no tiene otra sugerencia que encaje con el conjunto y sus filtros.",
                  )
            }
            close={() => backToEditor()}
            apply={(replacement) => {
              setDraft(
                target.owned
                  ? replaceOwnedPiece(
                      draft,
                      wardrobe,
                      target.item.id,
                      replacement.id,
                    )
                  : replacePendingPiece(draft, target.item.id, replacement),
              );
              backToEditor(true);
            }}
          />
        </div>
      ) : draft ? (
        <form
          className={s.list}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {message && <p role="status">{message}</p>}
          <label>
            {t("Nombre del conjunto")}
            <input
              autoFocus
              required
              value={draft.name}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </label>
          <OutfitPieces
            pieces={pieces}
            onChangePiece={
              saving ? undefined : (piece) => setPicker({ type: "swap", piece })
            }
            onRemovePiece={
              saving
                ? undefined
                : (piece) => {
                    setDraft(removeSavedPiece(draft, wardrobe, piece));
                    requestAnimationFrame(() => saveButton.current?.focus());
                  }
            }
          />
          {(draft.criteria?.rules.length ?? 0) <
            (outfit.criteria?.rules.length ?? 0) && (
            <p role="status">
              {t("Se actualizarán los filtros de las prendas quitadas.")}
            </p>
          )}
          {pieces.length === 1 && (
            <p>{t("Deja al menos una prenda en el conjunto.")}</p>
          )}
          <button
            type="button"
            className={s.trySample}
            ref={addButton}
            disabled={saving}
            onClick={() => setPicker({ type: "add" })}
          >
            <Plus /> {t("Añadir prenda")}
          </button>
          <div className={s.footer}>
            <button type="button" disabled={saving} onClick={finishEditing}>
              {t("Cancelar")}
            </button>
            <button
              className={s.primary}
              ref={saveButton}
              disabled={saving || !changed || !draft.name.trim()}
            >
              {saving && <span className={s.spinner} aria-hidden="true" />}
              {saving ? t("Guardando…") : t("Guardar cambios")}
            </button>
          </div>
        </form>
      ) : (
        <div className={s.list + " " + s.savedDetail}>
          {message && <p role="status">{message}</p>}
          <OutfitPieces pieces={pieces} />
          <div className={s.savedActions}>
            <button
              type="button"
              className={s.primary}
              ref={editButton}
              disabled={saving}
              onClick={() => {
                setMessage("");
                setDraft(outfit);
              }}
            >
              {t("Editar conjunto")}
            </button>
            <button
              type="button"
              className={s.trySample}
              disabled={saving}
              onClick={() => void createCopy()}
            >
              {operation === "duplicate" && (
                <span className={s.spinner} aria-hidden="true" />
              )}
              {operation === "duplicate"
                ? t("Duplicando…")
                : t("Duplicar conjunto")}
            </button>
            {outfits.length > 1 && (
              <button
                type="button"
                className={s.trySample}
                ref={compareButton}
                disabled={saving}
                onClick={() => setComparing(true)}
              >
                {t("Comparar conjuntos")}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
