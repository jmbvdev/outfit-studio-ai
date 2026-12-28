import { withoutComparisons } from "./duplicates";
import type { Wardrobe } from "../../../domain/wardrobeModel";

export function removeGarments(data: Wardrobe, ids: Set<string>): Wardrobe {
  return {
    ...withoutComparisons(data, ids),
    garments: data.garments.filter((item) => !ids.has(item.id)),
    outfits: data.outfits.filter(
      (outfit) => !outfit.garmentIds.some((id) => ids.has(id)),
    ),
  };
}

export type Deletion = {
  previous: Wardrobe;
  revision: number;
  garments: number;
  outfits: number;
};

// Wardrobe writes replace immutable records. Keep the references, not a second
// serialized copy of the user's photos. The database checks the revision again.
export function deletion(
  previous: Wardrobe,
  saved: { data: Wardrobe; revision: number },
): Deletion {
  return {
    previous,
    revision: saved.revision,
    garments: previous.garments.length - saved.data.garments.length,
    outfits: previous.outfits.length - saved.data.outfits.length,
  };
}

export function recover(action: Deletion, revision: number) {
  return action.revision === revision ? action.previous : undefined;
}
