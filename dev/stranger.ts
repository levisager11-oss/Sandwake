// A page for looking at whoever is stranded beside the way: by the fire, on the way to an aircraft, climbing up, on its second seat, met at a haven; and at the smoke from far away. It draws nothing
// by itself: `shot({ ... })` from outside takes one picture after the other (see Shot). From the address: hour, quality, x, z (where the camp is: there has to be ground to land on near by).
import type { Mesh, Object3D, ShaderMaterial } from "three";
import { createFlight } from "../src/flight/flight";
import { SPECS, type Craft as Kind } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { createCraft, footprint, type Craft } from "../src/render/craft";
import { createPlaces } from "../src/render/places";
import { createSkins } from "../src/render/rocks/skins";
import { createStage, type Quality } from "../src/render/stage";
import { createTracks } from "../src/render/tracks";
import type { Course } from "../src/course";
import { createStrangers, type Strangers } from "../src/stranger";
import { become, footOf, type Hull, type Mood } from "../src/run/stranded";
import { sunAt, paleAt } from "../src/render/light";
import { height, WIND } from "../src/world/dunes";
import { Vector3 } from "three";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180;
const canvas = document.getElementById("c") as HTMLCanvasElement, stage = createStage(canvas, { quality: num("quality", 1) as Quality, pace: false, time: num("hour", 16.2) });
const sand = ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, tracks = createTracks(sand), skins = createSkins(); while (!skins.paint(performance.now() + 40)) await new Promise((r) => setTimeout(r, 0));
const places = createPlaces(stage.uniforms, { level: num("quality", 1) as Quality, skins: skins.texture }); stage.scene.add(tracks.group, places.group);
let kind: Kind = "heron", craft: Craft = createCraft(kind, { level: 2 }); stage.scene.add(craft.group);
const run = { end: null as string | null, waits: null, ahead: 900 }, camp = { x: num("x", 4189.7), z: num("z", -33926.1), by: "sand" as const }, f = createFlight(SPECS.heron, { x: camp.x + 40, z: camp.z, y: height(camp.x + 40, camp.z) + 60, heading: 0, speed: 40 }); let guest = false;
const course = { run, get leg() { return { seed: 5, n: 1, from: { x: 0, z: 0 }, to: { x: 9000, z: 0 }, way: { great: "bell" } }; }, get guest() { return guest; }, host(on: boolean) { guest = on; }, saves() {}, raid: null, way: null, snare() { throw new Error(); } } as unknown as Course, sun = new Vector3();
const strangers: Strangers = createStrangers({ stage, sand, course, tracks, flight: () => f, seen: () => f, body: () => craft, kind: () => kind, on: () => true, foot: () => null, sun: () => { (stage.time > 5.9 && stage.time < 18.1 ? sunAt : paleAt)(stage.time, sun); return sun; }, hour: () => stage.time, soil: height, solids: [], wind: () => ({ x: WIND.x * 4.5, z: WIND.z * 4.5 }), drops() {}, camp: () => places.createFind("camp"), calls() {} });
strangers.frame(0.01);

