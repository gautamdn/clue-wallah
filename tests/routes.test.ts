// Every route must be rideable on the real map: real places, sane spacing, a start clear of every
// beacon, and a driver who follows the road network must reach each answer in a few minutes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { CITIES } from "../src/cities/index.ts";
import { dist, LocalFrame, type Vec } from "../src/engine/frame.ts";
import { gradeConnect } from "../src/engine/grade.ts";
import { CHECK_IN_METRES, RideGame, radiusOf } from "../src/engine/ride.ts";
import { CityMap, type BakedMap } from "../src/world/citymap.ts";
import { RoadGrid } from "../src/world/router.ts";

const GENERIC = new Set(["the", "of", "st", "cathedral", "church", "station", "market", "park", "stadium", "road", "street", "palace", "hall", "museum", "lake", "cinema", "house", "fort", "summer", "sultans"]);

function distinctiveWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .split(" ")
    .filter((w) => w.length > 2 && !GENERIC.has(w));
}

for (const city of CITIES) {
  const file = new URL(`../public/data/${city.id}.json`, import.meta.url);
  const baked = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as BakedMap) : null;
  const map = baked ? new CityMap(baked, true) : null;
  const frame = map?.frame ?? new LocalFrame(city.start.lat, city.start.lon);
  const grid = baked ? new RoadGrid(baked) : null;

  test(`${city.name}: places sit inside the map and apart from each other`, () => {
    const ids = new Set<string>();
    for (const p of city.places) {
      assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
      ids.add(p.id);
      const b = city.bounds;
      assert.ok(p.lat > b.south && p.lat < b.north && p.lon > b.west && p.lon < b.east, `${p.name} is off the map`);
      for (const q of city.places) {
        if (q === p) continue;
        const d = dist(frame.toLocal(p.lat, p.lon), frame.toLocal(q.lat, q.lon));
        assert.ok(d >= radiusOf(p) + radiusOf(q) + 20, `${p.name} and ${q.name} are only ${Math.round(d)} m apart`);
      }
    }
  });

  for (const route of city.routes) {
    test(`${city.name} / ${route.title}: rideable on real roads, and fair`, () => {
      const start = route.start ?? city.start;
      for (const p of city.places) {
        const d = dist(frame.toLocal(start.lat, start.lon), frame.toLocal(p.lat, p.lon));
        assert.ok(d > radiusOf(p) + 40, `start is on top of ${p.name}`);
      }
      const game = new RideGame(city, route, frame, map);
      let rideSeconds = 0;
      let roadMetres = 0;
      for (let i = 0; i < route.stops.length; i += 1) {
        const stop = route.stops[i]!;
        const place = city.places.find((p) => p.id === stop.answer)!;
        for (const word of distinctiveWords(place.name)) {
          assert.ok(!new RegExp(`\\b${word}`, "i").test(stop.clue), `clue ${i + 1} says "${word}"`);
        }
        assert.ok(stop.learn.length > 40 && stop.sources.length > 0, `stop ${i + 1} needs a learn line and a source`);
        const goal = frame.toLocal(place.lat, place.lon);
        const path = grid ? grid.path(game.pos, goal) : [goal];
        assert.ok(path, `no road to ${place.name}`);
        for (let j = 1; j < path.length; j += 1) roadMetres += dist(path[j - 1]!, path[j]!);
        let k = 0;
        let ticks = 0;
        while (game.phase === "riding" && ticks < 60 * 600) {
          while (k < path.length - 1 && dist(path[k]!, game.pos) < 14) k += 1;
          const target: Vec = path[Math.min(path.length - 1, k + 2)]!;
          game.step(1 / 60, { target });
          ticks += 1;
        }
        rideSeconds += ticks / 60;
        assert.equal(game.phase, "reveal", `never reached stop ${i + 1}, ${place.name}`);
        game.nextStop();
      }
      assert.equal(game.phase, "connect");
      assert.ok(!gradeConnect("something unrelated", route.connect.accept));
      assert.ok(gradeConnect(route.connect.accept[0]!, route.connect.accept));
      // The autopilot keeps to roads; players can cut across parks, so they ride faster than this.
      // Gautam's bar: every live ride takes under four minutes of driving.
      const limit = city.status === "live" ? 240 : 900;
      assert.ok(rideSeconds < limit, `${Math.round(rideSeconds)} s of riding is too long`);
      console.log(`  ${city.short} ${route.title}: ${(roadMetres / 1000).toFixed(1)} km by road, ${Math.round(rideSeconds)} s of riding`);
    });
  }
}
