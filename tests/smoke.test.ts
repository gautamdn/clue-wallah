// Plays a whole ride through the real UI in a headless DOM: load the city, start, drive each
// stop with the arrow keys along real roads, read the reveal, crack the connect, check the result.
// The WebGL scene is stubbed (no GPU here); everything else is the shipped code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { Window } from "happy-dom";
import { bangalore } from "../src/cities/bangalore.ts";
import { rideNumber, routeIndex } from "../src/engine/daily.ts";
import { dist, wrap, type Vec } from "../src/engine/frame.ts";
import type { RideGame } from "../src/engine/ride.ts";
import type { CityMap } from "../src/world/citymap.ts";
import { RoadGrid } from "../src/world/router.ts";

test("a full Bengaluru ride plays through the UI", async () => {
  const window = new Window({ url: "https://example.test/", width: 390, height: 844 });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["document", "HTMLElement", "HTMLCanvasElement", "HTMLInputElement", "HTMLButtonElement", "Event", "KeyboardEvent", "File", "Image", "localStorage", "navigator", "location"]) {
    Object.defineProperty(g, key, { value: (window as unknown as Record<string, unknown>)[key], configurable: true, writable: true });
  }
  g.window = window;
  let frameCb: ((t: number) => void) | null = null;
  g.requestAnimationFrame = (cb: (t: number) => void) => ((frameCb = cb), 1);
  window.requestAnimationFrame = g.requestAnimationFrame as typeof window.requestAnimationFrame;
  const noop = new Proxy(function () {}, { get: () => noop, apply: () => ({ width: 10 }) });
  const ctx = new Proxy({}, { get: (_t, p) => (p === "measureText" ? () => ({ width: 40 }) : noop), set: () => true });
  window.HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
  const baked = readFileSync(new URL("../public/data/bengaluru.json", import.meta.url), "utf8");
  g.fetch = async () => new Response(baked, { status: 200 });

  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  window.document.write(html.replace(/<script[^>]*src=[^>]*><\/script>/, ""));
  const src = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8")
    .replace('import "./style.css";', "")
    .replace('from "./world/scene3d.ts"', 'from "./stubs/scene3d.ts"')
    .replaceAll('from "./', 'from "../src/')
    .replace('from "../src/stubs/', 'from "./stubs/');
  const tmp = new URL("./.main-under-test.ts", import.meta.url);
  writeFileSync(tmp, src);
  try {
    await import(tmp.href);
    const doc = window.document;
    const start = doc.getElementById("start") as unknown as HTMLButtonElement;
    for (let i = 0; i < 100 && start.disabled; i += 1) await new Promise((r) => setTimeout(r, 20));
    assert.equal(start.disabled, false, "city never finished loading");
    const route = bangalore.routes[routeIndex(rideNumber(bangalore.launch, new Date()), bangalore.routes.length)]!;
    assert.equal(doc.getElementById("home-title")!.textContent, route.title);
    assert.match(doc.getElementById("home-start")!.textContent!, /Majestic/);
    start.click();
    assert.ok(doc.getElementById("home")!.classList.contains("hidden"));

    const hook = g.__cw as { map: CityMap; game: () => RideGame | null };
    const grid = new RoadGrid(hook.map.data);
    let t = 0;
    const held = new Set<string>();
    const press = (key: string, down: boolean) => {
      if (down === held.has(key)) return;
      if (down) held.add(key);
      else held.delete(key);
      window.dispatchEvent(new window.KeyboardEvent(down ? "keydown" : "keyup", { key }));
    };
    for (let i = 0; i < route.stops.length; i += 1) {
      const game = hook.game()!;
      const place = bangalore.places.find((p) => p.id === route.stops[i]!.answer)!;
      const path = grid.path(game.pos, hook.map.frame.toLocal(place.lat, place.lon))!;
      let k = 0;
      let frames = 0;
      while (doc.getElementById("reveal")!.classList.contains("hidden") && frames < 60 * 600) {
        while (k < path.length - 1 && dist(path[k]!, game.pos) < 14) k += 1;
        const aim: Vec = path[Math.min(path.length - 1, k + 2)]!;
        const err = wrap(Math.atan2(aim.x - game.pos.x, aim.y - game.pos.y) - game.heading);
        press("ArrowLeft", err < -0.08);
        press("ArrowRight", err > 0.08);
        press("ArrowUp", Math.abs(err) < 1.2 || game.speed < 4);
        t += 16;
        (frameCb as ((t: number) => void) | null)?.(t);
        frames += 1;
      }
      for (const key of [...held]) press(key, false);
      assert.ok(!doc.getElementById("reveal")!.classList.contains("hidden"), `stop ${i + 1} never revealed`);
      assert.equal(doc.getElementById("reveal-learn")!.textContent, route.stops[i]!.learn);
      (doc.getElementById("next-btn") as unknown as HTMLButtonElement).click();
    }
    assert.ok(!doc.getElementById("connect")!.classList.contains("hidden"));
    (doc.getElementById("connect-input") as unknown as HTMLInputElement).value = route.connect.accept[0]!;
    doc.getElementById("connect-form")!.dispatchEvent(new window.Event("submit", { cancelable: true }));
    assert.ok(!doc.getElementById("result")!.classList.contains("hidden"));
    assert.equal(doc.getElementById("res-tiles")!.children.length, route.stops.length + 1);
    assert.match(doc.getElementById("res-learned")!.textContent!, new RegExp(route.stops[0]!.learn.slice(0, 20)));
  } finally {
    unlinkSync(tmp);
    await window.happyDOM.close();
  }
});
