// The ride itself: auto-rickshaw handling, collisions with real buildings, stop check-ins,
// lifelines and grading. No DOM or WebGL here, so the route tests run it directly.
import type { City, Place, Route } from "../cities/types.ts";
import type { WorldQuery } from "../world/citymap.ts";
import type { Grade } from "./daily.ts";
import { dist, LocalFrame, wrap, type Vec } from "./frame.ts";
import { gradeConnect } from "./grade.ts";

export const CHECK_IN_METRES = 35;
export const WRONG_PENALTY = 15;
export const HINT_PENALTY = 20;
export const ARROW_PENALTY = 45;

// Handling. Arcade numbers: quick to speed, planted at speed, nimble when slow.
export const TOP_SPEED = 30; // m/s on a road: arcade fast, so a stop is a 30 to 90 second ride
const OFFROAD_SPEED = 14;
const ACCEL = 9;
const BRAKE = 24;
const COAST_DRAG = 3.5;
const STEER_RESPONSE = 9;
const YAW_SLOW = 2.5; // rad/s near walking pace
const YAW_FAST = 1.05; // rad/s at top speed

export function radiusOf(place: Place): number {
  return place.radius ?? CHECK_IN_METRES;
}

export interface Control {
  /** -1 full left .. 1 full right. */
  steer?: number;
  /** 1 accelerate, 0 coast, -1 brake. */
  throttle?: number;
  /** Autopilot toward a point, for tests and demos. */
  target?: Vec;
}

export type Phase = "riding" | "reveal" | "connect" | "done";

export interface StepEvents {
  checkIn?: { place: Place; correct: boolean };
  bump?: boolean;
}

export class RideGame {
  readonly city: City;
  readonly route: Route;
  readonly frame: LocalFrame;
  readonly world: WorldQuery | null;
  readonly places: Place[];
  readonly local: Map<string, Vec>;
  pos: Vec;
  heading = 0; // radians from north, clockwise
  speed = 0;
  steer = 0; // smoothed steering, -1..1
  onRoad = true;
  roadName = "";
  bumpTimer = 0;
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
  trail: Vec[] = [];
  private inside: string | null = null;
  private readonly min: Vec;
  private readonly max: Vec;

  constructor(city: City, route: Route, frame: LocalFrame, world: WorldQuery | null = null) {
    this.city = city;
    this.route = route;
    this.frame = frame;
    this.world = world;
    this.places = city.places;
    this.local = new Map(city.places.map((p) => [p.id, frame.toLocal(p.lat, p.lon)]));
    for (const stop of route.stops) {
      if (!this.local.has(stop.answer)) throw new Error(`Route ${route.id}: no place "${stop.answer}"`);
    }
    const start = route.start ?? city.start;
    this.pos = frame.toLocal(start.lat, start.lon);
    this.heading = ((start.heading ?? 0) * Math.PI) / 180;
    this.min = frame.toLocal(city.bounds.south, city.bounds.west);
    this.max = frame.toLocal(city.bounds.north, city.bounds.east);
  }

  get stop() {
    return this.route.stops[this.stopIndex]!;
  }

  get target(): Place {
    return this.places.find((p) => p.id === this.stop.answer)!;
  }

  get targetLocal(): Vec {
    return this.local.get(this.stop.answer)!;
  }

  get totalSeconds(): number {
    return this.elapsed + this.penalty;
  }

