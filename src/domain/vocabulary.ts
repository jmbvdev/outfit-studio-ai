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
const vocabulary = {
  Camisa: [
    "top",
    "camisas|shirt|shirts|button down shirt|button up|button down|button up shirt|camisa abotonada|camisa de botones",
  ],
  "Camisa vaquera": [
    "top",
    "camisas vaqueras|camisa denim|camisa de jean|camisa de mezclilla|camisa de denim|denim shirt|western denim shirt|chambray shirt|camisa tejana|camisola vaquera",
  ],
  "Camisa de vestir": [
    "top",
    "camisas de vestir|camisa formal|camisa oxford|dress shirt|formal shirt|oxford shirt|business shirt|camisa de traje",
  ],
  Camiseta: [
    "top",
    "camisetas|remera|remeras|playera|playeras|polera|poleras|t shirt|t shirts|tshirt|tee|tees|t shirt top|crewneck tee|crew neck tee|camiseta básica",
  ],
  "Camiseta de tirantes": [
    "top",
    "camisetas de tirantes|musculosa|musculosas|tank top|tank tops|camiseta de asas|tank|singlet|sleeveless tee|sleeveless t shirt|muscle tee",
  ],
  Blusa: ["top", "blusas|blouse|blouses|blusón|camisola|peasant blouse"],
  Top: [
    "top",
    "tops|top de tirantes|top lencero|cami|camisole|spaghetti strap top|top de asas",
  ],
  "Crop top": [
    "top",
    "crop tops|croptop|croptops|top corto|tops cortos|camiseta corta|cropped top|cropped tee|crop tee|top cropped",
  ],
  "Top deportivo": [
    "top",
    "tops deportivos|sujetador deportivo|sujetadores deportivos|sports bra|athletic top|gym top|workout top|bra deportivo",
  ],
  Body: ["top", "bodies|bodys|bodysuit|bodysuits|leotard|maillot|body suit"],
  Polo: [
    "top",
    "polos|polo shirt|chomba|chombas|polo shirts|camiseta polo|camiseta tipo polo",
  ],
  Jersey: [
    "top",
    "jerseis|jerseys|suéter|suéteres|pulóver|pulóveres|sweater|sweaters|chompa|chompas|jumper|pullover|knit sweater|knitted jumper|jersey de punto",
  ],
  "Jersey de cuello alto": [
    "top",
    "jersey cuello alto|jerseis de cuello alto|jersey de cuello vuelto|suéter de cuello alto|jersey de cuello de cisne|turtleneck|turtleneck sweater|roll neck jumper|polo neck|jersey de cuello cisne",
  ],
  "Chaleco de punto": [
    "top",
    "chalecos de punto|chaleco de lana|sweater vest|chaleco tejido|knitted vest|knit vest|sleeveless sweater|chaleco de tricot",
  ],
  Sudadera: [
    "top",
    "sudaderas|sweatshirt|sweatshirts|buzo|buzos|crewneck sweatshirt|crew neck sweatshirt|sweat shirt|sudadera sin capucha",
  ],
  "Sudadera con capucha": [
    "top",
    "sudaderas con capucha|hoodie|hoodies|buzo con capucha|sudadera de capucha|hooded sweatshirt|hooded jumper|hoody|sudadera capucha",
  ],
  "Camisa de manga corta": [
    "top",
    "camisas de manga corta|camisa manga corta|camisa hawaiana|guayabera|short sleeved shirt|camp shirt|hawaiian shirt|camisas hawaianas",
  ],

  Pantalón: [
    "bottom",
    "pantalones|pants|trousers|pantalón largo|pantalones largos|pant|trouser|slacks|pares de pantalones",
  ],
  Vaquero: [
    "bottom",
    "vaqueros|jean|jeans|tejano|tejanos|pantalón vaquero|pantalones vaqueros|pantalón de mezclilla|denim jeans|pantalón denim|pantalones denim|denim pants|denim trousers|denims|pantalones tejanos",
  ],
  Chino: [
    "bottom",
    "chinos|pantalón chino|pantalones chinos|chino pants|chino trousers|khakis|pantalones tipo chino",
  ],
  Cargo: [
    "bottom",
    "cargos|pantalón cargo|pantalones cargo|pantalones cargos|cargo pants|pantalón multibolsillos|cargo trousers|cargo pant|utility pants|pantalón de bolsillos",
  ],
  Jogger: [
    "bottom",
    "joggers|pantalón jogger|pantalones jogger|pantalones joggers|pantalón de chándal|pantalones de chándal|sweatpants|track pants|tracksuit bottoms|sweat pants|jogging bottoms|pantalón deportivo",
  ],
  Palazzo: [
    "bottom",
    "palazzos|pantalón palazzo|pantalones palazzo|palazzo pants|wide leg palazzo pants|palazzo trousers|pantalón palazo",
  ],
  "Pantalón de vestir": [
    "bottom",
    "pantalones de vestir|pantalón de traje|pantalones de traje|pantalón de pinzas|pantalones de pinzas|pantalón sastre|pantalón formal|dress pants|dress trousers|suit pants|suit trousers|tailored trousers|pantalón de vestir formal",
  ],
  "Pantalón de cuero": [
    "bottom",
    "pantalones de cuero|pantalones de piel|pantalón de piel|leather pants|leather trousers|pantalón efecto piel",
  ],
  Leggings: [
    "bottom",
    "legging|leggin|leggins|malla|mallas|licras|calzas|yoga pants|tights|yoga leggings|gym leggings|mallas deportivas",
  ],
  Shorts: [
    "bottom",
    "short|pantalón corto|pantalones cortos|short pants|pantaloneta|pantalonetas|sport shorts|gym shorts",
  ],
  Bermudas: [
    "bottom",
    "bermuda|pantalón bermuda|pantalones bermudas|bermuda shorts|knee length shorts|walking shorts",
  ],
  "Shorts vaqueros": [
    "bottom",
    "short vaquero|shorts de jean|shorts denim|pantalones cortos vaqueros|denim shorts|jean shorts|denim cutoffs|jorts|shorts de mezclilla",
  ],
  "Mallas ciclistas": [
    "bottom",
    "ciclistas|shorts ciclistas|biker shorts|cycling shorts|bike shorts|bicycle shorts|licras de ciclismo",
  ],
  Falda: [
    "bottom",
    "faldas|pollera|polleras|skirt|skirts|a line skirt|pencil skirt|falda tubo|falda lápiz",
  ],
  Minifalda: [
    "bottom",
    "minifaldas|mini falda|mini faldas|falda mini|falda corta|faldas cortas|miniskirt|mini skirt|short skirt|pollera corta",
  ],
  "Falda midi": [
    "bottom",
    "faldas midi|falda de media pierna|midi skirt|mid length skirt|pollera midi",
  ],
  "Falda larga": [
    "bottom",
    "faldas largas|falda maxi|maxifalda|maxifaldas|maxi skirt|long skirt|floor length skirt|pollera larga",
  ],
  "Falda plisada": [
    "bottom",
    "faldas plisadas|falda de tablas|pleated skirt|pleated midi skirt|falda de pliegues|falda tableada",
  ],
  "Falda vaquera": [
    "bottom",
    "faldas vaqueras|falda denim|falda de mezclilla|falda de jean|denim skirt|jean skirt|falda tejana",
  ],
  "Falda pantalón": [
    "bottom",
    "faldas pantalón|falda short|skort|skorts|wrap skort|falda con pantalón",
  ],

  Vestido: [
    "dress",
    "vestidos|dress|dresses|sundress|slip dress|wrap dress|vestido cruzado",
  ],
  "Vestido camisero": [
    "dress",
    "vestidos camiseros|shirt dress|vestido camisa|shirtdress|button down dress|vestido tipo camisa",
  ],
  "Vestido corto": [
    "dress",
    "vestidos cortos|minivestido|minivestidos|vestido mini|mini dress|short dress|mini vestido",
  ],
  "Vestido midi": [
    "dress",
    "vestidos midi|midi dress|mid length dress|vestido a media pierna",
  ],
  "Vestido largo": [
    "dress",
    "vestidos largos|vestido maxi|maxivestido|maxivestidos|maxi dress|long dress|maxi vestido|floor length dress",
  ],
  "Vestido de punto": [
    "dress",
    "vestidos de punto|vestido de lana|knit dress|vestido tejido|knitted dress|sweater dress|jersey dress",
  ],
  "Vestido de fiesta": [
    "dress",
    "vestidos de fiesta|vestido de noche|vestido de cóctel|vestido de gala|evening dress|party dress|cocktail dress|gown|evening gown|vestido de ceremonia",
  ],
  Mono: [
    "dress",
    "monos|enterizo|enterizos|jumpsuit|jumpsuits|mono largo|overalls|boiler suit|mameluco|petos|peto",
  ],
  "Mono corto": [
    "dress",
    "monos cortos|playsuit|romper|enterizo corto|short jumpsuit|short overalls|playsuits",
  ],

  Chaqueta: [
    "outer",
    "chaquetas|cazadora|cazadoras|chamarra|chamarras|campera|camperas|jacket|jackets|zip jacket|harrington|wind jacket|chaquetilla",
  ],
  Blazer: [
    "outer",
    "blazers|americana|americanas|saco de vestir|chaqueta de traje|bléiser|bleisers|sport coat|suit jacket|sports jacket|saco|chaqueta sastre",
  ],
  Bomber: [
    "outer",
    "bombers|chaqueta bomber|cazadora bomber|bomber jacket|chaqueta de aviador|flight jacket|aviator jacket|bómber de aviador",
  ],
  "Chaqueta vaquera": [
    "outer",
    "chaquetas vaqueras|cazadora vaquera|cazadoras vaqueras|chaqueta denim|chaqueta de denim|cazadora denim|chaqueta de mezclilla|chaqueta de jean|denim jacket|jean jacket|trucker jacket|chaqueta tejana|chamarra de mezclilla",
  ],
  "Chaqueta de cuero": [
    "outer",
    "chaquetas de cuero|chaqueta de piel|cazadora de cuero|cazadora de piel|biker|bikers|chaqueta biker|perfecto de cuero|leather jacket|biker jacket|leather biker jacket|moto jacket|chupa de cuero",
  ],
  Cárdigan: [
    "outer",
    "cárdigans|cardiganes|rebeca|rebecas|chaqueta de punto|chaquetas de punto|cardigan sweater|knit cardigan|chaqueta de lana|rebeca de punto",
  ],
  Sobrecamisa: [
    "outer",
    "sobrecamisas|sobre camisa|sobre camisas|overshirt|overshirts|shacket|shirt jacket|camisa chaqueta|sobre camisa de franela",
  ],
  Chaleco: [
    "outer",
    "chalecos|chaleco de vestir|chaleco de traje|vest|waistcoat|suit vest|waistcoats|gilet",
  ],
  "Chaleco acolchado": [
    "outer",
    "chalecos acolchados|chaleco de plumas|plumífero sin mangas|puffer vest|padded vest|down vest|quilted vest|chaleco puffer",
  ],
  Abrigo: [
    "outer",
    "abrigos|tapado|tapados|coat|coats|overcoat|long coat|pea coat|peacoat|gabán|chaquetón",
  ],
  Gabardina: [
    "outer",
    "gabardinas|trench|trench coat|trenchcoat|trench coats|gabán impermeable|gabardina larga",
  ],
  Parka: [
    "outer",
    "parkas|anorak|anoraks|hooded parka|winter parka|parka de invierno",
  ],
  Plumífero: [
    "outer",
    "plumíferos|plumas|abrigo de plumas|chaqueta de plumas|abrigo acolchado|chaqueta acolchada|puffer|puffer jacket|down jacket|down coat|puffer coat|quilted jacket|plumón",
  ],
  Chubasquero: [
    "outer",
    "chubasqueros|impermeable|impermeables|raincoat|cortavientos|windbreaker|rain jacket|rain coat|waterproof jacket|cortaviento",
  ],
  "Forro polar": [
    "outer",
    "forros polares|chaqueta polar|fleece|polar|fleece jacket|polar fleece|chaqueta de forro polar",
  ],
  Poncho: ["outer", "ponchos|capa|capas|cape|capes|poncho de lana"],

  Zapatillas: [
    "shoes",
    "zapatilla|deportiva|deportivas|sneaker|sneakers|tenis|bamba|bambas|zapas|playeros|trainers|zapatillas deportivas|zapatillas de deporte|kicks|tennis shoes|athletic shoes|gym shoes|zapatillas de tenis|zapas deportivas",
  ],
  "Zapatillas de running": [
    "shoes",
    "zapatillas de correr|zapatillas para correr|deportivas de running|running shoes|running sneakers|running trainers|runners|zapatillas running",
  ],
  "Zapatillas altas": [
    "shoes",
    "zapatillas de caña alta|sneakers altas|high tops|high top sneakers|high top shoes|high top trainers|bambas altas",
  ],
  Mocasines: [
    "shoes",
    "mocasín|loafer|loafers|penny loafers|penny loafer|moccasins|moccasin|mocasines de vestir",
  ],
  Náuticos: [
    "shoes",
    "náutico|zapatos náuticos|boat shoes|deck shoes|boat shoe|náuticos de piel",
  ],
  Botas: ["shoes", "bota|boot|boots|work boots|winter boots|botas de invierno"],
  Botines: [
    "shoes",
    "botín|botitas|ankle boots|ankle boot|booties|botas cortas",
  ],
  "Botas Chelsea": [
    "shoes",
    "botines chelsea|botín chelsea|bota chelsea|chelsea|chelsea boots|chelsea boot|botas tipo chelsea",
  ],
  "Botas altas": [
    "shoes",
    "botas de caña alta|botas hasta la rodilla|mosqueteras|botas mosqueteras|tall boots|knee high boots|over the knee boots",
  ],
  "Botas militares": [
    "shoes",
    "botas de combate|combat boots|botines militares|military boots|army boots|botas tácticas",
  ],
  "Botas camperas": [
    "shoes",
    "botas cowboy|botas vaqueras|botines cowboy|cowboy boots|western boots|cowboy boot|botas country",
  ],
  Sandalias: [
    "shoes",
    "sandalia|sandals|sandal|flat sandals|strappy sandals|sandalias planas",
  ],
  Chanclas: [
    "shoes",
    "chancla|chancletas|flip flops|ojotas|slides|flip flop|sliders|chancla de playa",
  ],
  Zapatos: [
    "shoes",
    "zapato|zapatos de vestir|zapato de vestir|shoes|dress shoes|formal shoes|zapatos formales",
  ],
  Oxford: [
    "shoes",
    "oxfords|zapatos oxford|zapato oxford|zapatos de cordones|oxford shoes|brogues|oxford brogues",
  ],
  Derby: [
    "shoes",
    "derbis|derbys|zapatos derby|zapato derby|derby shoes|derby shoe|bluchers",
  ],
  Tacones: [
    "shoes",
    "tacón|zapatos de tacón|zapatos de tacones|tacones altos|stilettos|salones|zapatos de salón|heels|pumps|high heels|stiletto|stiletto heels|zapatos altos",
  ],
  Bailarinas: [
    "shoes",
    "bailarina|balerinas|manoletinas|ballet flats|balerina|flats|ballet shoes|bailarinas planas",
  ],
  Alpargatas: [
    "shoes",
    "alpargata|esparteñas|espadrilles|espadrille|espadrille flats|zapatos de esparto",
  ],
  Zuecos: ["shoes", "zueco|clogs|mules|clog|mule"],
  Cuñas: [
    "shoes",
    "cuña|sandalias de cuña|wedges|wedge sandals|wedge heels|sandalias con cuña",
  ],

  Bolso: [
    "extra",
    "bolsos|bolsa|bolsas|bag|bags|handbag|cartera|carteras|purse|shoulder bag|handbags|bolso de hombro",
  ],
  "Tote bag": [
    "extra",
    "totes|tote|tote bags|bolsa de tela|bolso tote|bolsas de tela|canvas tote|shopper|bolso shopper",
  ],
  Mochila: [
    "extra",
    "mochilas|morral|morrales|backpack|backpacks|rucksack|knapsack|macuto",
  ],
  Bandolera: [
    "extra",
    "bandoleras|bolso bandolera|bolso cruzado|crossbody|crossbody bag|sling bag|cross body bag|bolso de bandolera",
  ],
  Riñonera: [
    "extra",
    "riñoneras|cangurera|cangureras|fanny pack|belt bag|waist bag|bum bag|waist pack",
  ],
  "Bolso de mano": [
    "extra",
    "bolsos de mano|clutch|clutches|bolso de fiesta|clutch bag|evening bag|cartera de mano",
  ],
  Cinturón: [
    "extra",
    "cinturones|cinto|cintos|correa|correas|belt|belts|waist belt|dress belt|cinturón de vestir",
  ],
  "Gafas de sol": [
    "extra",
    "gafas|lentes de sol|anteojos de sol|sunglasses|gafas oscuras|shades|sun glasses|lentes oscuros",
  ],
  Gorra: [
    "extra",
    "gorras|gorra de béisbol|visera|viseras|cap|caps|baseball cap|baseball hat|gorra deportiva",
  ],
  Gorro: [
    "extra",
    "gorros|gorro de lana|gorro de punto|beanie|beanies|knit hat|wool hat|winter hat",
  ],
  Sombrero: [
    "extra",
    "sombreros|pamela|fedora|bucket hat|sombrero de pescador|hat|sun hat|wide brim hat|sombrero de ala ancha",
  ],
  Bufanda: [
    "extra",
    "bufandas|bufandón|bufandones|scarf|scarves|winter scarf|knitted scarf|bufanda tejida",
  ],
  Pañuelo: [
    "extra",
    "pañuelos|fular|fulares|bandana|bandanas|foulard|neckerchief|headscarf|kerchief|pañuelo de cuello",
  ],
  Reloj: [
    "extra",
    "relojes|reloj de pulsera|watch|watches|wristwatch|wrist watch|smartwatch",
  ],
  Corbata: ["extra", "corbatas|tie|ties|necktie|neck tie|corbata de vestir"],
  Pajarita: [
    "extra",
    "pajaritas|corbatín|bow tie|bowtie|bow ties|moño de vestir",
  ],
  Collar: [
    "extra",
    "collares|cadena|cadenas|gargantilla|necklace|pendant|chain|chain necklace|choker|colgante",
  ],
  Pendientes: [
    "extra",
    "pendiente|aretes|aros|earrings|earring|hoops|hoop earrings|studs",
  ],
  Pulsera: [
    "extra",
    "pulseras|brazalete|brazaletes|bracelet|bangle|cuff bracelet|brazaletes de metal",
  ],
  Guantes: ["extra", "guante|manoplas|gloves|mittens|glove|winter gloves"],
  Calcetines: ["extra", "calcetín|calcetas|socks|sock|ankle socks|medias"],
  Complemento: [
    "extra",
    "complementos|accesorio|accesorios|accessory|accessories|accesorio de moda",
  ],
  Otra: ["unknown", "otras"],
} as const satisfies Record<string, readonly [Slot, string]>;
export type Kind = keyof typeof vocabulary;
// Spanish product listings frequently put the collection after the type.
export const kinds = Object.fromEntries(
  Object.entries(vocabulary).map(([label, [slot, aliases]]) => {
    const names: string[] = [aliases];
    if (slot !== "unknown") {
      for (const suffix of [
        "de mujer",
        "de hombre",
        "unisex",
        "para mujer",
        "para hombre",
      ])
        names.push(label + " " + suffix);
    }
    return [label, [slot, names.join("|")] as readonly [Slot, string]];
  }),
) as Record<Kind, readonly [Slot, string]>;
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
