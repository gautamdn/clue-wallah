// Draws the real city: OpenStreetMap tiles when they load, hand-traced roads when they don't
// (sandboxed previews block outside images). Then the places, the trail and the auto.
import type { City, Place } from "../cities/types.ts";
import { metresPerUnit, project, type Pt } from "./geo.ts";
import type { RideGame } from "./ride.ts";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const VIEW_METRES = 1100; // how much city the short side of the screen shows while riding

export class MapView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tiles = new Map<string, HTMLImageElement | "failed">();
  private tileHits = 0;
  private tileMisses = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  centre: Pt;
  zoom = 16;
  overview = false;
  private readonly mpu: number;
  private readonly roads: { name: string; major: boolean; pts: Pt[] }[];
  private readonly canvas: HTMLCanvasElement;
  private readonly city: City;

  constructor(canvas: HTMLCanvasElement, city: City) {
    this.canvas = canvas;
    this.city = city;
    this.ctx = canvas.getContext("2d")!;
    this.centre = project(city.start.lat, city.start.lon);
    this.mpu = metresPerUnit(city.start.lat);
    this.roads = city.fallbackRoads.map((r) => ({
      name: r.name,
      major: !!r.major,
      pts: r.path.map(([lat, lon]) => project(lat, lon)),
    }));
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  get tilesWorking(): boolean {
    return this.tileHits > 0 || this.tileMisses < 4;
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.canvas.clientWidth || window.innerWidth || 390;
    this.h = this.canvas.clientHeight || window.innerHeight || 700;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  private rideZoom(): number {
    return Math.log2((Math.min(this.w, this.h) * this.mpu) / VIEW_METRES);
  }

  private overviewZoom(): number {
    const b = this.city.bounds;
    const nw = project(b.north, b.west);
    const se = project(b.south, b.east);
    const fit = Math.min((this.w - 24) / (se.x - nw.x), (this.h - 220) / (se.y - nw.y));
    return Math.log2(Math.max(fit, 1));
  }

  /** Ease the camera toward the vehicle (or the whole city in overview). */
  follow(target: Pt, dt: number): void {
    const b = this.city.bounds;
    const goal = this.overview ? project((b.north + b.south) / 2, (b.east + b.west) / 2) : target;
    const goalZoom = this.overview ? this.overviewZoom() : this.rideZoom();
    const k = 1 - Math.exp(-dt * 6);
    this.centre = { x: this.centre.x + (goal.x - this.centre.x) * k, y: this.centre.y + (goal.y - this.centre.y) * k };
    this.zoom += (goalZoom - this.zoom) * k;
  }

  snap(target: Pt): void {
    this.centre = { ...target };
    this.zoom = this.rideZoom();
  }

  private get scale(): number {
    return 2 ** this.zoom;
  }

  toScreen(p: Pt): Pt {
    return { x: (p.x - this.centre.x) * this.scale + this.w / 2, y: (p.y - this.centre.y) * this.scale + this.h / 2 };
  }

  toWorld(sx: number, sy: number): Pt {
    return { x: (sx - this.w / 2) / this.scale + this.centre.x, y: (sy - this.h / 2) / this.scale + this.centre.y };
  }

  draw(game: RideGame | null, time: number): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#efe6cf";
    ctx.fillRect(0, 0, this.w, this.h);
    this.drawRoads();
    if (this.tilesWorking) this.drawTiles();
    // Warm the map toward the poster palette so it never looks like a default web map.
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#fff0c4";
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = "source-over";
    this.drawBoundsShade();
    if (game) {
      this.drawTrail(game);
      this.drawPlaces(game, time);
      this.drawVehicle(game);
      if (game.arrowUsed && game.phase === "riding") this.drawArrow(game, time);
    } else {
      this.drawPlaces(null, time);
    }
    this.drawCredit();
  }

  private drawTiles(): void {
    const z = Math.max(3, Math.min(18, Math.round(this.zoom)));
    const tileScale = 2 ** (this.zoom - z);
    const size = 256 * tileScale;
    const n = 2 ** z;
    const topLeft = this.toWorld(0, 0);
    const bottomRight = this.toWorld(this.w, this.h);
    const x0 = Math.floor((topLeft.x / 256) * n);
    const y0 = Math.floor((topLeft.y / 256) * n);
    const x1 = Math.floor((bottomRight.x / 256) * n);
    const y1 = Math.floor((bottomRight.y / 256) * n);
    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue;
        const img = this.tile(z, tx, ty);
        if (!img) continue;
        const s = this.toScreen({ x: (tx / n) * 256, y: (ty / n) * 256 });
        this.ctx.drawImage(img, Math.floor(s.x), Math.floor(s.y), Math.ceil(size) + 1, Math.ceil(size) + 1);
      }
    }
  }

  private tile(z: number, x: number, y: number): HTMLImageElement | null {
    const key = `${z}/${x}/${y}`;
    const have = this.tiles.get(key);
    if (have === "failed") return null;
    if (have) return have.complete && have.naturalWidth > 0 ? have : null;
    if (this.tiles.size > 400) this.tiles.clear();
    const img = new Image();
    img.decoding = "async";
    img.onload = () => (this.tileHits += 1);
    img.onerror = () => {
      this.tileMisses += 1;
      this.tiles.set(key, "failed");
    };
    img.src = TILE_URL.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
    this.tiles.set(key, img);
    return null;
  }

  private drawRoads(): void {
    const ctx = this.ctx;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const pass of [0, 1]) {
      for (const road of this.roads) {
        ctx.beginPath();
        road.pts.forEach((p, i) => {
          const s = this.toScreen(p);
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        const width = road.major ? 11 : 7;
        ctx.strokeStyle = pass === 0 ? "#c9b78f" : "#ffffff";
        ctx.lineWidth = pass === 0 ? width + 4 : width;
        ctx.stroke();
      }
    }
    if (this.tilesWorking && this.tileHits > 0) return;
    ctx.font = "600 12px 'Baloo 2', sans-serif";
    ctx.fillStyle = "#7a6845";
    ctx.textAlign = "center";
    for (const road of this.roads) {
      const mid = road.pts[Math.floor(road.pts.length / 2)]!;
      const prev = road.pts[Math.max(0, Math.floor(road.pts.length / 2) - 1)]!;
      const s = this.toScreen({ x: (mid.x + prev.x) / 2, y: (mid.y + prev.y) / 2 });
      ctx.fillText(road.name, s.x, s.y - 8);
    }
  }

  private drawBoundsShade(): void {
    const b = this.city.bounds;
    const nw = this.toScreen(project(b.north, b.west));
    const se = this.toScreen(project(b.south, b.east));
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(11,74,50,0.45)";
    ctx.beginPath();
    ctx.rect(0, 0, this.w, this.h);
    ctx.rect(se.x, nw.y, nw.x - se.x, se.y - nw.y);
    ctx.fill("evenodd");
  }

  private drawTrail(game: RideGame): void {
    const ctx = this.ctx;
    if (game.trail.length < 2) return;
    ctx.setLineDash([2, 9]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#ff8a1f";
    ctx.beginPath();
    game.trail.forEach((p, i) => {
      const s = this.toScreen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    const v = this.toScreen(game.pos);
    ctx.lineTo(v.x, v.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawPlaces(game: RideGame | null, time: number): void {
    const ctx = this.ctx;
    const solved = new Set(game ? game.route.stops.slice(0, game.grid.length).map((s) => s.answer) : []);
    const showLabels = this.scale * (1 / this.mpu) > 0.16 || this.overview;
    const pulse = game?.arrowUsed && game.phase === "riding" ? game.target.id : null;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const place of this.city.places) {
      const s = this.toScreen(project(place.lat, place.lon));
      if (s.x < -80 || s.y < -40 || s.x > this.w + 80 || s.y > this.h + 40) continue;
      const done = solved.has(place.id);
      if (pulse === place.id) {
        ctx.strokeStyle = "#f0433a";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 14 + 8 * ((time / 600) % 1), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.arc(s.x + 1.5, s.y + 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = done ? "#1fbf6a" : "#0b2a1e";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = done ? "#0b2a1e" : "#ffd21f";
      ctx.font = "400 11px Bungee, Impact, sans-serif";
      ctx.fillText(done ? "✓" : "?", s.x, s.y + 1);
      if (showLabels) this.label(place, s, done);
    }
  }

  private label(place: Place, s: Pt, done: boolean): void {
    const ctx = this.ctx;
    ctx.font = "700 13px 'Baloo 2', sans-serif";
    const tw = ctx.measureText(place.name).width + 14;
    const y = s.y - 25;
    ctx.fillStyle = done ? "#1fbf6a" : "#fff6dd";
    ctx.strokeStyle = "#0b2a1e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(s.x - tw / 2, y - 11, tw, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0b2a1e";
    ctx.fillText(place.name, s.x, y + 1);
  }

  private drawVehicle(game: RideGame): void {
    const ctx = this.ctx;
    const s = this.toScreen(game.pos);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(game.heading);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(2, 4, 13, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.city.vehicle === "auto") {
      // Top-down auto-rickshaw: green body, yellow canopy, a nose wheel.
      ctx.fillStyle = "#0b2a1e";
      ctx.fillRect(-3, -21, 6, 6);
      ctx.fillStyle = "#1fbf6a";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(12, -12, 12, 4);
      ctx.lineTo(12, 15);
      ctx.lineTo(-12, 15);
      ctx.lineTo(-12, 4);
      ctx.quadraticCurveTo(-12, -12, 0, -18);
      ctx.fill();
      ctx.fillStyle = "#ffd21f";
      ctx.beginPath();
      ctx.roundRect(-10, -8, 20, 22, 6);
      ctx.fill();
      ctx.strokeStyle = "#0b2a1e";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0b2a1e";
      ctx.fillRect(-2, -18, 4, 36);
      ctx.fillStyle = "#ffd21f";
      ctx.beginPath();
      ctx.roundRect(-8, 2, 16, 12, 4);
      ctx.fill();
      ctx.fillStyle = "#1fbf6a";
      ctx.fillRect(-9, -14, 18, 4);
    }
    ctx.restore();
  }

  private drawArrow(game: RideGame, time: number): void {
    const ctx = this.ctx;
    const t = this.toScreen(project(game.target.lat, game.target.lon));
    const v = this.toScreen(game.pos);
    const ang = Math.atan2(t.y - v.y, t.x - v.x);
    const onScreen = t.x > 30 && t.y > 80 && t.x < this.w - 30 && t.y < this.h - 160;
    if (onScreen) return;
    const r = 58 + 4 * Math.sin(time / 150);
    ctx.save();
    ctx.translate(v.x + Math.cos(ang) * r, v.y + Math.sin(ang) * r);
    ctx.rotate(ang);
    ctx.fillStyle = "#f0433a";
    ctx.strokeStyle = "#0b2a1e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, -13);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawCredit(): void {
    const ctx = this.ctx;
    const text = this.tileHits > 0 ? "© OpenStreetMap contributors" : "Preview map: main roads, approximate";
    ctx.font = "600 11px 'Baloo 2', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    const tw = ctx.measureText(text).width;
    const y = this.h - 16;
    ctx.fillStyle = "rgba(255,246,221,0.85)";
    ctx.fillRect(this.w - tw - 10, y, tw + 10, 16);
    ctx.fillStyle = "#3a2f1a";
    ctx.fillText(text, this.w - 5, y + 12);
  }
}
