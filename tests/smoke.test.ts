// Plays a whole ride through the real UI in a headless DOM: start, ride to each answer,
// read the reveal, crack the connect, and check the result and share text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";
import { bangalore } from "../src/cities/bangalore.ts";
import { rideNumber, routeIndex } from "../src/engine/daily.ts";

test("a full Bengaluru ride plays through the UI", async () => {
  const window = new Window({ url: "https://example.test/", width: 390, height: 844 });
  const g = globalThis as Record<string, unknown>;
  for (const key of ["document", "HTMLElement", "HTMLCanvasElement", "HTMLInputElement", "HTMLButtonElement", "Event", "File", "Image", "localStorage", "navigator", "location"]) {
    Object.defineProperty(g, key, { value: (window as unknown as Record<string, unknown>)[key], configurable: true, writable: true });
  }
  g.window = window;
  let frameCb: ((t: number) => void) | null = null;
  g.requestAnimationFrame = (cb: (t: number) => void) => ((frameCb = cb), 1);
  window.requestAnimationFrame = g.requestAnimationFrame as typeof window.requestAnimationFrame;
  const noop = new Proxy(function () {}, { get: (_t, p) => (p === "width" ? 10 : noop), apply: () => ({ width: 10 }) });
  const ctx = new Proxy({}, { get: (_t, p) => (p === "measureText" ? () => ({ width: 40 }) : noop), set: () => true });
  window.HTMLCanvasElement.prototype.getContext = (() => ctx) as never;

  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  window.document.write(html.replace(/<script[^>]*src=[^>]*><\/script>/, ""));
  const errors: unknown[] = [];
  window.addEventListener("error", (e) => errors.push(e));
  // Load the app the way the browser would, minus the stylesheet import.
  const { CITIES } = await import("../src/cities/index.ts");
  assert.ok(CITIES.length >= 2);
  const src = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8").replace('import "./style.css";', "");
  const tmp = new URL("./.main-under-test.ts", import.meta.url);
  (await import("node:fs")).writeFileSync(tmp, src.replaceAll('from "./', 'from "../src/'));
  await import(tmp.href);

  const doc = window.document;
  const route = bangalore.routes[routeIndex(rideNumber(bangalore.launch, new Date()), bangalore.routes.length)]!;
  assert.equal(doc.getElementById("home-title")!.textContent, route.title);
  (doc.getElementById("start") as unknown as HTMLButtonElement).click();
  assert.ok(doc.getElementById("home")!.classList.contains("hidden"));
  assert.ok(doc.getElementById("clue")!.textContent!.length > 40);

  const { project } = await import("../src/engine/geo.ts");
  let t = 0;
  const tick = (n: number) => {
    for (let i = 0; i < n; i += 1) {
      t += 16;
      frameCb?.(t);
    }
  };
  tick(1);
  for (let i = 0; i < route.stops.length; i += 1) {
    const place = bangalore.places.find((p) => p.id === route.stops[i]!.answer)!;
    const target = project(place.lat, place.lon);
    // Hold the pointer over the answer, as a player would, re-aiming as the camera moves.
    let guard = 0;
    while (doc.getElementById("reveal")!.classList.contains("hidden") && guard < 30000) {
      const canvas = doc.getElementById("map")!;
      const ev = new window.PointerEvent("pointerdown", { clientX: 195, clientY: 300, pointerId: 1 });
      if (guard === 0) canvas.dispatchEvent(ev);
      // Keep the finger on the answer's screen position as the camera follows the auto.
      const mapAny = (globalThis as Record<string, unknown>).__cwMap as { toScreen(p: { x: number; y: number }): { x: number; y: number } } | undefined;
      if (mapAny) {
        const s = mapAny.toScreen(target);
        canvas.dispatchEvent(new window.PointerEvent("pointermove", { clientX: s.x, clientY: s.y, pointerId: 1 }));
      }
      tick(10);
      guard += 10;
    }
    assert.ok(!doc.getElementById("reveal")!.classList.contains("hidden"), `stop ${i + 1} never revealed`);
    assert.equal(doc.getElementById("reveal-learn")!.textContent, route.stops[i]!.learn);
    canvas_up(doc, window);
    (doc.getElementById("next-btn") as unknown as HTMLButtonElement).click();
  }
  assert.ok(!doc.getElementById("connect")!.classList.contains("hidden"));
  (doc.getElementById("connect-input") as unknown as HTMLInputElement).value = route.connect.accept[0]!;
  doc.getElementById("connect-form")!.dispatchEvent(new window.Event("submit", { cancelable: true }));
  assert.ok(!doc.getElementById("result")!.classList.contains("hidden"));
  assert.equal(doc.getElementById("res-tiles")!.children.length, route.stops.length + 1);
  assert.match(doc.getElementById("res-learned")!.textContent!, new RegExp(route.stops[0]!.learn.slice(0, 20)));
  assert.deepEqual(errors, []);
  (await import("node:fs")).unlinkSync(tmp);
  await window.happyDOM.close();
});

function canvas_up(doc: { getElementById(id: string): { dispatchEvent(e: unknown): void } | null }, window: Window): void {
  doc.getElementById("map")!.dispatchEvent(new window.PointerEvent("pointerup", { pointerId: 1 }));
}
