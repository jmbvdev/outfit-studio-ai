// Run from the project root using Node 24+ with sharp available locally.
// Only the compact index is included in the website.
import { readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { visualSignature } from "../src/catalog/visualMatch.ts";

const sharp = createRequire(import.meta.url)("sharp");
const dir = "public/catalog";
const files = (await readdir(dir)).filter((name) =>
  /^base-\d+\.webp$/.test(name),
);
const signatures = [];
for (let id = 0; id < files.length; id++) {
  const { data, info } = await sharp(dir + "/base-" + id + ".webp")
    .resize(96, 96, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  signatures.push(visualSignature({ ...info, data }) ?? []);
}
await writeFile(
  "src/catalog/catalogIndex.json",
  "[\n" + signatures.map((s) => "  " + JSON.stringify(s)).join(",\n") + "\n]\n",
);
