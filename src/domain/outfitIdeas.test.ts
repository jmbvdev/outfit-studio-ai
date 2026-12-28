import { expect, it } from "vitest";
import { parseGarment } from "./garments";
import {
  accepts,
  ideaOptions,
  interpret,
  suggest,
  suggestWithIdeas,
} from "./outfits";
import { kinds } from "./vocabulary";

it("offers alternative ideas that still use the available jacket and trousers", () => {
  const clothes = ["Chaqueta azul", "Pantalón beige"].map(parseGarment);
  const request = interpret("con mi chaqueta azul sin zapatillas");
  const ideas = ideaOptions(clothes, request, []);
  expect(ideas.length).toBeGreaterThan(1);
  for (const pieces of ideas) {
    expect(
      pieces.filter((piece) => piece.owned).map((piece) => piece.item),
    ).toEqual(expect.arrayContaining(clothes));
    expect(
      accepts(
        pieces.map((piece) => piece.item),
        request.rules,
      ),
    ).toBe(true);
  }
});

it("builds a look around a blue jacket and distinguishes the suggested pieces", () => {
  const jacket = parseGarment("Chaqueta azul");
  const request = interpret("con mi chaqueta azul para cenar sin zapatillas");
  const idea = suggestWithIdeas([jacket], request, []);
  expect(idea?.find((entry) => entry.owned)?.item).toBe(jacket);
  expect(idea?.filter((entry) => !entry.owned).length).toBeGreaterThan(1);
  expect(
    accepts(
      idea!.map((entry) => entry.item),
      request.rules,
    ),
  ).toBe(true);
  expect(
    idea?.filter((entry) => !entry.owned).every(({ item }) => item.color),
  ).toBe(true);
  expect(suggest([jacket], request).items).toBeUndefined();
});

it("keeps the only owned jacket even when the request names an occasion instead of a garment", () => {
  const jacket = parseGarment("Chaqueta azul");
  const idea = suggestWithIdeas([jacket], interpret("algo para cenar"), []);
  expect(idea?.some((piece) => piece.item === jacket && piece.owned)).toBe(
    true,
  );
  expect(
    idea?.some(
      (piece) => kinds[piece.item.kind][0] === "shoes" && !piece.owned,
    ),
  ).toBe(true);
});

it("uses the available shirt rather than suggesting a replacement in the same slot", () => {
  const clothes = ["Chaqueta azul", "Camisa blanca", "Vaqueros negros"].map(
    parseGarment,
  );
  const result = suggestWithIdeas(
    clothes,
    interpret("con mi chaqueta azul sin zapatillas"),
    [],
  );
  expect(
    result?.filter((piece) => piece.owned).map((piece) => piece.item),
  ).toEqual(expect.arrayContaining(clothes));
  expect(
    result
      ?.filter((piece) => !piece.owned)
      .map(({ item }) => kinds[item.kind][0]),
  ).toEqual(["shoes"]);
});

it("can suggest an explicitly requested item in an absent color", () => {
  const clothes = ["Chaqueta azul", "Camisa blanca", "Vaqueros negros"].map(
    parseGarment,
  );
  const request = interpret("con mi chaqueta azul y zapatos lilas");
  const result = suggestWithIdeas(clothes, request, []);
  expect(result?.find((piece) => !piece.owned)?.item).toMatchObject({
    kind: "Zapatos",
    color: "Lila",
  });
  expect(
    accepts(
      result!.map((piece) => piece.item),
      request.rules,
    ),
  ).toBe(true);
});

it("does not give a catalog-only look or bypass exclusions", () => {
  const jacket = parseGarment("Chaqueta azul");
  expect(suggestWithIdeas([], interpret("para cenar"), [])).toBeUndefined();
  expect(suggestWithIdeas([jacket], interpret("sin azul"), [])).toBeUndefined();
  expect(
    suggestWithIdeas(
      [jacket],
      interpret("con chaqueta azul sin chaquetas"),
      [],
    ),
  ).toBeUndefined();
});

it("keeps a fully owned result available without introducing suggestions", () => {
  const clothes = [
    "Chaqueta azul",
    "Camiseta blanca",
    "Vaqueros negros",
    "Botas negras",
  ].map(parseGarment);
  const request = interpret("chaqueta azul");
  expect(suggest(clothes, request).items).toHaveLength(4);
  expect(suggestWithIdeas(clothes, request, [])).toBeUndefined();
});

it("can use a suggested color in another slot when an owned garment already fills its slot", () => {
  const clothes = ["Camisa azul", "Blusa blanca", "Vaqueros negros"].map(
    parseGarment,
  );
  const result = suggestWithIdeas(
    clothes,
    interpret("con mi camisa azul y algo blanco"),
    [],
  );
  expect(
    result?.some((piece) => piece.item === clothes[0] && piece.owned),
  ).toBe(true);
  expect(
    result?.some((piece) => !piece.owned && piece.item.color === "Blanco"),
  ).toBe(true);
});
