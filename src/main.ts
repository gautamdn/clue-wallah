import "./style.css";
import { cityFromHash } from "./cities/index.ts";
import type { City, Route } from "./cities/types.ts";
import {
  liveStreak,
  localDateKey,
  msUntilMidnight,
  nextStreak,
  rankFor,
  rideNumber,
  routeIndex,
  scoreRide,
  secondsToClock,
  store,
  type DayResult,
  type Streak,
} from "./engine/daily.ts";
import { RideGame, TOP_SPEED, type Control } from "./engine/ride.ts";
import { loadCityMap, type CityMap } from "./world/citymap.ts";
import { Minimap } from "./world/minimap.ts";
import { Scene3D } from "./world/scene3d.ts";
import { shareCard, shareText } from "./engine/share.ts";
import { hornHonk, setMuted, stingRight, stingWrong, unlockAudio } from "./engine/sound.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("map");

let city: City = cityFromHash(location.hash);
let ride = 1;
let route: Route = city.routes[0]!;
let cityMap: CityMap | null = null;
let scene: Scene3D | null = null;
let minimap: Minimap | null = null;
let game: RideGame | null = null;
let last = performance.now();
// Thumb control: where the finger went down, and where it is now.
let held: { x0: number; y0: number; x: number } | null = null;
let braking = false;
// A replay after today's ride is done: same route, no effect on the saved result or the streak.
let practice = false;
const keys = new Set<string>();
let toastTimer = 0;
let muted = store.get<boolean>("cw:muted") ?? false;
setMuted(muted);

const resultKey = () => `cw:${city.id}:ride:${ride}`;
const streakKey = () => `cw:${city.id}:streak`;

function show(id: "home" | "hud" | "result"): void {
  for (const s of ["home", "hud", "result"]) $(s).classList.toggle("hidden", s !== id);
}

let loadId = 0;

async function setup(): Promise<void> {
  city = cityFromHash(location.hash);
  const id = ++loadId;
  const startBtn = $<HTMLButtonElement>("start");
  startBtn.disabled = true;
  startBtn.textContent = `Loading ${city.name}…`;
  $("home-start").textContent = `You start at ${city.start.label}.`;
  ride = rideNumber(city.launch, new Date());
  route = city.routes[routeIndex(ride, city.routes.length)]!;
  game = null;
  $("home-city").textContent = city.name;
  $("res-city").textContent = city.name;
  $("home-ride").textContent = `Ride #${ride}`;
  $("home-title").textContent = route.title;
  $("home-intro").textContent = route.intro;
  $("home-preview").classList.toggle("hidden", city.status === "live");
  const streak = liveStreak(store.get<Streak>(streakKey()), ride);
  $("home-streak").textContent = streak > 0 ? `${streak}-day streak. Ride today to keep it.` : "";
  const done = store.get<DayResult>(resultKey());
  if (done) showResult(done);
  else show("home");
  const loaded = await loadCityMap(city);
  if (id !== loadId) return;
  cityMap = loaded;
  scene = new Scene3D(canvas, city, loaded);
  scene.warmUp(loaded.frame.toLocal(city.start.lat, city.start.lon));
  minimap = new Minimap($<HTMLCanvasElement>("minimap"), city, loaded);
  // For the UI smoke test, which drives the real controls.
  (globalThis as { __cw?: unknown }).__cw = { map: loaded, game: () => game };
  startBtn.disabled = false;
  startBtn.textContent = "Start today's ride";
}

function start(asPractice = false): void {
  if (!cityMap || !scene) return;
  practice = asPractice;
  unlockAudio();
  game = new RideGame(city, route, cityMap.frame, cityMap);
  scene.view = "ride";
  $("zoom-btn").setAttribute("aria-pressed", "false");
  $("zoom-btn").textContent = "Map";
  show("hud");
  renderStop();
  toast(route.intro.split(".")[0] + ".", 3200);
}

