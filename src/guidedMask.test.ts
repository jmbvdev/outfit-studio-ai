import { expect, it } from "vitest";
import {
  eligibleMasks,
  maskSize,
  photoFit,
  removeSmallIslands,
} from "./guidedMask";

it("keeps the aspect ratio when scaling small and tall photos", () => {
  expect(photoFit(300, 600)).toEqual({ width: 512, height: 1024 });
  expect(photoFit(1, 1500)).toEqual({ width: 1, height: 1024 });
});

it("ranks only masks that honor the garment and shirt marks", () => {
  const size = maskSize * maskSize;
  const logits = new Float32Array(4 * size + 4).fill(-1);
  // One candidate keeps the whole person, while two keep the selected garment.
  for (let i = 0; i < size; i++) {
    const x = i % maskSize;
    if (x >= 30 && x < 220) {
      logits[size + i] = 1;
      if (x < 100) {
        logits[i] = 1;
        logits[2 * size + i] = 1;
      }
    }
  }
  logits.set([0.75, 0.98, 0.86, 0.95], 4 * size);
  const marks = [
    { x: 0.25, y: 0.5, keep: true },
    { x: 0.7, y: 0.5, keep: false },
  ];
  expect(
    eligibleMasks(logits, 64, 64, marks).map((mask) => mask.index),
  ).toEqual([0, 2]);
  expect(
    eligibleMasks(logits, 64, 64, marks.slice(0, 1)).map((mask) => mask.index),
  ).toEqual([1, 2]);
});

it("removes stray pixels while preserving separated jacket panels", () => {
  const mask = Uint8Array.from(
    [0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    (value) => value * 255,
  );
  expect(removeSmallIslands(mask, 6, 3)).toBe(8);
  expect(mask[18]).toBe(0);
  expect(mask[10]).toBe(255);
});
