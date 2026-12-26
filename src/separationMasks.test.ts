import { expect, it } from "vitest";
import { chooseSeparatedMasks, separationMarks } from "./separationMasks";

const width = 100;
const height = 100;

function rectangle(
  mask: Uint8Array,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  for (let row = y; row < y + h; row++) {
    mask.fill(255, row * width + x, row * width + x + w);
  }
  return mask;
}

function photo(foreground: Uint8Array): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  foreground.forEach((value, index) => {
    data[index * 4 + 3] = value;
  });
  return { data, width, height, colorSpace: "srgb" };
}

const subject = photo(
  rectangle(new Uint8Array(width * height), 10, 0, 80, 100),
);
const jacket = rectangle(new Uint8Array(width * height), 20, 17, 60, 33);
const trousers = rectangle(new Uint8Array(width * height), 25, 50, 50, 41);

it("places its sample points within the visible foreground even when off center", () => {
  const offset = photo(
    rectangle(new Uint8Array(width * height), 35, 0, 60, 100),
  );
  const marks = separationMarks(offset);
  expect(
    [...marks.jacket, ...marks.trousers].every(({ x }) => x > 0.35 && x < 0.95),
  ).toBe(true);
});

it("keeps touching garments separate and drops islands away from the sample points", () => {
  const trousersWithIsland = rectangle(trousers.slice(), 43, 26, 7, 7);
  const result = chooseSeparatedMasks(
    subject,
    separationMarks(subject),
    [jacket],
    [trousersWithIsland],
  );
  expect(result).toEqual({ jacket, trousers });
});

it("does not return a pair when the jacket mask includes the head", () => {
  const wholeUpperBody = rectangle(jacket.slice(), 40, 4, 20, 15);
  expect(
    chooseSeparatedMasks(
      subject,
      separationMarks(subject),
      [wholeUpperBody],
      [trousers],
    ),
  ).toBeUndefined();
});

it("rejects masks with substantial overlap around the waist", () => {
  const overlapping = rectangle(trousers.slice(), 25, 42, 50, 15);
  expect(
    chooseSeparatedMasks(
      subject,
      separationMarks(subject),
      [jacket],
      [overlapping],
    ),
  ).toBeUndefined();
});
