import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type Ref,
} from "react";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { ChoiceField } from "./ChoiceField";
import { categories, palette } from "./choices";
import type { Garment } from "./garments";
import { useTranslator } from "./language";
import { Modal } from "./Modal";
import { genders } from "./preferences";
import {
  emptyFilters,
  filterGarments,
  groups,
  orders,
  type Filters,
  type Group,
  type Order,
} from "./wardrobeView";
import s from "./Studio.module.css";

const narrow = window.matchMedia("(max-width: 800px)");
function subscribe(notify: () => void) {
  narrow.addEventListener("change", notify);
  return () => narrow.removeEventListener("change", notify);
}
const isNarrow = () => narrow.matches;

function GroupTabs({
  group,
  change,
}: {
  group: Group;
  change: (value: Group) => void;
}) {
  const t = useTranslator();
  const rail = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState<"left" | "right" | null>(null);
  useEffect(() => {
    const list = rail.current!;
    const measure = () => {
      const end = list.scrollWidth - list.clientWidth;
      setEdge(end <= 1 ? null : list.scrollLeft >= end - 1 ? "left" : "right");
    };
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    observer.observe(list.firstElementChild!);
    list.addEventListener("scroll", measure);
    return () => {
      list.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    const list = rail.current!;
    const active = list.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!active || list.scrollWidth <= list.clientWidth) return;
    const bounds = list.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.left < bounds.left || tab.right > bounds.right)
      list.scrollLeft +=
        tab.left - bounds.left - (bounds.width - tab.width) / 2;
  }, [group, t]);
  function page() {
    const list = rail.current!;
    list.scrollLeft =
      edge === "left" ? 0 : list.scrollLeft + list.clientWidth * 0.8;
  }
  return (
    <div className={s.tabs}>
      <div ref={rail} className={s.tabRail}>
        <div
          className={s.tabList}
          role="group"
          aria-label={t("Grupos de prendas")}
        >
          {groups.map(([name, slot]) => (
            <button
              key={slot}
              type="button"
              aria-pressed={group === slot}
              onClick={() => change(slot)}
            >
              {t(name)}
            </button>
          ))}
        </div>
      </div>
      {edge && (
        <button
          className={s.scrollGroups}
          type="button"
          onClick={page}
          aria-label={
            edge === "left" ? t("Volver al primer grupo") : t("Ver más grupos")
          }
        >
          {edge === "left" ? <ChevronLeft /> : <ChevronRight />}
        </button>
      )}
    </div>
  );
}

type FieldsProps = { value: Filters; change: (value: Filters) => void };
function FilterFields({ value, change }: FieldsProps) {
  const t = useTranslator();
  return (
    <div className={s.filters}>
      <label>
        {t("Categoría")}
        <ChoiceField
          label={t("Filtrar por categoría")}
          placeholder={t("Todas")}
          choices={categories}
          selected={value.categories}
          multiple
          onChange={(categories) => change({ ...value, categories })}
        />
      </label>
      <label>
        {t("Color")}
        <ChoiceField
          label={t("Filtrar por color")}
          placeholder={t("Todos los colores")}
          choices={palette}
          selected={value.shades}
          multiple
          onChange={(shades) => change({ ...value, shades })}
        />
      </label>
      <label>
        {t("Moda")}
        <select
          aria-label={t("Filtrar por moda")}
          value={value.gender}
          onChange={(e) => change({ ...value, gender: e.target.value })}
        >
          <option value="">{t("Toda la moda")}</option>
          {genders.map((g) => (
            <option key={g} value={g}>
              {t(g)}
            </option>
          ))}
          <option value="unknown">{t("Sin clasificar")}</option>
        </select>
      </label>
    </div>
  );
}

function FilterSheet({
  value,
  change,
  close,
  candidates,
}: FieldsProps & { close: () => void; candidates: Garment[] }) {
  const t = useTranslator();
  const [draft, setDraft] = useState(value);
  const count = filterGarments(candidates, draft).length;
  return (
    <Modal
      title={t("Filtros")}
      close={close}
      garmentLayout="sheet"
      actions={
        <>
          <button type="button" onClick={() => setDraft(emptyFilters)}>
            {t("Limpiar")}
          </button>
          <button
            type="button"
            className={s.primary}
            aria-live="polite"
            onClick={() => {
              change(draft);
              close();
            }}
          >
            {count
              ? t("Ver ") + count + t(count === 1 ? " prenda" : " prendas")
              : t("Aplicar filtros")}
          </button>
        </>
      }
    >
      <FilterFields value={draft} change={setDraft} />
      {count === 0 && (
        <p className={s.filterCount} role="status">
          {t("No hay prendas con estos filtros.")}
        </p>
      )}
    </Modal>
  );
}

export function WardrobeControls({
  group,
  setGroup,
  order,
  setOrder,
  value,
  change,
  trigger,
  candidates,
}: FieldsProps & {
  group: Group;
  setGroup: (value: Group) => void;
  order: Order;
  setOrder: (value: Order) => void;
  trigger: Ref<HTMLButtonElement>;
  candidates: Garment[];
}) {
  const t = useTranslator();
  const mobile = useSyncExternalStore(subscribe, isNarrow);
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState(false);
  const count =
    value.categories.length + value.shades.length + Number(!!value.gender);
  return (
    <>
      <GroupTabs group={group} change={setGroup} />
      <div className={s.tools}>
        <button
          ref={trigger}
          type="button"
          aria-haspopup={mobile ? "dialog" : undefined}
          aria-expanded={mobile ? sheet : expanded}
          onClick={() => (mobile ? setSheet(true) : setExpanded(!expanded))}
        >
          <SlidersHorizontal aria-hidden="true" />
          {t("Filtros")}
          {count > 0 && <span>{count}</span>}
        </button>
        <label className={s.sort}>
          <ArrowDownUp aria-hidden="true" />
          <select
            aria-label={t("Ordenar por")}
            value={order}
            onChange={(e) => setOrder(e.target.value as Order)}
          >
            {Object.entries(orders).map(([key, label]) => (
              <option key={key} value={key}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!mobile && expanded && <FilterFields value={value} change={change} />}
      {sheet && (
        <FilterSheet
          candidates={candidates}
          value={value}
          change={change}
          close={() => setSheet(false)}
        />
      )}
    </>
  );
}