function renderStop(): void {
  if (!game) return;
  const n = game.route.stops.length;
  $("stop-label").textContent = `Stop ${game.stopIndex + 1} of ${n}`;
  $("clue").textContent = game.stop.clue;
  $("hint").classList.add("hidden");
  ($("hint-btn") as HTMLButtonElement).disabled = false;
  ($("arrow-btn") as HTMLButtonElement).disabled = false;
  $("sheet").classList.remove("closed");
  $("sheet-tab").setAttribute("aria-expanded", "true");
  renderDots();
}

function renderDots(): void {
  if (!game) return;
  const g = game;
  $("dots").innerHTML = g.route.stops
    .map((_, i) => `<span class="${g.grid[i] ?? (i === g.stopIndex ? "now" : "")}"></span>`)
    .join("");
}

function toast(text: string, ms = 2200): void {
  const el = $("toast");
  el.textContent = text;
  el.classList.remove("hidden");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.add("hidden"), ms);
}

const BUMPS = ["Dhoom! Mind the wall.", "Arre, that's a building.", "Easy, boss. Walls don't move.", "Thud. Reverse, reverse."];

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

const STEER_PX = 80; // how far the thumb slides for full lock

function control(): Control {
  const keySteer = (keys.has("ArrowRight") || keys.has("d") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("a") ? 1 : 0);
  const keyGas = (keys.has("ArrowUp") || keys.has("w") ? 1 : 0) - (keys.has("ArrowDown") || keys.has("s") || keys.has(" ") ? 1 : 0);
  if (braking) return { steer: held ? thumbSteer() : keySteer, throttle: -1 };
  if (held) return { steer: thumbSteer(), throttle: 1 };
  return { steer: keySteer, throttle: keyGas };
}

function thumbSteer(): number {
  if (!held) return 0;
  const raw = Math.max(-1, Math.min(1, (held.x - held.x0) / STEER_PX));
  // A small dead zone, then a gentle curve so small slides make small turns.
  const dz = Math.abs(raw) < 0.06 ? 0 : raw;
  return Math.sign(dz) * Math.abs(dz) ** 1.35;
}

function frame(now: number): void {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (game) {
    const ev = game.step(dt, control());
    if (ev.checkIn) onCheckIn(ev.checkIn.correct, ev.checkIn.place.name);
    if (ev.bump) {
      scene?.bump();
      hornHonk();
      toast(pick(BUMPS), 1400);
    }
    $("clock").textContent = secondsToClock(game.totalSeconds);
    // Shown on an auto's scale: flat out reads 60 km/h, though the game runs faster than real traffic.
    $("speed").textContent = String(Math.round((Math.abs(game.speed) / TOP_SPEED) * 60));
    $("road").textContent = game.onRoad ? game.roadName : "Off the road";
    minimap?.draw(game);
  }
  scene?.update(game, dt, now);
  requestAnimationFrame(frame);
}

function onCheckIn(correct: boolean, name: string): void {
  if (!game) return;
  if (!correct) {
    stingWrong();
    toast(pick(city.heckles).replace("{place}", name));
    return;
  }
  stingRight();
  endThumb();
  renderDots();
  $("reveal-cheer").textContent = pick(city.cheers);
  $("reveal-place").textContent = name;
  $("reveal-learn").textContent = game.stop.learn;
  $("next-btn").textContent = game.stopIndex + 1 >= game.route.stops.length ? "Final connect" : "Next clue";
  $("reveal").classList.remove("hidden");
  $("next-btn").focus();
}

function next(): void {
  if (!game) return;
  $("reveal").classList.add("hidden");
  game.nextStop();
  if (game.phase === "connect") openConnect();
  else renderStop();
}

