// The daily rhythm: one leg a day, five legs a season, eight computer teams, one knocked out at each check-in.
import { LEGS, metres, routeOf, type Leg } from "./legs.ts";

/** Day 0 of season 1, in the player's own time zone. */
export const SEASON_START = [2026, 11, 25] as const;

export const TEAMS = ["Team Chai", "Monsoon Runners", "The Backpackers", "Two Aunties", "Café Racers", "Jet Lag", "Late Checkout", "Lost Luggage"];

/** Whole days since the season began, by the local calendar. */
export function dayNumber(now = new Date()) {
  const start = new Date(SEASON_START[0], SEASON_START[1], SEASON_START[2]);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - start.getTime()) / 86_400_000);
}

export function legOfDay(day: number): { season: number; leg: Leg } {
  const d = Math.max(0, day);
  return { season: Math.floor(d / LEGS.length) + 1, leg: LEGS[d % LEGS.length]! };
}

/** A small seeded random number generator, so every player meets the same rivals on the same day. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** A fair time for a leg, in seconds: the near side of every fork, at a brisk mix of running and driving, plus time at each stop. */
export function parSeconds(leg: Leg) {
  const stops = routeOf(leg);
  let d = 0, from = leg.center;
  // Players start at the city's own starting spot, which is close to the first stop; the first hop counts as short.
  d += Math.min(800, metres(from, stops[0]!.at));
  for (let i = 1; i < stops.length; i++) d += metres(stops[i - 1]!.at, stops[i]!.at);
  return Math.round(d / 24 + stops.length * 12);
}

export type Result = { team: string; seconds: number; you?: boolean };

/** The computer teams' times for a leg, from fast to slow. */
export function rivalTimes(leg: Leg, season: number, alive: string[]): Result[] {
  const par = parSeconds(leg), rnd = seeded(season * 1000 + leg.n * 37 + 11);
  return TEAMS.map((team) => ({ team, seconds: Math.round(par * (0.8 + rnd() * 0.6)) }))
    .filter((r) => alive.includes(r.team))
    .sort((a, b) => a.seconds - b.seconds);
}

/** Where the player finished among the teams still in the race, and which computer team goes home. */
export function checkIn(leg: Leg, season: number, alive: string[], yours: number) {
  const table: Result[] = [...rivalTimes(leg, season, alive), { team: "You", seconds: yours, you: true }].sort((a, b) => a.seconds - b.seconds);
  const place = table.findIndex((r) => r.you) + 1;
  const rivals = table.filter((r) => !r.you);
  const out = rivals.length > 3 ? rivals[rivals.length - 1]!.team : null;
  return { table, place, of: table.length, out, last: place === table.length };
}

// What the browser remembers between days.
export type Saved = {
  season: number;
  alive: string[];
  /** Best result per leg number this season, in seconds. */
  done: Record<number, { seconds: number; place: number; of: number; day: number }>;
  streak: number;
  lastDay: number | null;
  stamps: string[];
};

export const fresh = (season: number): Saved => ({ season, alive: [...TEAMS], done: {}, streak: 0, lastDay: null, stamps: [] });

/** Records a daily run. Practice runs don't change the season or the streak. */
export function record(saved: Saved, day: number, leg: Leg, seconds: number) {
  const { season } = legOfDay(day);
  const s: Saved = saved.season === season ? { ...saved, done: { ...saved.done }, stamps: [...saved.stamps] } : { ...fresh(season), streak: saved.streak, lastDay: saved.lastDay, stamps: [...saved.stamps] };
  const first = !s.done[leg.n];
  const result = checkIn(leg, season, s.alive, seconds);
  if (first) {
    s.done[leg.n] = { seconds, place: result.place, of: result.of, day };
    if (result.out) s.alive = s.alive.filter((t) => t !== result.out);
    s.streak = s.lastDay === day - 1 ? s.streak + 1 : s.lastDay === day ? s.streak : 1;
    s.lastDay = day;
    if (!s.stamps.includes(leg.country)) s.stamps.push(leg.country);
  }
  return { saved: s, result, first };
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
