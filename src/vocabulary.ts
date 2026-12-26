export const slots = {
  top: "Partes de arriba",
  bottom: "Pantalones y faldas",
  dress: "Vestidos y monos",
  outer: "Abrigos y chaquetas",
  shoes: "Calzado",
  extra: "Complementos",
  unknown: "Sin clasificar",
};
export type Slot = keyof typeof slots;

// Labels are also persistent identifiers. Keep existing labels valid for old backups.
export const kinds = {
  Camisa: ["top", "camisas|shirt|shirts"],
  "Camisa vaquera": [
    "top",
    "camisas vaqueras|camisa denim|camisa de jean|camisa de mezclilla|camisa de denim|denim shirt",
  ],
  "Camisa de vestir": [
    "top",
    "camisas de vestir|camisa formal|camisa oxford|dress shirt",
  ],
  Camiseta: [
    "top",
    "camisetas|remera|remeras|playera|playeras|polera|poleras|t shirt|t shirts|tshirt|tee|tees",
  ],
  "Camiseta de tirantes": [
    "top",
    "camisetas de tirantes|musculosa|musculosas|tank top|tank tops|camiseta de asas",
  ],
  Blusa: ["top", "blusas|blouse|blouses"],
  Top: ["top", "tops|top de tirantes|top lencero"],
  "Crop top": [
    "top",
    "crop tops|croptop|croptops|top corto|tops cortos|camiseta corta",
  ],
  "Top deportivo": [
    "top",
    "tops deportivos|sujetador deportivo|sujetadores deportivos|sports bra",
  ],
  Body: ["top", "bodies|bodys|bodysuit|bodysuits"],
  Polo: ["top", "polos|polo shirt|chomba|chombas"],
  Jersey: [
    "top",
    "jerseis|jerseys|suéter|suéteres|pulóver|pulóveres|sweater|sweaters|chompa|chompas",
  ],
  "Jersey de cuello alto": [
    "top",
    "jersey cuello alto|jerseis de cuello alto|jersey de cuello vuelto|suéter de cuello alto|jersey de cuello de cisne|turtleneck",
  ],
  "Chaleco de punto": [
    "top",
    "chalecos de punto|chaleco de lana|sweater vest|chaleco tejido",
  ],
  Sudadera: ["top", "sudaderas|sweatshirt|sweatshirts|buzo|buzos"],
  "Sudadera con capucha": [
    "top",
    "sudaderas con capucha|hoodie|hoodies|buzo con capucha|sudadera de capucha",
  ],
  "Camisa de manga corta": [
    "top",
    "camisas de manga corta|camisa manga corta|camisa hawaiana|guayabera",
  ],

  Pantalón: [
    "bottom",
    "pantalones|pants|trousers|pantalón largo|pantalones largos",
  ],
  Vaquero: [
    "bottom",
    "vaqueros|jean|jeans|tejano|tejanos|pantalón vaquero|pantalones vaqueros|pantalón de mezclilla|blue jeans|pantalón denim|pantalones denim",
  ],
  Chino: ["bottom", "chinos|pantalón chino|pantalones chinos|chino pants"],
  Cargo: [
    "bottom",
    "cargos|pantalón cargo|pantalones cargo|pantalones cargos|cargo pants|pantalón multibolsillos",
  ],
  Jogger: [
    "bottom",
    "joggers|pantalón jogger|pantalones jogger|pantalones joggers|pantalón de chándal|pantalones de chándal|sweatpants",
  ],
  Palazzo: [
    "bottom",
    "palazzos|pantalón palazzo|pantalones palazzo|palazzo pants",
  ],
  "Pantalón de vestir": [
    "bottom",
    "pantalones de vestir|pantalón de traje|pantalones de traje|pantalón de pinzas|pantalones de pinzas|pantalón sastre|pantalón formal",
  ],
  "Pantalón de cuero": [
    "bottom",
    "pantalones de cuero|pantalones de piel|pantalón de piel",
  ],
  Leggings: [
    "bottom",
    "legging|leggin|leggins|malla|mallas|licras|calzas|yoga pants",
  ],
  Shorts: ["bottom", "short|pantalón corto|pantalones cortos|short pants"],
  Bermudas: ["bottom", "bermuda|pantalón bermuda|pantalones bermudas"],
  "Shorts vaqueros": [
    "bottom",
    "short vaquero|shorts de jean|shorts denim|pantalones cortos vaqueros|denim shorts",
  ],
  "Mallas ciclistas": [
    "bottom",
    "ciclistas|shorts ciclistas|biker shorts|cycling shorts",
  ],
  Falda: ["bottom", "faldas|pollera|polleras|skirt|skirts"],
  Minifalda: [
    "bottom",
    "minifaldas|mini falda|mini faldas|falda mini|falda corta|faldas cortas|miniskirt",
  ],
  "Falda midi": ["bottom", "faldas midi|falda de media pierna|midi skirt"],
  "Falda larga": [
    "bottom",
    "faldas largas|falda maxi|maxifalda|maxifaldas|maxi skirt",
  ],
  "Falda plisada": ["bottom", "faldas plisadas|falda de tablas|pleated skirt"],
  "Falda vaquera": [
    "bottom",
    "faldas vaqueras|falda denim|falda de mezclilla|falda de jean|denim skirt",
  ],
  "Falda pantalón": ["bottom", "faldas pantalón|falda short|skort|skorts"],

  Vestido: ["dress", "vestidos|dress|dresses"],
  "Vestido camisero": [
    "dress",
    "vestidos camiseros|shirt dress|vestido camisa",
  ],
  "Vestido corto": [
    "dress",
    "vestidos cortos|minivestido|minivestidos|vestido mini|mini dress",
  ],
  "Vestido midi": ["dress", "vestidos midi|midi dress"],
  "Vestido largo": [
    "dress",
    "vestidos largos|vestido maxi|maxivestido|maxivestidos|maxi dress",
  ],
  "Vestido de punto": [
    "dress",
    "vestidos de punto|vestido de lana|knit dress|vestido tejido",
  ],
  "Vestido de fiesta": [
    "dress",
    "vestidos de fiesta|vestido de noche|vestido de cóctel|vestido de gala|evening dress",
  ],
  Mono: ["dress", "monos|enterizo|enterizos|jumpsuit|jumpsuits|mono largo"],
  "Mono corto": ["dress", "monos cortos|playsuit|romper|enterizo corto"],

  Chaqueta: [
    "outer",
    "chaquetas|cazadora|cazadoras|chamarra|chamarras|campera|camperas|jacket|jackets",
  ],
  Blazer: [
    "outer",
    "blazers|americana|americanas|saco de vestir|chaqueta de traje|bléiser|bleisers",
  ],
  Bomber: [
    "outer",
    "bombers|chaqueta bomber|cazadora bomber|bomber jacket|chaqueta de aviador",
  ],
  "Chaqueta vaquera": [
    "outer",
    "chaquetas vaqueras|cazadora vaquera|cazadoras vaqueras|chaqueta denim|chaqueta de denim|cazadora denim|chaqueta de mezclilla|chaqueta de jean|denim jacket",
  ],
  "Chaqueta de cuero": [
    "outer",
    "chaquetas de cuero|chaqueta de piel|cazadora de cuero|cazadora de piel|biker|bikers|chaqueta biker|perfecto de cuero|leather jacket",
  ],
  Cárdigan: [
    "outer",
    "cárdigans|cardiganes|rebeca|rebecas|chaqueta de punto|chaquetas de punto",
  ],
  Sobrecamisa: [
    "outer",
    "sobrecamisas|sobre camisa|sobre camisas|overshirt|overshirts|shacket",
  ],
  Chaleco: [
    "outer",
    "chalecos|chaleco de vestir|chaleco de traje|vest|waistcoat",
  ],
  "Chaleco acolchado": [
    "outer",
    "chalecos acolchados|chaleco de plumas|plumífero sin mangas|puffer vest",
  ],
  Abrigo: ["outer", "abrigos|tapado|tapados|coat|coats|overcoat"],
  Gabardina: ["outer", "gabardinas|trench|trench coat|trenchcoat"],
  Parka: ["outer", "parkas|anorak|anoraks"],
  Plumífero: [
    "outer",
    "plumíferos|plumas|abrigo de plumas|chaqueta de plumas|abrigo acolchado|chaqueta acolchada|puffer|puffer jacket",
  ],
  Chubasquero: [
    "outer",
    "chubasqueros|impermeable|impermeables|raincoat|cortavientos|windbreaker",
  ],
  "Forro polar": ["outer", "forros polares|chaqueta polar|fleece|polar"],
  Poncho: ["outer", "ponchos|capa|capas"],

  Zapatillas: [
    "shoes",
    "zapatilla|deportiva|deportivas|sneaker|sneakers|tenis|bamba|bambas|zapas|playeros|trainers|zapatillas deportivas|zapatillas de deporte",
  ],
  "Zapatillas de running": [
    "shoes",
    "zapatillas de correr|zapatillas para correr|deportivas de running|running shoes",
  ],
  "Zapatillas altas": [
    "shoes",
    "zapatillas de caña alta|sneakers altas|high tops|high top sneakers",
  ],
  Mocasines: ["shoes", "mocasín|loafer|loafers|penny loafers"],
  Náuticos: ["shoes", "náutico|zapatos náuticos|boat shoes"],
  Botas: ["shoes", "bota|boot|boots"],
  Botines: ["shoes", "botín|botitas|ankle boots"],
  "Botas Chelsea": [
    "shoes",
    "botines chelsea|botín chelsea|bota chelsea|chelsea|chelsea boots",
  ],
  "Botas altas": [
    "shoes",
    "botas de caña alta|botas hasta la rodilla|mosqueteras|botas mosqueteras",
  ],
  "Botas militares": [
    "shoes",
    "botas de combate|combat boots|botines militares",
  ],
  "Botas camperas": [
    "shoes",
    "botas cowboy|botas vaqueras|botines cowboy|cowboy boots",
  ],
  Sandalias: ["shoes", "sandalia|sandals|sandal"],
  Chanclas: ["shoes", "chancla|chancletas|flip flops|ojotas|slides"],
  Zapatos: ["shoes", "zapato|zapatos de vestir|zapato de vestir|shoes"],
  Oxford: ["shoes", "oxfords|zapatos oxford|zapato oxford|zapatos de cordones"],
  Derby: ["shoes", "derbis|derbys|zapatos derby|zapato derby"],
  Tacones: [
    "shoes",
    "tacón|zapatos de tacón|zapatos de tacones|tacones altos|stilettos|salones|zapatos de salón|heels|pumps",
  ],
  Bailarinas: [
    "shoes",
    "bailarina|balerinas|manoletinas|ballet flats|balerina",
  ],
  Alpargatas: ["shoes", "alpargata|esparteñas|espadrilles"],
  Zuecos: ["shoes", "zueco|clogs|mules"],
  Cuñas: ["shoes", "cuña|sandalias de cuña|wedges"],

  Bolso: ["extra", "bolsos|bolsa|bolsas|bag|bags|handbag|cartera|carteras"],
  "Tote bag": [
    "extra",
    "totes|tote|tote bags|bolsa de tela|bolso tote|bolsas de tela",
  ],
  Mochila: ["extra", "mochilas|morral|morrales|backpack|backpacks"],
  Bandolera: [
    "extra",
    "bandoleras|bolso bandolera|bolso cruzado|crossbody|crossbody bag",
  ],
  Riñonera: ["extra", "riñoneras|cangurera|cangureras|fanny pack|belt bag"],
  "Bolso de mano": ["extra", "bolsos de mano|clutch|clutches|bolso de fiesta"],
  Cinturón: ["extra", "cinturones|cinto|cintos|correa|correas|belt|belts"],
  "Gafas de sol": [
    "extra",
    "gafas|lentes de sol|anteojos de sol|sunglasses|gafas oscuras",
  ],
  Gorra: ["extra", "gorras|gorra de béisbol|visera|viseras|cap|caps"],
  Gorro: ["extra", "gorros|gorro de lana|gorro de punto|beanie|beanies"],
  Sombrero: [
    "extra",
    "sombreros|pamela|fedora|bucket hat|sombrero de pescador|hat",
  ],
  Bufanda: ["extra", "bufandas|bufandón|bufandones|scarf|scarves"],
  Pañuelo: ["extra", "pañuelos|fular|fulares|bandana|bandanas|foulard"],
  Reloj: ["extra", "relojes|reloj de pulsera|watch|watches"],
  Corbata: ["extra", "corbatas|tie|ties"],
  Pajarita: ["extra", "pajaritas|corbatín|bow tie"],
  Collar: ["extra", "collares|cadena|cadenas|gargantilla|necklace"],
  Pendientes: ["extra", "pendiente|aretes|aros|earrings"],
  Pulsera: ["extra", "pulseras|brazalete|brazaletes|bracelet"],
  Guantes: ["extra", "guante|manoplas|gloves"],
  Calcetines: ["extra", "calcetín|calcetas|socks"],
  Complemento: ["extra", "complementos|accesorio|accesorios"],
  Otra: ["unknown", "otras"],
} as const satisfies Record<string, readonly [Slot, string]>;
export type Kind = keyof typeof kinds;
export const kindNames = Object.keys(kinds) as Kind[];

