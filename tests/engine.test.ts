import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COINS, LEGS, metres, routeOf, STOPS } from "../src/race/legs.ts";
import { checkIn, dayNumber, fresh, legOfDay, parSeconds, record, rivalTimes, TEAMS } from "../src/race/season.ts";
import { onGlobe, shareText } from "../src/race/share.ts";

const placeOf = (id: string) => JSON.parse(readFileSync(new URL(`../public/places/${id}/place.json`, import.meta.url), "utf8")) as { landmarks: { id: string; at: [number, number] }[]; walk: { at: [number, number] } };

test("every stop is one of its city's OpenCities landmarks, in the same spot", () => {
  for (const leg of LEGS) {
    const place = placeOf(leg.place);
    const ids = [...leg.steps.flatMap((s) => ("stop" in s ? [s.stop] : s.fork)), leg.checkIn];
    assert.equal(new Set(ids).size, 5, `${leg.city} uses all five landmarks once`);
    for (const id of ids) {
      const mark = place.landmarks.find((l) => l.id === id);
      assert.ok(mark, `${id} is a landmark of ${leg.place}`);
      assert.ok(metres(mark.at, STOPS[id]!.at) < 30, `${id} sits where the map puts it`);
    }
  }
});

test("every stop has an easy clue that names it, and a fact with a source", () => {
  for (const stop of Object.values(STOPS)) {
    const word = stop.name.split(/[ -]/)[0]!;
    assert.ok(stop.clue.includes(word), `${stop.name}: the clue names the place`);
    assert.ok(stop.clue.split(" ").length <= 18, `${stop.name}: the clue is short`);
    assert.ok(stop.learn.length > 30 && stop.learn.split(" ").length <= 32, `${stop.name}: one short fact`);
    assert.match(stop.source, /^https:\/\//);
  }
});

test("legs start near their first stop and stay a few minutes long", () => {
  for (const leg of LEGS) {
    const walk = placeOf(leg.place).walk.at;
    const first = routeOf(leg)[0]!;
    assert.ok(metres(walk, first.at) < 2500, `${leg.city}: start ${Math.round(metres(walk, first.at))} m from the first stop`);
    const par = parSeconds(leg);
    assert.ok(par > 90 && par < 600, `${leg.city}: par ${par} s`);
  }
});

test("forks swap the stop and keep the route the same length", () => {
  const leg = LEGS[0]!;
  const near = routeOf(leg, [0]).map((s) => s.id), far = routeOf(leg, [1]).map((s) => s.id);
  assert.equal(near.length, far.length);
  assert.notDeepEqual(near, far);
  assert.equal(near.at(-1), leg.checkIn);
  assert.ok(COINS.farFork > 0 && COINS.car < COINS.shortcut && COINS.shortcut <= COINS.start);
});

test("the season runs one leg a day from Dec 25, 2026", () => {
  assert.equal(dayNumber(new Date(2026, 11, 25, 9)), 0);
  assert.equal(dayNumber(new Date(2026, 11, 26, 23, 59)), 1);
  assert.equal(legOfDay(0).leg.city, "Mumbai");
  assert.equal(legOfDay(4).leg.city, "Rio de Janeiro");
  assert.deepEqual([legOfDay(5).season, legOfDay(5).leg.n], [2, 1]);
});

test("rivals are the same for everyone and one goes home at each check-in", () => {
  const leg = LEGS[0]!;
  assert.deepEqual(rivalTimes(leg, 1, TEAMS), rivalTimes(leg, 1, TEAMS));
  const fast = checkIn(leg, 1, TEAMS, 1), slow = checkIn(leg, 1, TEAMS, 99999);
  assert.equal(fast.place, 1);
  assert.equal(slow.place, 9);
  assert.ok(fast.out && TEAMS.includes(fast.out));
  let saved = fresh(1);
  for (let day = 0; day < 5; day++) saved = record(saved, day, legOfDay(day).leg, 200).saved;
  assert.equal(saved.alive.length, 3);
  assert.equal(saved.streak, 5);
  assert.equal(saved.stamps.length, 5);
  const again = record(saved, 4, LEGS[4]!, 100);
  assert.equal(again.first, false);
  assert.equal(again.saved.done[5]!.seconds, 200, "a second run the same day is practice");
  const gap = record(saved, 6, LEGS[1]!, 150);
  assert.equal(gap.saved.season, 2);
  assert.equal(gap.saved.streak, 1, "missing a day starts the streak over");
});

test("share text is short and has no links", () => {
  const text = shareText({ leg: LEGS[1]!, season: 1, seconds: 222, place: 2, of: 9, streak: 3, stops: ["ok", "short", "ok"], practice: false });
  assert.match(text, /Tokyo/);
  assert.match(text, /3:42 · 2nd of 9/);
  assert.match(text, /🟩🟨🟩🏁/);
  assert.doesNotMatch(text, /https?:/);
  assert.ok(text.length < 200);
});

test("the globe puts the facing city in the middle and hides the far side", () => {
  const [x, y] = onGlobe([18.95, 72.83], [18.95, 72.83], 100)!;
  assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9);
  assert.equal(onGlobe([-22.9, -43.2], [35.7, 139.8], 100), null);
});
