import { expect, test } from "vitest";
import { garmentRegions } from "./garmentRegions";

const width = 64;
const height = 64;
const size = width * height;

function photo(
  ...rectangles: [
    label: number,
    x: number,
    y: number,
    w: number,
    h: number,
    logit?: number,
  ][]
) {
  const logits = new Float32Array(18 * size);
  for (const [label, left, top, w, h, logit = 5] of rectangles) {
    for (let y = top; y < top + h; y++) {
      for (let x = left; x < left + w; x++)
        logits[label * size + y * width + x] = logit;
    }
  }
  return garmentRegions(logits, width, height);
}

test("keeps a complete top and skips the lower garment cut off by the frame", () => {
  const { regions } = photo(
    [4, 12, 8, 39, 39],
    [6, 18, 47, 28, 17],
    [6, 22, 5, 12, 9],
  );
  expect(regions.map(({ kind }) => kind)).toEqual(["Parte de arriba"]);
});

test("reserves a large clipped top for review only when no complete item is visible", () => {
  const face: [number, number, number, number, number] = [11, 21, 1, 16, 13];
  const shirt: typeof face = [4, 12, 16, 40, 48];
  const closeUp = photo(face, shirt);
  expect(closeUp.regions).toEqual([]);
  expect(closeUp.partialTop?.kind).toBe("Parte de arriba");
  expect(photo(face, shirt, [1, 1, 1, 16, 8]).partialTop).toBeUndefined();
  expect(photo(face, [4, 10, 60, 30, 4]).partialTop).toBeUndefined();
  expect(photo(face, [4, 12, 16, 40, 48, 0.3]).partialTop).toBeUndefined();
  expect(photo(shirt).partialTop).toBeUndefined();
});

test("preserves complete dresses and skirts without requiring trousers", () => {
  expect(photo([7, 17, 7, 29, 47]).regions[0]?.kind).toBe("Vestido");
  expect(photo([5, 18, 32, 29, 24]).regions[0]?.kind).toBe("Falda");
});

test("keeps a low-confidence lower garment between a shirt and exposed legs", () => {
  const { regions } = photo(
    [11, 25, 2, 12, 10],
    [4, 18, 12, 27, 24],
    [6, 21, 36, 21, 7, 0.8],
    [12, 22, 43, 8, 12],
    [13, 33, 43, 8, 12],
  );
  expect(regions.map(({ kind }) => kind)).toEqual([
    "Parte de arriba",
    "Pantalón",
  ]);
});

test("keeps two separate flat-lay pieces of the same kind", () => {
  expect(
    photo([4, 6, 12, 19, 24], [4, 38, 13, 19, 24]).regions.map(
      ({ kind }) => kind,
    ),
  ).toEqual(["Parte de arriba", "Parte de arriba"]);
});

test("pairs two complete shoes and skips a pair with a cut-off shoe", () => {
  const right: [number, number, number, number, number] = [9, 37, 53, 8, 8];
  const left: typeof right = [10, 18, 53, 7, 8];
  const pair = photo(right, left).regions[0];
  expect(pair.kind).toBe("Zapatos");
  expect(pair.pixels).toHaveLength(120);
  expect(photo(right, [10, 18, 53, 7, 11]).regions).toEqual([]);
});

test("pairs complete shoes when a stride confuses left and right labels", () => {
  const scene: Parameters<typeof photo> = [
    [6, 20, 25, 28, 22],
    [9, 12, 49, 9, 7, 0.6],
    [9, 42, 44, 9, 8, 0.5],
  ];
  expect(photo(...scene).regions.map((r) => r.kind)).toEqual([
    "Pantalón",
    "Zapatos",
  ]);
  expect(photo(...scene.slice(0, 2)).regions.map((r) => r.kind)).toEqual([
    "Pantalón",
  ]);
  expect(photo(...scene.slice(1)).regions).toEqual([]);
});

test("requires two confident shoes under the trouser hems for extra support", () => {
  const pair: Parameters<typeof photo> = [
    [9, 14, 51, 10, 7],
    [10, 37, 51, 10, 7],
  ];
  const full = photo([6, 18, 23, 26, 26], ...pair);
  expect(full.regions.at(-1)?.strongShoePair).toBe(true);
  expect(photo(...pair).regions[0].strongShoePair).toBeFalsy();
  expect(
    photo([6, 18, 23, 26, 26], pair[0], [10, 37, 51, 10, 7, 0.9]).regions.at(-1)
      ?.strongShoePair,
  ).toBeFalsy();
});

test("keeps touching shoes only with two distinct sides and leg support", () => {
  const touching: Parameters<typeof photo> = [
    [9, 20, 51, 10, 7],
    [10, 30, 52, 11, 7],
  ];
  expect(photo(...touching).regions).toEqual([]);
  expect(
    photo([12, 21, 33, 6, 18], [13, 33, 33, 6, 19], ...touching).regions[0]
      ?.kind,
  ).toBe("Zapatos");
});

test("rejects bare body pixels, tiny fragments and uncertain clothing labels", () => {
  expect(
    photo([11, 22, 10, 19, 20], [4, 12, 33, 6, 4], [7, 32, 38, 17, 22, 0.4])
      .regions,
  ).toEqual([]);
});

test("keeps a pair below bare legs even when side labels split a sneaker", () => {
  const legs: Parameters<typeof photo> = [
    [12, 14, 33, 6, 18],
    [13, 39, 33, 6, 18],
  ];
  const shoes: Parameters<typeof photo> = [
    [9, 12, 51, 5, 6, 1.8],
    [10, 17, 51, 5, 6, 1.6],
    [10, 38, 51, 9, 6, 0.6],
  ];
  expect(photo(...legs, ...shoes).regions[0]?.pixels).toHaveLength(114);
  expect(photo(...legs, ...shoes.slice(0, 2)).regions).toEqual([]);
  expect(
    photo(...legs, ...shoes.slice(0, 2), [10, 38, 51, 9, 13]).regions,
  ).toEqual([]);
});

test("finds a complete upper layer that extends well below the hands", () => {
  const hands: [number, number, number, number, number][] = [
    [14, 12, 30, 4, 6],
    [15, 48, 30, 4, 6],
  ];
  expect(photo([4, 16, 8, 32, 46], ...hands).longLayer).toBe(true);
  expect(photo([4, 16, 8, 32, 31], ...hands).longLayer).toBe(false);
  expect(photo([4, 16, 8, 32, 46]).longLayer).toBe(false);
});
