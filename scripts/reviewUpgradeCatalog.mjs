import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import { reviewCatalog } from "../src/features/upgrades/catalog.ts";

const directory = new URL("../src/features/upgrades/", import.meta.url);
const active = new URL("active.json", directory);
const archive = new URL("archive/", directory);
const read = (file) => reviewCatalog(JSON.parse(readFileSync(file, "utf8")));
const [file, command] = process.argv.slice(2);
const current = read(active);
const next = read(file || active);
const previous = new Map(current.items.map((item) => [item.id, item]));
console.log(current.version, "→", next.version, next.updated);
for (const item of next.items) {
  const prior = previous.get(item.id);
  if (JSON.stringify(prior) !== JSON.stringify(item))
    console.log(prior ? "Change" : "Add", prior ?? "", item);
  previous.delete(item.id);
}
for (const id of previous.keys()) console.log("Remove", id);
if (command === "--activate") {
  mkdirSync(archive, { recursive: true });
  const archived = (version) => new URL(version + ".json", archive);
  if (
    current.version === next.version ||
    existsSync(archived(next.version)) ||
    next.updated < current.updated
  )
    throw new Error(
      "Use a new snapshot version and a non-decreasing update time",
    );
  const save = (path, data) =>
    writeFileSync(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
  const backup = archived(current.version);
  if (!existsSync(backup)) save(backup, current);
  if (JSON.stringify(read(backup)) !== JSON.stringify(current))
    throw new Error("Archive conflict");
  const temp = new URL(next.version + ".tmp", directory);
  save(temp, next);
  renameSync(temp, active);
}