  step(dt: number, control: Control): StepEvents {
    const events: StepEvents = {};
    if (this.phase !== "riding") {
      this.speed = Math.max(0, this.speed - BRAKE * dt);
      return events;
    }
    this.elapsed += dt;
    this.bumpTimer = Math.max(0, this.bumpTimer - dt);

    let steerIn = control.steer ?? 0;
    let throttle = control.throttle ?? 0;
    if (control.target) {
      const want = Math.atan2(control.target.x - this.pos.x, control.target.y - this.pos.y);
      const diff = wrap(want - this.heading);
      steerIn = Math.max(-1, Math.min(1, diff * 2.5));
      throttle = Math.abs(diff) > 1.4 ? 0.3 : 1;
    }

    const surface = this.world?.surface(this.pos);
    this.onRoad = surface ? surface.onRoad : true;
    this.roadName = surface?.roadName ?? "";
    const cap = this.onRoad ? TOP_SPEED : OFFROAD_SPEED;

    if (throttle > 0) this.speed += ACCEL * throttle * Math.max(0.15, 1 - this.speed / (cap * 1.08)) * dt * 1.6;
    else if (throttle < 0) this.speed -= BRAKE * -throttle * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), COAST_DRAG * dt);
    if (this.speed > cap) this.speed = Math.max(cap, this.speed - BRAKE * 0.6 * dt);
    this.speed = Math.max(-4, Math.min(TOP_SPEED, this.speed));

    // Smooth the steering, then turn by an amount that shrinks as speed rises.
    this.steer += (steerIn - this.steer) * Math.min(1, dt * STEER_RESPONSE);
    const speedShare = Math.min(1, Math.abs(this.speed) / TOP_SPEED);
    const grip = Math.min(1, Math.abs(this.speed) / 3);
    const yaw = this.steer * grip * (YAW_SLOW + (YAW_FAST - YAW_SLOW) * speedShare) * (this.speed < 0 ? -1 : 1);
    this.heading = wrap(this.heading + yaw * dt);

    // Lane assist: with the stick near centre, ease into the line of the road.
    if (surface?.roadHeading != null && this.onRoad && Math.abs(steerIn) < 0.15 && this.speed > 4) {
      const a = wrap(surface.roadHeading - this.heading);
      const b = wrap(surface.roadHeading + Math.PI - this.heading);
      const diff = Math.abs(a) < Math.abs(b) ? a : b;
      if (Math.abs(diff) < 0.5) this.heading = wrap(this.heading + diff * Math.min(1, dt * 2.2));
    }

    const d = this.speed * dt;
    const next = { x: this.pos.x + Math.sin(this.heading) * d, y: this.pos.y + Math.cos(this.heading) * d };
    if (this.world?.blocked(next)) {
      // Glance off the wall: find the nearest free direction, slide that way and turn toward it.
      let moved = false;
      for (const a of [0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
        const h = this.heading + a;
        const p = { x: this.pos.x + Math.sin(h) * d, y: this.pos.y + Math.cos(h) * d };
        if (!this.world.blocked(p)) {
          this.pos = p;
          this.heading = wrap(this.heading + a * 0.3);
          this.speed *= 1 - Math.min(0.6, Math.abs(a) * 0.3);
          moved = true;
          break;
        }
      }
      if (!moved) this.speed = -Math.min(3, Math.abs(this.speed) * 0.3 + 1); // bounce back off a dead end
      if (this.bumpTimer === 0 && !moved) {
        events.bump = true;
        this.bumpTimer = 1.2;
      }
    } else {
      this.pos = next;
    }
    this.pos.x = Math.max(this.min.x, Math.min(this.max.x, this.pos.x));
    this.pos.y = Math.max(this.min.y, Math.min(this.max.y, this.pos.y));

    const last = this.trail[this.trail.length - 1];
    if (!last || dist(last, this.pos) > 8) {
      this.trail.push({ ...this.pos });
      if (this.trail.length > 1500) this.trail.shift();
    }
    const hit = this.checkIn();
    if (hit) events.checkIn = hit;
    return events;
  }

  private checkIn(): { place: Place; correct: boolean } | null {
    if (this.inside) {
      const p = this.places.find((x) => x.id === this.inside)!;
      if (dist(this.local.get(p.id)!, this.pos) > radiusOf(p) * 1.6) this.inside = null;
    }
    // The place whose check-in circle we're deepest inside.
    let nearest: Place | null = null;
    let best = Infinity;
    for (const place of this.places) {
      const d = dist(this.local.get(place.id)!, this.pos) / radiusOf(place);
      if (d < best) {
        best = d;
        nearest = place;
      }
    }
    if (!nearest || best > 1 || nearest.id === this.inside) return null;
    this.inside = nearest.id;
    const correct = nearest.id === this.stop.answer;
    if (correct) {
      this.grid.push(this.arrowUsed ? "red" : this.hintUsed ? "orange" : this.wrongHere > 0 ? "yellow" : "green");
      this.phase = "reveal";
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

  nextStop(): void {
    if (this.phase !== "reveal") return;
    this.stopIndex += 1;
    this.wrongHere = 0;
    this.hintUsed = false;
    this.arrowUsed = false;
    this.phase = this.stopIndex >= this.route.stops.length ? "connect" : "riding";
  }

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
