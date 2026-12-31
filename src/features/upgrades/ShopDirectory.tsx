import { useState } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import { useTranslator } from "../../shared/i18n/language";
import { Modal } from "../../shared/ui/Modal";
import { parseBudget } from "./recommend";
import {
  shopMap,
  shops,
  shopSearch,
  townName,
  validSearchTerm,
} from "./storeSearch";
import s from "./ShopDirectory.module.css";

export function ShopDirectory({ close }: { close: () => void }) {
  const t = useTranslator();
  const [term, setTerm] = useState("");
  const [amount, setAmount] = useState("");
  const [town, setTown] = useState("");
  const ceiling = amount.trim() ? parseBudget(amount) : undefined;
  const badPrice = ceiling === null || ceiling === 0;
  const badTerm = !validSearchTerm(term);
  const city = townName(town);
  return (
    <Modal title={t("Tiendas")} close={close} fitKeyboard>
      <div className={s.directory}>
        <p>
          {t(
            "Busca en el catálogo de cada tienda con Google. Añade tu municipio para ver las tiendas en el mapa.",
          )}
        </p>
        <div className={s.fields}>
          <label>
            {t("¿Qué buscas?")}
            <input
              name="shopGarment"
              maxLength={60}
              placeholder={t("Ej. abrigo negro")}
              value={term}
              aria-invalid={badTerm}
              onChange={(event) => setTerm(event.target.value)}
            />
          </label>
          <label>
            {t("Hasta (€)")}
            <input
              name="shopLimit"
              inputMode="decimal"
              maxLength={9}
              placeholder={t("Sin tope")}
              value={amount}
              aria-invalid={badPrice}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <label>
            {t("Ciudad o municipio")}
            <input
              name="shopTown"
              autoComplete="address-level2"
              maxLength={64}
              placeholder={t("Por ejemplo, Málaga")}
              value={town}
              aria-invalid={!!town && !city}
              onChange={(event) => setTown(event.target.value)}
            />
          </label>
        </div>
        <div role="status">
          {badTerm && (
            <p>
              {t("Escribe el nombre de la prenda sin enlaces ni símbolos.")}
            </p>
          )}
          {badPrice && (
            <p>
              {t("Introduce un precio mayor que cero con hasta dos decimales.")}
            </p>
          )}
          {town && !city && (
            <p>
              {t("Escribe solo el municipio, sin dirección ni código postal.")}
            </p>
          )}
        </div>
        <ul>
          {shops.map(([shop]) => {
            const catalog = badPrice ? null : shopSearch(shop, term, ceiling);
            const map = shopMap(shop, city);
            return (
              <li key={shop}>
                <strong>{shop}</strong>
                {catalog && (
                  <a
                    href={catalog}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("Catálogo") + " · " + shop + " · Google"}
                  >
                    {t("Catálogo")} <ArrowUpRight aria-hidden="true" />
                  </a>
                )}
                {map && (
                  <a
                    href={map}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("Mapa") + " · " + shop + ", " + city}
                  >
                    <MapPin aria-hidden="true" /> {t("Mapa")}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
        <p>
          {t(
            "El tope orienta la búsqueda. Comprueba el precio y las existencias con la tienda antes de ir.",
          )}
        </p>
      </div>
    </Modal>
  );
}
