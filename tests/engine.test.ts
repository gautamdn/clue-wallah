import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeConnect, normalise } from "../src/engine/grade.ts";
import { liveStreak, nextStreak, rankFor, rideNumber, routeIndex, scoreRide, secondsToClock } from "../src/engine/daily.ts";
import { shareText } from "../src/engine/share.ts";
import { haversine, project, unproject } from "../src/engine/geo.ts";

test("normalise strips case, accents and punctuation", () => {
  assert.equal(normalise("  Wodéyar's  Dynasty! "), "wodeyar s dynasty");
});

test("connect grading accepts stems, phrases and one typo", () => {
  const accept = ["jail", "prison", "behind bars"];
  assert.ok(gradeConnect("Jails", accept));
  assert.ok(gradeConnect("they were all PRISONS", accept));
  assert.ok(gradeConnect("behind bars", accept));
  assert.ok(gradeConnect("prisson", accept));
  assert.ok(!gradeConnect("parks", accept));
  assert.ok(!gradeConnect("", accept));
  assert.ok(gradeConnect("the wodeyars", ["wodeyar"]));
  assert.ok(!gradeConnect("mayo", ["wodeyar"]));
});

test("ride numbers count local days from launch", () => {
  assert.equal(rideNumber("2026-12-25", new Date(2026, 11, 25, 0, 5)), 1);
  assert.equal(rideNumber("2026-12-25", new Date(2026, 11, 25, 23, 59)), 1);
  assert.equal(rideNumber("2026-12-25", new Date(2026, 11, 26, 0, 1)), 2);
  assert.equal(rideNumber("2026-12-25", new Date(2027, 0, 1)), 8);
  assert.equal(rideNumber("2026-12-25", new Date(2026, 0, 1)), 1);
  assert.equal(routeIndex(4, 3), 0);
});

test("streaks grow on consecutive days and reset after a gap", () => {
  let s = nextStreak(null, 1);
  s = nextStreak(s, 2);
  s = nextStreak(s, 2);
  assert.deepEqual(s, { last: 2, count: 2, best: 2 });
  s = nextStreak(s, 5);
  assert.deepEqual(s, { last: 5, count: 1, best: 2 });
  assert.equal(liveStreak(s, 6), 1);
  assert.equal(liveStreak(s, 7), 0);
});

test("scores and ranks", () => {
  const { score, max } = scoreRide(["green", "yellow", "orange", "red"], true);
  assert.equal(score, 9);
  assert.equal(max, 15);
  const ranks = [{ min: 1, title: "Top" }, { min: 0.5, title: "Mid" }, { min: 0, title: "Low" }];
  assert.equal(rankFor(15, 15, ranks), "Top");
  assert.equal(rankFor(9, 15, ranks), "Mid");
  assert.equal(rankFor(0, 15, ranks), "Low");
  assert.equal(secondsToClock(291), "4:51");
});

test("share text has no spoilers", () => {
  const text = shareText("BLR", { ride: 3, grid: ["green", "yellow", "orange", "red"], connect: true, seconds: 291, score: 9, maxScore: 15, rank: "Majestic Commuter" }, 4, "auto");
  assert.equal(text, "Clue Wallah · BLR #3\n🛺 🟩🟨🟧🟥 🔗✅\n⏱ 4:51 · 🔥 4\nMajestic Commuter");
});

test("projection round-trips and distances are sane", () => {
  const p = unproject(project(12.9796, 77.5906));
  assert.ok(Math.abs(p.lat - 12.9796) < 1e-9 && Math.abs(p.lon - 77.5906) < 1e-9);
  // Vidhana Soudha to Attara Kacheri is about 260 m.
  const d = haversine(12.9796, 77.5906, 12.97806, 77.5925);
  assert.ok(d > 200 && d < 320, String(d));
});
