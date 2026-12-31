import { useEffect, useRef, useState, type RefObject } from "react";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  X,
  SlidersHorizontal,
} from "lucide-react";
import { useMobileLayout } from "../../shared/ui/useMobileLayout";
import { ChoiceField } from "../../shared/ui/ChoiceField";
import { categories, palette } from "../../domain/choices";
import type { Garment } from "../../domain/garments";
import { useTranslator } from "../../shared/i18n/language";
import { Modal } from "../../shared/ui/Modal";
import { genders } from "../../domain/preferences";
import {
  emptyFilters,
  filterGarments,
  groups,
  orders,
  type Filters,
  type Group,
  type Order,
} from "./wardrobeView";
import s from "../../shared/ui/Studio.module.css";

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
    const reveal = () => {
      if (!list.clientWidth) return;
      const active = list.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (active && list.scrollWidth > list.clientWidth) {
        const bounds = list.getBoundingClientRect();
        const tab = active.getBoundingClientRect();
        if (tab.left < bounds.left || tab.right > bounds.right)
          list.scrollLeft +=
            tab.left - bounds.left - (bounds.width - tab.width) / 2;
      }
      measure();
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    observer.observe(list.firstElementChild!);
    list.addEventListener("scroll", measure);
    return () => {
      list.removeEventListener("scroll", measure);
      observer.disconnect();
    };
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
            name="fashionFilter"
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

type Scope = {
  group: Group;
  setGroup: (value: Group) => void;
  candidates: Garment[];
  all: Garment[];
};
function ScopeHint({
  group,
  setGroup,
  candidates,
  all,
  value,
}: Scope & { value: Filters }) {
  const t = useTranslator();
  if (!group || filterGarments(candidates, value).length) return null;
  const total = filterGarments(all, value).length;
  return (
    <div className={s.scopeHint}>
      <p role="status">
        {t("Sin resultados en ")}
        {t(groups.find(([, key]) => key === group)![0])}.{" "}
        {total
          ? total +
            t(
              total === 1
                ? " coincidencia en todo el armario."
                : " coincidencias en todo el armario.",
            )
          : t("Prueba a quitar algún filtro.")}
      </p>
      {total > 0 && (
        <button
          type="button"
          className={s.trySample}
          onClick={() => setGroup("")}
        >
          {t("Buscar en todo el armario")}
        </button>
      )}
    </div>
  );
}
function FilterSheet({
  value,
  change,
  close,
  candidates,
  all,
  group,
  setGroup,
}: FieldsProps & Scope & { close: () => void }) {
  const t = useTranslator();
  const [draft, setDraft] = useState(value);
  const [scope, setScope] = useState(group);
  const count = filterGarments(scope ? candidates : all, draft).length;
  return (
    <Modal
      title={t("Filtros")}
      close={close}
      garmentLayout="sheet"
      actions={
        <>
          <button
            type="button"
            onClick={() => {
              setDraft(emptyFilters);
              setScope("");
            }}
          >
            {t("Limpiar")}
          </button>
          <button
            type="button"
            className={s.primary}
            aria-live="polite"
            onClick={() => {
              setGroup(scope);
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
      {scope && (
        <div className={s.activeFilters}>
          <button
            className={s.filterTag}
            type="button"
            onClick={() => setScope("")}
          >
            {t("Buscando en ")}
            {t(groups.find(([, key]) => key === scope)![0])}
            <X aria-hidden="true" />
          </button>
        </div>
      )}
      <FilterFields value={draft} change={setDraft} />
      <ScopeHint
        group={scope}
        setGroup={() => {
          setGroup("");
          change(draft);
          close();
        }}
        candidates={candidates}
        all={all}
        value={draft}
      />
      {!scope && count === 0 && (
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
  all,
  count,
}: FieldsProps &
  Scope & {
    count: number;
    order: Order;
    setOrder: (value: Order) => void;
    trigger: RefObject<HTMLButtonElement | null>;
  }) {
  const t = useTranslator();
  const mobile = useMobileLayout();
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState(false);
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
            name="wardrobeOrder"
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
      {!mobile && expanded && (
        <>
          <FilterFields value={value} change={change} />
          <ScopeHint
            group={group}
            setGroup={(next) => {
              setGroup(next);
              trigger.current?.focus({ preventScroll: true });
            }}
            value={value}
            candidates={candidates}
            all={all}
          />
        </>
      )}
      {sheet && (
        <FilterSheet
          group={group}
          setGroup={setGroup}
          all={all}
          candidates={candidates}
          value={value}
          change={change}
          close={() => setSheet(false)}
        />
      )}
    </>
  );
}
