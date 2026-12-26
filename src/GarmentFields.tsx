import { details } from "./details";
import { genders, type Gender } from "./preferences";
import { seasons, styleCues, type Garment } from "./garments";

export function GarmentFields({
  item,
  change,
}: {
  item: Garment;
  change: (patch: Partial<Garment>) => void;
}) {
  const attributes = item.details
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <>
      <label>
        Género de la prenda
        <select
          value={item.gender ?? ""}
          onChange={(e) =>
            change({ gender: (e.target.value as Gender) || undefined })
          }
        >
          <option value="">Sin clasificar</option>
          {genders.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Estilo
        <select
          value={item.style ?? ""}
          onChange={(e) => change({ style: e.target.value || undefined })}
        >
          <option value="">Sin definir</option>
          {Object.keys(styleCues).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Temporada
        <select
          value={item.season ?? ""}
          onChange={(e) => change({ season: e.target.value || undefined })}
        >
          <option value="">Sin definir</option>
          {seasons.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {(["Material", "Corte y largo"] as const).map((field) => {
        const values = details[field].map((entry) => entry.split("|")[0]);
        const current = attributes.find((value) => values.includes(value));
        return (
          <label key={field}>
            {field}
            <select
              value={current ?? ""}
              onChange={(e) =>
                change({
                  details: [
                    ...attributes.filter((v) => v !== current),
                    e.target.value,
                  ]
                    .filter(Boolean)
                    .join(", "),
                })
              }
            >
              <option value="">Sin definir</option>
              {values.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        );
      })}
    </>
  );
}
