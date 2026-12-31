import {
  useTranslator,
  spanish,
  translateEnglish,
  Translation,
  rememberLanguage,
  type Language,
} from "../shared/i18n/language";
import { normalizePreferences, type Gender } from "../domain/preferences";
import { readPreferences, storePreferences } from "../data/preferenceStorage";
import {
  deletion,
  recover,
  type Deletion,
} from "../features/wardrobe/review/deletion";
import { useCallback, useEffect, useState } from "react";
import {
  Shirt,
  Sparkle,
  Bookmark,
  Plus,
  Search,
  Globe,
  Store,
  X,
} from "lucide-react";
import { ShopPanel } from "../features/upgrades/ShopPanel";
import type { OutfitSource } from "../features/upgrades/catalogMatches";
import { Planner } from "../features/outfits/Planner";
import { Saved } from "../features/outfits/Saved";
import { changeLearning, load, save, RevisionConflict } from "../data/storage";
import { resumePage } from "./updates";
import { learn, type Feedback } from "../domain/learning";
import { LearningSettings } from "../features/outfits/LearningSettings";
import { Closet } from "../features/wardrobe/Closet";
import type { GarmentMerge, Wardrobe } from "../domain/wardrobeModel";
import { Backup } from "../features/backup/BackupDialog";
import { About } from "./About";
import { ActionDialog } from "../shared/ui/ActionDialog";
import {
  sampleActive,
  readDraft,
  writeDraft,
  newDraft,
  type Draft,
} from "../features/outfits/draft";
import { sampleGarments } from "../domain/sampleWardrobe";
import { useMobileLayout } from "../shared/ui/useMobileLayout";
import { Welcome } from "./Welcome";
import s from "../shared/ui/Studio.module.css";

const screens = [
  ["Armario", Shirt],
  ["Crear", Sparkle],
  ["Guardados", Bookmark],
] as const;
function shopRoute() {
  if (window.location.hash === "#combinar") return "match";
  if (window.location.hash === "#tiendas") return "shops";
  return null;
}
// Keep keyboard focus in the navigation when the two mobile tabs merge.
function mobileCreatorTab(button: HTMLButtonElement | null) {
  if (!button) return;
  return () => {
    const wardrobe = button.previousElementSibling;
    if (
      document.activeElement === button &&
      wardrobe instanceof HTMLButtonElement
    )
      wardrobe.focus({ preventScroll: true });
  };
}

const restoredPage = resumePage();
type StudioProps = { initial: Awaited<ReturnType<typeof load>> };

export function App({
  initial,
  initialLanguage,
}: StudioProps & { initialLanguage: Language }) {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  function switchLanguage() {
    const next = language === "es" ? "en" : "es";
    setLanguage(next);
    rememberLanguage(next);
  }
  return (
    <Translation.Provider
      value={language === "en" ? translateEnglish : spanish}
    >
      <Studio initial={initial} switchLanguage={switchLanguage} />
    </Translation.Provider>
  );
}