function openConnect(): void {
  if (!game) return;
  const g = game;
  $("connect-q").textContent = g.route.connect.question;
  $("connect-stops").innerHTML = g.route.stops
    .map((s) => `<li>${escapeHtml(g.places.find((p) => p.id === s.answer)!.name)}</li>`)
    .join("");
  $("connect-tries").textContent = "Three tries.";
  ($("connect-input") as HTMLInputElement).value = "";
  $("connect").classList.remove("hidden");
  $("connect-input").focus();
}

function guess(e: Event): void {
  e.preventDefault();
  if (!game) return;
  const input = $("connect-input") as HTMLInputElement;
  if (!input.value.trim()) return;
  const right = game.guessConnect(input.value);
  if (right) stingRight();
  else stingWrong();
  if (game.phase === "done") return finish();
  const left = 3 - game.connectTries;
  $("connect-tries").textContent = `Not quite. ${left} ${left === 1 ? "try" : "tries"} left.`;
  $("connect-form").classList.remove("shake");
  void $("connect-form").offsetWidth;
  $("connect-form").classList.add("shake");
  input.select();
}

function finish(): void {
  if (!game) return;
  $("connect").classList.add("hidden");
  const { score, max } = scoreRide(game.grid, game.connectRight);
  const result: DayResult = {
    ride,
    grid: [...game.grid],
    connect: game.connectRight,
    seconds: game.totalSeconds,
    score,
    maxScore: max,
    rank: rankFor(score, max, city.ranks),
  };
  game = null;
  if (practice) {
    showResult(store.get<DayResult>(resultKey()) ?? result);
    $("res-next").textContent = `Practice run done in ${secondsToClock(result.seconds)}. Today's saved result and your streak stay the same.`;
    return;
  }
  store.set(resultKey(), result);
  store.set(streakKey(), nextStreak(store.get<Streak>(streakKey()), ride));
  store.set(`cw:${city.id}:last-played`, localDateKey(new Date()));
  showResult(result);
}

function showResult(result: DayResult): void {
  const streak = liveStreak(store.get<Streak>(streakKey()), ride);
  const tiles = result.grid.map((g, i) => `<span class="${g}">${i + 1}</span>`);
  tiles.push(result.connect ? `<span class="connect">CONNECT</span>` : `<span class="missed">MISSED</span>`);
  $("res-tiles").innerHTML = tiles.join("");
  $("res-rank").textContent = result.rank;
  $("res-stat").textContent = `${secondsToClock(result.seconds)} · ${streak > 1 ? `${streak}-day streak` : "Day 1 of your streak"}`;
  $("res-connect").textContent = route.connect.reveal;
  $("res-learned").innerHTML = route.stops
    .map((s) => {
      const name = city.places.find((p) => p.id === s.answer)!.name;
      return `<li><b>${escapeHtml(name)}</b>${escapeHtml(s.learn)}</li>`;
    })
    .join("");
  const hours = Math.floor(msUntilMidnight(new Date()) / 3600000);
  const mins = Math.floor((msUntilMidnight(new Date()) % 3600000) / 60000);
  $("res-next").textContent = `Next ride in ${hours}h ${mins}m. Miss a day and the streak starts again.`;
  show("result");
}

async function openShare(): Promise<void> {
  const result = store.get<DayResult>(resultKey());
  if (!result) return;
  const streak = liveStreak(store.get<Streak>(streakKey()), ride);
  const text = shareText(city.short, result, streak, city.vehicle);
  $("share-text").textContent = text;
  $("share").classList.remove("hidden");
  const blob = await shareCard(city.name, result, streak);
  const img = $("share-img") as HTMLImageElement;
  if (blob) img.src = URL.createObjectURL(blob);
  const nativeBtn = $("native-share");
  const file = blob ? new File([blob], `clue-wallah-${city.id}-${result.ride}.png`, { type: "image/png" }) : null;
  const canShareFile = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  nativeBtn.classList.toggle("hidden", !canShareFile && typeof navigator.share !== "function");
  nativeBtn.onclick = async () => {
    try {
      if (canShareFile && file) await navigator.share({ files: [file], text });
      else await navigator.share({ text });
    } catch {
      /* closed, or not allowed here */
    }
  };
}

