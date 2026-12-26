import { expect, it } from "vitest";
import { classifyCrop } from "./garmentClassification";

const widths = [3, 2, 2, 1, 4, 2, 4, 3, 3, 3];
const scores = (visual: number[], text: number[] = Array(33).fill(0.35)) =>
  Float32Array.from([
    ...text,
    ...visual.flatMap((score, i) => Array(widths[i]).fill(score)),
  ]);

it("uses a close visual tee match even when the text favors jackets", () => {
  const text = Array(33).fill(0.38);
  text[0] = 0.44;
  text[8] = 0.43;
  expect(
    classifyCrop(
      "Parte de arriba",
      scores(
        [0.933, 0.803, 0.889, 0.89, 0.912, 0.901, 0.827, 0.833, 0.854, 0.844],
        text,
      ),
      { aspect: 1.32, longLayer: false },
    ),
  ).toBe("Camiseta");
});

it("distinguishes wide shorts from long trousers and mixed silhouettes", () => {
  const value = scores([
    0.836, 0.733, 0.856, 0.805, 0.875, 0.83, 0.928, 0.891, 0.904, 0.767,
  ]);
  expect(
    classifyCrop("Pantalón", value, { aspect: 1.1, longLayer: false }),
  ).toBe("Shorts");
  expect(
    classifyCrop("Pantalón", value, { aspect: 0.43, longLayer: false }),
  ).toBe("Pantalón");
  expect(
    classifyCrop("Prenda", value, {
      aspect: 1.1,
      longLayer: false,
      mixed: true,
    }),
  ).toBeUndefined();
  const strong = scores([
    0.892, 0.787, 0.903, 0.864, 0.914, 0.883, 0.992, 0.936, 0.942, 0.787,
  ]);
  expect(
    classifyCrop("Prenda", strong, {
      aspect: 1.2,
      longLayer: false,
      mixed: true,
    }),
  ).toBe("Shorts");
});

it("corrects a confidently matched tank without relabeling a dress", () => {
  const tank = scores([
    0.834, 0.979, 0.832, 0.809, 0.861, 0.823, 0.839, 0.853, 0.813, 0.906,
  ]);
  const dress = scores([
    0.783, 0.889, 0.81, 0.784, 0.81, 0.754, 0.779, 0.82, 0.804, 0.979,
  ]);
  expect(
    classifyCrop("Vestido", tank, { aspect: 0.58, longLayer: false }),
  ).toBe("Camiseta de tirantes");
  expect(
    classifyCrop("Vestido", dress, { aspect: 0.7, longLayer: false }),
  ).toBe("Vestido");
});
