import { expect, it } from "vitest";
import { parseGarment } from "../../domain/garments";
import { translateEnglish } from "../../shared/i18n/language";
import { spanish } from "../../shared/i18n/translation";
import {
  emptyFilters,
  filterGarments,
  orderGarments,
  searchGroup,
  type Filters,
} from "./wardrobeView";

const shirt = {
  ...parseGarment("Camisa blanca"),
  secondaryColor: "Azul" as const,
};
const jeans = parseGarment("Vaqueros azules");
const shoes = parseGarment("Mocasines negros");
const wardrobe = [shirt, shoes, jeans];

it("previews the same intersections of group, search, categories and colors as the gallery", () => {
  const filters: Filters = {
    categories: ["Camisa", "Vaquero"],
    shades: ["Azul"],
    gender: "unknown",
  };
  expect(filterGarments(searchGroup(wardrobe, "", ""), filters)).toEqual([
    shirt,
    jeans,
  ]);
  expect(
    filterGarments(searchGroup(wardrobe, "bottom", "jeans"), filters),
  ).toEqual([jeans]);
  expect(filterGarments(searchGroup(wardrobe, "shoes", ""), filters)).toEqual(
    [],
  );
  expect(
    filterGarments(searchGroup(wardrobe, "shoes", ""), emptyFilters),
  ).toEqual([shoes]);
});

it("orders by localized primary color and leaves unspecified colors last", () => {
  const plain = parseGarment("Camiseta");
  const items = [plain, ...wardrobe];
  expect(orderGarments(items, "color", spanish, false)).toEqual([
    jeans,
    shirt,
    shoes,
    plain,
  ]);
  expect(orderGarments(items, "color", translateEnglish, false)).toEqual([
    shoes,
    jeans,
    shirt,
    plain,
  ]);
});

it("sorts numbered names naturally and preserves the stored order when switching back", () => {
  const ten = parseGarment("Camisa 10");
  const two = parseGarment("Camisa 2");
  const items = [ten, two, shoes];
  expect(orderGarments(items, "name", spanish, false)).toEqual([
    two,
    ten,
    shoes,
  ]);
  expect(orderGarments(items, "oldest", spanish, false)).toEqual([
    shoes,
    two,
    ten,
  ]);
  expect(orderGarments(items, "recent", spanish, false)).toEqual([
    ten,
    two,
    shoes,
  ]);
});