const families: Partial<Record<Kind, Kind[]>> = {
  Camisa: ["Camisa vaquera", "Camisa de vestir", "Camisa de manga corta"],
  Camiseta: ["Camiseta de tirantes"],
  Top: ["Crop top", "Top deportivo"],
  Jersey: ["Jersey de cuello alto"],
  Sudadera: ["Sudadera con capucha"],
  Pantalón: [
    "Vaquero",
    "Chino",
    "Cargo",
    "Jogger",
    "Palazzo",
    "Pantalón de vestir",
    "Pantalón de cuero",
    "Leggings",
    "Shorts",
  ],
  Shorts: ["Shorts vaqueros", "Bermudas", "Mallas ciclistas"],
  Falda: [
    "Minifalda",
    "Falda midi",
    "Falda larga",
    "Falda plisada",
    "Falda vaquera",
    "Falda pantalón",
  ],
  Vestido: [
    "Vestido camisero",
    "Vestido corto",
    "Vestido midi",
    "Vestido largo",
    "Vestido de punto",
    "Vestido de fiesta",
  ],
  Mono: ["Mono corto"],
  Chaqueta: [
    "Blazer",
    "Bomber",
    "Chaqueta vaquera",
    "Chaqueta de cuero",
    "Cárdigan",
    "Sobrecamisa",
    "Chubasquero",
    "Forro polar",
  ],
  Abrigo: ["Gabardina", "Parka", "Plumífero"],
  Chaleco: ["Chaleco acolchado", "Chaleco de punto"],
  Zapatillas: ["Zapatillas altas", "Zapatillas de running"],
  Botas: ["Botines", "Botas altas", "Botas militares", "Botas camperas"],
  Botines: ["Botas Chelsea"],
  Zapatos: [
    "Oxford",
    "Derby",
    "Bailarinas",
    "Tacones",
    "Mocasines",
    "Náuticos",
  ],
  Sandalias: ["Chanclas", "Cuñas"],
  Bolso: ["Bandolera", "Bolso de mano", "Tote bag"],
};

export function matchesKind(actual: Kind, requested: Kind): boolean {
  if (requested === "Complemento") return kinds[actual][0] === "extra";
  return (
    actual === requested ||
    !!families[requested]?.some((child) => matchesKind(actual, child))
  );
}
