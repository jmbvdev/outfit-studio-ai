// Ordered by source silhouette. Each entry describes rendered local assets,
// not a claim about what the user's garment is made of.
const groups: [number[], string[]][] = [
  [
    [0, 2, 16],
    ["lino", "denim", "satén"],
  ],
  [
    [1, 18, 28, 35, 49],
    ["pana", "lona", "sarga"],
  ],
  [
    [3, 4, 7, 9, 10],
    ["canalé", "punto", "lino"],
  ],
  [
    [5, 6, 37, 38, 39, 40, 41, 43, 44, 45],
    ["satén", "terciopelo", "lino"],
  ],
  [
    [8, 21, 25, 29],
    ["canalé", "nailon", "malla"],
  ],
  [
    [11, 12, 13, 42, 51, 61, 94, 96, 105],
    ["canalé", "punto", "lana"],
  ],
  [
    [14, 15, 60, 128],
    ["canalé", "lana", "nailon"],
  ],
  [
    [17, 19, 20, 22, 23, 26, 27],
    ["pana", "lino", "sarga"],
  ],
  [
    [24, 50, 91, 104],
    ["ante", "charol", "cuero"],
  ],
  [
    [30, 31, 32, 33, 34, 36],
    ["tweed", "satén", "pana"],
  ],
  [
    [46, 48, 53, 57, 59],
    ["acolchado", "ante", "nailon"],
  ],
  [
    [47, 52, 55, 56],
    ["tweed", "espiga", "terciopelo"],
  ],
  [
    [54, 58],
    ["nailon", "cuero", "lana"],
  ],
  [
    [64, 65, 66, 68, 81, 82, 83, 84],
    ["lona", "ante", "malla"],
  ],
  [
    [67, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80],
    ["ante", "charol", "cuero"],
  ],
  [
    [85, 86, 87, 88, 89, 90],
    ["acolchado", "lona", "cuero"],
  ],
  [
    [93, 95],
    ["lona", "pana", "tweed"],
  ],
  [
    [99, 100],
    ["satén", "espiga", "punto"],
  ],
  [[97], ["satén", "lino"]],
  [
    [92, 98, 101, 102, 103],
    ["metal pulido", "metal cepillado"],
  ],
];

// IDs are saved in wardrobe backups. Append future groups after this range.
export const finishes = new Map<number, Map<number, string>>();
export const finishLabels = new Map<number, string>([
  [46, "Cuello camisero · Cremallera"],
  [47, "Solapas · Botones"],
  [48, "Cuello redondo · Cremallera"],
  [49, "Denim · Botones"],
  [50, "Cuero · Cremallera"],
  [58, "Cuello alto · Acolchado"],
  [60, "Cuello alto · Polar"],
  [128, "Media cremallera · Textura lisa"],
]);
let next = 129;
for (const [sources, materials] of groups) {
  for (const source of sources) {
    const variants = new Map<number, string>();
    for (const material of materials) {
      finishLabels.set(next, material[0].toUpperCase() + material.slice(1));
      variants.set(next++, material);
    }
    finishes.set(source, variants);
  }
}
