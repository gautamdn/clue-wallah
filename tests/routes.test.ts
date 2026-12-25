// Every route in every city must be rideable: real places, sane spacing, a clean start, and
// a simulated rider who heads straight for each answer must finish in a few minutes of riding.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CITIES } from "../src/cities/index.ts";
import { CHECK_IN_METRES, RideGame } from "../src/engine/ride.ts";
import { haversine, project } from "../src/engine/geo.ts";
import { gradeConnect } from "../src/engine/grade.ts";

const GENERIC = new Set(["the", "of", "st", "cathedral", "church", "station", "market", "park", "stadium", "road", "street", "palace", "hall", "museum", "lake", "cinema", "house", "fort", "summer"]);

function distinctiveWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .split(" ")
    .filter((w) => w.length > 2 && !GENERIC.has(w));
}

for (const city of CITIES) {
  test(`${city.name}: places sit inside the map and apart from each other`, () => {
    const ids = new Set<string>();
    for (const p of city.places) {
      assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
      ids.add(p.id);
      const b = city.bounds;
      assert.ok(p.lat > b.south && p.lat < b.north && p.lon > b.west && p.lon < b.east, `${p.name} is off the map`);
      for (const q of city.places) {
        if (q === p) continue;
        const d = haversine(p.lat, p.lon, q.lat, q.lon);
        assert.ok(d >= CHECK_IN_METRES * 2, `${p.name} and ${q.name} are only ${Math.round(d)} m apart`);
      }
    }
  });

  for (const route of city.routes) {
    test(`${city.name} / ${route.title}: rideable and fair`, () => {
      const start = route.start ?? city.start;
      for (const p of city.places) {
        assert.ok(haversine(start.lat, start.lon, p.lat, p.lon) > CHECK_IN_METRES * 2, `start is on top of ${p.name}`);
      }
      const game = new RideGame(city, route);
      let rideSeconds = 0;
      for (let i = 0; i < route.stops.length; i += 1) {
        const stop = route.stops[i]!;
        const place = city.places.find((p) => p.id === stop.answer)!;
        for (const word of distinctiveWords(place.name)) {
          assert.ok(!new RegExp(`\\b${word}`, "i").test(stop.clue), `clue ${i + 1} says "${word}"`);
        }
        assert.ok(stop.learn.length > 40 && stop.sources.length > 0, `stop ${i + 1} needs a learn line and a source`);
        const target = project(place.lat, place.lon);
        let guard = 0;
        while (game.phase === "riding" && guard < 60 * 60 * 5) {
          game.step(1 / 60, { target });
          guard += 1;
        }
        rideSeconds += guard / 60;
        assert.equal(game.phase, "reveal", `never reached stop ${i + 1}`);
        game.nextStop();
      }
      assert.equal(game.phase, "connect");
      assert.ok(rideSeconds < 360, `${Math.round(rideSeconds)} s of riding is too long`);
      assert.ok(!gradeConnect("something unrelated", route.connect.accept));
      assert.ok(gradeConnect(route.connect.accept[0]!, route.connect.accept));
      console.log(`  ${city.short} ${route.title}: ${Math.round(rideSeconds)} s of riding`);
    });
  }
}
