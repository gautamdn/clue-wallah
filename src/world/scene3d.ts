// The 3D city: real OpenStreetMap roads, parks, water and extruded buildings, an auto-rickshaw
// on a chase camera, and a glowing beacon over every place a clue can point to.
// World axes: three.js x = metres east, z = metres south, y = up.
import * as THREE from "three";
import type { City } from "../cities/types.ts";
import type { Vec } from "../engine/frame.ts";
import type { RideGame } from "../engine/ride.ts";
import { TOP_SPEED } from "../engine/ride.ts";
import type { CityMap } from "./citymap.ts";
import { ROAD_HALF } from "./citymap.ts";

const CHUNK = 320;
const BUILD_RADIUS = 950;
const DROP_RADIUS = 1400;
const SKY = new THREE.Color("#f4d9a6");
const ROAD_COLOURS = ["#000000", "#3a3d44", "#444850", "#50545c", "#5f636a", "#77716a"];
const WALLS = ["#f2e1c1", "#e9c9a0", "#f4d3b5", "#dfe6d4", "#efe6d8", "#e8b7a0", "#d3dbe6", "#f6e3a1", "#e6cfe0"];
const LIGHT = new THREE.Vector2(0.55, 0.83).normalize();

type Beacon = { group: THREE.Group; column: THREE.MeshBasicMaterial; label: THREE.Sprite; state: string; pos: Vec };

export type View = "ride" | "map";

