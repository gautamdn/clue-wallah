// Clue Wallah's racer, in place of OpenCities' avatars, which are kept out of its repository because their license doesn't let others reuse them.
// It has the same shape of API as OpenCities' loadAvatar, so walking, jumping, hovering and riding all work unchanged.
// Made in code from simple shapes. MIT, like the rest of this repo.
import * as THREE from "three";
import type { buildLight } from "../light.ts";
import type { GearName } from "./kit.ts";
import { jetsOf } from "./jets.ts";

export type Clip = "idle" | "run" | "jump";
type Light = ReturnType<typeof buildLight>["uniforms"];

const JACKET = "#f08a24", TROUSERS = "#23304f", SKIN = "#b9805a", CAP = "#1f8a70", PACK = "#e8e2d0", SHOE = "#f4f1ea";

/** A person about 1.7 meters tall, made of capsules: a racer with a cap and a small pack. `folder` and `name` are unused. */
export async function loadAvatar(_folder: string, _name: string, renderer: THREE.WebGLRenderer, lights: Light) {
  const owned: { dispose: () => void }[] = [];
  const mat = (color: string) => { const m = new THREE.MeshLambertMaterial({ color }); owned.push(m); return m; };
  const mesh = (g: THREE.BufferGeometry, color: string) => { owned.push(g); const m = new THREE.Mesh(g, mat(color)); m.renderOrder = 12; m.frustumCulled = false; return m; };
  const capsule = (r: number, len: number, color: string) => { const m = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), color); m.position.y = -(len / 2 + r); return m; };

  const group = new THREE.Group(), sky = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
  const middle = new THREE.Group();
  middle.position.y = 0.92;
  middle.rotation.order = "ZXY";

  const torso = mesh(new THREE.CapsuleGeometry(0.19, 0.34, 4, 12), JACKET);
  torso.scale.set(1, 1, 0.72);
  torso.position.y = 0.3;
  const hips = mesh(new THREE.CapsuleGeometry(0.17, 0.06, 4, 10), TROUSERS);
  hips.scale.set(1, 1, 0.75);
  const head = new THREE.Group();
  head.position.y = 0.78;
  const face = mesh(new THREE.SphereGeometry(0.13, 16, 12), SKIN);
  const cap = mesh(new THREE.SphereGeometry(0.135, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), CAP);
  cap.position.y = 0.02;
  const brim = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14, 1, false, -Math.PI / 2, Math.PI), CAP);
  brim.position.set(0, 0.03, 0.06);
  brim.scale.set(1, 1, 0.9);
  head.add(face, cap, brim);
  const pack = mesh(new THREE.BoxGeometry(0.28, 0.32, 0.14), PACK);
  pack.position.set(0, 0.34, -0.17);
  const flag = mesh(new THREE.PlaneGeometry(0.16, 0.1), JACKET);
  (flag.material as THREE.MeshLambertMaterial).side = THREE.DoubleSide;
  const pole = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 5), "#555b66");
  pole.position.set(0.1, 0.6, -0.2);
  flag.position.set(0.18, 0.76, -0.2);

  const limb = (x: number, y: number, r: number, upper: number, lower: number, color: string, end: string) => {
    const top = new THREE.Group(), knee = new THREE.Group();
    top.position.set(x, y, 0);
    top.add(capsule(r, upper, color));
    knee.position.y = -(upper + r * 2);
    knee.add(capsule(r * 0.9, lower, color));
    const tip = mesh(new THREE.SphereGeometry(r * 1.15, 10, 8), end);
    tip.position.y = -(lower + r * 2);
    tip.scale.set(1, 0.7, end === SHOE ? 1.6 : 1);
    if (end === SHOE) tip.position.z = 0.04;
    knee.add(tip);
    top.add(knee);
    return { top, knee };
  };
  const legL = limb(-0.09, -0.02, 0.07, 0.3, 0.28, TROUSERS, SHOE), legR = limb(0.09, -0.02, 0.07, 0.3, 0.28, TROUSERS, SHOE);
  const armL = limb(-0.25, 0.55, 0.05, 0.22, 0.2, JACKET, SKIN), armR = limb(0.25, 0.55, 0.05, 0.22, 0.2, JACKET, SKIN);
  middle.add(torso, hips, head, pack, pole, flag, legL.top, legR.top, armL.top, armR.top);

  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: "varying vec2 v; void main() { v = position.xz / 0.42; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 v; void main() { gl_FragColor = vec4(0.05, 0.06, 0.1, 0.5 * smoothstep(1.0, 0.1, length(v))); }", transparent: true, depthWrite: false }));
  dot.position.y = 0.04;
  dot.renderOrder = 11;
  owned.push(dot.geometry, dot.material as THREE.Material);
  group.add(middle, dot, sky, sun, sun.target);

  let jets = jetsOf(renderer, lights, [1, 0.62, 0.25]);
  let clip: Clip = "idle", pace = 0, phase = 0, bend = 0, bent = 0, rise = 0, high = 0, landing = 0, spin = 0, seat: string | null = null;
  let hovering = false, wearing = false, lean = 0, tilt = 0, power = 0, burn = 0, nose = 0, tip = 0, owed = 0, clock = 0;
  const pose = (lt: number, lk: number, rt: number, rk: number, at: number, ak: number, bt: number, bk: number) => {
    legL.top.rotation.x = lt; legL.knee.rotation.x = lk; legR.top.rotation.x = rt; legR.knee.rotation.x = rk;
    armL.top.rotation.x = at; armL.knee.rotation.x = ak; armR.top.rotation.x = bt; armR.knee.rotation.x = bk;
  };
  const nozzle = new THREE.Vector3(), down = new THREE.Vector3();
  return {
    group,
    get jets() { return jets.points; },
    /** The racer keeps one pack for every kind of gear; only the trail changes color. */
    wear(name: GearName) {
      const scene = jets.points.parent;
      jets.dispose();
      jets = jetsOf(renderer, lights, name === "jetpack" ? [1, 0.62, 0.25] : [0.8, 0.9, 1]);
      scene?.add(jets.points);
    },
    play(next: Clip, speed = 1, forward = 0) {
      bend = forward;
      pace = next === "run" ? Math.min(1.6, speed / 1.2) : 0;
      if (next === "idle" && landing > 0) return;
      landing = 0;
      clip = next;
    },
    fly(r: number, h: number) {
      clip = "jump"; landing = 0; bend = 0; rise = r; high = h;
      dot.position.y = 0.04 - h;
      dot.scale.setScalar(Math.min(8, 1 + h / 12));
    },
    land() { landing = 0.35; clip = "jump"; rise = 0; high = 0; },
    hover(on: boolean, carry: boolean, turn: number, ahead: number, push: number) { hovering = on; wearing = carry; lean = turn; nose = ahead; power = push; },
    sit(how: string | null) { seat = how; dot.visible = !how; if (how) { spin = 0; clip = "idle"; } },
    flip() { spin += Math.PI * 2; },
    step(dt: number, light: Light) {
      clock += dt;
      landing = Math.max(0, landing - dt);
      if (clip !== "jump" || landing) { dot.position.y = 0.04; dot.scale.setScalar(1); }
      spin = Math.max(0, spin - dt * (4 + spin * 1.2));
      tip += (nose - tip) * Math.min(1, dt * 5);
      tilt += ((hovering ? lean : 0) - tilt) * Math.min(1, dt * 4);
      bent += (bend - bent) * Math.min(1, dt * 8);
      const aloft = clip === "jump" && !landing && !seat;
      burn += ((wearing && (aloft || hovering) ? Math.max(power, 0.3) : 0) - burn) * Math.min(1, dt * 10);
      phase += dt * (5 + pace * 7) * (clip === "run" ? 1 : 0);
      if (seat) pose(-1.45, 1.5, -1.45, 1.5, -0.6, -0.9, -0.6, -0.9);
      else if (aloft || hovering) {
        const tuck = hovering ? 0.25 : Math.max(0, 1 - Math.abs(rise - 0.3) * 1.4);
        pose(-0.9 * tuck - 0.1, 1.4 * tuck, -0.7 * tuck, 1.2 * tuck, hovering ? 0.5 : -2.4 * tuck, -0.4, hovering ? 0.5 : -2.4 * tuck, -0.4);
        armL.top.rotation.z = hovering ? -0.9 : -0.2; armR.top.rotation.z = hovering ? 0.9 : 0.2;
      } else if (clip === "run") {
        const s = Math.sin(phase), swing = 0.55 + 0.35 * Math.min(1, pace);
        pose(s * swing, Math.max(0, -Math.cos(phase)) * 1.3 * swing + 0.1, -s * swing, Math.max(0, Math.cos(phase)) * 1.3 * swing + 0.1, -s * swing * 0.9, -0.9, s * swing * 0.9, -0.9);
        armL.top.rotation.z = -0.12; armR.top.rotation.z = 0.12;
      } else {
        const breathe = Math.sin(clock * 2) * 0.03;
        pose(0, 0.05, 0, 0.05, 0.05 + breathe, -0.15, 0.05 - breathe, -0.15);
        armL.top.rotation.z = -0.1; armR.top.rotation.z = 0.1;
      }
      const bounce = clip === "run" && !aloft ? Math.abs(Math.sin(phase)) * 0.06 * Math.min(1, pace) : 0;
      middle.position.y = 0.92 + bounce - (landing > 0 ? landing * 0.4 : 0);
      middle.rotation.x = seat ? 0 : -spin + (hovering ? 0.1 + 0.6 * tip : 0) + bent + (clip === "run" ? 0.12 * Math.min(1, pace) : 0);
      middle.rotation.z = seat ? 0 : tilt * 0.6;
      flag.rotation.y = Math.sin(clock * 9) * 0.35 * (0.3 + Math.min(1, pace));
      jets.follow(group.position, dt);
      owed = burn > 0.15 && !seat ? owed + (burn > 0.8 ? 2 : 1) : 0;
      for (; owed >= 1; owed--) {
        pack.getWorldPosition(nozzle);
        nozzle.y -= 0.2;
        down.set(0, -1, 0);
        jets.puff(nozzle, down, 0.3, 12);
      }
      jets.step(dt, group.position, 0.04 - dot.position.y);
      const n = light.uNight.value, s = light.uShade.value, b = light.uBeam.value;
      sky.color.setRGB(s.x * 0.68 + n * 0.3, s.y * 0.71 + n * 0.24, s.z * 0.77 + n * 0.12);
      sky.groundColor.setRGB(s.x * 0.44 + n * 0.45, s.y * 0.45 + n * 0.32, s.z * 0.48 + n * 0.2);
      sky.intensity = Math.PI;
      sun.color.setRGB(b.x, b.y, b.z);
      sun.intensity = Math.PI * 0.32;
      sun.position.copy(light.uSun.value).applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y);
    },
    dispose() { group.removeFromParent(); jets.dispose(); owned.forEach((o) => o.dispose()); },
  };
}

/** The ways to sit on something. */
export type Seat = "cross" | "astride" | "bench";
