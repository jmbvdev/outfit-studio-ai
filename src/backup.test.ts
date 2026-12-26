import { it, expect } from "vitest";
import { parseGarment } from "./garments";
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
