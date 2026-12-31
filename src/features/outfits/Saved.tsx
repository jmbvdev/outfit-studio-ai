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
import { ActionDialog } from "../../shared/ui/ActionDialog";
import { OutfitComparison } from "./OutfitComparison";
import s from "../../shared/ui/Studio.module.css";
import { Composition, OutfitPieces, SwapOptions } from "./OutfitPresentation";
import { UpgradeEntry } from "../upgrades/UpgradeEntry";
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
    copySaved?: boolean;
    compareWith?: string;
  }>();
  const open = data.outfits.find((outfit) => outfit.id === selection?.id);
  const byId = new Map(data.garments.map((item) => [item.id, item]));
  const groups = groupSavedOutfits(data.outfits);
  async function saveCopy(copy: Outfit) {
    const saved = await update({ ...data, outfits: [copy, ...data.outfits] });
    if (saved) setSelection({ id: copy.id, copySaved: true });
    return saved;
  }

  const [removing, setRemoving] = useState<Outfit>();
  const [deleting, setDeleting] = useState(false);
  async function confirmRemoval() {
    if (!removing || deleting) return;
    setDeleting(true);
    try {
      const saved = await onRemove({
        ...data,
        outfits: data.outfits.filter((entry) => entry.id !== removing.id),
      });
      if (saved) {
        setRemoving(undefined);
        requestAnimationFrame(() => {
          if (document.activeElement === document.body)
            (
              document.getElementById("undo-notice") ??
              document.getElementById("saved-title")
            )?.focus();
        });
      }
    } finally {
      setDeleting(false);
    }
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
                remove={() => setRemoving(original)}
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
                          remove={() => setRemoving(variant)}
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
      {removing && (
        <ActionDialog
          title={t("Eliminar conjunto")}
          close={() => setRemoving(undefined)}
          action={{
            label: t(deleting ? "Eliminando…" : "Eliminar"),
            run: confirmRemoval,
            busy: deleting,
          }}
        >
          {t("¿Eliminar el conjunto «")}
          {removing.name}
          {t("»? Conservarás las prendas.")}
          {data.outfits.some((entry) => entry.variantOf === removing.id) &&
            t(" Sus variantes seguirán en Guardados.")}
        </ActionDialog>
      )}
      {open && (
        <SavedOutfitDetail
          key={open.id}
          outfit={open}
          outfits={data.outfits}
          wardrobe={byId}
          copySaved={selection?.copySaved}
          compareWith={selection?.compareWith}
          close={() => setSelection(undefined)}
          saveCopy={saveCopy}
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
  copySaved,
  compareWith,
  close,
  saveCopy,
  save,
}: {
  outfit: Outfit;
  outfits: Outfit[];
  wardrobe: Map<string, Garment>;
  copySaved?: boolean;
  compareWith?: string;
  close: () => void;
  saveCopy: (copy: Outfit) => Promise<boolean>;
  save: (next: Outfit) => Promise<boolean>;
}) {
  const t = useTranslator();

  const [draft, setDraft] = useState<Outfit>();
  const [comparing, setComparing] = useState(!!compareWith);
  const [picker, setPicker] = useState<
    { type: "add" } | { type: "swap"; piece: OutfitPiece }
  >();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(copySaved ? t("Copia guardada.") : "");
  const duplicating = !!draft && draft.id !== outfit.id;
  const editButton = useRef<HTMLButtonElement>(null);
  const duplicateButton = useRef<HTMLButtonElement>(null);
  const copyName = useRef<HTMLInputElement>(null);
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
    (duplicating ||
      draft.name.trim() !== outfit.name ||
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
    const trigger = duplicating ? duplicateButton : editButton;
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function submit() {
    if (!draft || saving || !draft.name.trim() || !changed) return;
    setSaving(true);
    try {
      const next = { ...draft, name: draft.name.trim() };
      if (duplicating) {
        await saveCopy(next);
      } else if (await save(next)) {
        setMessage(t("Cambios guardados."));
        finishEditing();
      }
    } finally {
      setSaving(false);
    }
  }

  function createCopy() {
    setMessage("");
    setDraft(
      duplicateSavedOutfit(outfit, outfits, crypto.randomUUID(), t("copia")),
    );
    requestAnimationFrame(() => {
      copyName.current?.focus();
      copyName.current?.select();
    });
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
                ? t(duplicating ? "Duplicar conjunto" : "Editar conjunto")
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
          {duplicating && (
            <p>
              {t(
                "Edita esta copia antes de guardarla. El conjunto original se conserva.",
              )}
            </p>
          )}
          <label>
            {t(duplicating ? "Nombre de la copia" : "Nombre del conjunto")}
            <input
              autoFocus
              ref={copyName}
              required
              disabled={saving}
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
              {saving
                ? t("Guardando…")
                : t(duplicating ? "Guardar copia" : "Guardar cambios")}
            </button>
          </div>
        </form>
      ) : (
        <div className={s.list + " " + s.savedDetail}>
          {message && <p role="status">{message}</p>}
          <OutfitPieces pieces={pieces} />
          {(import.meta.env.VITE_OUTFIT_UPGRADES === "true" ||
            import.meta.env.VITE_LOCAL_CATALOGS === "true") &&
            outfit.garmentIds.every((id) => wardrobe.has(id)) &&
            pieces.every((piece) => piece.owned) && (
              <UpgradeEntry
                items={pieces.map((piece) => piece.item)}
                wardrobe={[...wardrobe.values()]}
                criteria={outfit.criteria}
              />
            )}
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
              ref={duplicateButton}
              disabled={saving}
              onClick={createCopy}
            >
              {t("Duplicar conjunto")}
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
