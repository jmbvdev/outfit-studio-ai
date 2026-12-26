import { describe, expect, it } from "vitest";
import { parseGarment } from "./garments";
import {
  initialLearning,
  learn,
  learningScore,
  outfitFeedback,
  swapFeedback,
  seedLearning,
} from "./learning";
import { interpret, rankedSwaps, suggest } from "./outfits";
import { sampleGarments } from "./sampleWardrobe";

const wardrobe = [
  "camisa blanca",
  "camisa negra",
  "camisa gris",
  "pantalón negro",
  "mocasines marrones",
].map(parseGarment);
const [white, black, gray, trousers, shoes] = wardrobe;
const request = interpret("cena de trabajo");

describe("local outfit learning", () => {
  it("nudges recommendations toward saved outfits and similar garments", () => {
    const profile = learn(
      initialLearning,
      outfitFeedback([white, trousers, shoes], request),
    );
    expect(suggest(wardrobe, request).items?.[0]).toBe(black);
    expect(suggest(wardrobe, request, [], profile).items?.[0]).toBe(white);
    expect(
      learningScore(parseGarment("camisa blanca de lino"), request, profile),
    ).toBeGreaterThan(0);
    expect(learningScore(white, interpret("paseo"), profile)).toBeLessThan(
      learningScore(white, request, profile),
    );
  });
  it("honors exclusions and only ranks eligible swaps", () => {
    const profile = learn(initialLearning, swapFeedback(black, white, request));
    const excluded = interpret("cena de trabajo sin camisa blanca");
    expect(suggest(wardrobe, excluded, [], profile).items).not.toContain(white);
    expect(
      rankedSwaps(
        wardrobe,
        [gray, trousers, shoes],
        gray,
        excluded,
        [],
        profile,
      ),
    ).toEqual([black]);
    expect(
      rankedSwaps(
        wardrobe,
        [gray, trousers, shoes],
        gray,
        request,
        [],
        profile,
      )[0],
    ).toBe(white);
  });
  it("counts a repeated swap once and uses the latest direction", () => {
    const first = learn(initialLearning, swapFeedback(black, white, request));
    const repeated = learn(first, swapFeedback(black, white, request));
    expect(repeated).toEqual(first);
    const reversed = learn(repeated, swapFeedback(white, black, request));
    expect(reversed.history).toHaveLength(1);
    expect(learningScore(white, request, reversed)).toBeLessThan(0);
    expect(learningScore(black, request, reversed)).toBeGreaterThan(0);
  });
  it("ignores demo activity and stops using or recording signals when paused", () => {
    expect(
      learn(initialLearning, outfitFeedback(sampleGarments, request)),
    ).toBe(initialLearning);
    const event = outfitFeedback([white], request);
    const paused = { ...learn(initialLearning, event), enabled: false };
    expect(learningScore(white, request, paused)).toBe(0);
    expect(learn(paused, outfitFeedback([black], request))).toBe(paused);
  });
  it("bounds storage and prevents feedback from dominating the score", () => {
    let profile = initialLearning;
    for (let i = 0; i < 80; i++)
      profile = learn(
        profile,
        outfitFeedback([white, { ...black, id: "other-" + i }], request),
      );
    expect(profile.history).toHaveLength(60);
    expect(learningScore(white, request, profile)).toBeLessThan(2);
  });
});

it("learns from existing personal outfits without counting old sample garments", () => {
  const profile = seedLearning({
    garments: [...wardrobe, ...sampleGarments],
    outfits: [
      {
        id: "personal",
        name: "A personal outfit",
        garmentIds: [white.id, trousers.id, shoes.id],
      },
      {
        id: "sample",
        name: "Old demo",
        garmentIds: sampleGarments.slice(0, 3).map((item) => item.id),
      },
    ],
  });
  expect(profile.history).toHaveLength(1);
  expect(learningScore(white, request, profile)).toBeGreaterThan(0);
  expect(learningScore(sampleGarments[0], request, profile)).toBe(0);
});
