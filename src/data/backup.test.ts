import { interpret } from "../domain/outfits";
import { makeSavedOutfit } from "../domain/savedOutfits";
import { it, expect } from "vitest";
import { parseGarment } from "../domain/garments";
import { serialize, parseBackup } from "./backup";
const garments = ["vestido negro", "botas marrones"].map(parseGarment);
const outfit = {
  id: "1",
  name: "Viernes",
  garmentIds: garments.map((item) => item.id),
};
const data = { garments, outfits: [outfit] };
it("round-trips the wardrobe and outfit references", () => {
  expect(parseBackup(serialize(data))).toEqual(data);
});
it("preserves an explicitly chosen catalog reference and manual photo details", () => {
  const enriched = {
    ...data,
    garments: [
      {
        ...garments[0],
        size: "M",
        composition: "Lino",
        imageReference: { kind: "Vestido" as const, color: "Negro" as const },
      },
      garments[1],
    ],
  };
  expect(parseBackup(serialize(enriched))).toEqual(enriched);
});
it("keeps local texture swatches and rejects unsafe or oversized references", () => {
  const texture =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAAA=";
  const wardrobe = (sample: string) => ({
    ...data,
    garments: [
      {
        ...garments[0],
        imageReference: {
          kind: "Vestido" as const,
          color: "Negro" as const,
          approximate: true as const,
          texture: sample,
        },
      },
      garments[1],
    ],
  });
  expect(parseBackup(serialize(wardrobe(texture)))).toEqual(wardrobe(texture));
  for (const invalid of [
    "https://example.com/image.png",
    "data:image/svg+xml;base64,abc",
    texture + "A".repeat(25000),
    texture + '")',
  ]) {
    expect(() => parseBackup(serialize(wardrobe(invalid)))).toThrow(
      "Invalid backup format",
    );
  }
});

it("rejects a malformed local catalog reference", () => {
  const enriched = {
    ...data,
    garments: [
      { ...garments[0], imageReference: { kind: "Otra", color: "Negro" } },
      garments[1],
    ],
  };
  expect(() =>
    parseBackup(JSON.stringify({ version: 1, ...enriched })),
  ).toThrow("Invalid backup format");
});

it("round-trips comparison metadata even if the original was deleted", () => {
  const variant = {
    ...outfit,
    id: "variant",
    variantOf: outfit.id,
    pieceSlots: { [garments[0].id]: "earlier-piece" },
  };
  const backup = { garments, outfits: [variant] };
  expect(JSON.parse(serialize(backup)).version).toBe(2);
  expect(parseBackup(serialize(backup))).toEqual(backup);
});

it.each([
  { variantOf: 12 },
  { variantOf: outfit.id },
  { pieceSlots: { unknown: "earlier-piece" } },
  { pieceSlots: { [garments[0].id]: garments[1].id } },
])("rejects malformed comparison metadata: %j", (metadata) => {
  const backup = {
    version: 2,
    garments,
    outfits: [{ ...outfit, ...metadata }],
  };
  expect(() => parseBackup(JSON.stringify(backup))).toThrow(
    "Invalid backup format",
  );
});

it.each([
  "broken",
  JSON.stringify(data),
  serialize({ ...data, garments: [...garments, garments[0]] }),
  serialize({ ...data, garments: garments.slice(1) }),
  serialize({ ...data, outfits: [outfit, outfit] }),
  serialize({
    ...data,
    outfits: [{ ...outfit, garmentIds: [garments[0].id, garments[0].id] }],
  }),
  serialize(data).replace("Vestido", "constructor"),
  serialize(data).replace("Negro", "Purple"),
])("rejects malformed or inconsistent input %#", (text) => {
  expect(() => parseBackup(text)).toThrow();
});

it("keeps legacy labels, new shades and outfit references on restore", () => {
  const twoTone = parseGarment("falda midi blanca y azul marino");
  const mixed = { ...data, garments: [...garments, twoTone] };
  expect(parseBackup(serialize(mixed))).toEqual(mixed);
  for (const invalid of ["constructor", "Blanco", null, 3]) {
    expect(() =>
      parseBackup(
        serialize(mixed).replace(
          '"secondaryColor": "Azul marino"',
          '"secondaryColor": ' + JSON.stringify(invalid),
        ),
      ),
    ).toThrow();
  }
});

it("rejects remote photo URLs and invalid preference metadata", () => {
  for (const patch of [
    { photo: "https://example.com/picture.png" },
    { photo: "data:image/svg+xml;base64,abc" },
    { gender: "invalid" },
    { style: "constructor" },
    { season: 1 },
  ]) {
    const invalid = {
      ...data,
      garments: [{ ...garments[0], ...patch }, garments[1]],
    };
    expect(() =>
      parseBackup(JSON.stringify({ version: 1, ...invalid })),
    ).toThrow();
  }
});

it("round-trips an outfit with pending pieces without adding them to the wardrobe", () => {
  const jacket = garments[0];
  const pending = {
    ...parseGarment("Camisa blanca de lino"),
    photo: undefined,
  };
  const partial = {
    garments: [jacket],
    outfits: [{ ...outfit, garmentIds: [jacket.id], pending: [pending] }],
  };
  const json = serialize(partial);
  expect(JSON.parse(json).version).toBe(2);
  expect(parseBackup(json)).toEqual(partial);
  expect(JSON.parse(serialize(data)).version).toBe(1);
});

