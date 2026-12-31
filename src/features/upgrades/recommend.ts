import { kinds, type Garment } from "../../domain/garments";
import { isSampleGarment } from "../../domain/sampleWardrobe";
import { contextScore } from "../../domain/situations";
import { accepts, type Rule } from "../../domain/outfits";
import {
  styles,
  isCurrent,
  validDay,
  type Channel,
  type Product,
  type Snapshot,
} from "./catalog";

export type Options = {
  weather: "Frío" | "Lluvia" | "Entretiempo";
  occasion: "Paseo" | "Oficina" | "Cena";
  channel: Channel;
  budget: number;
  day: string;
  locked: string[];
  rules?: Rule[];
};

export function parseBudget(input: string) {
  const match = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  return match
    ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"))
    : null;
}

export function expense(
  item: Pick<Product, "price" | "shipping">,
  budget: number,
) {
  const { price, shipping } = item;
  const total = price === null || shipping === null ? null : price + shipping;
  return {
    subtotal: price,
    shipping,
    total,
    remaining: total === null ? null : budget - total,
  };
}

export function ownedOnly(
  items: readonly Garment[],
  wardrobe: readonly Garment[],
) {
  return (
    items.length > 0 &&
    new Set(items.map((item) => item.id)).size === items.length &&
    items.every(
      (item) =>
        !isSampleGarment(item.id) &&
        !item.id.startsWith("idea-") &&
        wardrobe.some((owned) => owned.id === item.id),
    )
  );
}

const outer = (item: Garment) => kinds[item.kind][0] === "outer";
function covers(item: Garment, need: "cold" | "rain" | "smart") {
  if (!outer(item)) return false;
  if (need === "rain") return item.kind === "Chubasquero";
  if (need === "smart")
    return (
      item.kind === "Blazer" ||
      item.kind === "Abrigo" ||
      item.style === "Formal"
    );
  return (
    ["Parka", "Plumífero", "Abrigo"].includes(item.kind) ||
    contextScore(item, ["Frío"]) >= 2
  );
}

export function recommend(
  items: readonly Garment[],
  wardrobe: readonly Garment[],
  options: Options,
  catalog: Snapshot | null,
  today: string,
  mainland = true,
) {
  const { day, budget, weather, occasion, channel, locked } = options;
  if (
    !ownedOnly(items, wardrobe) ||
    !validDay(day) ||
    day < today ||
    !Number.isSafeInteger(budget) ||
    budget < 0
  )
    return { status: "invalid" } as const;
  const smart = occasion !== "Paseo";
  const need =
    weather === "Frío"
      ? "cold"
      : weather === "Lluvia"
        ? "rain"
        : smart
          ? "smart"
          : null;
  if (
    !need ||
    items.some((item) => covers(item, need)) ||
    (need === "smart" &&
      items.some(
        (item) => item.style === "Formal" || item.kind === "Camisa de vestir",
      ))
  )
    return { status: "keep" } as const;
  const layers = items.filter(outer);
  const replace = layers[0];
  if (layers.length > 1 || (replace && locked.includes(replace.id)))
    return { status: "locked" } as const;
  const retained = items.filter((item) => item.id !== replace?.id);
  const allowed = (layer: Garment) =>
    accepts([...retained, layer], options.rules ?? []);
  let reuse: Garment | undefined;
  for (const item of wardrobe) {
    if (
      isSampleGarment(item.id) ||
      item.id.startsWith("idea-") ||
      !covers(item, need) ||
      !allowed(item)
    )
      continue;
    if (!smart || covers(item, "smart")) {
      reuse = item;
      break;
    }
    // Keep an owned weatherproof option ahead of any purchase.
    reuse ??= item;
  }
  if (reuse) return { status: "reuse", reuse, replace, need } as const;
  const canWear = (key: Product["style"]) => {
    const { name, kind, color, details } = styles[key];
    return allowed({ id: key, original: name, name, kind, color, details });
  };
  if (!catalog) {
    if (!budget) return { status: "keepBudget" } as const;
    const layers = (Object.keys(styles) as Product["style"][]).filter((key) => {
      const style = styles[key];
      return style.need === need && (!smart || style.smart) && canWear(key);
    });
    if (!layers.length) return { status: "filtered" } as const;
    return { status: "search", channel, layers, replace, need } as const;
  }
  if (day < catalog.starts || day > catalog.ends)
    return { status: "season" } as const;

  const possible = catalog.items.filter((item) => {
    const style = styles[item.style];
    return (
      item.channel === channel && style.need === need && (!smart || style.smart)
    );
  });
  const matching = possible.filter((item) => canWear(item.style));
  if (possible.length && !matching.length)
    return { status: "filtered" } as const;
  const current = matching.filter((item) => isCurrent(item.checked, today));
  if (matching.length && !current.length) return { status: "stale" } as const;
  const available = current.filter((item) => item.stock !== "unavailable");
  if (current.length && !available.length)
    return { status: "unavailable" } as const;
  if (available.length && channel === "online" && !mainland)
    return { status: "unknown" } as const;
  const priced = available.filter(
    (item) => expense(item, budget).total !== null,
  );
  if (available.length && !priced.length) return { status: "unknown" } as const;
  const choices = priced
    .filter((item) => expense(item, budget).total! <= budget)
    .sort((a, b) => expense(a, budget).total! - expense(b, budget).total!);
  if (!choices.length)
    return { status: priced.length ? "budget" : "empty" } as const;
  return { status: "options", choices, replace, need } as const;
}
