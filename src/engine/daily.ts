// Which ride is today, and the streak. Pure functions plus a thin storage layer.

export interface DayResult {
  ride: number;
  grid: Grade[];
  connect: boolean;
  seconds: number;
  score: number;
  maxScore: number;
  rank: string;
}

/** Green: cracked clean. Yellow: wrong stop first. Orange: used the hint. Red: needed the map arrow. */
export type Grade = "green" | "yellow" | "orange" | "red";

export interface Streak {
  last: number;
  count: number;
  best: number;
}

const DAY_MS = 86400000;

export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Ride number for a local date, counting the launch date as ride 1. */
export function rideNumber(launch: string, today: Date): number {
  const [ly, lm, ld] = launch.split("-").map(Number) as [number, number, number];
  const start = Date.UTC(ly, lm - 1, ld);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(1, Math.floor((now - start) / DAY_MS) + 1);
}

/** Routes repeat once a city's written days run out, so the game never breaks. */
export function routeIndex(ride: number, routeCount: number): number {
  return (ride - 1) % routeCount;
}

export function nextStreak(prev: Streak | null, ride: number): Streak {
  if (!prev) return { last: ride, count: 1, best: 1 };
  if (prev.last === ride) return prev;
  const count = prev.last === ride - 1 ? prev.count + 1 : 1;
  return { last: ride, count, best: Math.max(prev.best, count) };
}

/** A streak shows as alive if the last ride was today or yesterday. */
export function liveStreak(prev: Streak | null, ride: number): number {
  if (!prev) return 0;
  return prev.last >= ride - 1 ? prev.count : 0;
}

export function gradePoints(grade: Grade): number {
  return { green: 3, yellow: 2, orange: 1, red: 0 }[grade];
}

export function scoreRide(grid: Grade[], connect: boolean): { score: number; max: number } {
  const score = grid.reduce((sum, g) => sum + gradePoints(g), 0) + (connect ? 3 : 0);
  return { score, max: grid.length * 3 + 3 };
}

export function rankFor(score: number, max: number, ranks: { min: number; title: string }[]): string {
  const share = max === 0 ? 0 : score / max;
  const sorted = [...ranks].sort((a, b) => b.min - a.min);
  return (sorted.find((r) => share >= r.min) ?? sorted[sorted.length - 1]!).title;
}

export function secondsToClock(total: number): string {
  const s = Math.max(0, Math.round(total));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function msUntilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

// Storage can be missing or throw (private mode, sandboxed previews), so every call is guarded.
export const store = {
  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* the ride still works, it just won't be remembered */
    }
  },
};
