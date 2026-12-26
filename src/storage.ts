import { openDB } from "idb";
import type { Garment } from "./garments";
export type Outfit = { id: string; name: string; garmentIds: string[] };
export type Wardrobe = { garments: Garment[]; outfits: Outfit[] };
type RecordData = { revision: number; data: Wardrobe };
const db = openDB("outfit-studio", 1, {
  upgrade(database) {
    database.createObjectStore("wardrobe");
  },
});
export async function load(): Promise<RecordData> {
  const record = await (await db).get("wardrobe", "current");
  return {
    revision: record?.revision ?? 0,
    data: {
      garments: record?.data.garments ?? [],
      outfits: record?.data.outfits ?? [],
    },
  };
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
