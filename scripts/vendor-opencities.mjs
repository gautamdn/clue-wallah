// Copies the OpenCities viewer and the race's cities into this repo, prepared the way opencities.dev prepares them.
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
    contents: `export { cut } from "./engine/squares.ts"; export { smallOnes } from "./engine/heavy.ts"; export { pack } from "./engine/pack.ts";
      export { applyEdits, howKnown, flatten } from "./engine/data.ts"; export { STYLES } from "./engine/styles.ts";
      export { placeLandmarks } from "./builder/tour.mjs";`,
    resolveDir: join(src, "packages/opencities/src"), loader: "ts",
  },
  bundle: true, format: "esm", platform: "node", write: false, nodePaths: [join(here, "node_modules")], logLevel: "error",
});
const { cut, smallOnes, pack, applyEdits, howKnown, STYLES, placeLandmarks } = await import(`data:text/javascript;base64,${Buffer.from(helpers.contents).toString("base64")}`);

// 3. Each city, as the site serves it: the map cut into squares, contributors' buildings, and the tour's positions.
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
  const data = json(join(folder, "scene.json")), facts = existsSync(join(folder, "facts.json")) ? json(join(folder, "facts.json")) : {};
  const drawn = applyEdits(data, edits, place.center);
  const { base, spots, rows, details } = cut(drawn, place.center, STYLES[place.style]?.tiles, (b) => howKnown(b, facts, edits), false);
  const later = [];
  for (const [key, own] of rows) {
    const { big, small } = smallOnes(own.p, new Set((own.x ?? []).map(([group]) => group)));
    if (small.length) { Object.assign(own, { p: big, s: true }); later.push([`${key}-small`, JSON.stringify({ b: [], p: small, t: [] })]); }
  }
  const files = [["base-packed", JSON.stringify(pack(base))], ...spots.map((s) => [s.key, JSON.stringify(rows.get(s.key))]), ...[...details].map(([k, parts]) => [k, JSON.stringify(parts)]), ...later];
  const made = "v1", into = join(target, "squares", made);
  mkdirSync(into, { recursive: true });
  for (const [name, text] of files) writeFileSync(join(into, `${name}.json`), text);
  // The whole map stays only as the viewer's fallback; the squares are what loads.
  rmSync(join(target, "scene.json"));
  // Small photos to show while the sharp ones load.
  if (place.photos) for (const n of ["near", "mid", "far"]) cpSync(join(folder, `${n}-small.webp`), join(target, `${n}-first.webp`));
  const landmarks = placeLandmarks(place, drawn, {});
  writeFileSync(join(target, "place.json"), JSON.stringify({ ...place, landmarks, squares: { made, spots, packed: true } }));
  index.push({ id, name: place.name, country: place.country, center: place.center, landmarks: landmarks.map(({ id: lid, name, at }) => ({ id: lid, name, at })), sources: place.sources });
  console.log(`${id}: ${spots.length} squares, ${landmarks.filter((l) => l.at).length}/${landmarks.length} landmarks placed`);
}
writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 1));
