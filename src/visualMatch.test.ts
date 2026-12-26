import { expect, it } from "vitest";
import { textureHint, visualSignature, visualDistance } from "./visualMatch";
import { referencesFor } from "./catalogReference";
import { completeReview, photoReview } from "./photoReview";
import index from "./catalogIndex.json";

function signature(shade: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(96 * 96 * 4);
  for (let i = 0; i < 96 * 96; i++) {
    const value = shade(i % 96, Math.floor(i / 96));
    data.set([value, value, value, 255], i * 4);
  }
  return visualSignature({ data, width: 96, height: 96 })!;
}

it("separates fine grain, ribbing and smooth fabric from broad illumination changes", () => {
  expect(textureHint(signature((x, y) => x + y))).toBe("textura lisa");
  expect(textureHint(signature((x) => (x % 2 ? 70 : 85)))).toBe("canalé");
  expect(textureHint(signature((x, y) => ((x + y) % 2 ? 90 : 105)))).toBe(
    "textura rugosa",
  );
  expect(
    visualSignature({
      width: 96,
      height: 96,
      data: new Uint8ClampedArray(96 * 96 * 4),
    }),
  ).toBeUndefined();
});

it("distinguishes a partial zip from a continuous center seam", () => {
  const half = signature((x, y) => (x === 48 && y < 32 ? 10 : 130));
  const full = signature((x) => (x === 48 ? 10 : 130));
  expect(visualDistance(half, half)).toBe(0);
  expect(visualDistance(full, half)).toBeGreaterThan(0.5);
  expect(visualDistance(half, index[128])).toBeLessThan(
    visualDistance(half, index[60]),
  );
});

it("ranks local references and saves the user's alternative without the visual descriptor", () => {
  const item = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta azul marino",
    suggestedDetails: ["cuello alto", "textura lisa"],
    signature: index[128],
  });
  const options = referencesFor(item);
  expect(new Set(options.map((o) => o.base)).size).toBe(3);
  expect(options[0].base).toBe(128);
  const saved = completeReview({
    ...item,
    review: { ...item.review!, chosenBase: options[2].base },
  });
  expect(saved.imageReference).toEqual(options[2]);
  expect(JSON.stringify(saved)).not.toContain("signature");
  expect(referencesFor({ ...item, details: "solapas, botones" })[0].base).toBe(
    47,
  );
});

it("uses the actual image to break a tie between high collars", () => {
  const jacket = photoReview("original", {
    photo: "cutout",
    name: "Chaqueta azul",
    suggestedDetails: ["cuello alto"],
  });
  for (const base of [60, 128]) {
    const item = {
      ...jacket,
      review: { ...jacket.review!, signature: index[base] },
    };
    expect(referencesFor(item)[0].base).toBe(base);
  }
});

it("does not turn a smooth blazer into a half zip", () => {
  const item = photoReview("original", {
    name: "Chaqueta negra",
    photo: "cutout",
    suggestedDetails: ["textura lisa"],
    signature: [81, 43, 75, 81, 87, 93, 71, 10, 6, 0],
  });
  expect(referencesFor(item)[0].base).toBe(47);
});

it.each([
  ["canalé", 246],
  ["lana", 247],
  ["nailon", 248],
] as const)(
  "applies a %s finish to a half zip without changing the cut",
  (finish, base) => {
    const item = photoReview("original", {
      name: "Chaqueta azul marino",
      photo: "cutout",
      suggestedDetails: ["textura lisa", "cuello alto"],
      signature: index[128],
    });
    const details = "media cremallera, " + finish;
    expect(completeReview({ ...item, details }).imageReference?.base).toBe(
      base,
    );
  },
);
