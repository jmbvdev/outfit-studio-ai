// The pilot accepts only original examples. An import cannot grant new rights.
export const styles = {
  coat: {
    name: "Abrigo recto negro",
    color: "Negro",
    need: "cold",
    smart: true,
  },
  parka: {
    name: "Parka acolchada verde",
    color: "Verde",
    need: "cold",
    smart: false,
  },
  raincoat: {
    name: "Impermeable azul marino",
    color: "Azul marino",
    need: "rain",
    smart: true,
  },
  blazer: { name: "Americana gris", color: "Gris", need: "smart", smart: true },
} as const;

export type Channel = "online" | "local";
export type Product = {
  id: string;
  style: keyof typeof styles;
  channel: Channel;
  price: number | null;
  shipping: number | null;
  stock: "unknown" | "unavailable";
  checked: string;
};
export type Snapshot = {
  version: string;
  season: string;
  starts: string;
  ends: string;
  updated: string;
  source: "Vesti demo";
  retailer: null;
  currency: "EUR";
  category: "outer";
  sizes: null;
  material: null;
  link: null;
  permissions: {
    metadata: true;
    display: false;
    storage: false;
    generation: false;
  };
  items: Product[];
};

function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error("Invalid catalog " + field);
}

function fields(
  value: unknown,
  keys: string,
): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).sort().join(" ") === keys.split(" ").sort().join(" "),
    keys,
  );
}

function timestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

export function validDay(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    timestamp(value + "T00:00:00.000Z")
  );
}

function cents(value: unknown) {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0 &&
      value <= 99999999)
  );
}

export function reviewCatalog(value: unknown, now = Date.now()): Snapshot {
  fields(
    value,
    "version season starts ends updated source retailer currency category sizes material link permissions items",
  );
  check(
    typeof value.version === "string" &&
      /^[a-z0-9][a-z0-9-]{0,47}$/.test(value.version),
    "version",
  );
  check(
    typeof value.season === "string" &&
      /^Invierno \d{4}–\d{4}$/.test(value.season) &&
      validDay(value.starts) &&
      validDay(value.ends) &&
      value.starts < value.ends,
    "season",
  );
  check(
    timestamp(value.updated) && Date.parse(value.updated) <= now,
    "update date",
  );
  check(
    value.source === "Vesti demo" &&
      value.currency === "EUR" &&
      value.category === "outer" &&
      value.retailer === null &&
      value.link === null &&
      value.sizes === null &&
      value.material === null,
    "source",
  );
  const rights = value.permissions;
  fields(rights, "metadata display storage generation");
  check(
    rights.metadata === true &&
      rights.display === false &&
      rights.storage === false &&
      rights.generation === false,
    "permissions",
  );
  check(Array.isArray(value.items) && value.items.length <= 100, "items");
  const ids = new Set<string>();
  for (const item of value.items) {
    fields(item, "id style channel price shipping stock checked");
    check(typeof item.id === "string", "id");
    const id = item.id.trim().toLowerCase();
    check(/^[a-z0-9-]{1,48}$/.test(id) && !ids.has(id), "or duplicate id");
    ids.add(id);
    check(
      typeof item.style === "string" && Object.hasOwn(styles, item.style),
      "style",
    );
    check(item.channel === "online" || item.channel === "local", "channel");
    check(
      cents(item.price) &&
        cents(item.shipping) &&
        (item.channel !== "local" || item.shipping === 0),
      "amount",
    );
    check(item.stock === "unknown" || item.stock === "unavailable", "stock");
    check(
      timestamp(item.checked) && item.checked <= value.updated,
      "check date",
    );
  }
  const snapshot = value as Snapshot;
  return {
    ...snapshot,
    items: snapshot.items.map((item) => ({
      ...item,
      id: item.id.trim().toLowerCase(),
    })),
  };
}
