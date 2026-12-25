import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const window = new Window({ url: "http://localhost/" });
window.document.write(html.replace(/<script[^>]*><\/script>/, ""));
const g = globalThis as Record<string, unknown>;
for (const k of ["window", "document", "localStorage", "HTMLElement", "HTMLButtonElement", "HTMLCanvasElement", "requestAnimationFrame", "cancelAnimationFrame", "addEventListener", "removeEventListener", "getComputedStyle", "matchMedia", "File", "Blob"]) {
  const v = (window as unknown as Record<string, unknown>)[k];
  g[k] = typeof v === "function" && !/^[A-Z]/.test(k) ? (v as (...a: unknown[]) => unknown).bind(window) : v;
}
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const $ = (s: string) => window.document.querySelector(s) as unknown as HTMLElement;
const click = (s: string) => { const el = $(s); assert.ok(el, `${s} is on screen`); el.click(); };
const sheet = () => $("#sheet-body").textContent ?? "";

test("a whole leg plays through: clues, a fork, coins, check-in and share", async () => {
  const { stub } = await import("./stubs/engine.ts");
  await import("../src/main.ts");
  assert.match(sheet(), /Season 1 · Leg/);
  click("[data-go]");
  await wait(60);
  assert.match(sheet(), /Go!/);
  assert.equal(($("#hud") as HTMLElement & { hidden: boolean }).hidden, false);
  click("[data-go]");
  assert.equal(($("#sheet") as HTMLElement & { hidden: boolean }).hidden, true);
  await wait(60);
  assert.match($("#distance").textContent ?? "", /1\.2 km/);
  assert.match($("#timer").textContent ?? "", /^0:0\d$/);

  const race = () => (window as unknown as { __cw: { race: { coins: number; step: number; stops: { id: string }[]; car: boolean } | null } }).__cw.race!;
  // Stop 1 is solo: no car, no shortcut.
  assert.equal(($("#car") as HTMLButtonElement).disabled, true);
  for (let guard = 0; guard < 8 && race(); guard++) {
    stub.arrive = true;
    await wait(300);
    const text = sheet();
    if (/Check-in ·/.test(text) && /teams|of \d/.test(text)) break;
    assert.match(text, /Source/);
    click("[data-next]");
    await wait(30);
    if (/Which way\?/.test(sheet())) {
      const before = race().coins;
      click('[data-pick="1"]');
      assert.equal(race().coins, before + 25);
      await wait(30);
      // Not solo now: the car is for hire.
      click("#car");
      await wait(10);
      assert.equal(race().car, true);
      assert.ok(stub.ways.includes("coupe"));
    }
  }
  assert.match(sheet(), /Check-in/);
  assert.equal(window.document.querySelectorAll(".table li").length, 9);
  assert.ok(window.document.querySelector(".table li.you"));
  const saved = JSON.parse(window.localStorage.getItem("cluewallah.race.v1") ?? "{}");
  assert.equal(Object.keys(saved.done ?? {}).length, 1, "today's leg is recorded");
  assert.equal(saved.alive.length, 7, "one computer team went home");
  click("[data-home]");
  await wait(30);
  assert.match(sheet(), /Race it again \(practice\)/);
  assert.equal(stub.removed, 1);
});

// The game's clock loop runs forever; closing the window stops it so the test can end.
after(async () => { await window.happyDOM.close(); });
