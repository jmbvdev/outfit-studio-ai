import { hasDetail, type Garment } from "./garments";
import { matchesColor, type Color } from "./colors";
import { kinds, matchesKind, type Kind } from "./vocabulary";

export const situations = {
  Sol: "Con sol, doy prioridad a colores claros y tejidos ligeros si no hace frío.",
  Calor: "Para el calor, busco tejidos ligeros y prendas frescas.",
  Frío: "Para el frío, priorizo prendas cálidas y calzado cerrado. Solo añado una capa si el tipo o el tejido indican que abriga.",
  Lluvia: "Para la lluvia, busco calzado cerrado y una capa exterior.",
  Entretiempo: "Para entretiempo, priorizo capas ligeras.",
  "Cena de trabajo":
    "Para una cena de trabajo, busco un punto intermedio entre formal e informal.",
  Oficina: "Para el trabajo, priorizo prendas de vestir.",
  Cena: "Para cenar, doy preferencia a prendas arregladas.",
  Celebración: "Para una celebración, priorizo prendas de fiesta y de vestir.",
  Paseo: "Para caminar, priorizo ropa cómoda y calzado plano.",
  Playa: "Para la playa, busco ropa ligera y calzado abierto.",
  "Tonos tierra": "Doy prioridad a marrones, beige, oliva y terracota.",
};

export type Situation = keyof typeof situations;
export const situationNames = Object.keys(situations) as Situation[];

const cues: Record<string, Situation> = {};
function cue(situation: Situation, words: string) {
  for (const word of words.split(" ")) cues[word] = situation;
}
cue("Sol", "sunny sunshine sun bright");
cue("Frío", "cold winter snow snowy chilly freezing");
cue("Calor", "hot heat summer warm sunnyday");
cue("Lluvia", "rainy raining rain drizzle stormy");
cue("Entretiempo", "autumn spring fall windy");
cue("Oficina", "work office business meeting interview corporate");
cue("Cena", "dinner dining restaurant supper");
cue("Celebración", "party wedding celebration graduation ceremony");
cue("Paseo", "walk walking stroll sightseeing hike");
cue("Playa", "beach pool seaside");
cue("Sol", "sol soleado soleada soleados soleadas solecito");
cue(
  "Calor",
  "calor caluroso calurosa verano veraniego veraniega fresquito fresquita",
);
cue(
  "Frío",
  "frio fria invierno invernal nieve nevando helada helado abrigado abrigada calentito calentita",
);
cue("Lluvia", "lluvia lluvioso lluviosa llueve llover lloviendo tormenta");
cue(
  "Entretiempo",
  "otono primavera entretiempo primaveral otonal fresco fresca",
);
cue(
  "Oficina",
  "trabajo oficina empresa laboral reunion entrevista curro trabajar",
);
cue("Cena", "cena cenar cenando restaurante");
cue("Celebración", "boda fiesta celebracion gala ceremonia graduacion");
cue("Paseo", "paseo pasear caminar caminata turismo excursion");
cue("Playa", "playa piscina costa");

// Only repair a single extra letter in a long context word with a unique meaning.
// Never fuzzy-match a garment or a color in a hard constraint.
function contextFor(word: string) {
  if (Object.hasOwn(cues, word)) return cues[word];
  if (word.length < 7 || word.length > 16) return;
  const possible = new Set<Situation>();
  for (let i = 0; i < word.length; i++) {
    const shorter = word.slice(0, i) + word.slice(i + 1);
    if (Object.hasOwn(cues, shorter)) possible.add(cues[shorter]);
  }
  if (possible.size === 1) return [...possible][0];
}

// Only interpret temperatures with units. Bare numbers can be sizes.
export function readWeather(text: string) {
  const temperatures = new Map<
    string,
    { context: Situation; source: string }
  >();
  const normalized = text.replace(
    /(?<![\w.,])([+-]?\d{1,3}(?:[.,]\d+)?)\s*(?:°\s*[cf]?|º\s*c?|(?:grados|degrees)\b(?:\s+(?:celsius|fahrenheit|[cf])\b)?)(?![a-z])/gi,
    (source, value) => {
      const n = Number(value.replace(",", "."));
      const celsius = /f/i.test(source) ? ((n - 32) * 5) / 9 : n;
      if (celsius < -60 || celsius > 60) return source;
      const key = "temperaturecue" + temperatures.size;
      temperatures.set(key, {
        context:
          celsius <= 12 ? "Frío" : celsius >= 25 ? "Calor" : "Entretiempo",
        source: source.trim(),
      });
      return " " + key + " ";
    },
  );
  return { normalized, temperatures };
}

export function detectSituations(
  words: string[],
  temperatures?: ReturnType<typeof readWeather>["temperatures"],
) {
  const sources: Partial<Record<Situation, string>> = {};
  const consumed = new Set<number>();
  for (const [i, word] of words.entries()) {
    const temp = temperatures?.get(word);
    const context = temp?.context ?? contextFor(word);
    if (context) {
      sources[context] = temp?.source ?? word;
      consumed.add(i);
    }
    if (
      word === "tierra" &&
      ["tonos", "colores", "tono", "color"].includes(words[i - 1])
    ) {
      sources["Tonos tierra"] = word;
      consumed.add(i);
    }
  }
  if (sources.Cena && sources.Oficina) {
    sources["Cena de trabajo"] = sources.Cena + " " + sources.Oficina;
    delete sources.Cena;
    delete sources.Oficina;
  }
  return { contexts: Object.keys(sources) as Situation[], consumed, sources };
}