async function copyShare(): Promise<void> {
  try {
    await navigator.clipboard.writeText($("share-text").textContent ?? "");
    $("share-note").textContent = "Copied. Paste it into a post, and attach the card if you saved it.";
  } catch {
    $("share-note").textContent = "Copy didn't work here. Select the text above and copy it.";
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Input: put a thumb down to drive, slide it sideways to steer, lift it to coast.
canvas.addEventListener("pointerdown", (e) => {
  if (!game || game.phase !== "riding") return;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* some browsers refuse capture for synthetic or pen input */
  }
  held = { x0: e.clientX, y0: e.clientY, x: e.clientX };
  const ui = $("steer-ui");
  ui.style.left = `${e.clientX}px`;
  ui.style.top = `${e.clientY}px`;
  ui.classList.remove("hidden");
  $("steer-knob").style.left = "50%";
  if (!$("sheet").classList.contains("closed")) {
    $("sheet").classList.add("closed");
    $("sheet-tab").setAttribute("aria-expanded", "false");
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!held) return;
  held.x = e.clientX;
  const off = Math.max(-1, Math.min(1, (held.x - held.x0) / STEER_PX));
  $("steer-knob").style.left = `${50 + off * 50}%`;
});
function endThumb(): void {
  held = null;
  $("steer-ui").classList.add("hidden");
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, endThumb);
const brake = $("brake");
brake.addEventListener("pointerdown", (e) => {
  braking = true;
  e.preventDefault();
});
for (const type of ["pointerup", "pointercancel", "pointerleave"]) brake.addEventListener(type, () => (braking = false));
window.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).tagName === "INPUT") return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", " "].includes(k)) {
    keys.add(k);
    e.preventDefault();
  }
  if (k === "h" && game) hornHonk();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener("blur", () => {
  keys.clear();
  endThumb();
  braking = false;
});

$("start").addEventListener("click", () => start(false));
$("again-btn").addEventListener("click", () => start(true));
$("next-btn").addEventListener("click", next);
$("connect-form").addEventListener("submit", guess);
$("giveup-btn").addEventListener("click", () => {
  game?.giveUpConnect();
  finish();
});
$("share-btn").addEventListener("click", () => void openShare());
$("copy-share").addEventListener("click", () => void copyShare());
$("share-close").addEventListener("click", () => $("share").classList.add("hidden"));
$("sheet-tab").addEventListener("click", () => {
  const closed = $("sheet").classList.toggle("closed");
  $("sheet-tab").setAttribute("aria-expanded", String(!closed));
});
$("hint-btn").addEventListener("click", () => {
  if (!game) return;
  $("hint").textContent = game.useHint();
  $("hint").classList.remove("hidden");
  ($("hint-btn") as HTMLButtonElement).disabled = true;
});
$("arrow-btn").addEventListener("click", () => {
  if (!game) return;
  game.useArrow();
  ($("arrow-btn") as HTMLButtonElement).disabled = true;
  toast("Follow the red beacon and the red dot on the minimap.");
});
$("zoom-btn").addEventListener("click", () => {
  if (!scene) return;
  scene.view = scene.view === "map" ? "ride" : "map";
  $("zoom-btn").setAttribute("aria-pressed", String(scene.view === "map"));
  $("zoom-btn").textContent = scene.view === "map" ? "Ride" : "Map";
});
$("mute-btn").addEventListener("click", () => {
  muted = !muted;
  setMuted(muted);
  store.set("cw:muted", muted);
  $("mute-btn").setAttribute("aria-pressed", String(!muted));
  $("mute-btn").textContent = muted ? "Muted" : "Sound";
});
$("mute-btn").textContent = muted ? "Muted" : "Sound";
window.addEventListener("hashchange", () => void setup());

void setup();
requestAnimationFrame(frame);
