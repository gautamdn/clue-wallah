// Copies the OpenCities viewer and the race's cities into this repo.
// Usage: node scripts/vendor-opencities.mjs <path to an OpenCities checkout>
// OpenCities: https://github.com/william-wei-zhu/opencities (code MIT, city data ODbL). See vendor/opencities/VENDORED.md.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

export const PLACES = ["in/mumbai", "jp/tokyo", "fr/paris", "us/new-york", "br/rio-de-janeiro"];

const here = join(dirname(fileURLToPath(import.meta.url)), ".."), src = resolve(process.argv[2] ?? "");
if (!existsSync(join(src, "packages/opencities/src/engine/view.ts"))) throw new Error("Give the path to an OpenCities checkout.");
const json = (f) => JSON.parse(readFileSync(f, "utf8"));

// 1. The viewer, as it is, plus our own runner in place of the avatars that OpenCities may not share.
const vendor = join(here, "vendor/opencities"), engine = join(vendor, "engine");
rmSync(engine, { recursive: true, force: true });
cpSync(join(src, "packages/opencities/src/engine"), engine, { recursive: true });
for (const f of ["LICENSE", "DATA-LICENSE.md"]) cpSync(join(src, f), join(vendor, f));
cpSync(join(vendor, "overrides"), engine, { recursive: true });
mkdirSync(join(here, "public/opencities/drive"), { recursive: true });
cpSync(join(src, "site/public/drive/car.bin"), join(here, "public/opencities/drive/car.bin"));

// 2. The helpers opencities.dev uses to prepare a place, bundled with this repo's copy of three.js.
const { outputFiles: [helpers] } = await build({
  stdin: {
    contents: `export { applyEdits } from "./engine/data.ts"; export { placeLandmarks } from "./builder/tour.mjs";`,
    resolveDir: join(src, "packages/opencities/src"), loader: "ts",
  },
  bundle: true, format: "esm", platform: "node", write: false, nodePaths: [join(here, "node_modules")], logLevel: "error",
});
const { applyEdits, placeLandmarks } = await import(`data:text/javascript;base64,${Buffer.from(helpers.contents).toString("base64")}`);

// 3. Each city: its map, contributors' buildings, and the tour's positions.
const out = join(here, "public/places");
rmSync(out, { recursive: true, force: true });
const read = (folder, kind) => (existsSync(join(folder, kind)) ? readdirSync(join(folder, kind)).filter((f) => f.endsWith(".json")).map((f) => json(join(folder, kind, f))) : []);
const index = [];
for (const id of PLACES) {
  const folder = join(src, "places", id), target = join(out, id), place = json(join(folder, "place.json"));
  cpSync(folder, target, { recursive: true, filter: (f) => !/\/(buildings|businesses|bridges|models|about\.json|border\.json|preview\.jpg)$/.test(f) });
  const edits = { buildings: Object.fromEntries(read(folder, "buildings").map((b) => [b.id, b])), businesses: read(folder, "businesses") };
  writeFileSync(join(target, "edits.json"), JSON.stringify(edits));
  writeFileSync(join(target, "edits-light.json"), JSON.stringify({ ...edits, buildings: Object.fromEntries(Object.entries(edits.buildings).map(([k, { sections, ...b }]) => [k, b])) }));
  // The viewer opens the whole map and cuts it into squares in the browser, as it does for OpenCities' plain-data embeds.
  // That keeps each city to a couple of dozen files.
  const drawn = applyEdits(json(join(folder, "scene.json")), edits, place.center);
  const landmarks = placeLandmarks(place, drawn, {});
  writeFileSync(join(target, "place.json"), JSON.stringify({ ...place, landmarks }));
  index.push({ id, name: place.name, country: place.country, center: place.center, landmarks: landmarks.map(({ id: lid, name, at }) => ({ id: lid, name, at })), sources: place.sources });
  console.log(`${id}: ${landmarks.filter((l) => l.at).length}/${landmarks.length} landmarks placed`);
}
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 1));
