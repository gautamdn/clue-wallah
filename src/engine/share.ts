// The spoiler-free result: emoji text for X, and a designed PNG card.
import type { DayResult, Grade } from "./daily.ts";
import { secondsToClock } from "./daily.ts";

export const GRADE_EMOJI: Record<Grade, string> = { green: "🟩", yellow: "🟨", orange: "🟧", red: "🟥" };

export function shareText(cityShort: string, result: DayResult, streak: number, vehicle: "auto" | "cycle"): string {
  const ride = vehicle === "auto" ? "🛺" : "🚲";
  const grid = result.grid.map((g) => GRADE_EMOJI[g]).join("");
  const lines = [
    `Clue Wallah · ${cityShort} #${result.ride}`,
    `${ride} ${grid} ${result.connect ? "🔗✅" : "🔗❌"}`,
    `⏱ ${secondsToClock(result.seconds)}${streak > 1 ? ` · 🔥 ${streak}` : ""}`,
    result.rank,
  ];
  return lines.join("\n");
}

const CARD_COLOURS: Record<Grade, string> = {
  green: "#1fbf6a",
  yellow: "#ffd21f",
  orange: "#ff8a1f",
  red: "#f0433a",
};

/** Draws a 1200x675 card (X's large image size) and returns it as a PNG blob. */
export async function shareCard(cityName: string, result: DayResult, streak: number): Promise<Blob | null> {
  const w = 1200;
  const h = 675;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  await document.fonts?.ready;

  // Ground: auto-rickshaw green with a yellow canopy band.
  ctx.fillStyle = "#0b4a32";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#ffd21f";
  ctx.fillRect(0, 0, w, 118);
  stripes(ctx, w, h);

  ctx.fillStyle = "#0b2a1e";
  ctx.font = "64px Bungee, Impact, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("CLUE WALLAH", 56, 62);
  ctx.font = "600 34px 'Baloo 2', sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${cityName} · Ride #${result.ride}`, w - 56, 64);
  ctx.textAlign = "left";

  // The grid: one big tile per stop, then the connect tile.
  const tiles = result.grid.length + 1;
  const size = Math.min(150, (w - 112 - (tiles - 1) * 24) / tiles);
  const total = tiles * size + (tiles - 1) * 24;
  let x = (w - total) / 2;
  const y = 196;
  result.grid.forEach((g, i) => {
    tile(ctx, x, y, size, CARD_COLOURS[g]);
    ctx.fillStyle = "rgba(11,42,30,0.75)";
    ctx.font = `${Math.round(size * 0.42)}px Bungee, Impact, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), x + size / 2, y + size / 2 + 4);
    x += size + 24;
  });
  tile(ctx, x, y, size, result.connect ? "#ffffff" : "#5b6b63");
  ctx.fillStyle = result.connect ? "#0b4a32" : "#c9d3ce";
  ctx.font = `${Math.round(size * 0.2)}px Bungee, Impact, sans-serif`;
  ctx.fillText(result.connect ? "CONNECT" : "MISSED", x + size / 2, y + size / 2 + 2);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 46px 'Baloo 2', sans-serif";
  ctx.fillText(result.rank, w / 2, 452);
  ctx.fillStyle = "#ffd21f";
  ctx.font = "600 38px 'Baloo 2', sans-serif";
  const streakText = streak > 1 ? `   ·   ${streak}-day streak` : "";
  ctx.fillText(`${secondsToClock(result.seconds)}${streakText}`, w / 2, 516);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "500 28px 'Baloo 2', sans-serif";
  ctx.fillText("One ride a day. Real streets. India-style clues.", w / 2, 600);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

function tile(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, colour: string): void {
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  roundRect(ctx, x + 6, y + 10, s, s, 22);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x, y, s, s, 22);
  ctx.fill();
}

function stripes(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = "#ffffff";
  for (let i = -h; i < w; i += 60) {
    ctx.beginPath();
    ctx.moveTo(i, h);
    ctx.lineTo(i + 30, h);
    ctx.lineTo(i + 30 + h * 0.6, 118);
    ctx.lineTo(i + h * 0.6, 118);
    ctx.fill();
  }
  ctx.restore();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