export class Scene3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  view: View = "ride";
  private readonly city: City;
  private readonly map: CityMap;
  private readonly auto: THREE.Group;
  private readonly autoBody: THREE.Group;
  private readonly wheels: THREE.Mesh[] = [];
  private readonly beacons = new Map<string, Beacon>();
  private readonly chunkBuildings = new Map<string, { h: number; p: number[] }[]>();
  private readonly chunks = new Map<string, THREE.Mesh>();
  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private readonly startMarker: THREE.Group;
  private shake = 0;
  private wheelSpin = 0;

  constructor(canvas: HTMLCanvasElement, city: City, map: CityMap) {
    this.city = city;
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.4, 1600);
    this.scene.background = SKY;
    this.scene.fog = new THREE.Fog(SKY, 140, 720);
    this.scene.add(new THREE.HemisphereLight("#fff3d6", "#9c8a62", 2.2));
    const sun = new THREE.DirectionalLight("#fff0c8", 1.6);
    sun.position.set(60, 120, 40);
    this.scene.add(sun);

    this.buildGround();
    this.buildAreas(map.data.green, "#86b65e", 0.03);
    this.buildAreas(map.data.water, "#58a6d6", 0.05);
    this.buildRoads();
    for (const b of map.data.buildings) {
      const k = chunkKey(b.p[0]!, b.p[1]!);
      const list = this.chunkBuildings.get(k);
      if (list) list.push(b);
      else this.chunkBuildings.set(k, [b]);
    }
    this.buildBeacons();
    this.startMarker = this.buildStartMarker();
    this.auto = makeAuto();
    this.autoBody = this.auto.children[0] as THREE.Group;
    this.autoBody.traverse((o) => {
      if (o.name === "wheel") this.wheels.push(o as THREE.Mesh);
    });
    this.scene.add(this.auto);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize(): void {
    const w = this.renderer.domElement.clientWidth || window.innerWidth;
    const h = this.renderer.domElement.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private buildGround(): void {
    const g = new THREE.PlaneGeometry(9000, 9000);
    g.rotateX(-Math.PI / 2);
    this.scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#d8c49a" })));
  }

  private buildAreas(areas: { p: number[] }[], colour: string, y: number): void {
    const pos: number[] = [];
    for (const a of areas) {
      const contour = toV2(a.p);
      if (contour.length < 3) continue;
      let tris: number[][];
      try {
        tris = THREE.ShapeUtils.triangulateShape(contour, []);
      } catch {
        continue;
      }
      for (const t of tris) for (const i of t) pos.push(contour[i]!.x, y, -contour[i]!.y);
    }
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide })));
  }

  private buildRoads(): void {
    const pos: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color();
    // Draw minor roads first and lower, so junctions with major roads look clean.
    const roads = [...this.map.data.roads].sort((a, b) => b.c - a.c);
    for (const r of roads) {
      const half = ROAD_HALF[r.c] ?? 3;
      const y = 0.08 + (5 - r.c) * 0.012;
      c.set(ROAD_COLOURS[r.c] ?? "#555");
      const pts: Vec[] = [];
      for (let i = 0; i + 1 < r.p.length; i += 2) pts.push({ x: r.p[i]!, y: r.p[i + 1]! });
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const a = pts[i]!, b = pts[i + 1]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 0.01) continue;
        const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        // Extend each segment by half a width so corners overlap instead of leaving gaps.
        const ex = ((b.x - a.x) / len) * half * 0.9, ey = ((b.y - a.y) / len) * half * 0.9;
        const q = [
          [a.x - ex + nx * half, a.y - ey + ny * half],
          [a.x - ex - nx * half, a.y - ey - ny * half],
          [b.x + ex - nx * half, b.y + ey - ny * half],
          [b.x + ex + nx * half, b.y + ey + ny * half],
        ];
        for (const i2 of [0, 1, 2, 0, 2, 3]) {
          pos.push(q[i2]![0]!, y, -q[i2]![1]!);
          col.push(c.r, c.g, c.b);
        }
      }
      // Centre line on the big roads.
      if (r.c <= 2) {
        c.set("#e9dfb8");
        for (let i = 0; i + 1 < pts.length; i += 1) {
          const a = pts[i]!, b = pts[i + 1]!;
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
          for (let t = 2; t + 4 < len; t += 12) {
            const sx = a.x + ux * t, sy = a.y + uy * t, fx = sx + ux * 4, fy = sy + uy * 4;
            const w = 0.18;
            const q = [
              [sx - uy * w, sy + ux * w],
              [sx + uy * w, sy - ux * w],
              [fx + uy * w, fy - ux * w],
              [fx - uy * w, fy + ux * w],
            ];
            for (const i2 of [0, 1, 2, 0, 2, 3]) {
              pos.push(q[i2]![0]!, y + 0.01, -q[i2]![1]!);
              col.push(c.r, c.g, c.b);
            }
          }
        }
        c.set(ROAD_COLOURS[r.c] ?? "#555");
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    this.scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }

  private buildChunk(key: string): THREE.Mesh | null {
    const list = this.chunkBuildings.get(key);
    if (!list) return null;
    const pos: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color();
    let n = 0;
    for (const b of list) {
      n += 1;
      const ring = toV2(b.p);
      if (ring.length < 3) continue;
      if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
      const h = b.h;
      const base = h > 32 ? "#b8c7d4" : WALLS[(Math.abs(Math.round(ring[0]!.x * 7 + ring[0]!.y * 13)) + n) % WALLS.length]!;
      for (let i = 0; i < ring.length; i += 1) {
        const a = ring[i]!, d = ring[(i + 1) % ring.length]!;
        const ex = d.x - a.x, ey = d.y - a.y;
        const len = Math.hypot(ex, ey) || 1;
        const shade = 0.66 + 0.34 * Math.max(0, (ey * LIGHT.x - ex * LIGHT.y) / len);
        c.set(base).multiplyScalar(shade);
        const quad = [
          [a.x, 0, a.y],
          [d.x, 0, d.y],
          [d.x, h, d.y],
          [a.x, 0, a.y],
          [d.x, h, d.y],
          [a.x, h, a.y],
        ];
        for (const v of quad) {
          pos.push(v[0]!, v[1]!, -v[2]!);
          col.push(c.r, c.g, c.b);
        }
        // A darker band at street level reads as shopfronts.
        if (h > 5) {
          c.set(base).multiplyScalar(shade * 0.62);
          const s = 3.2;
          for (const v of [[a.x, 0.02, a.y], [d.x, 0.02, d.y], [d.x, s, d.y], [a.x, 0.02, a.y], [d.x, s, d.y], [a.x, s, a.y]]) {
            pos.push(v[0]! + (ey / len) * 0.03, v[1]!, -(v[2]! - (ex / len) * 0.03));
            col.push(c.r, c.g, c.b);
          }
        }
      }
      let tris: number[][];
      try {
        tris = THREE.ShapeUtils.triangulateShape(ring, []);
      } catch {
        continue;
      }
      c.set(base).multiplyScalar(0.86);
      for (const t of tris)
        for (const i of t) {
          pos.push(ring[i]!.x, h, -ring[i]!.y);
          col.push(c.r, c.g, c.b);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, buildingMaterial);
    this.scene.add(mesh);
    return mesh;
  }

  private streamChunks(at: Vec): void {
    let built = 0;
    const r = Math.ceil(BUILD_RADIUS / CHUNK);
    const cx = Math.floor(at.x / CHUNK), cy = Math.floor(at.y / CHUNK);
    const wanted: [number, string][] = [];
    for (let dx = -r; dx <= r; dx += 1)
      for (let dy = -r; dy <= r; dy += 1) {
        const k = `${cx + dx},${cy + dy}`;
        if (this.chunks.has(k) || !this.chunkBuildings.has(k)) continue;
        const d = Math.hypot((cx + dx + 0.5) * CHUNK - at.x, (cy + dy + 0.5) * CHUNK - at.y);
        if (d < BUILD_RADIUS) wanted.push([d, k]);
      }
    wanted.sort((a, b) => a[0] - b[0]);
    for (const [, k] of wanted) {
      const mesh = this.buildChunk(k);
      if (mesh) this.chunks.set(k, mesh);
      if (++built >= 2) break;
    }
    for (const [k, mesh] of this.chunks) {
      const [x, y] = k.split(",").map(Number) as [number, number];
      if (Math.hypot((x + 0.5) * CHUNK - at.x, (y + 0.5) * CHUNK - at.y) > DROP_RADIUS) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.chunks.delete(k);
      }
    }
  }

  /** Build everything near the start before the first frame, so the ride opens on a full street. */
  warmUp(at: Vec): void {
    for (let i = 0; i < 40; i += 1) this.streamChunks(at);
  }

  private buildBeacons(): void {
    for (const place of this.city.places) {
      const pos = this.map.frame.toLocal(place.lat, place.lon);
      const group = new THREE.Group();
      const column = new THREE.MeshBasicMaterial({ color: "#ffd21f", transparent: true, opacity: 0.42, fog: false, depthWrite: false });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 110, 16, 1, true), column);
      beam.position.y = 55;
      group.add(beam);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(9, 28), new THREE.MeshBasicMaterial({ color: "#ffd21f", transparent: true, opacity: 0.55 }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.2;
      group.add(pad);
      const label = makeLabel(place.name);
      label.position.y = 24;
      group.add(label);
      group.position.set(pos.x, 0, -pos.y);
      this.scene.add(group);
      this.beacons.set(place.id, { group, column, label, state: "open", pos });
    }
  }

  private buildStartMarker(): THREE.Group {
    const g = new THREE.Group();
    const label = makeLabel(this.city.start.label, "#ffffff", "#0b2a1e");
    label.position.y = 14;
    g.add(label);
    const s = this.map.frame.toLocal(this.city.start.lat, this.city.start.lon);
    g.position.set(s.x, 0, -s.y);
    this.scene.add(g);
    return g;
  }

  bump(): void {
    this.shake = 0.5;
  }

  update(game: RideGame | null, dt: number, time: number): void {
    const at = game ? game.pos : this.map.frame.toLocal(this.city.start.lat, this.city.start.lon);
    const heading = game ? game.heading : ((this.city.start.heading ?? 0) * Math.PI) / 180;
    this.streamChunks(at);

    // The auto: position, lean into turns, a little bounce off-road, wheels turning.
    this.auto.position.set(at.x, 0, -at.y);
    this.auto.rotation.y = -heading;
    const speed = game?.speed ?? 0;
    const lean = -(game?.steer ?? 0) * Math.min(1, Math.abs(speed) / TOP_SPEED) * 0.12;
    this.autoBody.rotation.z += (lean - this.autoBody.rotation.z) * Math.min(1, dt * 8);
    const rough = game && !game.onRoad ? Math.abs(speed) / TOP_SPEED : 0;
    this.autoBody.position.y = 0.04 * Math.sin(time / 45) * rough + 0.015 * Math.sin(time / 90);
    this.wheelSpin += (speed * dt) / 0.3;
    for (const w of this.wheels) w.rotation.x = this.wheelSpin;
    const frontWheel = this.wheels[0];
    if (frontWheel && game) frontWheel.parent!.rotation.y = -game.steer * 0.45;

    // Beacons: solved green, the pointed-at answer pulses red, labels only within reach.
    const solved = new Set(game ? game.route.stops.slice(0, game.grid.length).map((s) => s.answer) : []);
    const pointed = game?.arrowUsed && game.phase === "riding" ? game.stop.answer : null;
    for (const [id, b] of this.beacons) {
      const state = solved.has(id) ? "done" : pointed === id ? "pointed" : "open";
      if (state !== b.state) {
        b.state = state;
        b.column.color.set(state === "done" ? "#1fbf6a" : state === "pointed" ? "#f0433a" : "#ffd21f");
      }
      const d = Math.hypot(b.pos.x - at.x, b.pos.y - at.y);
      b.column.opacity = state === "pointed" ? 0.45 + 0.3 * Math.sin(time / 160) : d < 60 ? 0.18 : 0.42;
      b.label.visible = this.view === "map" || d < 1400;
      const s = this.view === "map" ? 1.25 : 1;
      b.label.scale.set(b.label.userData.w * s, b.label.userData.h * s, 1);
    }
    this.startMarker.visible = !game || game.stopIndex === 0;

    // Camera: low chase cam while riding, a high tilted view for the map.
    const fx = Math.sin(heading), fy = Math.cos(heading);
    const k = 1 - Math.exp(-dt * (this.view === "map" ? 3 : 5.5));
    let want: THREE.Vector3;
    let look: THREE.Vector3;
    if (this.view === "map") {
      want = new THREE.Vector3(at.x, 1150, -at.y + 520);
      look = new THREE.Vector3(at.x, 0, -at.y);
    } else {
      const back = 8.5 + Math.abs(speed) * 0.08;
      let up = 3.6 + Math.abs(speed) * 0.03;
      const cx = at.x - fx * back, cy = at.y - fy * back;
      if (this.map.blocked({ x: cx, y: cy })) up += 9; // lift over a wall rather than see inside it
      want = new THREE.Vector3(cx, up, -cy);
      look = new THREE.Vector3(at.x + fx * 7, 1.3, -(at.y + fy * 7));
    }
    if (this.camPos.lengthSq() === 0) {
      this.camPos.copy(want);
      this.camLook.copy(look);
    }
    this.camPos.lerp(want, k);
    this.camLook.lerp(look, Math.min(1, k * 1.4));
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
    }
    this.camera.lookAt(this.camLook);
    const fov = this.view === "map" ? 50 : 62 + (Math.abs(speed) / TOP_SPEED) * 12;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * k;
      this.camera.updateProjectionMatrix();
    }
    const fog = this.scene.fog as THREE.Fog;
    fog.far = this.view === "map" ? 4000 : 720;
    fog.near = this.view === "map" ? 2000 : 140;
    this.renderer.render(this.scene, this.camera);
  }
}

const buildingMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

function chunkKey(x: number, y: number): string {
  return `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
}

function toV2(p: number[]): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i + 1 < p.length; i += 2) out.push(new THREE.Vector2(p[i]!, p[i + 1]!));
  return out;
}

function makeLabel(text: string, bg = "#fff6dd", fg = "#0b2a1e"): THREE.Sprite {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = "700 44px 'Baloo 2', 'Trebuchet MS', sans-serif";
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 44;
  canvas.width = w;
  canvas.height = 72;
  ctx.font = font;
  ctx.fillStyle = fg;
  roundRect(ctx, 0, 0, w, 72, 22);
  ctx.fill();
  ctx.fillStyle = bg;
  roundRect(ctx, 4, 4, w - 8, 64, 18);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, 39);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, sizeAttenuation: false }));
  const h = 0.05;
  sprite.userData = { w: (h * w) / 72, h };
  sprite.scale.set((h * w) / 72, h, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A low-poly Bengaluru auto: green body, yellow canopy, black frame, three wheels. */
function makeAuto(): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const green = new THREE.MeshLambertMaterial({ color: "#1d9a58" });
  const yellow = new THREE.MeshLambertMaterial({ color: "#ffd21f" });
  const black = new THREE.MeshLambertMaterial({ color: "#1b1d20" });
  const glass = new THREE.MeshLambertMaterial({ color: "#bfe3f2", transparent: true, opacity: 0.7 });
  const chrome = new THREE.MeshLambertMaterial({ color: "#d8d8d8" });
  // Local axes: -z is forward (three.js default), so the nose sits at negative z.
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = body) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(1.36, 0.55, 2.2), green, 0, 0.62, 0.15); // tub
  add(new THREE.BoxGeometry(0.9, 0.5, 0.7), green, 0, 0.6, -1.15); // nose
  add(new THREE.BoxGeometry(1.42, 0.1, 2.3), black, 0, 0.36, 0.1); // floor
  const canopy = add(new THREE.CylinderGeometry(0.78, 0.78, 1.7, 18, 1, false, 0, Math.PI), yellow, 0, 1.55, 0.25);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.scale.set(1, 1, 0.55);
  add(new THREE.BoxGeometry(1.4, 0.06, 1.72), black, 0, 1.56, 0.25); // canopy rim
  for (const x of [-0.62, 0.62]) for (const z of [-0.55, 1.05]) add(new THREE.BoxGeometry(0.06, 0.7, 0.06), black, x, 1.2, z); // posts
  const screen = add(new THREE.PlaneGeometry(1.15, 0.62), glass, 0, 1.22, -0.62);
  screen.rotation.x = -0.18;
  screen.rotation.y = Math.PI;
  add(new THREE.SphereGeometry(0.12, 10, 8), chrome, 0, 0.82, -1.52); // headlamp
  add(new THREE.BoxGeometry(0.5, 0.08, 0.06), black, 0, 1.05, -0.95); // handlebar
  // Wheels: the front one turns with the steering.
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.3, -1.35);
  body.add(steerPivot);
  const front = new THREE.Mesh(wheelGeo, black);
  front.name = "wheel";
  steerPivot.add(front);
  for (const x of [-0.66, 0.66]) {
    const w = add(wheelGeo, black, x, 0.3, 0.8);
    w.name = "wheel";
  }
  // A soft blob shadow under the auto.
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 24),
    new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.22, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.85, 1.35, 1);
  shadow.position.y = 0.2;
  root.add(shadow);
  // Face +z of the world's north: rotate so local -z (nose) points along the heading.
  body.rotation.order = "YXZ";
  return root;
}