const warm: Kind[] = [
  "Jersey",
  "Sudadera",
  "Chaleco de punto",
  "Abrigo",
  "Bufanda",
  "Gorro",
  "Botas",
  "Forro polar",
  "Vestido de punto",
];
const light: Kind[] = [
  "Camiseta de tirantes",
  "Shorts",
  "Sandalias",
  "Alpargatas",
  "Vestido corto",
  "Falda midi",
  "Minifalda",
  "Top",
  "Vestido camisero",
];
const tailored: Kind[] = [
  "Camisa",
  "Blusa",
  "Blazer",
  "Chino",
  "Pantalón de vestir",
  "Zapatos",
  "Vestido",
  "Falda midi",
];
const casual: Kind[] = [
  "Sudadera",
  "Jogger",
  "Leggings",
  "Shorts",
  "Top deportivo",
  "Chanclas",
];
const layers: Kind[] = [
  "Cárdigan",
  "Sobrecamisa",
  "Gabardina",
  "Chaqueta vaquera",
  "Blazer",
  "Bomber",
];

export function contextScore(item: Garment, contexts: Situation[]) {
  const is = (options: Kind[]) =>
    options.some((kind) => matchesKind(item.kind, kind));
  const fabric = (...names: string[]) =>
    names.some((name) => hasDetail(item, name));
  const color = (shade: Color) => matchesColor(item, shade);
  const slot = kinds[item.kind][0];
  let points = 0;
  if (
    item.season &&
    ((item.season === "Invierno" && contexts.includes("Frío")) ||
      (item.season === "Verano" && contexts.includes("Calor")) ||
      (["Primavera", "Otoño"].includes(item.season) &&
        contexts.includes("Entretiempo")))
  )
    points += 3;
  if (
    (item.season === "Invierno" && contexts.includes("Calor")) ||
    (item.season === "Verano" && contexts.includes("Frío"))
  )
    points -= 4;
  for (const context of contexts) {
    if (
      ["Cena de trabajo", "Celebración", "Oficina", "Cena"].includes(context)
    ) {
      if (item.style === "Formal") points += 2;
      if (item.style === "Deportivo") points -= 3;
    }
    if (context === "Playa" && contexts.includes("Frío")) continue;

    switch (context) {
      case "Sol":
        if (color("Blanco") || color("Beige") || color("Celeste")) points++;
        if (contexts.includes("Frío") || contexts.includes("Calor")) break;
        if (is(light) || fabric("lino", "algodón")) points += 2;
        if (is(warm)) points -= 2;
        break;
      case "Playa":
      case "Calor":
        if (is(light)) points += 3;
        if (fabric("lino", "algodón", "manga corta")) points += 2;
        if (is(warm) || fabric("lana", "terciopelo", "pana")) points -= 4;
        break;
      case "Frío":
        if (is(warm)) points += 4;
        if (fabric("lana", "cachemira", "pana", "manga larga", "acolchado"))
          points += 2;
        if (is(light) || is(["Chanclas"]) || fabric("lino", "sin mangas"))
          points -= 5;
        if (
          slot === "outer" &&
          is(["Chaqueta de cuero", "Cárdigan", "Chaleco acolchado"])
        )
          points += 2;
        break;
      case "Lluvia":
        if (item.kind === "Chubasquero") points += 6;
        if (is(["Botas", "Gabardina", "Parka"])) points += 3;
        if (is(["Sandalias", "Alpargatas", "Chanclas"]) || fabric("ante"))
          points -= 6;
        break;
      case "Entretiempo":
        if (is(layers)) points += 3;
        if (is(["Camisa", "Vaquero", "Zapatillas", "Mocasines"])) points++;
        break;
      case "Cena de trabajo":
        if (
          is([
            "Blazer",
            "Camisa",
            "Blusa",
            "Mocasines",
            "Chino",
            "Pantalón de vestir",
            "Vestido midi",
            "Falda midi",
            "Botines",
          ])
        )
          points += 3;
        else if (is(["Polo", "Jersey", "Vaquero", "Zapatos", "Vestido"]))
          points += 2;
        if (is(casual) || item.kind === "Vestido de fiesta") points -= 3;
        break;
      case "Oficina":
      case "Cena":
      case "Celebración":
        if (is(tailored) || item.kind === "Pantalón") points += 2;
        if (is(casual)) points -= 2;
        if (
          context === "Celebración" &&
          is(["Vestido de fiesta", "Tacones", "Blazer"])
        )
          points += 3;
        break;
      case "Paseo":
        if (
          is([
            "Zapatillas",
            "Vaquero",
            "Camiseta",
            "Sudadera",
            "Jogger",
            "Leggings",
          ])
        )
          points += 2;
        if (is(["Tacones", "Cuñas"])) points -= 3;
        break;
      case "Tonos tierra":
        if (
          color("Marrón") ||
          color("Beige") ||
          color("Verde oliva") ||
          color("Terracota") ||
          color("Caqui")
        )
          points += 2;
    }
  }
  return points;
}

export function wantsLayer(contexts: Situation[]) {
  return contexts.some((context) =>
    ["Frío", "Lluvia", "Entretiempo"].includes(context),
  );
}
