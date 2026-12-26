import { colors, hasDetail, type Kind, type Garment } from "./garments";
const bases = {
  Camisa: 0,
  "Camisa vaquera": 1,
  "Camisa de vestir": 2,
  Camiseta: 3,
  "Camiseta de tirantes": 4,
  Blusa: 5,
  Top: 6,
  "Crop top": 7,
  "Top deportivo": 8,
  Body: 9,
  Polo: 10,
  Jersey: 11,
  "Jersey de cuello alto": 12,
  "Chaleco de punto": 13,
  Sudadera: 14,
  "Sudadera con capucha": 15,
  "Camisa de manga corta": 16,
  Pantalón: 17,
  Vaquero: 18,
  Chino: 19,
  Cargo: 20,
  Jogger: 21,
  Palazzo: 22,
  "Pantalón de vestir": 23,
  "Pantalón de cuero": 24,
  Leggings: 25,
  Shorts: 26,
  Bermudas: 27,
  "Shorts vaqueros": 28,
  "Mallas ciclistas": 29,
  Falda: 30,
  Minifalda: 31,
  "Falda midi": 32,
  "Falda larga": 33,
  "Falda plisada": 34,
  "Falda vaquera": 35,
  "Falda pantalón": 36,
  Vestido: 37,
  "Vestido camisero": 38,
  "Vestido corto": 39,
  "Vestido midi": 40,
  "Vestido largo": 41,
  "Vestido de punto": 42,
  "Vestido de fiesta": 43,
  Mono: 44,
  "Mono corto": 45,
  Chaqueta: 46,
  Blazer: 47,
  Bomber: 48,
  "Chaqueta vaquera": 49,
  "Chaqueta de cuero": 50,
  Cárdigan: 51,
  Sobrecamisa: 52,
  Chaleco: 53,
  "Chaleco acolchado": 54,
  Abrigo: 55,
  Gabardina: 56,
  Parka: 57,
  Plumífero: 58,
  Chubasquero: 59,
  "Forro polar": 60,
  Poncho: 61,
  Zapatillas: 64,
  "Zapatillas de running": 65,
  "Zapatillas altas": 66,
  Mocasines: 67,
  Náuticos: 68,
  Botas: 69,
  Botines: 70,
  "Botas Chelsea": 71,
  "Botas altas": 72,
  "Botas militares": 73,
  "Botas camperas": 74,
  Sandalias: 75,
  Chanclas: 76,
  Zapatos: 77,
  Oxford: 78,
  Derby: 79,
  Tacones: 80,
  Bailarinas: 81,
  Alpargatas: 82,
  Zuecos: 83,
  Cuñas: 84,
  Bolso: 85,
  "Tote bag": 86,
  Mochila: 87,
  Bandolera: 88,
  Riñonera: 89,
  "Bolso de mano": 90,
  Cinturón: 91,
  "Gafas de sol": 92,
  Gorra: 93,
  Gorro: 94,
  Sombrero: 95,
  Bufanda: 96,
  Pañuelo: 97,
  Reloj: 98,
  Corbata: 99,
  Pajarita: 100,
  Collar: 101,
  Pendientes: 102,
  Pulsera: 103,
  Guantes: 104,
  Calcetines: 105,
  Complemento: 106,
} satisfies Record<Exclude<Kind, "Otra">, number>;

export function silhouette(
  item: Pick<
    Garment,
    "kind" | "color" | "secondaryColor" | "name" | "details" | "gender"
  >,
) {
  const k = item.kind;
  if (k === "Otra") return;
  const has = (name: string) => hasDetail(item, name);
  if (k === "Camisa" && has("oversize")) return 114;
  if (k === "Camiseta" && has("oversize")) return 115;
  if (k === "Blazer" && has("oversize")) return 119;
  if (k === "Vaquero") {
    if (has("skinny")) return 120;
    if (has("baggy") || has("wide leg")) return 121;
    if (has("acampanado")) return 122;
    if (has("slim fit")) return 123;
  }
  if (k === "Pantalón" || k === "Pantalón de vestir") {
    if (has("wide leg")) return 124;
    if (has("slim fit")) return 125;
  }
  if (k === "Sudadera con capucha") {
    if (has("oversize")) return 126;
    if (has("cropped")) return 127;
  }
  if (k === "Bufanda" && has("cuadros")) return 62;
  if (k === "Pañuelo" && has("rayas")) return 63;
  if (k === "Cinturón" && /trenzado|braided/i.test(item.name)) return 107;
  if (k === "Collar" && /cadena|chain/i.test(item.name)) return 108;
  if (k === "Pendientes" && /aros|hoops/i.test(item.name)) return 109;
  if (k === "Pulsera" && /brazalete|cuff/i.test(item.name)) return 110;
  if (k === "Reloj" && item.color === "Plateado") return 111;
  if (item.gender === "Femenina") {
    if (k === "Camisa") return 113;
    if (k === "Camiseta") return 116;
    if (k === "Blazer") return 117;
  }
  if (item.gender === "Masculina") {
    if (k === "Camisa") return 112;
    if (k === "Blazer") return 118;
  }
  return bases[k];
}
export function fabric(
  item: Pick<Garment, "kind" | "color" | "secondaryColor" | "details">,
) {
  const primary = item.color ? colors[item.color][0] : "#aaa";
  const accent = item.secondaryColor
    ? colors[item.secondaryColor][0]
    : item.color === "Blanco"
      ? "#34343a"
      : "#f5f2ee";
  if (item.details === "rayas finas verticales")
    return `repeating-linear-gradient(90deg,${primary} 0 1.6%,${accent} 1.6% 2.3%)`;
  if (
    item.details === "rayas horizontales" ||
    item.details === "rayas verticales"
  )
    return `repeating-linear-gradient(${item.details === "rayas horizontales" ? 0 : 90}deg,${primary} 0 5%,${accent} 5% 8%)`;
  if (hasDetail(item, "rayas"))
    return `repeating-linear-gradient(90deg,${primary} 0 7px,${accent} 7px 10px)`;
  if (hasDetail(item, "cuadros"))
    return (
      [0, 90]
        .map(
          (angle) =>
            `repeating-linear-gradient(${angle}deg,transparent 0 11px,${accent}99 11px 16px)`,
        )
        .join(",") +
      "," +
      primary
    );
  if (hasDetail(item, "lunares"))
    return `radial-gradient(${accent} 20%,transparent 23%) 0 0/14px 14px ${primary}`;
  return item.secondaryColor
    ? `linear-gradient(${primary} 65%,${accent} 65%)`
    : primary;
}