it("rejects malformed or photographed pending items and dangling owned references", () => {
  const owned = garments[0];
  const suggestion = parseGarment("mocasines negros");
  const partial = { ...outfit, garmentIds: [owned.id], pending: [suggestion] };
  const bad = [
    { ...partial, pending: [] },
    { ...partial, pending: [suggestion, suggestion] },
    { ...partial, pending: [{ ...suggestion, id: owned.id }] },
    { ...partial, pending: [{ ...suggestion, kind: "unknown" }] },
    {
      ...partial,
      pending: [{ ...suggestion, photo: "data:image/webp;base64,UklGRg==" }],
    },
    { ...partial, garmentIds: ["missing-id"] },
    { ...outfit, garmentIds: [] },
  ];
  for (const invalid of bad)
    expect(() =>
      parseBackup(
        JSON.stringify({ version: 2, garments: [owned], outfits: [invalid] }),
      ),
    ).toThrow();
  expect(() =>
    parseBackup(
      JSON.stringify({ version: 1, garments: [owned], outfits: [partial] }),
    ),
  ).toThrow();
});

it("preserves valid saved criteria for pending swaps and rejects invalid ones", () => {
  const owned = garments[0];
  const planned = makeSavedOutfit(
    "criteria",
    "Cena",
    [
      { item: owned, owned: true },
      { item: parseGarment("mocasines negros"), owned: false },
    ],
    interpret("formal para una cena de trabajo sin zapatillas"),
  );
  const copy = { garments: [owned], outfits: [planned] };
  expect(parseBackup(serialize(copy))).toEqual(copy);
  for (const patch of [
    { style: "invalid" },
    { contexts: ["invalid"] },
    { rules: [{ exclude: false, kind: "unknown" }] },
    { rules: [{ exclude: true, details: [3] }] },
    { gender: "invalid" },
  ]) {
    const invalid = {
      ...copy,
      outfits: [{ ...planned, criteria: { ...planned.criteria, ...patch } }],
    };
    expect(() =>
      parseBackup(JSON.stringify({ version: 2, ...invalid })),
    ).toThrow();
  }
});

it("round-trips saved criteria in a fully owned outfit using version 2", () => {
  const completed = makeSavedOutfit(
    outfit.id,
    outfit.name,
    garments.map((item) => ({ item, owned: true })),
    interpret("formal sin zapatillas"),
  );
  const copy = { garments, outfits: [completed] };
  const contents = serialize(copy);
  expect(JSON.parse(contents).version).toBe(2);
  expect(parseBackup(contents)).toEqual(copy);
  expect(() => parseBackup(JSON.stringify({ version: 1, ...copy }))).toThrow();
});

it("round-trips an outfit with a single owned piece, or only pending pieces", () => {
  const owned = garments[0];
  const single = { ...outfit, garmentIds: [owned.id] };
  const pendingOnly = {
    ...outfit,
    garmentIds: [],
    pending: [{ ...parseGarment("Mocasines negros"), photo: undefined }],
  };
  const copy = {
    garments: [owned],
    outfits: [single, { ...pendingOnly, id: "pending" }],
  };
  expect(JSON.parse(serialize(copy)).version).toBe(2);
  expect(parseBackup(serialize(copy))).toEqual(copy);
  expect(() =>
    parseBackup(
      JSON.stringify({ version: 1, garments: [owned], outfits: [single] }),
    ),
  ).toThrow();
});

it("round-trips larger manually edited outfits", () => {
  const all = [
    ...garments,
    ...["abrigo camel", "bolso negro", "pañuelo azul", "gafas negras"].map(
      parseGarment,
    ),
  ];
  const edited = {
    garments: all,
    outfits: [{ ...outfit, garmentIds: all.map((item) => item.id) }],
  };
  expect(JSON.parse(serialize(edited)).version).toBe(2);
  expect(parseBackup(serialize(edited))).toEqual(edited);
});

it.each(["rayas verticales", "rayas finas verticales"] as const)(
  "round-trips %s and validates image attributes",
  (pattern) => {
    const reference = {
      kind: "Vestido" as const,
      color: "Negro" as const,
      base: 38,
      pattern,
      secondaryColor: "Blanco" as const,
    };
    const wardrobe = {
      ...data,
      garments: [{ ...garments[0], imageReference: reference }, garments[1]],
    };
    expect(parseBackup(serialize(wardrobe))).toEqual(wardrobe);
    for (const invalid of [
      { base: 438 },
      { base: 1.5 },
      { base: "url" },
      { pattern: "url" },
      { secondaryColor: "invalid" },
      { secondaryColor: "Negro" },
    ]) {
      expect(() =>
        parseBackup(
          JSON.stringify({
            version: 1,
            garments: [
              { ...garments[0], imageReference: { ...reference, ...invalid } },
            ],
            outfits: [],
          }),
        ),
      ).toThrow("Invalid backup format");
    }
  },
);
