import { styles, type Product } from "./catalog";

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

export function storeLinks(
  shop: Shop,
  layer: Layer,
  town: string,
  ceiling: number,
) {
  const city = townName(town);
  const domain = shops.find(([name]) => name === shop)?.[1];
  if (
    !city ||
    !domain ||
    !Object.hasOwn(styles, layer) ||
    !Number.isSafeInteger(ceiling) ||
    ceiling <= 0
  )
    return null;
  const catalog = new URL("https://www.google.com/search");
  const limit = (ceiling / 100).toFixed(2).replace(".", ",");
  catalog.searchParams.set(
    "q",
    `site:${domain} ${styles[layer].name} hasta ${limit} €`,
  );
  const stores = new URL("https://www.google.com/maps/search/");
  stores.searchParams.set("api", "1");
  stores.searchParams.set("query", `${shop}, ${city}, España`);
  return { catalog: catalog.href, stores: stores.href };
}

export type Quote = { shop: string; layer: Layer; town: string; price: number };

export function localMatches(
  entries: Quote[],
  town: string,
  layer: Layer,
  limit: number,
) {
  return entries
    .filter(
      (entry) =>
        entry.layer === layer &&
        entry.town === town &&
        Number.isSafeInteger(entry.price) &&
        entry.price > 0 &&
        entry.price <= limit,
    )
    .sort((a, b) => a.price - b.price);
}