function UndoNotice({
  action,
  undo,
  dismiss,
  dismissAndFocus,
}: {
  action: Deletion;
  undo: () => Promise<boolean>;
  dismiss: () => void;
  dismissAndFocus: () => void;
}) {
  const t = useTranslator();
  const [waiting, setWaiting] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (hover || focused || waiting) return;
    const timer = window.setTimeout(dismiss, 20000);
    return () => window.clearTimeout(timer);
  }, [dismiss, hover, focused, waiting]);
  return (
    <div
      className={s.undoNotice}
      tabIndex={-1}
      id="undo-notice"
      onPointerEnter={(e) => setHover(e.pointerType === "mouse")}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span role="status">
        {action.garments
          ? t(
              action.garments === 1
                ? "Prenda eliminada."
                : "Prendas eliminadas.",
            )
          : t("Conjunto eliminado.")}
        {action.garments > 0 && action.outfits > 0 && (
          <small>{t("Conjuntos eliminados") + " · " + action.outfits}</small>
        )}
      </span>
      <button
        type="button"
        className={s.trySample}
        disabled={waiting}
        onClick={async () => {
          setWaiting(true);
          if (!(await undo())) setWaiting(false);
        }}
      >
        {t("Deshacer")}
      </button>
      <button
        type="button"
        disabled={waiting}
        onClick={dismissAndFocus}
        aria-label={t("Cerrar aviso")}
      >
        <X size={18} />
      </button>
    </div>
  );
}
function Studio({
  initial,
  switchLanguage,
}: StudioProps & { switchLanguage: () => void }) {
  const t = useTranslator();
  const target = t === spanish ? "en" : "es";
  const switchLabel =
    target === "en" ? "Switch to English" : "Cambiar a español";

  const [preferences, setPreferences] = useState(readPreferences);
  const [storageNotice, setStorageNotice] = useState("");
  function prefer(values: Gender[]) {
    const next = normalizePreferences(values);
    setPreferences(next);
    if (!storePreferences(next))
      setStorageNotice(
        "No se pudieron guardar las preferencias en este navegador.",
      );
  }
  const [record, setRecord] = useState(initial);
  const [shopPanel, setShopPanel] = useState<
    "shops" | "match" | OutfitSource | null
  >(shopRoute);
  useEffect(() => {
    function syncDirectory() {
      setShopPanel(shopRoute());
    }
    window.addEventListener("hashchange", syncDirectory);
    return () => window.removeEventListener("hashchange", syncDirectory);
  }, []);
  function closeShops() {
    if (shopRoute())
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    setShopPanel(null);
  }
  const [removed, setRemoved] = useState<Deletion>();
  const dismissRemoval = useCallback(() => setRemoved(undefined), []);
  const [recentSave, setRecentSave] = useState<
    { garmentIds: Set<string> } | { outfitId: string }
  >();
  useEffect(() => {
    if (!recentSave) return;
    const timer = window.setTimeout(() => setRecentSave(undefined), 2400);
    return () => window.clearTimeout(timer);
  }, [recentSave]);
  const savedGarments =
    recentSave && "garmentIds" in recentSave
      ? recentSave.garmentIds
      : undefined;
  const savedOutfit =
    recentSave && "outfitId" in recentSave ? recentSave.outfitId : undefined;
  const [learningWarning, setLearningWarning] = useState(false);
  const [page, setPage] = useState(
    initial.data.garments.length || initial.data.outfits.length
      ? (restoredPage ?? "Armario")
      : "Armario",
  );
  const mobile = useMobileLayout();
  const activePage = !mobile && page === "Crear" ? "Armario" : page;

  // Both panels stay mounted. Remember the one in use before CSS hides its sibling.
  function rememberPanel(event: React.SyntheticEvent) {
    if (mobile || !(event.target instanceof Element)) return;
    const panel =
      event.target.closest<HTMLElement>("[data-panel]")?.dataset.panel;
    if (panel === "Crear" || panel === "Armario") setPage(panel);
  }

  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const searchOpen = page === "Armario" && (search || Boolean(query));
  const [preview, setPreview] = useState(sampleActive);
  const demo =
    preview && !record.data.garments.length && !record.data.outfits.length;
  const [draft, setDraft] = useState(() => readDraft(demo));
  const [draftWarning, setDraftWarning] = useState(false);
  function changeDraft(next: Draft, sample = demo) {
    setDraft(next);
    setDraftWarning(!writeDraft(next, sample));
  }
  const welcoming =
    !demo && !record.data.garments.length && !record.data.outfits.length;
  const data = demo ? { garments: sampleGarments, outfits: [] } : record.data;
  function enterDemo() {
    setRemoved(undefined);
    setAdding(false);
    setPreview(true);
    changeDraft(newDraft(true), true);
    navigate("Armario", "sample-title");
  }
  function leaveDemo(add = false) {
    setPreview(false);
    setAdding(add);
    changeDraft(readDraft(false), false);
    if (add) {
      setPage("Armario");
      window.scrollTo(0, 0);
    } else {
      navigate("Armario", "welcome-title");
    }
  }
  function navigate(next: string, heading?: string) {
    setPage(next);
    window.scrollTo(0, 0);
    const target =
      heading ??
      (next === "Crear"
        ? "request"
        : next === "Guardados"
          ? "saved-title"
          : demo
            ? "sample-title"
            : welcoming
              ? "welcome-title"
              : "wardrobe-title");
    requestAnimationFrame(() =>
      document.getElementById(target)?.focus({ preventScroll: true }),
    );
  }
  function addGarments() {
    if (demo) {
      leaveDemo(true);
      return;
    }
    navigate("Armario");
    setAdding(true);
  }
  async function storeSwap(feedback: Feedback) {
    if (demo || !record.learning.enabled) return;
    try {
      const learning = await changeLearning((current) =>
        learn(current, feedback),
      );
      setRecord((current) => ({ ...current, learning }));
      setLearningWarning(false);
    } catch {
      setLearningWarning(true);
    }
  }
  async function configureLearning(
    setting: { enabled: boolean } | { reset: true },
  ) {
    const learning = await changeLearning((current) =>
      "reset" in setting
        ? { ...current, history: [] }
        : { ...current, enabled: setting.enabled },
    );
    setRecord((current) => ({ ...current, learning }));
    setLearningWarning(false);
  }
  async function update(data: Wardrobe, feedback?: Feedback, removing = false) {
    if (demo) return false;
    try {
      const saved = await save(record.revision, data, feedback);
      setRecord(saved.record);
      setRemoved(removing ? deletion(record.data, saved.record) : undefined);
      if (removing) setRecentSave(undefined);
      return true;
    } catch (error) {
      setStorageNotice(
        error instanceof DOMException
          ? "No se pudo guardar. Comprueba el espacio disponible."
          : error instanceof RevisionConflict
            ? error.message
            : "No se guardó el cambio. Comprueba el espacio disponible y vuelve a intentarlo.",
      );
      return false;
    }
  }

  function remove(next: Wardrobe) {
    const keyboard = document.activeElement?.matches(":focus-visible");
    return update(next, undefined, true).then((saved) => {
      if (saved && keyboard)
        requestAnimationFrame(() =>
          document
            .getElementById("undo-notice")
            ?.focus({ preventScroll: true }),
        );
      return saved;
    });
  }
  function focusAfterRemoval() {
    const target =
      page === "Guardados"
        ? "saved-title"
        : page === "Crear"
          ? "request"
          : "wardrobe-title";
    requestAnimationFrame(() => {
      (
        document.getElementById(target) ?? document.getElementById("contenido")
      )?.focus();
    });
  }
  async function undoRemoval() {
    const previous = removed && recover(removed, record.revision);
    if (!previous || !(await update(previous))) return false;
    focusAfterRemoval();
    return true;
  }
  async function resolvePair(next: Wardrobe, merge?: GarmentMerge) {
    const { previousLearning, record: saved } = await save(
      record.revision,
      next,
      merge,
    );
    setRemoved(undefined);
    setRecord(saved);
    const changed =
      merge && draft.chosen?.some((item) => item.id === merge.removeId);
    if (changed && draft.chosen) {
      const chosen = draft.chosen.map((item) =>
        item.id === merge.removeId ? { ...item, id: merge.keep.id } : item,
      );
      changeDraft({
        ...draft,
        chosen: [...new Map(chosen.map((item) => [item.id, item])).values()],
      });
    }
    // Keep the snapshot only while the result dialog offers Undo.
    return async () => {
      const restored = await save(
        saved.revision,
        record.data,
        merge
          ? { restore: previousLearning, expected: saved.learning }
          : undefined,
      );
      setRecord(restored.record);
      if (changed) changeDraft(draft);
    };
  }

  const shopButton = import.meta.env.VITE_LOCAL_CATALOGS === "true" && (
    <button
      className={s.shopTab}
      type="button"
      aria-haspopup="dialog"
      onClick={() => setShopPanel("shops")}
    >
      <Store aria-hidden="true" />
      {t("Tiendas")}
    </button>
  );
  return (
    <>
      <a className={s.skipLink} href="#contenido">
        {t("Saltar al contenido")}
      </a>
      {!mobile && !welcoming && page !== "Guardados" && (
        <a className={s.skipLink} href="#request">
          {t("Saltar al creador de conjuntos")}
        </a>
      )}
      <header className={page === "Crear" ? s.creating : ""}>
        <div className={s.wrap}>
          <button
            className={s.logo}
            type="button"
            aria-label={t(
              demo ? "vesti.ai, salir del ejemplo" : "vesti.ai, ir al armario",
            )}
            onClick={() => (demo ? leaveDemo() : navigate("Armario"))}
          >
            vesti<span>.ai</span>
          </button>
          {!welcoming && (
            <nav
              aria-label={
                demo ? t("Armario de ejemplo") : t("Navegación principal")
              }
            >
              {screens
                .filter(
                  ([name]) =>
                    (mobile || name !== "Crear") &&
                    (!demo || name !== "Guardados"),
                )
                .map(([name, Icon]) => (
                  <button
                    key={name}
                    ref={name === "Crear" ? mobileCreatorTab : undefined}
                    onClick={() => navigate(name)}
                    aria-current={activePage === name ? "page" : undefined}
                  >
                    <Icon />
                    {demo && name === "Armario" ? t("Ejemplo") : t(name)}
                  </button>
                ))}
              {shopButton}
            </nav>
          )}
          <div className={s.headerTools}>
            {welcoming && shopButton}
            {demo && (
              <button
                type="button"
                className={s.exitSample}
                aria-label={t("Salir del ejemplo")}
                onClick={() => leaveDemo()}
              >
                <span>{t("Salir del ejemplo")}</span>
                <span>{t("Salir")}</span>
              </button>
            )}
            <About />
            <button
              type="button"
              className={s.language}
              lang={target}
              title={switchLabel}
              aria-label={switchLabel}
              onClick={switchLanguage}
            >
              <Globe aria-hidden="true" />
              {target.toUpperCase()}
            </button>
            {!welcoming && (
              <div className={s.actions}>
                <button
                  className={s.mobile}
                  aria-label={
                    searchOpen
                      ? t("Ocultar búsqueda del armario")
                      : t("Mostrar búsqueda del armario")
                  }
                  aria-controls="wardrobe-search"
                  aria-expanded={searchOpen}
                  onClick={() => {
                    const show = !searchOpen;
                    setSearch(show);
                    if (!show) setQuery("");
                    navigate(
                      "Armario",
                      show
                        ? "wardrobe-search"
                        : demo
                          ? "sample-title"
                          : "wardrobe-title",
                    );
                  }}
                >
                  <Search />
                </button>
                {!demo && (
                  <button
                    aria-label={t("Añadir prendas")}
                    className={s.add}
                    onClick={addGarments}
                  >
                    <Plus />
                    <span>{t("Añadir prendas")}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      {import.meta.env.VITE_LOCAL_CATALOGS === "true" && shopPanel && (
        <ShopPanel
          key={typeof shopPanel === "string" ? shopPanel : "outfit"}
          panel={typeof shopPanel === "string" ? shopPanel : "match"}
          source={typeof shopPanel === "object" ? shopPanel : undefined}
          close={closeShops}
          match={() => setShopPanel("match")}
          wardrobe={data.garments}
          preferences={preferences}
          demo={demo}
          add={() => {
            closeShops();
            addGarments();
          }}
        />
      )}
      <div role="status" className={s.saveStatus}>
        {savedOutfit && t("Conjunto guardado.")}
        {savedGarments &&
          (savedGarments.size === 1
            ? t("Prenda guardada.")
            : savedGarments.size + t(" prendas guardadas."))}
      </div>
      <main
        className={s.wrap}
        id="contenido"
        tabIndex={-1}
        data-screen={page}
        data-update-blocked={draftWarning || adding || !!removed || undefined}
      >
        {page === "Guardados" && !welcoming ? (
          <Saved
            onRemove={remove}
            data={data}
            update={update}
            navigate={navigate}
            recentId={savedOutfit}
          />
        ) : (
          <div
            className={welcoming ? undefined : s.workspace}
            data-page={page}
            onFocusCapture={rememberPanel}
            onClickCapture={rememberPanel}
          >
            <Closet
              onRemove={remove}
              recentIds={savedGarments}
              onSaved={(garmentIds) => setRecentSave({ garmentIds })}
              resolvePair={resolvePair}
              key={demo ? "sample" : "personal"}
              welcome={
                welcoming ? (
                  <Welcome add={() => setAdding(true)} explore={enterDemo} />
                ) : undefined
              }
              preferences={preferences}
              prefer={prefer}
              learningSettings={
                <LearningSettings
                  learning={record.learning}
                  configure={configureLearning}
                />
              }
              data={data}
              update={update}
              demo={demo}
              adding={adding}
              setAdding={setAdding}
              search={search}
              query={query}
              setQuery={setQuery}
            />
            {!welcoming && (
              <Planner
                openCatalog={(source) => setShopPanel(source ?? "match")}
                onSaved={(outfitId) => setRecentSave({ outfitId })}
                preferences={preferences}
                key={record.revision + "-" + demo}
                draft={draft}
                setDraft={changeDraft}
                draftWarning={draftWarning}
                learning={demo ? undefined : record.learning}
                learningWarning={!demo && learningWarning}
                storeSwap={storeSwap}
                startWardrobe={addGarments}
                data={data}
                update={update}
                navigate={navigate}
                demo={demo}
              />
            )}
          </div>
        )}
      </main>
      {storageNotice && (
        <ActionDialog
          title={t("Cambios sin guardar")}
          close={() => setStorageNotice("")}
        >
          {t(storageNotice)}
        </ActionDialog>
      )}
      {removed && !demo && (
        <UndoNotice
          key={removed.revision}
          action={removed}
          dismiss={dismissRemoval}
          dismissAndFocus={() => {
            dismissRemoval();
            focusAfterRemoval();
          }}
          undo={undoRemoval}
        />
      )}
      {!demo && (
        <footer className={s.notice}>
          <Backup
            data={data}
            update={async (next) => {
              if (!(await update(next))) return false;
              changeDraft(newDraft(), false);
              setSearch(false);
              setQuery("");
              setAdding(false);
              navigate("Armario");
              return true;
            }}
          />
        </footer>
      )}
    </>
  );
}
