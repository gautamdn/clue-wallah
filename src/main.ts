// Clue Wallah: a daily race around the world, one city a day, in OpenCities' 3D maps.
import "./style.css";
import { COINS, LEGS, metres, routeOf, STOPS, type Leg, type Stop } from "./race/legs.ts";
import { checkIn, clock, dayNumber, fresh, legOfDay, record, TEAMS, type Saved } from "./race/season.ts";
import { drawGlobe, shareCard, shareText, type Run } from "./race/share.ts";
import type { CityView, Landmark, Person } from "opencities-engine";

const BASE = "./places", CAR = "./opencities/drive/car.bin", KEY = "cluewallah.race.v1";
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function load(): Saved {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null; if (s && Array.isArray(s.alive)) return s; } catch { /* a fresh start */ }
  return fresh(legOfDay(dayNumber()).season);
}
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

// ---------- The race in progress ----------
type Race = {
  leg: Leg;
  practice: boolean;
  picks: number[];
  step: number;
  stops: Stop[];
  marks: ("ok" | "short")[];
  coins: number;
  elapsed: number;
  running: boolean;
  car: boolean;
  city: CityView | null;
  person: Person | null;
  remove: (() => void) | null;
};
let race: Race | null = null;
let saved = load();

/** The stops as the route stands now: forks already taken, the near side for forks still ahead. */
const current = (r: Race) => r.stops[r.step]!;
const isSolo = (r: Race) => { const s = r.leg.steps[r.step]; return !!s && "stop" in s && !!s.solo; };
const forkAt = (r: Race, step: number) => { const s = r.leg.steps[step]; return s && "fork" in s ? s.fork : null; };
const landmarkOf = (city: CityView | null, stop: Stop): Landmark => city?.place.landmarks?.find((l) => l.id === stop.id) ?? { id: stop.id, name: stop.name, at: stop.at };

// ---------- Screens ----------
const sheet = $("#sheet"), body = $("#sheet-body");
function show(html: string, wire?: (root: HTMLElement) => void) {
  body.innerHTML = html;
  sheet.hidden = false;
  if (race) race.running = false;
  wire?.(body);
  body.querySelector<HTMLElement>("[data-focus]")?.focus();
}
function hide() { sheet.hidden = true; }

