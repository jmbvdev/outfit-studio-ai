import { styles, type Product } from "./catalog";
import { expense } from "./recommend";

// Search terms only. No retailer product feeds, inventory claims or inferred prices.
export const shops = [
  ["Mango", "shop.mango.com/es"],
  ["Zara", "zara.com/es"],
  ["H&M", "www2.hm.com/es_es"],
  ["Primark", "primark.com/es-es"],
  ["Lefties", "lefties.com/es"],
  ["Pull&Bear", "pullandbear.com/es"],
  ["Bershka", "bershka.com/es"],
  ["Stradivarius", "stradivarius.com/es"],
  ["Massimo Dutti", "massimodutti.com/es"],
  ["Springfield", "myspringfield.com/es"],
  ["Cortefiel", "cortefiel.com/es"],
] as const;

export type Shop = (typeof shops)[number][0];
export type Layer = Product["style"];

export function townName(text: string) {
  const town = text.normalize("NFC").trim().replace(/\s+/gu, " ");
  return /^[\p{L}][\p{L}\p{M} .·'’/-]{1,63}$/u.test(town) ? town : "";
}

export function validSearchTerm(description: string) {
  return /^[\p{L}\p{M}\d '’-]{0,60}$/u.test(description);
}

export function shopSearch(shop: Shop, description: string, ceiling?: number) {
  const domain = shops.find(([name]) => name === shop)?.[1];
  const term = description.trim().replace(/\s+/gu, " ") || "ropa";
  if (
    !domain ||
    !validSearchTerm(description) ||
    (ceiling !== undefined && (!Number.isSafeInteger(ceiling) || ceiling <= 0))
  )
    return null;
  const catalog = new URL("https://www.google.com/search");
  const limit =
    ceiling === undefined
      ? ""
      : ` hasta ${(ceiling / 100).toFixed(2).replace(".", ",")} €`;
  catalog.searchParams.set("q", `site:${domain} ${term}${limit}`);
  return catalog.href;
}

function catalogLink(shop: Shop, layer: Layer, ceiling: number) {
  return Object.hasOwn(styles, layer)
    ? shopSearch(shop, styles[layer].name, ceiling)
    : null;
}

export function shopMap(shop: Shop, town: string) {
  const city = townName(town);
  if (!city || !shops.some(([name]) => name === shop)) return null;
  const stores = new URL("https://www.google.com/maps/search/");
  stores.searchParams.set("api", "1");
  stores.searchParams.set("query", `${shop}, ${city}, España`);
  return stores.href;
}

export function onlineSearch(
  shop: Shop,
  layer: Layer,
  limit: number,
  shipping: number | null,
) {
  if (
    shop === "Primark" ||
    !Number.isSafeInteger(limit) ||
    (shipping !== null && (!Number.isSafeInteger(shipping) || shipping < 0))
  )
    return null;
  const ceiling = limit - (shipping ?? 0);
  const catalog = catalogLink(shop, layer, ceiling);
  return catalog ? { catalog, ceiling, stores: null } : null;
}

export function storeLinks(
  shop: Shop,
  layer: Layer,
  town: string,
  ceiling: number,
) {
  const stores = shopMap(shop, town);
  const catalog = catalogLink(shop, layer, ceiling);
  return stores && catalog ? { catalog, stores, ceiling } : null;
}

export type Quote = { shop: Shop; layer: Layer; price: number } & (
  { town: string; shipping: 0 } | { town: null; shipping: number | null }
);

export function compareQuotes(
  entries: Quote[],
  town: string | null,
  layer: Layer,
  limit: number,
) {
  const matches: (Quote & { total: number })[] = [];
  const pending: Quote[] = [];
  let tooHigh = 0;
  for (const entry of entries) {
    if (
      entry.layer !== layer ||
      entry.town !== town ||
      !Number.isSafeInteger(entry.price) ||
      entry.price <= 0 ||
      (entry.shipping !== null &&
        (!Number.isSafeInteger(entry.shipping) || entry.shipping < 0))
    )
      continue;
    const { total } = expense(entry, limit);
    if ((total ?? entry.price) > limit) tooHigh++;
    else if (total === null) pending.push(entry);
    else matches.push({ ...entry, total });
  }
  matches.sort((a, b) => a.total - b.total);
  return { matches, pending, tooHigh };
}
