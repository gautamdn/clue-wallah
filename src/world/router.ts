// Shortest drivable path on the real road network, on a 4 m grid. The route tests use it to prove
// every stop can be reached by road, and to measure how long each ride really takes.
import type { Vec } from "../engine/frame.ts";
import { LocalFrame } from "../engine/frame.ts";
import type { BakedMap } from "./citymap.ts";
import { ROAD_HALF } from "./citymap.ts";

const CELL = 4;

export class RoadGrid {
  readonly w: number;
  readonly h: number;
  readonly minX: number;
  readonly minY: number;
  readonly open: Uint8Array;

  constructor(data: BakedMap) {
    // The grid covers the city's box only: baked roads can run on for kilometres beyond it.
    const frame = new LocalFrame(data.origin[0], data.origin[1]);
    const sw = frame.toLocal(data.bbox[0], data.bbox[1]);
    const ne = frame.toLocal(data.bbox[2], data.bbox[3]);
    const minX = sw.x, minY = sw.y, maxX = ne.x, maxY = ne.y;
    this.minX = minX - 20;
    this.minY = minY - 20;
    this.w = Math.ceil((maxX - minX + 40) / CELL);
    this.h = Math.ceil((maxY - minY + 40) / CELL);
    this.open = new Uint8Array(this.w * this.h);
    for (const r of data.roads) {
      const half = Math.max(2, (ROAD_HALF[r.c] ?? 3) * 0.6);
      for (let i = 0; i + 3 < r.p.length; i += 2) this.paint(r.p[i]!, r.p[i + 1]!, r.p[i + 2]!, r.p[i + 3]!, half);
    }
    this.keepLargestNetwork();
  }

  /** Footpaths inside parks and gated compounds can be islands; route only on the connected city. */
  private keepLargestNetwork(): void {
    const label = new Int32Array(this.w * this.h);
    let best = 0, bestSize = 0, next = 0;
    const stack: number[] = [];
    for (let i = 0; i < label.length; i += 1) {
      if (!this.open[i] || label[i]) continue;
      next += 1;
      let size = 0;
      label[i] = next;
      stack.push(i);
      while (stack.length) {
        const c = stack.pop()!;
        size += 1;
        const x = c % this.w;
        for (const n of [c - 1, c + 1, c - this.w, c + this.w]) {
          if (n < 0 || n >= label.length || (n === c - 1 && x === 0) || (n === c + 1 && x === this.w - 1)) continue;
          if (this.open[n] && !label[n]) {
            label[n] = next;
            stack.push(n);
          }
        }
      }
      if (size > bestSize) {
        bestSize = size;
        best = next;
      }
    }
    for (let i = 0; i < label.length; i += 1) this.open[i] = label[i] === best ? 1 : 0;
  }

  private paint(ax: number, ay: number, bx: number, by: number, half: number): void {
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len / (CELL / 2)));
    const rad = Math.floor(half / CELL); // stay inside the carriageway
    for (let s = 0; s <= steps; s += 1) {
      const x = ax + ((bx - ax) * s) / steps, y = ay + ((by - ay) * s) / steps;
      const cx = Math.floor((x - this.minX) / CELL), cy = Math.floor((y - this.minY) / CELL);
      for (let dx = -rad; dx <= rad; dx += 1)
        for (let dy = -rad; dy <= rad; dy += 1) {
          const gx = cx + dx, gy = cy + dy;
          if (gx >= 0 && gy >= 0 && gx < this.w && gy < this.h) this.open[gy * this.w + gx] = 1;
        }
    }
  }

  private cell(p: Vec): number {
    const cx = Math.max(0, Math.min(this.w - 1, Math.floor((p.x - this.minX) / CELL)));
    const cy = Math.max(0, Math.min(this.h - 1, Math.floor((p.y - this.minY) / CELL)));
    return cy * this.w + cx;
  }

  private nearestOpen(i: number): number {
    if (this.open[i]) return i;
    const x0 = i % this.w, y0 = Math.floor(i / this.w);
    for (let r = 1; r < 120; r += 1)
      for (let dx = -r; dx <= r; dx += 1)
        for (const dy of [-r, r]) {
          for (const [x, y] of [[x0 + dx, y0 + dy], [x0 + dy, y0 + dx]] as const) {
            if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.open[y * this.w + x]) return y * this.w + x;
          }
        }
    return i;
  }

  /** A* over open cells. Returns waypoints in metres, or null when unreachable. */
  path(from: Vec, to: Vec): Vec[] | null {
    const start = this.nearestOpen(this.cell(from));
    const goal = this.nearestOpen(this.cell(to));
    const gx = goal % this.w, gy = Math.floor(goal / this.w);
    const cost = new Float64Array(this.w * this.h).fill(Infinity);
    const prev = new Int32Array(this.w * this.h).fill(-1);
    const closed = new Uint8Array(this.w * this.h);
    const heap = new MinHeap();
    cost[start] = 0;
    heap.push(start, 0);
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]] as const;
    while (heap.size) {
      const cur = heap.pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const x = cur % this.w, y = Math.floor(cur / this.w);
      for (const [dx, dy, c] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
        const n = ny * this.w + nx;
        if (!this.open[n]) continue;
        const nc = cost[cur]! + c;
        if (nc < cost[n]!) {
          cost[n] = nc;
          prev[n] = cur;
          heap.push(n, nc + Math.hypot(nx - gx, ny - gy));
        }
      }
    }
    if (prev[goal] === -1 && goal !== start) return null;
    const out: Vec[] = [];
    for (let c = goal, guard = 0; c !== -1 && guard < 1e6; c = prev[c]!, guard += 1) out.push({ x: (c % this.w) * CELL + this.minX + CELL / 2, y: Math.floor(c / this.w) * CELL + this.minY + CELL / 2 });
    out.reverse();
    out.push({ ...to });
    return out;
  }
}

class MinHeap {
  private readonly ids: number[] = [];
  private readonly keys: number[] = [];
  get size(): number {
    return this.ids.length;
  }
  push(id: number, key: number): void {
    this.ids.push(id);
    this.keys.push(key);
    let i = this.ids.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p]! <= key) break;
      this.swap(i, p);
      i = p;
    }
  }
  pop(): number {
    const top = this.ids[0]!;
    const lastId = this.ids.pop()!;
    const lastKey = this.keys.pop()!;
    if (this.ids.length) {
      this.ids[0] = lastId;
      this.keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < this.ids.length && this.keys[l]! < this.keys[m]!) m = l;
        if (r < this.ids.length && this.keys[r]! < this.keys[m]!) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number): void {
    [this.ids[a], this.ids[b]] = [this.ids[b]!, this.ids[a]!];
    [this.keys[a], this.keys[b]] = [this.keys[b]!, this.keys[a]!];
  }
}
