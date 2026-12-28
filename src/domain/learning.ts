import type { Wardrobe } from "./wardrobeModel";
import type { GarmentMerge } from "./wardrobeModel";
import type { Garment } from "./garments";
import type { Request } from "./outfits";
import { kinds } from "./vocabulary";
import { isSampleGarment } from "./sampleWardrobe";

type Conditions = Pick<Request, "style" | "contexts">;
type Choice = Pick<Garment, "id" | "kind" | "color">;
export type Feedback = Conditions & {
  chosen: Choice[];
  replaced?: string;
};
export type Learning = {
  enabled: boolean;
  history: Feedback[];
};
export const initialLearning: Learning = { enabled: true, history: [] };
export function mergeLearning(
  profile: Learning,
  { removeId, keep }: GarmentMerge,
): Learning {
  const history = new Map<string, Feedback>();
  const { id, kind, color } = keep;
  for (const event of profile.history) {
    const replaced = event.replaced === removeId ? id : event.replaced;
    const choices = event.chosen.map((item) =>
      item.id === removeId ? { id, kind, color } : item,
    );
    const unique = new Map(choices.map((item) => [item.id, item]));
    if (replaced && unique.has(replaced)) continue;
    const next = { ...event, replaced, chosen: [...unique.values()] };
    const key = feedbackKey(next);
    history.delete(key);
    history.set(key, next);
  }
  return { ...profile, history: [...history.values()] };
}
const historyLimit = 60;

export function outfitFeedback(
  items: Garment[],
  request?: Conditions,
): Feedback {
  return {
    style: request?.style ?? "",
    contexts: [...(request?.contexts ?? [])].sort(),
    chosen: items
      .filter((item) => !isSampleGarment(item.id))
      .map(({ id, kind, color }) => ({ id, kind, color })),
  };
}

export function swapFeedback(
  before: Garment,
  after: Garment,
  request: Conditions,
): Feedback {
  return { ...outfitFeedback([after], request), replaced: before.id };
}

function feedbackKey(event: Feedback) {
  const ids = event.chosen.map((item) => item.id);
  if (event.replaced) ids.push(event.replaced);
  return JSON.stringify([
    event.replaced ? "swap" : "save",
    event.style,
    event.contexts,
    ids.sort(),
  ]);
}

export function learn(profile: Learning, event: Feedback): Learning {
  if (
    !profile.enabled ||
    !event.chosen.length ||
    (event.replaced && isSampleGarment(event.replaced))
  )
    return profile;
  const key = feedbackKey(event);
  const recent = profile.history.filter(
    (previous) => feedbackKey(previous) !== key,
  );
  return { ...profile, history: [...recent.slice(-(historyLimit - 1)), event] };
}

function relevance(event: Feedback, request: Conditions) {
  if (event.style && request.style && event.style !== request.style) return 0.3;
  const sharedSituation = event.contexts.some((context) =>
    request.contexts.includes(context),
  );
  if (event.contexts.length && request.contexts.length && !sharedSituation)
    return 0.3;
  if (sharedSituation || (event.style && event.style === request.style))
    return 1;
  return 0.65;
}

export function learningScore(
  item: Garment,
  request: Conditions,
  profile?: Learning,
) {
  if (!profile?.enabled || isSampleGarment(item.id)) return 0;
  let points = 0;
  for (const event of profile.history) {
    const weight = relevance(event, request);
    if (item.id === event.replaced) {
      points -= 0.7 * weight;
      continue;
    }
    const exact = event.chosen.some((choice) => choice.id === item.id);
    if (exact) {
      points += (event.replaced ? 1 : 0.85) * weight;
      continue;
    }
    // A similar item gets a smaller bonus, with at most one match per event.
    const similar = event.chosen.some(
      (choice) =>
        choice.kind === item.kind ||
        (choice.color &&
          choice.color === item.color &&
          kinds[choice.kind][0] === kinds[item.kind][0]),
    );
    if (similar) points += 0.18 * weight;
  }
  return Math.max(-1.1, Math.min(1.5, points));
}

export function seedLearning(data: Wardrobe): Learning {
  const garments = new Map(data.garments.map((item) => [item.id, item]));
  return data.outfits
    .slice(0, historyLimit)
    .reverse()
    .reduce((profile, outfit) => {
      const items = outfit.garmentIds.flatMap((id) => {
        const item = garments.get(id);
        return item ? [item] : [];
      });
      return learn(profile, outfitFeedback(items));
    }, initialLearning);
}
