import { useEffect, useState, type ComponentType } from "react";
import type { Garment } from "../../domain/garments";
import type { Gender } from "../../domain/preferences";
import { useTranslator } from "../../shared/i18n/language";
import { Modal } from "../../shared/ui/Modal";
import type { OutfitSource } from "./catalogMatches";

type Props = {
  panel: "shops" | "match";
  source?: OutfitSource;
  wardrobe: Garment[];
  preferences: Gender[];
  demo: boolean;
  close: () => void;
  add: () => void;
  match: () => void;
};

export function ShopPanel(props: Props) {
  const { panel, close } = props;
  const t = useTranslator();
  const [View, setView] = useState<ComponentType<Props> | "error">();
  useEffect(() => {
    let active = true;
    const load =
      panel === "shops"
        ? import("./ShopDirectory").then((module) => module.ShopDirectory)
        : import("./CatalogMatch").then((module) => module.default);
    load.then(
      (view) => {
        if (active) setView(() => view);
      },
      () => {
        if (active) setView("error");
      },
    );
    return () => {
      active = false;
    };
  }, [panel]);
  return (
    <Modal
      title={t(
        panel === "shops"
          ? "Tiendas"
          : props.source
            ? "Buscar en tiendas"
            : "Combinar con el catálogo",
      )}
      close={close}
      fitKeyboard
    >
      {View && View !== "error" ? (
        <View {...props} />
      ) : (
        <p role="status">
          {t(
            View === "error"
              ? "No se pudo abrir el catálogo. Cierra y vuelve a intentarlo."
              : "Cargando el catálogo…",
          )}
        </p>
      )}
    </Modal>
  );
}
