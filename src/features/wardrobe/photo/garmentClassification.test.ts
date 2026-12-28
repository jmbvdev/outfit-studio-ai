import { expect, it } from "vitest";
import { classifyCrop, likelyKinds, scoreCount } from "./garmentClassification";

const widths = [3, 2, 2, 1, 4, 2, 4, 3, 3, 3];
const wornWidths = [3, 3, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2];
const scores = (
  visual: number[],
  text: number[] = Array(33).fill(0.35),
  worn: number[] = Array(12).fill(0.35),
) => {
  const values = Float32Array.from([
    ...text,
    ...visual.flatMap((score, i) => Array(widths[i]).fill(score)),
    ...worn.flatMap((score, i) => Array(wornWidths[i]).fill(score)),
  ]);
  expect(values).toHaveLength(scoreCount);
  return values;
};

it("keeps a verified pair on a near tie but rejects bare feet", () => {
  const footwear = (feet: number) => {
    const text = Array(33).fill(0.35);
    text[32] = feet;
    return classifyCrop("Zapatos", scores(Array(10).fill(0.3), text), {
      aspect: 1.8,
      longLayer: false,
      pairedShoes: true,
    });
  };
  expect(footwear(0.353)).toBe("Zapatos");
  expect(footwear(0.38)).toBeUndefined();
});

it("retains a strong pair below the hems across small shifts in the footwear score", () => {
  const classify = (margin: number, strongShoePair: boolean) => {
    const text = Array(33).fill(0.35);
    text[31] = text[32] = 0.35 - margin;
    const worn = Array(12).fill(0.35);
    worn[11] += 0.05;
    return classifyCrop("Zapatos", scores(Array(10).fill(0.3), text, worn), {
      aspect: 2,
      longLayer: false,
      pairedShoes: true,
      strongShoePair,
    });
  };
  expect(classify(-0.012, true)).toBe("Zapatos");
  expect(classify(0.008, true)).toBe("Zapatos");
  expect(classify(-0.012, false)).toBeUndefined();
  expect(classify(-0.04, true)).toBeUndefined();
  expect(classify(0.08, true)).toBe("Zapatillas");
});

it("keeps the top three visual alternatives within an uncertain garment's family", () => {
  const values = scores([
    0.72, 0.6, 0.82, 0.6, 0.75, 0.74, 0.96, 0.9, 0.95, 0.95,
  ]);
  expect(likelyKinds("Parte de arriba", values)).toEqual([
    "Camisa",
    "Chaqueta",
    "Jersey",
  ]);
  expect(likelyKinds("Prenda inferior", values)).toEqual([
    "Shorts",
    "Falda",
    "Pantalón",
  ]);
});

it("uses fine stripes and exposed forearms to resolve a close shirt vs coat vote", () => {
  const text = Array(33).fill(0.35);
  text[4] = 0.381;
  text[10] = 0.369;
  text[13] = 0.373;
  const values = scores(
    [0.737, 0.738, 0.706, 0.676, 0.761, 0.737, 0.7, 0.7, 0.7, 0.7],
    text,
    [0.37, 0.33, 0.368, 0.36, ...Array(8).fill(0.34)],
  );
  const options = {
    aspect: 0.84,
    longLayer: false,
    pinstripes: true,
    context: {
      faceAbove: true,
      armExposure: 0.062,
      upperArmExposure: 0,
      bareLegs: false,
      legExposure: 0,
      splitHem: false,
    },
  };
  expect(classifyCrop("Parte de arriba", values, options)).toBe("Camisa");
  expect(
    classifyCrop("Parte de arriba", values, { ...options, longLayer: true }),
  ).toBe("Abrigo");
});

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

it("uses evidence of exposed legs when a worn pair looks unlike a flat catalog example", () => {
  const value = scores(
    [0.85, 0.72, 0.84, 0.79, 0.85, 0.85, 0.864, 0.854, 0.873, 0.76],
    undefined,
    [0.39, 0.39, 0.39, 0.4, 0.416, 0.402, 0.389, 0.415, 0.39, 0.383, 0.29, 0.3],
  );
  const context = {
    bareLegs: true,
    legExposure: 0.4,
    armExposure: 0,
    upperArmExposure: 0,
    faceAbove: false,
    splitHem: true,
  };
  expect(
    classifyCrop("Pantalón", value, {
      aspect: 1.17,
      longLayer: false,
      context,
    }),
  ).toBe("Shorts");
  expect(
    classifyCrop("Pantalón", value, {
      aspect: 0.52,
      longLayer: false,
      context: {
        ...context,
        bareLegs: false,
        legExposure: 0.02,
        splitHem: false,
      },
    }),
  ).toBe("Pantalón");
});

it("keeps a short-sleeve tee when shoulder exposure is too small for a tank", () => {
  const value = scores(
    [0.773, 0.682, 0.736, 0.726, 0.782, 0.754, 0.753, 0.713, 0.744, 0.708],
    undefined,
    [
      0.384, 0.38, 0.368, 0.382, 0.362, 0.355, 0.34, 0.366, 0.35, 0.366, 0.264,
      0.269,
    ],
  );
  expect(
    classifyCrop("Parte de arriba", value, {
      aspect: 0.9,
      longLayer: true,
      context: {
        bareLegs: false,
        legExposure: 0,
        faceAbove: true,
        armExposure: 0.12,
        upperArmExposure: 0.07,
        splitHem: false,
      },
    }),
  ).toBe("Camiseta");
});
