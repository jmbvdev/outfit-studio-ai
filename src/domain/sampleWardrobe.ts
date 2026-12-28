import { parseGarment } from "./garments";

export const sampleGarments = [
  "Camisa blanca",
  "Pantalón burdeos",
  "Mocasines negros",
  "Vaqueros azules",
  "Bolso negro",
  "Chaqueta camel",
  "Botines marrones",
  "Sandalias negras",
  "Zapatillas blancas",
].map((name, index) => ({ ...parseGarment(name), id: "example-" + index }));

export function isSampleGarment(id: string) {
  return sampleGarments.some((item) => item.id === id);
}
