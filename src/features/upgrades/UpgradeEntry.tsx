import { useState } from "react";
import type { Garment } from "../../domain/garments";
import type { OutfitCriteria } from "../../domain/wardrobeModel";
import { useTranslator } from "../../shared/i18n/language";
import { Modal } from "../../shared/ui/Modal";
import s from "../../shared/ui/Studio.module.css";
import { ownedOnly } from "./recommend";

export type UpgradeProps = {
  items: Garment[];
  wardrobe: Garment[];
  criteria?: OutfitCriteria;
};
type Panel = typeof import("./Upgrade").Upgrade;

export function UpgradeEntry(props: UpgradeProps) {
  if (!ownedOnly(props.items, props.wardrobe)) return null;
  return (
    <>
      {import.meta.env.VITE_LOCAL_CATALOGS === "true" && (
        <Entry outfit={props} load={() => import("./Upgrade")} />
      )}
      {import.meta.env.VITE_OUTFIT_UPGRADES === "true" && (
        <Entry
          outfit={props}
          seasonal
          load={() => import("./SeasonalUpgrade")}
        />
      )}
    </>
  );
}

function Entry({
  outfit,
  seasonal,
  load,
}: {
  outfit: UpgradeProps;
  seasonal?: boolean;
  load: () => Promise<{ Upgrade: Panel }>;
}) {
  const t = useTranslator();
  const [panel, setPanel] = useState<Panel | "loading" | "error">();
  const [open, setOpen] = useState(false);

  function show() {
    setOpen(true);
    if (typeof panel === "function" || panel === "loading") return;
    setPanel("loading");
    load()
      .then((module) => setPanel(() => module.Upgrade))
      .catch(() => setPanel("error"));
  }
  const Component = typeof panel === "function" ? panel : undefined;
  const title = t(
    seasonal ? "Mejora tu conjunto" : "Buscar en tiendas locales",
  );
  return (
    <>
      <button type="button" className={s.trySample} onClick={show}>
        {title}
      </button>
      {open && (
        <Modal title={title} close={() => setOpen(false)} fitKeyboard>
          {Component ? (
            <Component {...outfit} />
          ) : (
            <p role="status">
              {t(
                panel === "error"
                  ? "No se pudo abrir el catálogo. Cierra y vuelve a intentarlo."
                  : "Cargando el catálogo…",
              )}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