function home() {
  const day = dayNumber(), { season, leg } = legOfDay(day);
  if (saved.season !== season) { saved = { ...fresh(season), streak: saved.streak, lastDay: saved.lastDay, stamps: saved.stamps }; save(saved); }
  const doneToday = saved.done[leg.n]?.day === day;
  const left = saved.alive.length;
  show(`
    <canvas class="globe" width="320" height="320" aria-hidden="true"></canvas>
    <p class="kicker">Season ${season} · Leg ${leg.n} of ${LEGS.length}</p>
    <h1>${leg.flag} ${esc(leg.city)}</h1>
    <p>${esc(leg.hello)}</p>
    <p class="small">${left} computer teams are still racing. The slowest one goes home at every check-in.${saved.streak > 1 ? ` You're on a ${saved.streak}-day streak.` : ""}</p>
    <div class="row">
      <button class="primary" data-focus data-go="today">${doneToday ? "Race it again (practice)" : "Start today's leg"}</button>
    </div>
    <details class="practice"><summary>Practice another city</summary>
      <div class="legs">${LEGS.map((l) => `<button data-leg="${l.n}">${l.flag} ${esc(l.city)}${saved.done[l.n] ? ` · ${clock(saved.done[l.n]!.seconds)}` : ""}</button>`).join("")}</div>
    </details>
    <p class="small passport">Passport: ${saved.stamps.length ? saved.stamps.map((c) => LEGS.find((l) => l.country === c)?.flag ?? "").join(" ") : "no stamps yet"}</p>
    <button class="link" data-help>How to play</button>
  `, (root) => {
    spinGlobe(root.querySelector("canvas")!, leg);
    root.querySelector("[data-go]")!.addEventListener("click", () => begin(leg, doneToday));
    root.querySelectorAll<HTMLButtonElement>("[data-leg]").forEach((b) => b.addEventListener("click", () => begin(LEGS[Number(b.dataset.leg) - 1]!, true)));
    root.querySelector("[data-help]")!.addEventListener("click", help);
  });
}

function help() {
  show(`
    <h2>How to play</h2>
    <ul class="rules">
      <li><b>Race</b> to each landmark. The arrow and the distance point the way; the clue names the place.</li>
      <li><b>Move</b> with the stick on a phone, or WASD and the arrow keys. Hold Shift or push the stick all the way to run. Drag to look around.</li>
      <li><b>Jump</b> with Space or the Jump button. Jump again to hover, and fly over the rooftops.</li>
      <li><b>Car</b> costs ${COINS.car} coins and lasts until the next stop. <b>Shortcut</b> costs ${COINS.shortcut} coins and flies you straight there.</li>
      <li><b>Solo</b> stops are on foot only. At a <b>Fork</b> you pick one of two places; the farther one pays ${COINS.farFork} coins.</li>
      <li>The clock stops while you read each stop's fact. At the <b>check-in</b> you see how you did against the computer teams.</li>
    </ul>
    <button class="primary" data-focus data-back>Back</button>
  `, (root) => root.querySelector("[data-back]")!.addEventListener("click", () => (race ? resume() : home())));
}

let spinning = 0;
function spinGlobe(canvas: HTMLCanvasElement, leg: Leg) {
  cancelAnimationFrame(spinning);
  const g = canvas.getContext("2d");
  if (!g) return;
  const from = LEGS[(leg.n + LEGS.length - 2) % LEGS.length]!.center, to = leg.center, t0 = performance.now();
  const frame = (now: number) => {
    const k = Math.min(1, (now - t0) / 1800), e = k * k * (3 - 2 * k);
    const face: [number, number] = [from[0] + (to[0] - from[0]) * e, from[1] + (((to[1] - from[1] + 540) % 360) - 180) * e];
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawGlobe(g, canvas.width / 2, canvas.height / 2, canvas.width / 2 - 8, face, leg.n);
    if (k < 1 && canvas.isConnected) spinning = requestAnimationFrame(frame);
  };
  spinning = requestAnimationFrame(frame);
}

// ---------- Starting a leg ----------
async function begin(leg: Leg, practice: boolean) {
  end();
  race = { leg, practice, picks: [], step: 0, stops: routeOf(leg), marks: [], coins: COINS.start, elapsed: 0, running: false, car: false, city: null, person: null, remove: null };
  const r = race;
  show(`<p class="kicker">Leg ${leg.n} · ${leg.flag} ${esc(leg.country)}</p><h2>Flying to ${esc(leg.city)}…</h2><p class="small" id="loading">Loading the 3D city. Big cities take a few seconds.</p>`);
  $("#hud").hidden = true;
  const { mountCity } = await import("opencities-engine");
  if (race !== r) return;
  r.remove = mountCity($("#city"), {
    place: leg.place, base: BASE, label: `${leg.city} in 3D`,
    onStop: () => true,
    onError: (e) => { if (race === r) failed(e); },
    onReady: async (city) => {
      if (race !== r) return;
      r.city = city;
      const msg = document.getElementById("loading");
      if (msg) msg.textContent = "Putting you on the street…";
      try {
        r.person = await city.explore("", "racer");
      } catch (e) { failed(e as Error); return; }
      if (race !== r) return;
      if (!r.person) { failed(new Error("The street view didn't open.")); return; }
      r.person.watch((d) => { r.car = d.driving; });
      $("#hud").hidden = false;
      clueCard(true);
    },
  });
}

function failed(e: Error) {
  show(`<h2>The city didn't load</h2><p>${esc(e.message)}</p><p class="small">Clue Wallah needs a browser with 3D graphics turned on (WebGL 2). Chrome, Safari and Firefox on a recent phone or computer all work.</p><button class="primary" data-focus data-home>Back</button>`,
    (root) => root.querySelector("[data-home]")!.addEventListener("click", () => { end(); home(); }));
}

