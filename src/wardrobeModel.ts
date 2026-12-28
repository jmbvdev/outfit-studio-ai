import type { Garment } from "./garments";
import type { Request } from "./outfits";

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

export type GarmentMerge = { removeId: string; keep: Garment };

export type WardrobeScreenProps = {
  data: Wardrobe;
  update: (next: Wardrobe) => Promise<boolean>;
};
