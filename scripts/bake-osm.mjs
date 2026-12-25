#!/usr/bin/env node
// Bakes a city's real streets, buildings, parks and water from OpenStreetMap into one compact
// JSON file the game loads at start. Run it where Overpass is reachable (the "Bake map data"
// GitHub workflow does). Usage: node scripts/bake-osm.mjs bengaluru
// Output: public/data/<city>.json, coordinates in whole metres east/north of the city origin.
// Map data © OpenStreetMap contributors, ODbL.
import { mkdirSync, writeFileSync } from "node:fs";

const CITIES = {
  bengaluru: { origin: [12.9768, 77.5953], bbox: [12.944, 77.566, 13.004, 77.626] },
  bombay: { origin: [18.932, 72.83], bbox: [18.9185, 72.819, 18.947, 72.84] },
};
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const ROAD_CLASSES = {
  motorway: 1, trunk: 1, primary: 1, motorway_link: 2, trunk_link: 2, primary_link: 2,
  secondary: 2, secondary_link: 3, tertiary: 3, tertiary_link: 3,
  unclassified: 4, residential: 4, living_street: 4, service: 5, pedestrian: 5,
};

const id = process.argv[2] ?? "bengaluru";
const city = CITIES[id];
if (!city) throw new Error(`Unknown city ${id}`);
const [s, w, n, e] = city.bbox;
const bb = `(${s},${w},${n},${e})`;
const query = `[out:json][timeout:240];
(
  way["highway"~"^(${Object.keys(ROAD_CLASSES).join("|")})$"]${bb};
  way["building"]${bb};
  way["leisure"~"^(park|garden|pitch|stadium|golf_course)$"]${bb};
  relation["leisure"~"^(park|garden)$"]${bb};
  way["landuse"~"^(grass|recreation_ground|forest|village_green)$"]${bb};
  way["natural"~"^(water|wood)$"]${bb};
  relation["natural"="water"]${bb};
);
out geom;`;

async function overpass() {
  for (const url of ENDPOINTS) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "clue-wallah-map-bake/1.0" },
          body: "data=" + encodeURIComponent(query),
        });
        if (res.ok) return await res.json();
        console.warn(`${url} answered ${res.status}`);
      } catch (err) {
        console.warn(`${url} failed: ${err.message}`);
      }
      await new Promise((r) => setTimeout(r, 15000));
    }
  }
  throw new Error("No Overpass endpoint answered");
}

const [olat, olon] = city.origin;
const mLat = 110574;
const mLon = 111320 * Math.cos((olat * Math.PI) / 180);
const toXY = (p) => [Math.round((p.lon - olon) * mLon), Math.round((p.lat - olat) * mLat)];

// Douglas-Peucker on integer metre points.
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, bi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i += 1) {
      const [px, py] = pts[i];
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const flat = (pts) => pts.flat();
// Closed rings repeat their first point, which would collapse Douglas-Peucker; simplify the open ring.
function simplifyRing(pts, tol) {
  const open = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.slice(0, -1) : pts;
  return simplify(open, tol);
}
function heightOf(tags, i) {
  const h = parseFloat(tags.height);
  if (h > 0 && h < 300) return Math.round(h);
  const lv = parseFloat(tags["building:levels"]);
  if (lv > 0 && lv < 80) return Math.round(lv * 3.3 + 1);
  // Unknown: a believable low-rise mix, stable per building.
  return 6 + ((i * 2654435761) % 9);
}

// Ways come back whole, so a trunk road can run on for kilometres outside the box.
// Keep only the stretches within a margin of it.
const [minX, minY] = toXY({ lat: s, lon: w });
const [maxX, maxY] = toXY({ lat: n, lon: e });
const MARGIN = 250;
const near = ([x, y]) => x > minX - MARGIN && x < maxX + MARGIN && y > minY - MARGIN && y < maxY + MARGIN;
function clipLine(pts) {
  const parts = [];
  let cur = [];
  for (const p of pts) {
    if (near(p)) cur.push(p);
    else if (cur.length) {
      cur.push(p);
      parts.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) parts.push(cur);
  return parts.filter((x) => x.length > 1);
}

const data = await overpass();
const out = { city: id, origin: city.origin, bbox: city.bbox, credit: "© OpenStreetMap contributors", roads: [], buildings: [], green: [], water: [] };
let bi = 0;
for (const el of data.elements) {
  const tags = el.tags ?? {};
  const rings = el.type === "way" ? [el.geometry] : (el.members ?? []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry);
  for (const ring of rings) {
    if (!ring || ring.length < 2) continue;
    const pts = ring.map(toXY);
    if (tags.highway && ROAD_CLASSES[tags.highway]) {
      for (const part of clipLine(pts)) out.roads.push({ c: ROAD_CLASSES[tags.highway], n: tags.name ?? "", p: flat(simplify(part, 1.5)) });
    } else if (!pts.some(near)) {
      continue;
    } else if (tags.building) {
      const sp = simplifyRing(pts, 0.8);
      if (sp.length >= 3) out.buildings.push({ h: heightOf(tags, bi++), p: flat(sp) });
    } else if (tags.natural === "water" || tags.water) {
      const sp = simplifyRing(pts, 2);
      if (sp.length >= 3) out.water.push({ p: flat(sp) });
    } else if (tags.leisure || tags.landuse || tags.natural === "wood") {
      const sp = simplifyRing(pts, 2);
      if (sp.length >= 3) out.green.push({ p: flat(sp) });
    }
  }
}
mkdirSync("public/data", { recursive: true });
const json = JSON.stringify(out);
writeFileSync(`public/data/${id}.json`, json);
console.log(`${id}: ${out.roads.length} roads, ${out.buildings.length} buildings, ${out.green.length} green, ${out.water.length} water, ${(json.length / 1e6).toFixed(2)} MB`);