function end() {
  if (!race) return;
  race.remove?.();
  race = null;
  $("#hud").hidden = true;
}

// ---------- During the leg ----------
function clueCard(first = false) {
  const r = race!;
  const stop = current(r), last = r.step === r.stops.length - 1, solo = isSolo(r);
  const label = last ? "Check-in" : `Stop ${r.step + 1} of ${r.stops.length - 1}`;
  $("#clue-step").textContent = `${label}${solo ? " · Solo: on foot" : ""}`;
  $("#clue-text").textContent = stop.clue;
  r.city?.tour([landmarkOf(r.city, stop)], [], stop.id);
  r.city?.restart();
  travelButtons();
  if (first) {
    show(`
      <p class="kicker">Leg ${r.leg.n} · ${r.leg.flag} ${esc(r.leg.city)}</p>
      <h2>${label}${solo ? " · Solo" : ""}</h2>
      <p class="clue">${esc(stop.clue)}</p>
      ${solo ? `<p class="small">Solo: this stop is on foot only. No car, no shortcut.</p>` : ""}
      <p class="small">You have ${r.coins} coins. The clock starts when you tap Go.</p>
      <button class="primary" data-focus data-go>Go!</button>
    `, (root) => root.querySelector("[data-go]")!.addEventListener("click", resume));
  }
}

function resume() { hide(); if (race) race.running = true; }

function travelButtons() {
  const r = race!, solo = isSolo(r);
  const car = $<HTMLButtonElement>("#car"), shortcut = $<HTMLButtonElement>("#shortcut");
  car.disabled = solo || (!r.car && r.coins < COINS.car);
  car.textContent = r.car ? "🚶 Get out" : `🚗 Car · ${COINS.car}`;
  shortcut.disabled = solo || r.coins < COINS.shortcut;
  $("#coins").textContent = `🪙 ${r.coins}`;
}

async function toggleCar() {
  const r = race;
  if (!r?.person || isSolo(r)) return;
  if (r.car) { await r.person.use("walk", "red", CAR); r.car = false; travelButtons(); return; }
  if (r.coins < COINS.car) return;
  r.coins -= COINS.car;
  r.car = true;
  travelButtons();
  try { await r.person.use("coupe", "red", CAR); } catch { r.coins += COINS.car; r.car = false; travelButtons(); }
}

async function takeShortcut() {
  const r = race;
  if (!r?.city || isSolo(r) || r.coins < COINS.shortcut) return;
  r.coins -= COINS.shortcut;
  r.marks[r.step] = "short";
  travelButtons();
  if (r.car) { await r.person?.use("walk", "red", CAR); r.car = false; }
  const ok = await r.city.fly(landmarkOf(r.city, current(r)));
  if (!ok && race === r) { r.coins += COINS.shortcut; r.marks[r.step] = "ok"; travelButtons(); }
}

async function arrived() {
  const r = race!;
  const stop = current(r), last = r.step === r.stops.length - 1;
  r.running = false;
  r.marks[r.step] ??= "ok";
  if (r.car) { await r.person?.use("walk", "red", CAR); r.car = false; }
  if (last) return checkedIn();
  show(`
    <p class="kicker">✓ Stop ${r.step + 1} · ${clock(r.elapsed)}</p>
    <h2>${esc(stop.name)}</h2>
    <p class="fact">${esc(stop.learn)}</p>
    <p class="small"><a href="${esc(stop.source)}" target="_blank" rel="noopener">Source</a></p>
    <button class="primary" data-focus data-next>Next clue</button>
  `, (root) => root.querySelector("[data-next]")!.addEventListener("click", next));
}

