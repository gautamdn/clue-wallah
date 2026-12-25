// The ride itself: vehicle physics, stop check-ins, lifelines and grading. No DOM here,
// so the same code runs in the browser and in the route tests.
import type { City, Place, Route } from "../cities/types.ts";
import type { Grade } from "./daily.ts";
import { haversine, metresPerUnit, project, unproject, type Pt } from "./geo.ts";
import { gradeConnect } from "./grade.ts";

export const CHECK_IN_METRES = 45;
export const WRONG_PENALTY = 15;
export const HINT_PENALTY = 20;
export const ARROW_PENALTY = 45;
const MAX_SPEED = 44; // m/s. Game speed, not real traffic: most stops are a 10 to 40 second ride.
const ACCEL = 20;
const DRAG = 16;
const TURN = 2.9; // rad/s at full speed

export interface Control {
  /** Steer toward this world point (touch or mouse held down). */
  target?: Pt;
  /** Keyboard: -1 left .. 1 right. */
  steer?: number;
  /** Keyboard: 1 pedal, -1 brake, 0 coast. */
  throttle?: number;
}

export type Phase = "riding" | "reveal" | "connect" | "done";

export interface CheckIn {
  place: Place;
  correct: boolean;
}

export class RideGame {
  readonly places: Place[];
  readonly world: Map<string, Pt>;
  pos: Pt;
  heading = 0; // radians, 0 = north, clockwise
  speed = 0;
  stopIndex = 0;
  phase: Phase = "riding";
  elapsed = 0;
  penalty = 0;
  readonly grid: Grade[] = [];
  wrongHere = 0;
  hintUsed = false;
  arrowUsed = false;
  connectTries = 0;
  connectRight = false;
  trail: Pt[] = [];
  private inside: string | null = null;
  private readonly mpu: number;
  readonly city: City;
  readonly route: Route;

  constructor(city: City, route: Route) {
    this.city = city;
    this.route = route;
    this.places = city.places;
    this.world = new Map(city.places.map((p) => [p.id, project(p.lat, p.lon)]));
    const start = route.start ?? city.start;
    this.pos = project(start.lat, start.lon);
    this.mpu = metresPerUnit(city.start.lat);
    for (const stop of route.stops) {
      if (!this.world.has(stop.answer)) throw new Error(`Route ${route.id}: no place "${stop.answer}"`);
    }
  }

  get stop() {
    return this.route.stops[this.stopIndex]!;
  }

  get target(): Place {
    return this.places.find((p) => p.id === this.stop.answer)!;
  }

  get totalSeconds(): number {
    return this.elapsed + this.penalty;
  }

  latLon() {
    return unproject(this.pos);
  }

  /** Advance the simulation. Returns a check-in when the vehicle reaches a place. */
  step(dt: number, control: Control): CheckIn | null {
    if (this.phase !== "riding") return null;
    this.elapsed += dt;

    let throttle = control.throttle ?? 0;
    let steer = control.steer ?? 0;
    if (control.target) {
      const dx = control.target.x - this.pos.x;
      const dy = control.target.y - this.pos.y;
      const metres = Math.hypot(dx, dy) * this.mpu;
      const want = Math.atan2(dx, -dy);
      let diff = want - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = Math.max(-1, Math.min(1, diff * 2.2));
      throttle = metres > 12 ? 1 : 0;
      // Slow down for a hairpin so the turn stays tight.
      if (Math.abs(diff) > 1.6) throttle = 0.35;
    }

    if (throttle > 0) this.speed += ACCEL * throttle * dt;
    else if (throttle < 0) this.speed -= ACCEL * 1.6 * dt;
    else this.speed -= DRAG * dt;
    this.speed = Math.max(0, Math.min(MAX_SPEED, this.speed));
    const grip = 0.45 + 0.55 * Math.min(1, this.speed / 8);
    this.heading += steer * TURN * grip * dt;

    const units = (this.speed * dt) / this.mpu;
    this.pos = {
      x: this.pos.x + Math.sin(this.heading) * units,
      y: this.pos.y - Math.cos(this.heading) * units,
    };
    this.clampToBounds();
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(last.x - this.pos.x, last.y - this.pos.y) * this.mpu > 12) {
      this.trail.push({ ...this.pos });
      if (this.trail.length > 900) this.trail.shift();
    }
    return this.checkIn();
  }

  private clampToBounds(): void {
    const b = this.city.bounds;
    const nw = project(b.north, b.west);
    const se = project(b.south, b.east);
    this.pos.x = Math.max(nw.x, Math.min(se.x, this.pos.x));
    this.pos.y = Math.max(nw.y, Math.min(se.y, this.pos.y));
  }

  private checkIn(): CheckIn | null {
    const here = this.latLon();
    let nearest: Place | null = null;
    let best = Infinity;
    for (const place of this.places) {
      const d = haversine(here.lat, here.lon, place.lat, place.lon);
      if (d < best) {
        best = d;
        nearest = place;
      }
    }
    if (this.inside) {
      const p = this.places.find((x) => x.id === this.inside)!;
      if (haversine(here.lat, here.lon, p.lat, p.lon) > CHECK_IN_METRES * 1.5) this.inside = null;
    }
    if (!nearest || best > CHECK_IN_METRES || nearest.id === this.inside) return null;
    this.inside = nearest.id;
    const correct = nearest.id === this.stop.answer;
    if (correct) {
      this.grid.push(this.arrowUsed ? "red" : this.hintUsed ? "orange" : this.wrongHere > 0 ? "yellow" : "green");
      this.phase = "reveal";
      this.speed = 0;
    } else {
      this.wrongHere += 1;
      this.penalty += WRONG_PENALTY;
    }
    return { place: nearest, correct };
  }

  useHint(): string {
    if (!this.hintUsed) {
      this.hintUsed = true;
      this.penalty += HINT_PENALTY;
    }
    return this.stop.hint;
  }

  useArrow(): void {
    if (!this.arrowUsed) {
      this.arrowUsed = true;
      this.penalty += ARROW_PENALTY;
    }
  }

  /** Call after the reveal card is closed. */
  nextStop(): void {
    if (this.phase !== "reveal") return;
    this.stopIndex += 1;
    this.wrongHere = 0;
    this.hintUsed = false;
    this.arrowUsed = false;
    this.phase = this.stopIndex >= this.route.stops.length ? "connect" : "riding";
  }

  /** Three tries at the connect. Returns true when the guess is right. */
  guessConnect(guess: string): boolean {
    if (this.phase !== "connect") return false;
    this.connectTries += 1;
    const right = gradeConnect(guess, this.route.connect.accept);
    if (right || this.connectTries >= 3) {
      this.connectRight = right;
      this.phase = "done";
    }
    return right;
  }

  giveUpConnect(): void {
    if (this.phase !== "connect") return;
    this.connectRight = false;
    this.phase = "done";
  }
}
