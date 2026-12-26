import { expect, it } from "vitest";
import { fashionVote } from "./fashionClassifier";

it("uses a clear shirt vote but leaves close calls as editable candidates", () => {
  const logits = new Float32Array(15);
  logits[9] = 0.91;
  logits[13] = 0.54;
  expect(fashionVote(logits)).toEqual({ kind: "Camisa", decisive: true });
  logits[13] = 0.87;
  expect(fashionVote(logits)).toEqual({ kind: "Camisa", decisive: false });
});

it("does not turn a dress or trousers into the runner-up top", () => {
  for (const index of [3, 6, 7, 10, 11]) {
    const logits = new Float32Array(15);
    logits[index] = 2;
    logits[9] = 1;
    expect(fashionVote(logits)).toBeUndefined();
  }
});

it("rejects incompatible and non-finite classifier outputs", () => {
  expect(fashionVote(new Float32Array(14))).toBeUndefined();
  expect(fashionVote(new Float32Array(15))).toBeUndefined();
  expect(fashionVote(new Float32Array(15).fill(NaN))).toBeUndefined();
});