function next() {
  const r = race!;
  r.step++;
  const fork = forkAt(r, r.step);
  if (!fork) { clueCard(); resume(); return; }
  const here = r.stops[r.step - 1]!.at, [near, far] = fork.map((id) => STOPS[id]!);
  const km = (s: Stop) => (metres(here, s.at) / 1000).toFixed(1);
  show(`
    <p class="kicker">Fork · pick one</p>
    <h2>Which way?</h2>
    <div class="forks">
      <button data-pick="0"><b>${esc(near!.name)}</b><span>${km(near!)} km away</span></button>
      <button data-pick="1"><b>${esc(far!.name)}</b><span>${km(far!)} km away · +${COINS.farFork} coins</span></button>
    </div>
  `, (root) => root.querySelectorAll<HTMLButtonElement>("[data-pick]").forEach((b) => b.addEventListener("click", () => {
    const pick = Number(b.dataset.pick);
    r.picks.push(pick);
    if (pick === 1) r.coins += COINS.farFork;
    r.stops = routeOf(r.leg, r.picks);
    clueCard();
    resume();
  })));
}

function checkedIn() {
  const r = race!, day = dayNumber(), today = legOfDay(day);
  const seconds = Math.round(r.elapsed);
  const daily = !r.practice && today.leg.n === r.leg.n;
  let place: number, of: number, out: string | null = null, table;
  if (daily) {
    const done = record(saved, day, r.leg, seconds);
    saved = done.saved; save(saved);
    ({ place, of, out, table } = done.result);
  } else {
    ({ place, of, out, table } = checkIn(r.leg, today.season, saved.alive, seconds));
    out = null;
  }
  const run: Run = { leg: r.leg, season: today.season, seconds, place, of, streak: saved.streak, stops: r.stops.slice(0, -1).map((_, i) => r.marks[i] ?? "ok"), practice: !daily };
  const stop = current(r);
  show(`
    <p class="kicker">🏁 Check-in · ${esc(stop.name)}</p>
    <h2>${clock(seconds)} · ${place}${["st", "nd", "rd"][place - 1] ?? "th"} of ${of}</h2>
    <p class="fact">${esc(stop.learn)} <a href="${esc(stop.source)}" target="_blank" rel="noopener">Source</a></p>
    <ol class="table">${table.map((t) => `<li class="${t.you ? "you" : t.team === out ? "out" : ""}"><span>${esc(t.team)}</span><span>${clock(t.seconds)}</span></li>`).join("")}</ol>
    <p class="small">${out ? `${esc(out)} came last and goes home. ` : ""}${daily ? `${r.leg.flag} stamped in your passport.` : "Practice runs don't change the season."}</p>
    <div class="row">
      <button class="primary" data-focus data-share>Share</button>
      <button data-copy>Copy text</button>
      <button data-home>Done</button>
    </div>
    <p class="small" id="shared" aria-live="polite"></p>
  `, (root) => {
    root.querySelector("[data-home]")!.addEventListener("click", () => { end(); home(); });
    root.querySelector("[data-copy]")!.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(shareText(run)); $("#shared").textContent = "Copied."; } catch { $("#shared").textContent = shareText(run); }
    });
    root.querySelector("[data-share]")!.addEventListener("click", () => share(run));
  });
}

async function share(run: Run) {
  const text = shareText(run), canvas = shareCard(run);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
  const file = blob ? new File([blob], `clue-wallah-leg-${run.leg.n}.png`, { type: "image/png" }) : null;
  try {
    if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ text, files: [file] }); return; }
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch { /* closed the share sheet */ }
  if (blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file!.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  try { await navigator.clipboard.writeText(text); $("#shared").textContent = "Picture saved and text copied."; } catch { $("#shared").textContent = text; }
}

