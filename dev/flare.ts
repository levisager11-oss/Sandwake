// A page for looking at the pennants of friends and at their flares, over the real sand and in the real light. From the address:
//   quality 0 to 3, hour 0 to 24; without `bench` four aircraft fly past a flare that burns down again and again (drag to look round)
//   bench   draws nothing by itself: `shot({ ... })` from outside takes one picture after the other, see `Shot`
import { Vector3 } from "three";
import { createCraft, type Craft, type Model } from "../src/render/craft";
import { createFlares } from "../src/render/flare";
import { createPennants, type Towed } from "../src/render/pennant";
import { createStage, type Quality } from "../src/render/stage";
import { createStorm } from "../src/render/storm";
import { newPose } from "../src/flight/wings";
import { height, WIND, WIND_SPEED } from "../src/world/dunes";
import { BEGINNINGS, type Land } from "../src/world/lands";
import { before, depth, type Storm } from "../src/world/storm";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16) });
const storm = createStorm(stage.uniforms, { level: quality }), pennants = createPennants(stage.uniforms), flares = createFlares(stage.uniforms);
stage.scene.add(storm.group, pennants.mesh); stage.veil = storm.veil; stage.over.add(flares.mesh);

/** Places are counted from the eye: metres ahead, to the right, and up. */
interface Shot {
  /** Where one stands: in the world, or by the name of a land. */
  x?: number; z?: number; land?: Land;
  /** Where one looks (degrees), how high the eye is over the sand (m). */
  heading?: number; pitch?: number; up?: number; fov?: number; w?: number; h?: number; hour?: number; t?: number;
  /** Aircraft with their pennants: `kind` null leaves only the cloth. Heading and roll in degrees, counted from where one looks. */
  crafts?: { kind?: Model | null; ahead: number; side: number; up: number; heading?: number; roll?: number; speed?: number; colour: number }[];
  /** Flares, so high over the sand (1.1 m if nothing is said); they have burned 90 seconds less `burns`, and lie `out` seconds back if they are out. */
  flares?: { ahead: number; side: number; up?: number; burns: number; out?: number }[]; wind?: { x: number; z: number };
  /** The storm, metres from the eye, coming from so many degrees to the right of where one looks. */
  gap?: number; from?: number;
  /** How long everything has moved before (s), and how many pictures are drawn for the land to be complete. */
  live?: number; settle?: number;
}

const state: Storm = { x: 0, z: 0, heading: 0 };
function blow(gap: number | undefined, from: number, x: number, y: number, z: number, looks: number, t: number): void {
  if (gap === undefined) { storm.update(null, 0, 0, x, y, z, stage.origin, t, 1 / 60); stage.dim.sun = stage.dim.sky = 1; return; }
  state.heading = looks + (from + 180) * DEG; state.x = x; state.z = z;
  const off = before(state, x, y, z, t) - gap;
  state.x += Math.sin(state.heading) * off; state.z -= Math.cos(state.heading) * off;
  storm.update(state, gap, depth(gap), x, y, z, stage.origin, t, 1 / 60); stage.dim.sun = storm.sun; stage.dim.sky = 1 - storm.gloom;
}

const hangar = new Map<string, Craft>(), pose = newPose(), at = new Vector3();
/** One aircraft, and where its tail is. */
function put(n: number, kind: Model, x: number, y: number, z: number, heading: number, roll: number, speed: number, t: number): { x: number; y: number; z: number } {
  const key = kind + n;
  let c = hangar.get(key);
  if (!c) { hangar.set(key, c = createCraft(kind, { fine: false, level: 1 })); stage.scene.add(c.group); }
  c.group.visible = true; c.group.position.set(x - stage.origin.x, y, z - stage.origin.z); c.group.rotation.set(0, -heading, -roll, "YXZ");
  for (let i = 0; i < 20; i++) c.update(pose, speed, t, 1 / 60);
  c.group.updateMatrixWorld();
  if (c.hitch) c.hitch(1, at); else at.set(0, 0, 3).applyMatrix4(c.group.matrixWorld);
  return { x: at.x + stage.origin.x, y: at.y, z: at.z + stage.origin.z };
}

