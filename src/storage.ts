import { openDB } from "idb";
import type { Garment } from "./garments";
export type Wardrobe = { garments: Garment[] };
type RecordData = { revision: number; data: Wardrobe };
const db = openDB("outfit-studio", 1, {
  upgrade(database) {
    database.createObjectStore("wardrobe");
  },
});
export async function load(): Promise<RecordData> {
  return (await db)
    .get("wardrobe", "current")
    .then((value) => value ?? { revision: 0, data: { garments: [] } });
}
export async function save(revision: number, data: Wardrobe) {
  const tx = (await db).transaction("wardrobe", "readwrite");
  const current: RecordData | undefined = await tx.store.get("current");
  if ((current?.revision ?? 0) !== revision)
    throw new Error(
      "El armario ha cambiado en otra pestaña. Recarga antes de continuar.",
    );
  const next = { revision: revision + 1, data };
  await tx.store.put(next, "current");
  await tx.done;
  return next;
}
