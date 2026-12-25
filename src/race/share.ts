// What players post: a short text and a 1200×675 card with the season's route on a small globe.
import { LEGS, type Leg, type LatLon } from "./legs.ts";
import { clock } from "./season.ts";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

export type Run = { leg: Leg; season: number; seconds: number; place: number; of: number; streak: number; stops: ("ok" | "short")[]; practice: boolean };

export function shareText(r: Run) {
  const marks = r.stops.map((s) => (s === "short" ? "🟨" : "🟩")).join("") + "🏁";
  return [
    `Clue Wallah · Season ${r.season}, Leg ${r.leg.n} ${r.leg.flag} ${r.leg.city}${r.practice ? " (practice)" : ""}`,
    `⏱ ${clock(r.seconds)} · ${ordinal(r.place)} of ${r.of}`,
    marks,
    r.streak > 1 ? `🔥 ${r.streak}-day streak` : "",
    "#ClueWallah",
  ].filter(Boolean).join("\n");
}

/** Where a point lands on a globe turned to face `lon0`, tilted by `lat0`. Null on the far side. */
export function onGlobe([lat, lon]: LatLon, [lat0, lon0]: LatLon, r: number): [number, number] | null {
  const φ = (lat * Math.PI) / 180, λ = ((lon - lon0) * Math.PI) / 180, φ0 = (lat0 * Math.PI) / 180;
  const cosc = Math.sin(φ0) * Math.sin(φ) + Math.cos(φ0) * Math.cos(φ) * Math.cos(λ);
  if (cosc < 0) return null;
  return [r * Math.cos(φ) * Math.sin(λ), -r * (Math.cos(φ0) * Math.sin(φ) - Math.sin(φ0) * Math.cos(φ) * Math.cos(λ))];
}

/** Draws the season's globe: a dot per city, the trip so far as arcs, and the current city ringed. */
export function drawGlobe(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, face: LatLon, upTo: number, ink = { sea: "#163a5f", land: "#2f6f8f", line: "#f6c453", dot: "#ffffff" }) {
  ctx.save();
  const sea = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  sea.addColorStop(0, "#2b6a9a"); sea.addColorStop(1, ink.sea);
  ctx.fillStyle = sea;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
  for (let lat = -60; lat <= 60; lat += 30) { ctx.beginPath(); let on = false; for (let lon = -180; lon <= 180; lon += 4) { const p = onGlobe([lat, lon], face, r); if (!p) { on = false; continue; } if (on) ctx.lineTo(cx + p[0], cy + p[1]); else ctx.moveTo(cx + p[0], cy + p[1]); on = true; } ctx.stroke(); }
  for (let lon = -180; lon < 180; lon += 30) { ctx.beginPath(); let on = false; for (let lat = -88; lat <= 88; lat += 4) { const p = onGlobe([lat, lon], face, r); if (!p) { on = false; continue; } if (on) ctx.lineTo(cx + p[0], cy + p[1]); else ctx.moveTo(cx + p[0], cy + p[1]); on = true; } ctx.stroke(); }
  // The trip so far, as arcs between the cities.
  ctx.strokeStyle = ink.line; ctx.lineWidth = Math.max(2, r / 40); ctx.setLineDash([r / 18, r / 28]);
  for (let i = 1; i < Math.min(upTo, LEGS.length); i++) {
    const a = LEGS[i - 1]!.center, b = LEGS[i]!.center;
    ctx.beginPath(); let on = false;
    for (let k = 0; k <= 40; k++) { const t = k / 40, p = onGlobe([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], face, r * (1 + Math.sin(Math.PI * t) * 0.08)); if (!p) { on = false; continue; } if (on) ctx.lineTo(cx + p[0], cy + p[1]); else ctx.moveTo(cx + p[0], cy + p[1]); on = true; }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  LEGS.forEach((leg, i) => {
    const p = onGlobe(leg.center, face, r);
    if (!p) return;
    ctx.fillStyle = i < upTo ? ink.line : "rgba(255,255,255,0.55)";
    ctx.beginPath(); ctx.arc(cx + p[0], cy + p[1], Math.max(3, r / 28), 0, Math.PI * 2); ctx.fill();
    if (i === upTo - 1) { ctx.strokeStyle = ink.dot; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + p[0], cy + p[1], Math.max(7, r / 12), 0, Math.PI * 2); ctx.stroke(); }
  });
  ctx.restore();
}

/** The picture for X: city, time, place, streak, and the globe. */
export function shareCard(r: Run): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1200; c.height = 675;
  const g = c.getContext("2d");
  if (!g) return c;
  const bg = g.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, "#0f1f33"); bg.addColorStop(1, "#28384f");
  g.fillStyle = bg; g.fillRect(0, 0, 1200, 675);
  drawGlobe(g, 900, 340, 230, r.leg.center, r.leg.n);
  g.fillStyle = "#f6c453"; g.font = "700 34px system-ui, sans-serif";
  g.fillText("CLUE WALLAH", 70, 110);
  g.fillStyle = "#cfd8e3"; g.font = "500 28px system-ui, sans-serif";
  g.fillText(`Season ${r.season} · Leg ${r.leg.n} of ${LEGS.length}${r.practice ? " · practice" : ""}`, 70, 160);
  g.fillStyle = "#ffffff"; g.font = "800 84px system-ui, sans-serif";
  g.fillText(`${r.leg.flag} ${r.leg.city}`, 70, 270);
  g.font = "800 120px system-ui, sans-serif";
  g.fillText(clock(r.seconds), 70, 420);
  g.fillStyle = "#f6c453"; g.font = "700 44px system-ui, sans-serif";
  g.fillText(`${ordinal(r.place)} of ${r.of} teams`, 70, 490);
  g.fillStyle = "#cfd8e3"; g.font = "500 30px system-ui, sans-serif";
  if (r.streak > 1) g.fillText(`🔥 ${r.streak}-day streak`, 70, 550);
  g.fillText("Race the world, one city a day · #ClueWallah", 70, 620);
  return c;
}
