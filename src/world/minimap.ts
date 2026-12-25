// A heading-up minimap: real roads pre-drawn once, then a rotating circular crop with the
// beacons and the auto. Helps you find a place you know by name but not by street.
import type { City } from "../cities/types.ts";
import type { RideGame } from "../engine/ride.ts";
import type { CityMap } from "./citymap.ts";

const PX_PER_M = 0.32;
const RADIUS_M = 420;

export class Minimap {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: HTMLCanvasElement;
  private readonly minX: number;
  private readonly maxY: number;
  private readonly canvas: HTMLCanvasElement;
  private readonly city: City;

  constructor(canvas: HTMLCanvasElement, city: City, map: CityMap) {
    this.canvas = canvas;
    this.city = city;
    this.ctx = canvas.getContext("2d")!;
    const b = city.bounds;
    const sw = map.frame.toLocal(b.south, b.west);
    const ne = map.frame.toLocal(b.north, b.east);
    this.minX = sw.x;
    this.maxY = ne.y;
    this.base = document.createElement("canvas");
    this.base.width = Math.ceil((ne.x - sw.x) * PX_PER_M);
    this.base.height = Math.ceil((ne.y - sw.y) * PX_PER_M);
    const g = this.base.getContext("2d");
    if (!g) return;
    g.fillStyle = "#efe3c4";
    g.fillRect(0, 0, this.base.width, this.base.height);
    g.fillStyle = "#a9cf86";
    for (const a of map.data.green) this.poly(g, a.p, true);
    g.fillStyle = "#8cc3e3";
    for (const a of map.data.water) this.poly(g, a.p, true);
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const cls of [5, 4, 3, 2, 1]) {
      g.strokeStyle = cls <= 2 ? "#ffffff" : "#fbf6ea";
      g.lineWidth = cls <= 2 ? 4.5 : cls === 3 ? 3 : 1.6;
      for (const r of map.data.roads) if (r.c === cls) this.poly(g, r.p, false);
    }
  }

  private poly(g: CanvasRenderingContext2D, p: number[], fill: boolean): void {
    g.beginPath();
    for (let i = 0; i + 1 < p.length; i += 2) {
      const x = (p[i]! - this.minX) * PX_PER_M;
      const y = (this.maxY - p[i + 1]!) * PX_PER_M;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    if (fill) g.fill();
    else g.stroke();
  }

  draw(game: RideGame): void {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const r = size / 2;
    const scale = r / RADIUS_M; // canvas px per metre
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(r, r, r - 3, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(r, r);
    ctx.rotate(-game.heading);
    const k = scale / PX_PER_M;
    ctx.scale(k, k);
    const bx = (game.pos.x - this.minX) * PX_PER_M;
    const by = (this.maxY - game.pos.y) * PX_PER_M;
    ctx.drawImage(this.base, -bx, -by);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Places, in heading-up coordinates.
    const solved = new Set(game.route.stops.slice(0, game.grid.length).map((s) => s.answer));
    const cos = Math.cos(-game.heading), sin = Math.sin(-game.heading);
    for (const place of this.city.places) {
      const p = game.local.get(place.id)!;
      const dx = (p.x - game.pos.x) * scale;
      const dy = -(p.y - game.pos.y) * scale;
      let x = r + dx * cos - dy * sin;
      let y = r + dx * sin + dy * cos;
      const out = Math.hypot(x - r, y - r) > r - 9;
      if (out) {
        const a = Math.atan2(y - r, x - r);
        x = r + Math.cos(a) * (r - 9);
        y = r + Math.sin(a) * (r - 9);
      }
      const pointed = game.arrowUsed && place.id === game.stop.answer;
      ctx.fillStyle = solved.has(place.id) ? "#1fbf6a" : pointed ? "#f0433a" : "#0b2a1e";
      ctx.beginPath();
      ctx.arc(x, y, out ? 3.5 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      if (!out) {
        ctx.strokeStyle = "#ffd21f";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();
    // The auto, always pointing up.
    ctx.fillStyle = "#ff8a1f";
    ctx.strokeStyle = "#0b2a1e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r, r - 9);
    ctx.lineTo(r + 7, r + 7);
    ctx.lineTo(r, r + 3);
    ctx.lineTo(r - 7, r + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#0b2a1e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}