interface Shot {
  hour?: number; w?: number; h?: number; settle?: number;
  /** Which aircraft stands where: metres to the right and ahead of the camp, and which way it looks (degrees); without it one flies far off. */
  craft?: Kind; stands?: [number, number, number]; /** How it leans (degrees), and that it flies so fast (m/s). */ roll?: number; pitch?: number; flies?: number;
  /** What they do, and for so long already (s). */
  mood?: Mood; been?: number;
  /** Seen from `far` metres, from the side `az` (degrees, 0 from the north), `up` metres higher, at the camp, at them or at the aircraft; so high over the ground there. */
  at?: "camp" | "them" | "craft"; az?: number; far?: number; up?: number; look?: number; fov?: number; /** So many pictures go by before it. */ n?: number;
}
let t = 40, hour = NaN; const pose = newPose(), still = { x: 0, y: 0, beat: 0, fold: 0 };
async function shot(s: Shot): Promise<string> {
  const W = s.w ?? 640, H = s.h ?? 400, cam = stage.camera; if (s.hour !== undefined) stage.time = s.hour;
  if (s.craft && s.craft !== kind) { stage.scene.remove(craft.group); craft.dispose(); craft = createCraft(kind = s.craft, { level: 2 }); stage.scene.add(craft.group); }
  if (s.stands) { const [r, a, y] = s.stands, x = camp.x + r, z = camp.z - a; Object.assign(f, { spec: SPECS[kind], x, z, y: height(x, z) + SPECS[kind].stand + (s.flies ? 30 : 0), heading: y * DEG, roll: (s.roll ?? 0) * DEG, pitch: (s.pitch ?? 0) * DEG, vx: Math.sin(y * DEG) * (s.flies ?? 0), vz: -Math.cos(y * DEG) * (s.flies ?? 0), vy: 0, speed: s.flies ?? 0, onSand: !s.flies, rest: s.flies ? 0 : 9, above: s.flies ? 30 : 0 }); } else Object.assign(f, { x: camp.x + 480, z: camp.z, y: height(camp.x + 480, camp.z) + 60, onSand: false, rest: 0, above: 60 });
  stage.begin(camp.x, camp.z); if (!strangers.now.stranded) strangers.wait(camp); stage.caster = craft.group;
  const put = (): void => { craft.group.rotation.set(f.pitch, -f.heading, -f.roll, "YXZ"); craft.group.position.set(f.x - stage.origin.x, f.y, f.z - stage.origin.z); craft.underfoot((a, b) => height(a + stage.origin.x, b + stage.origin.z)); craft.group.updateMatrixWorld(); };
  put(); for (let i = 0; i < 200; i++) { f.t += 1 / 60; poseWings(f, still, pose, 1 / 60); if (i > 100) craft.update(pose, f.speed, i / 60, 1 / 60); } put();
  const k = strangers.now.stranded!;
  if (s.mood) { become(k, s.mood); k.been = s.been ?? 0; if (s.mood === "rides") guest = true; if (s.mood === "boards" || s.mood === "rides") { const h: Hull = { x: f.x, z: f.z, heading: f.heading, ...footprint(kind), hip: { x: f.x, z: f.z }, vx: 0, vz: 0, above: 0, stands: true }; const b = { hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 } as never as { hip: Vector3 }; craft.berth!(b as never); b.hip.applyMatrix4(craft.group.matrixWorld); h.hip = { x: b.hip.x + stage.origin.x, z: b.hip.z + stage.origin.z }; const p = footOf(h, k.side); k.w.x = p.x; k.w.z = p.z; k.w.y = height(p.x, p.z); k.w.yaw = Math.atan2(f.x - p.x, p.z - f.z); } }
  const look = (): void => { const w = k.w, at = s.at === "them" ? { x: w.x, y: w.y, z: w.z } : s.at === "craft" ? { x: f.x, y: f.y - SPECS[kind].stand, z: f.z } : { x: camp.x, y: height(camp.x, camp.z), z: camp.z }, a = (s.az ?? 0) * DEG, far = s.far ?? 6, x = at.x + Math.sin(a) * far, z = at.z - Math.cos(a) * far; cam.fov = s.fov ?? 40; cam.near = 0.1; cam.updateProjectionMatrix(); cam.position.set(x - stage.origin.x, Math.max(height(x, z) + 0.7, at.y + (s.up ?? 1.6)), z - stage.origin.z); cam.up.set(0, 1, 0); cam.lookAt(at.x - stage.origin.x, at.y + (s.look ?? 0.9), at.z - stage.origin.z); cam.updateMatrixWorld(); };
  look(); const jump = !(Math.abs(stage.time - hour) < 0.01); hour = stage.time; stage.resize(64, 36); for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 12 : 1)) && i < 300; i++) { stage.draw(t, 1 / 60); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
  tracks.update(null, stage.light, 0, height, stage.origin, 0.01); const held = s.mood; for (let i = 0; i < (s.n ?? 40); i++) { t += 1 / 60; f.t = t; if (held !== "boards" && held !== "rides") strangers.frame(1 / 60); else k.been = held === "rides" ? (s.been ?? 0) + i / 60 : Math.max(0.001, (s.been ?? 0) - ((s.n ?? 40) - i) / 60); craft.update(pose, f.speed, t, 1 / 60); put(); look(); strangers.show(1 / 60); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
  tracks.update(null, stage.light, 0, height, stage.origin, 0.01); stage.draw(t, 1 / 60); stage.resize(W, H); look(); strangers.show(0.0001); stage.draw(t, 1 / 60); guest = false; return canvas.toDataURL("image/jpeg", 0.9);
}
Object.assign(window, { strangers, stage }); let ready = false; void (async () => { stage.resize(64, 36); stage.begin(camp.x, camp.z); for (let i = 0; i < 4000 && !strangers.now.figures; i++) { f.x = camp.x + 300; strangers.frame(0.01); if (!strangers.now.stranded) strangers.wait(camp); strangers.show(0.01); stage.draw(i / 60, 1 / 60); await new Promise((r) => setTimeout(r, 0)); } ready = !!strangers.now.figures; Object.assign(window, { shot, strangers, stage, f, camp, __ready: ready, craft: () => craft as unknown as Object3D }); })();
