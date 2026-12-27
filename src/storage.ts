import { openDB } from "idb";
import type { Garment } from "./garments";
import type { Request } from "./outfits";
import {
  learn,
  mergeLearning,
  seedLearning,
  type Feedback,
  type Learning,
} from "./learning";
import type { GarmentMerge } from "./duplicates";
export type PendingGarment = Omit<Garment, "photo"> & { photo?: never };
export type OutfitCriteria = Pick<
  Request,
  "rules" | "contexts" | "style" | "gender"
>;
export type Outfit = {
  id: string;
  name: string;
  garmentIds: string[];
  pending?: PendingGarment[];
  criteria?: OutfitCriteria;
  variantOf?: string;
  pieceSlots?: Record<string, string>;
};
export type Wardrobe = {
  garments: Garment[];
  outfits: Outfit[];
  distinct?: [string, string][];
};
type RecordData = { revision: number; data: Wardrobe };
const learningKey = "learning.v1";
const emptyWardrobe: Wardrobe = { garments: [], outfits: [] };
const db = openDB("outfit-studio", 1, {
  upgrade(database) {
    database.createObjectStore("wardrobe");
  },
});
let writes = 0;
export function savingWardrobe() {
  return writes > 0;
}

function writeTransaction(database: Awaited<typeof db>) {
  const tx = database.transaction("wardrobe", "readwrite");
  writes++;
  const finish = () => {
    writes--;
  };
  void tx.done.then(finish, finish);
  return tx;
}
export async function load() {
  const tx = (await db).transaction("wardrobe");
  const [record, profile]: [RecordData | undefined, Learning | undefined] =
    await Promise.all([tx.store.get("current"), tx.store.get(learningKey)]);
  const data = { ...emptyWardrobe, ...record?.data };
  return {
    revision: record?.revision ?? 0,
    data,
    learning: profile ?? seedLearning(data),
  };
}
export async function save(
  revision: number,
  data: Wardrobe,
  feedback?:
    Feedback | GarmentMerge | { restore: Learning; expected: Learning },
) {
  const tx = writeTransaction(await db);
  const current: RecordData | undefined = await tx.store.get("current");
  if ((current?.revision ?? 0) !== revision)
    throw new Error(
      "El armario ha cambiado en otra pestaña. Recarga antes de continuar.",
    );
  const stored: Learning | undefined = await tx.store.get(learningKey);
  const baseline = stored ?? seedLearning(current?.data ?? emptyWardrobe);
  if (
    feedback &&
    "restore" in feedback &&
    JSON.stringify(baseline) !== JSON.stringify(feedback.expected)
  )
    throw new Error(
      "Las preferencias han cambiado en otra pestaña. Recarga antes de continuar.",
    );
  const learning = !feedback
    ? baseline
    : "restore" in feedback
      ? feedback.restore
      : "removeId" in feedback
        ? mergeLearning(baseline, feedback)
        : learn(baseline, feedback);
  if (!stored || learning !== baseline)
    await tx.store.put(learning, learningKey);
  const next = { revision: revision + 1, data };
  await tx.store.put(next, "current");
  await tx.done;
  return { record: { ...next, learning }, previousLearning: baseline };
}

export async function changeLearning(change: (current: Learning) => Learning) {
  const tx = writeTransaction(await db);
  const stored: Learning | undefined = await tx.store.get(learningKey);
  const record: RecordData | undefined = stored
    ? undefined
    : await tx.store.get("current");
  const current = stored ?? seedLearning(record?.data ?? emptyWardrobe);
  const next = change(current);
  await tx.store.put(next, learningKey);
  await tx.done;
  return next;
}
