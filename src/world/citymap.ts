// The baked OpenStreetMap data for a city, plus fast lookups the ride uses every frame:
// "am I on a road, and which way does it run?" and "would this step go through a building?"
import type { City } from "../cities/types.ts";
import { LocalFrame, type Vec } from "../engine/frame.ts";

export interface BakedMap {
  city: string;
  origin: [number, number];
  bbox: [number, number, number, number];
  credit: string;
  roads: { c: number; n: string; p: number[] }[];
  buildings: { h: number; p: number[] }[];
  green: { p: number[] }[];
  water: { p: number[] }[];
}

/** Half-widths in metres by road class (1 trunk/primary .. 5 service). */
export const ROAD_HALF = [0, 7, 5.5, 4.5, 3.4, 2.4];

export interface Surface {
  onRoad: boolean;
  /** Direction of the nearest road, radians from north, either way along it. */
  roadHeading: number | null;
  roadName: string;
}

export interface WorldQuery {
  surface(p: Vec): Surface;
  blocked(p: Vec): boolean;
}

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  half: number;
  name: string;
}

const CELL = 50;

export class CityMap implements WorldQuery {
  readonly frame: LocalFrame;
  readonly data: BakedMap;
  readonly baked: boolean;
  private readonly segGrid = new Map<string, Seg[]>();
  private readonly bldGrid = new Map<string, number[][]>();

  constructor(data: BakedMap, baked: boolean) {
    this.data = data;
    this.baked = baked;
    this.frame = new LocalFrame(data.origin[0], data.origin[1]);
    for (const r of data.roads) {
      const half = ROAD_HALF[r.c] ?? 3;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const seg = { ax: r.p[i]!, ay: r.p[i + 1]!, bx: r.p[i + 2]!, by: r.p[i + 3]!, half, name: r.n };
        for (const key of cellsAlong(seg.ax, seg.ay, seg.bx, seg.by, half)) push(this.segGrid, key, seg);
      }
    }
    for (const b of data.buildings) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < b.p.length; i += 2) {
        minX = Math.min(minX, b.p[i]!);
        maxX = Math.max(maxX, b.p[i]!);
        minY = Math.min(minY, b.p[i + 1]!);
        maxY = Math.max(maxY, b.p[i + 1]!);
      }
      for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx += 1)
        for (let cy = Math.floor(minY / CELL); cy <= Math.floor(maxY / CELL); cy += 1) push(this.bldGrid, `${cx},${cy}`, b.p);
    }
  }

  surface(p: Vec): Surface {
    const list = this.segGrid.get(key(p.x, p.y)) ?? [];
    let best = Infinity;
    let seg: Seg | null = null;
    for (const s of list) {
      const d = segDist(p.x, p.y, s) - s.half;
      if (d < best) {
        best = d;
        seg = s;
      }
    }
    if (!seg) return { onRoad: false, roadHeading: null, roadName: "" };
    return {
      onRoad: best <= 1.5, // a little forgiveness for the kerb
      roadHeading: best < 6 ? Math.atan2(seg.bx - seg.ax, seg.by - seg.ay) : null,
      roadName: best < 6 ? seg.name : "",
    };
  }

  /** True when the point is inside a building footprint and not on a road. */
  blocked(p: Vec): boolean {
    const list = this.bldGrid.get(key(p.x, p.y));
    if (!list) return false;
    for (const poly of list) if (inside(p.x, p.y, poly)) return !this.surface(p).onRoad;
    return false;
  }
}

function key(x: number, y: number): string {
  return `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
}

function push<T>(grid: Map<string, T[]>, k: string, v: T): void {
  const list = grid.get(k);
  if (list) list.push(v);
  else grid.set(k, [v]);
}

function* cellsAlong(ax: number, ay: number, bx: number, by: number, pad: number): Generator<string> {
  const minX = Math.floor((Math.min(ax, bx) - pad - 6) / CELL);
  const maxX = Math.floor((Math.max(ax, bx) + pad + 6) / CELL);
  const minY = Math.floor((Math.min(ay, by) - pad - 6) / CELL);
  const maxY = Math.floor((Math.max(ay, by) + pad + 6) / CELL);
  for (let cx = minX; cx <= maxX; cx += 1) for (let cy = minY; cy <= maxY; cy += 1) yield `${cx},${cy}`;
}

function segDist(px: number, py: number, s: Seg): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / len));
  return Math.hypot(px - (s.ax + t * dx), py - (s.ay + t * dy));
}

function inside(x: number, y: number, p: number[]): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i]!, yi = p[i + 1]!, xj = p[j]!, yj = p[j + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** When no baked file loads: the hand-traced main roads, with blocks of buildings along them. */
export function fallbackMap(city: City): BakedMap {
  const b = city.bounds;
  const origin: [number, number] = [(b.north + b.south) / 2, (b.east + b.west) / 2];
  const frame = new LocalFrame(origin[0], origin[1]);
  const roads = city.fallbackRoads.map((r) => ({
    c: r.major ? 1 : 3,
    n: r.name,
    p: r.path.flatMap(([lat, lon]) => {
      const v = frame.toLocal(lat, lon);
      return [Math.round(v.x), Math.round(v.y)];
    }),
  }));
  const buildings: { h: number; p: number[] }[] = [];
  let n = 0;
  for (const r of roads) {
    const off = (ROAD_HALF[r.c] ?? 4) + 7;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i]!, ay = r.p[i + 1]!, bx = r.p[i + 2]!, by = r.p[i + 3]!;
      const len = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      for (let t = 14; t < len - 14; t += 22) {
        for (const side of [-1, 1]) {
          const cx = ax + ux * t - uy * off * side;
          const cy = ay + uy * t + ux * off * side;
          const hw = 8, hd = 6;
          n += 1;
          buildings.push({
            h: 6 + ((n * 2654435761) % 13),
            p: [
              cx - ux * hw - uy * hd, cy - uy * hw + ux * hd,
              cx + ux * hw - uy * hd, cy + uy * hw + ux * hd,
              cx + ux * hw + uy * hd, cy + uy * hw - ux * hd,
              cx - ux * hw + uy * hd, cy - uy * hw - ux * hd,
            ].map(Math.round),
          });
        }
      }
    }
  }
  return { city: city.id, origin, bbox: [b.south, b.west, b.north, b.east], credit: "Approximate preview map", roads, buildings, green: [], water: [] };
}

export async function loadCityMap(city: City): Promise<CityMap> {
  try {
    const res = await fetch(`./data/${city.id}.json`);
    if (res.ok) {
      const data = (await res.json()) as BakedMap;
      if (data.roads?.length) return new CityMap(data, true);
    }
  } catch {
    /* fall through to the approximate map */
  }
  return new CityMap(fallbackMap(city), false);
}
