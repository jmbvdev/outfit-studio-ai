import { expect, it } from "vitest";
import {
  chooseExtraMask,
  matchesExposedTone,
  shirtTarget,
  shoeTargets,
  trimShirtTail,
} from "./extraGarmentMasks";

const width = 100;
const height = 100;

function rectangle(
  x: number,
  y: number,
  w: number,
  h: number,
  mask = new Uint8Array(width * height),
) {
  for (let row = y; row < y + h; row++) {
    mask.fill(255, row * width + x, row * width + x + w);
  }
  return mask;
}

const jacket = rectangle(18, 19, 27, 33, rectangle(55, 19, 27, 33));
const trousers = rectangle(27, 50, 21, 36, rectangle(52, 50, 21, 36));
const shirt = rectangle(45, 20, 10, 30);
const face = rectangle(42, 8, 16, 11);
const leftFoot = rectangle(29, 86, 18, 10);
const rightFoot = rectangle(54, 86, 18, 10);

function image(...parts: [mask: Uint8Array, rgb: number[]][]): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [mask, rgb] of parts) {
    mask.forEach((value, index) => {
      if (value) data.set([...rgb, 255], index * 4);
    });
  }
  return { data, width, height, colorSpace: "srgb" };
}

const pair = { jacket, trousers };
const outfit = image(
  [jacket, [61, 68, 87]],
  [trousers, [82, 91, 107]],
  [shirt, [220, 220, 218]],
  [face, [176, 128, 103]],
);

it("targets the visible T-shirt between the two jacket panels", () => {
  const target = shirtTarget(outfit, pair);
  expect(target).toBeDefined();
  expect(chooseExtraMask(outfit, pair, target!, [shirt])).toEqual(shirt);
  expect(
    chooseExtraMask(outfit, pair, target!, [rectangle(18, 19, 64, 46)]),
  ).toBeUndefined();
});

it("skips the shirt when the jacket covers the middle of the torso", () => {
  const zipped = rectangle(18, 19, 64, 33);
  expect(shirtTarget(outfit, { jacket: zipped, trousers })).toBeUndefined();
});

it("requires visible foreground beyond both trouser hems", () => {
  const twoFeet = image(
    [jacket, [61, 68, 87]],
    [trousers, [82, 91, 107]],
    [leftFoot, [25, 30, 35]],
    [rightFoot, [25, 30, 35]],
  );
  const targets = shoeTargets(twoFeet, pair);
  expect(targets).toHaveLength(2);
  expect(chooseExtraMask(twoFeet, pair, targets![0], [leftFoot])).toEqual(
    leftFoot,
  );
  expect(chooseExtraMask(twoFeet, pair, targets![1], [rightFoot])).toEqual(
    rightFoot,
  );
  expect(shoeTargets(outfit, pair)).toBeUndefined();
});

it("can abstain from footwear for two foot masks matching the exposed color", () => {
  const barefoot = image(
    [face, [176, 128, 103]],
    [leftFoot, [184, 141, 115]],
    [rightFoot, [186, 142, 115]],
  );
  const brownShoes = image(
    [face, [176, 128, 103]],
    [leftFoot, [60, 42, 31]],
    [rightFoot, [60, 42, 31]],
  );
  expect(matchesExposedTone(barefoot, pair, [leftFoot, rightFoot])).toBe(true);
  expect(matchesExposedTone(brownShoes, pair, [leftFoot, rightFoot])).toBe(
    false,
  );
});

it("trims a narrow contrasting fragment below the shirt and keeps a full-width hem", () => {
  const body = rectangle(42, 20, 16, 25);
  const fragment = rectangle(49, 45, 7, 5);
  const hem = rectangle(42, 45, 16, 5);
  const white = [230, 230, 230];
  const dark = [20, 20, 20];
  const withFragment = rectangle(49, 45, 7, 5, body.slice());
  const withHem = rectangle(42, 45, 16, 5, body.slice());
  expect(
    trimShirtTail(image([body, white], [fragment, dark]), withFragment),
  ).toEqual(body);
  expect(trimShirtTail(image([body, white], [hem, dark]), withHem)).toEqual(
    rectangle(42, 45, 16, 5, body.slice()),
  );
});