// ---------- The loop: clock, arrow, arrival ----------
let lastTick = performance.now(), lastCheck = 0;
function tick(now: number) {
  const dt = Math.min(0.25, (now - lastTick) / 1000);
  lastTick = now;
  const r = race;
  if (r?.city && r.person) {
    if (r.running) r.elapsed += dt;
    $("#timer").textContent = clock(r.elapsed);
    const stop = current(r), way = r.city.toward(stop.at);
    if (way) {
      $<HTMLElement>("#arrow").style.transform = `rotate(${way.turn}deg)`;
      $("#distance").textContent = way.meters > 950 ? `${(way.meters / 1000).toFixed(1)} km` : `${Math.round(way.meters / 10) * 10} m`;
    }
    if (r.running && now - lastCheck > 200) {
      lastCheck = now;
      if (r.city.reached([landmarkOf(r.city, stop)]).length) void arrived();
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ---------- Controls ----------
const KEYS: Record<string, string> = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "fast", ShiftRight: "fast" };
addEventListener("keydown", (e) => {
  const p = race?.person;
  if (!p || !sheet.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!e.repeat) p.jump(); return; }
  if (e.code === "KeyH" && !e.repeat) { p.hover(); return; }
  const k = KEYS[e.code];
  if (k) { e.preventDefault(); p.held.add(k); if (k === "fast" && !e.repeat) p.dive(true); }
});
addEventListener("keyup", (e) => { const p = race?.person, k = KEYS[e.code]; if (p && k) { p.held.delete(k); if (k === "fast") p.dive(false); } });
addEventListener("blur", () => { race?.person?.held.clear(); race?.person?.dive(false); });

// Drag anywhere on the city to look around.
const look = $("#look");
let dragging: { id: number; x: number; y: number } | null = null;
look.addEventListener("pointerdown", (e) => { dragging = { id: e.pointerId, x: e.clientX, y: e.clientY }; look.setPointerCapture(e.pointerId); });
look.addEventListener("pointermove", (e) => { if (dragging?.id !== e.pointerId) return; race?.person?.look(e.clientX - dragging.x, e.clientY - dragging.y); dragging.x = e.clientX; dragging.y = e.clientY; });
const drop = () => { dragging = null; };
look.addEventListener("pointerup", drop); look.addEventListener("pointercancel", drop);

// The thumb stick on touch screens.
const stick = $("#stick"), knob = $("#knob"), R = 44;
const moveStick = (e: PointerEvent) => {
  const b = stick.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, k = Math.min(1, R / (Math.hypot(x, y) || 1));
  knob.style.transform = `translate(${x * k}px, ${y * k}px)`;
  race?.person?.push((x * k) / R, (-y * k) / R);
};
const stopStick = () => { knob.style.transform = ""; race?.person?.push(0, 0); };
stick.addEventListener("pointerdown", (e) => { stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener("pointermove", (e) => { if (stick.hasPointerCapture(e.pointerId)) moveStick(e); });
stick.addEventListener("pointerup", stopStick); stick.addEventListener("pointercancel", stopStick);

$("#jump").addEventListener("click", () => race?.person?.jump());
$("#hover").addEventListener("click", () => race?.person?.hover());
$("#car").addEventListener("click", () => void toggleCar());
$("#shortcut").addEventListener("click", () => void takeShortcut());
$("#clue").addEventListener("click", () => $("#clue").classList.toggle("small-clue"));
$("#menu").addEventListener("click", () => {
  if (!race) return home();
  show(`<h2>Paused</h2><p class="small">The clock is stopped.</p><div class="row"><button class="primary" data-focus data-resume>Keep racing</button><button data-help>How to play</button><button data-quit>Quit this leg</button></div>`, (root) => {
    root.querySelector("[data-resume]")!.addEventListener("click", resume);
    root.querySelector("[data-help]")!.addEventListener("click", help);
    root.querySelector("[data-quit]")!.addEventListener("click", () => { end(); home(); });
  });
});

// For tests and debugging in the console.
(window as unknown as { __cw: unknown }).__cw = { get race() { return race; }, teams: TEAMS, legs: LEGS, arrived: () => arrived() };

home();
