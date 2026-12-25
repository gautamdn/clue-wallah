import { bangalore } from "./bangalore.ts";
import { bombay } from "./bombay.ts";
import type { City } from "./types.ts";

// Ship order: Bengaluru, then Bombay, then Atlanta (Buckhead, Midtown, Duluth first).
export const CITIES: City[] = [bangalore, bombay];

export function cityFromHash(hash: string): City {
  const key = hash.replace(/^#/, "").toLowerCase();
  return CITIES.find((c) => c.id === key || c.name.toLowerCase() === key) ?? bangalore;
}
