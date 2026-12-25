// A flat local frame in metres around a city origin: x east, y north. Matches scripts/bake-osm.mjs,
// so baked map data and place coordinates line up exactly.

export interface Vec {
  x: number;
  y: number;
}

export class LocalFrame {
  readonly mLat = 110574;
  readonly mLon: number;
  readonly lat0: number;
  readonly lon0: number;

  constructor(lat0: number, lon0: number) {
    this.lat0 = lat0;
    this.lon0 = lon0;
    this.mLon = 111320 * Math.cos((lat0 * Math.PI) / 180);
  }

  toLocal(lat: number, lon: number): Vec {
    return { x: (lon - this.lon0) * this.mLon, y: (lat - this.lat0) * this.mLat };
  }

  toLatLon(v: Vec): { lat: number; lon: number } {
    return { lat: v.y / this.mLat + this.lat0, lon: v.x / this.mLon + this.lon0 };
  }
}

export function dist(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Wrap an angle to (-PI, PI]. */
export function wrap(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r <= -Math.PI) r += Math.PI * 2;
  return r;
}
