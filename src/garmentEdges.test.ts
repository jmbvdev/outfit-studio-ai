import { expect, test } from "vitest";
import { recoverFabric, regionOpacity } from "./garmentEdges";
import type { GarmentRegion } from "./garmentRegions";

const width = 8;
const height = 5;
const photoWidth = 96;
const photoHeight = 60;
const size = width * height;

test("fills small connected holes in plain fabric but avoids disconnected clutter and background spill", () => {
  const alpha = new Uint8ClampedArray([255, 0, 255, 255, 0, 0]);
  const data = new Uint8ClampedArray(24);
  data[16] = 200;
  recoverFabric(alpha, { width: 6, data } as ImageData);
  expect([...alpha]).toEqual([255, 255, 255, 255, 0, 0]);
  alpha.fill(0, 2);
  recoverFabric(alpha, { width: 6, data } as ImageData);
  expect([...alpha]).toEqual([255, 255, 0, 0, 0, 0]);
});

const region: GarmentRegion = {
  kind: "Parte de arriba",
  labels: [4],
  bounds: { left: 2, right: 4, top: 1, bottom: 3 },
  pixels: [10, 11, 12, 18, 19, 20, 26, 27, 28],
};

function grid(margin = 2) {
  const logits = new Float32Array(18 * size);
  logits.subarray(4 * size, 5 * size).fill(-2);
  for (const index of region.pixels) logits[4 * size + index] = margin;
  return { width, height, logits };
}

test("resamples confidence into a soft edge without softening the garment interior", () => {
  const result = regionOpacity(region, grid(), photoWidth, photoHeight);
  expect(result).toBeDefined();
  const { alpha, box } = result!;
  const row = alpha.slice(24 * box.width, 25 * box.width);
  expect(row[0]).toBe(0);
  expect(row.some((value) => value > 0 && value < 255)).toBe(true);
  expect(row[Math.floor(row.length / 2)]).toBe(255);
  expect(row[row.length - 1]).toBe(0);
});

test("ignores an adjacent positive prediction outside the selected component", () => {
  const input = grid();
  input.logits[4 * size + 21] = 8;
  const result = regionOpacity(region, input, photoWidth, photoHeight);
  expect(result).toBeDefined();
  const { alpha, box } = result!;
  const x = 5 * (photoWidth / width) + 6 - box.x;
  const y = 2 * (photoHeight / height) + 6 - box.y;
  expect(alpha[y * box.width + x]).toBe(0);
});

test("lets the caller keep the original mask when refinement loses the region", () => {
  expect(
    regionOpacity(region, grid(0.01), photoWidth, photoHeight),
  ).toBeUndefined();
});