let hour = NaN, seenX = NaN;
async function shot(s: Shot): Promise<string> {
  const spot = s.land ? BEGINNINGS[s.land] : { x: 0, z: 0, heading: 0, up: 0 }, x = s.x ?? spot.x, z = s.z ?? spot.z, look = (s.heading ?? spot.heading / DEG) * DEG, y = height(x, z) + (s.up ?? 60), t = s.t ?? 20, live = s.live ?? 2;
  const W = s.w ?? innerWidth, H = s.h ?? innerHeight, c = stage.camera, sin = Math.sin(look), cos = Math.cos(look);
  stage.time = s.hour ?? stage.time;
  stage.begin(x, z);
  c.fov = s.fov ?? 62; c.updateProjectionMatrix(); c.position.set(x - stage.origin.x, y, z - stage.origin.z); c.rotation.set((s.pitch ?? 0) * DEG, -look, 0, "YXZ"); c.updateMatrixWorld();
  for (const m of hangar.values()) m.group.visible = false;
  const fly = (s.crafts ?? []).map((f, n) => {
    const h = look + (f.heading ?? 0) * DEG, v = f.speed ?? 42, px = x + sin * f.ahead + cos * f.side, pz = z - cos * f.ahead + sin * f.side, py = y + f.up, tail = f.kind === null ? { x: px, y: py, z: pz } : put(n, f.kind ?? "heron", px, py, pz, h, (f.roll ?? 0) * DEG, v, t);
    return { ...tail, vx: Math.sin(h) * v, vy: 0, vz: -Math.cos(h) * v, colour: f.colour, turn: v > 1 ? Math.tan((f.roll ?? 0) * DEG) * 9.81 / v : 0 };
  });
  // Everything that moves has moved for a while when the picture is taken: flown backwards from where it is now.
  const N = Math.round(live * 60);
  for (let i = N; i >= 0; i--) {
    const ago = i / 60, tow: Towed[] = fly.map((f) => { const a = -f.turn * ago, r = Math.abs(f.turn) > 1e-3, sa = r ? Math.sin(a) / f.turn : -ago, ca = r ? (1 - Math.cos(a)) / f.turn : 0, c0 = Math.cos(a), s0 = Math.sin(a); return { ...f, x: f.x + f.vx * sa - f.vz * ca, z: f.z + f.vz * sa + f.vx * ca, vx: f.vx * c0 - f.vz * s0, vz: f.vz * c0 + f.vx * s0 }; });
    pennants.show(tow, stage.origin, c, t - ago, 1 / 60);
  }
  if (seenX !== x) await stage.near(x, z); // (the ground of another land has shaders of its own)
  const wind = s.wind ?? { x: WIND.x * WIND_SPEED * 0.45, z: WIND.z * WIND_SPEED * 0.45 };
  const burn = (now: number): void => {
    const lit = (s.flares ?? []).map((f) => { const px = x + sin * f.ahead + cos * f.side, pz = z - cos * f.ahead + sin * f.side; return { x: px, y: height(px, pz) + (f.up ?? 1.1), z: pz, burns: f.burns - (now - t) }; });
    flares.show(lit, stage.origin, c, wind, stage.dim, now, 1 / 60);
  };
  flares.clear();
  for (const f of s.flares ?? []) if (f.out) burn(t - f.out - 0.1);
  const jump = !(Math.abs(stage.time - hour) < 0.01) || seenX !== x; hour = stage.time; seenX = x;
  stage.resize(64, Math.round(64 * H / W));
  const draw = (): void => { blow(s.gap, s.from ?? 0, x, y, z, look, t); burn(t); stage.draw(t, 1 / 60); };
  for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 60 : 4)) && i < 500; i++) { draw(); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; }
  stage.resize(W, H);
  for (let i = 0; i < (s.gap === undefined ? 2 : 5); i++) draw();
  return canvas.toDataURL("image/png");
}
Object.assign(window, { stage, shot, pennants, flares, height, wind: { ...WIND, speed: WIND_SPEED }, __ready: true });
