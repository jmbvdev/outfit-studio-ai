import { useTranslator } from "../../shared/i18n/language";
import { shops, type Shop } from "./storeSearch";

type Props = {
  name: string;
  value: Shop;
  onlineOnly?: boolean;
  onChange: (shop: Shop) => void;
};

export function ShopPicker({ name, value, onlineOnly, onChange }: Props) {
  const t = useTranslator();
  return (
    <label>
      {t("Tienda")}
      <select
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value as Shop)}
      >
        {shops
          .filter(([shop]) => !onlineOnly || shop !== "Primark")
          .map(([shop]) => (
            <option key={shop}>{shop}</option>
          ))}
      </select>
    </label>
  );
}
