// A page for looking at the trader's ship: it flies over the dunes, and one looks at it from wherever one likes. From the address: quality (0 to 4), hour. Drag to look round, wheel to come nearer. With `bench` nothing is drawn by itself:
// `shot({ ... })` from outside takes one picture after the other, see `Shot`.
import { Vector3 } from "three";
import { createCraft, type Craft } from "../src/render/craft";
import { newPose, poseWings } from "../src/flight/wings";
import { createFlight } from "../src/flight/flight";
import { SPECS, type Craft as Kind } from "../src/flight/spec";
import { stance } from "../src/formation";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createTraderModel } from "../src/render/trader";
import { helmOf, newDeckLife } from "../src/run/deckfolk";
import { height } from "../src/world/dunes";
import { newShipPose, planeAt, shipAt, type Passage } from "../src/world/ship-way";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180;
const canvas = document.getElementById("c") as HTMLCanvasElement, told = document.getElementById("o") as HTMLOutputElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16.4) }), rocks = createRocks(stage.uniforms, { level: quality }); stage.scene.add(rocks.group);
const lamp = stage.scene.children.find((c) => (c as { isDirectionalLight?: boolean }).isDirectionalLight) as import("three").DirectionalLight;
const ship = createTraderModel(stage.uniforms, { skins: rocks.skins, renderer: stage.renderer, level: quality, lamp }); stage.scene.add(ship.group); stage.over.add(ship.over);

interface Shot {
  hour?: number; t?: number; w?: number; h?: number; fov?: number; settle?: number; warm?: number;
  /** The eye and what it looks at, in the ship's own space; or from far off: degrees round it from its bow, over the horizon, metres. */
  eye?: [number, number, number]; at?: [number, number, number]; az?: number; el?: number; far?: number; look?: [number, number, number];
  /** So high over the land, looking there: where its shadow falls. */
  below?: number;
  /** Somebody on foot there (in its own space), and so many seconds of the life on deck before the picture. */ guest?: [x: number, z: number, yaw: number]; lives?: number; fetch?: "load" | "mend";
  craft?: Kind; stands?: [x: number, z: number, turn: number]; line?: Passage; quality?: Quality; helm?: number;
}
const LINE: Passage = { seed: 5, x: 3000, z: -8000, way: 0.7 }, at = newShipPose(), pose = newPose(), hangar = new Map<string, Craft>(); let hour = NaN, spot = "";
const outof = (p: readonly number[]): Vector3 => { const s = Math.sin(at.way), c = Math.cos(at.way), dx = p[0] * c - p[2] * s, dz = p[0] * s + p[2] * c; return new Vector3(at.x + dx, at.y + planeAt(at, dx, dz) + p[1], at.z + dz); };
async function shot(s: Shot): Promise<{ picture: string; numbers: unknown }> {
  while (!ship.build(50)) await new Promise((r) => setTimeout(r, 0));
  const W = s.w ?? 960, H = s.h ?? 540, t = s.t ?? 100, cam = stage.camera; shipAt(s.line ?? LINE, t, at); if (s.hour !== undefined) stage.time = s.hour;
  let eye: Vector3, look: Vector3;
  if (s.eye) { eye = outof(s.eye); look = outof(s.at ?? [0, 0, -10]); }
  else { const a = (s.az ?? 60) * DEG, e = (s.el ?? 5) * DEG, far = s.far ?? 150; eye = outof([Math.sin(a) * Math.cos(e) * far, Math.sin(e) * far, -Math.cos(a) * Math.cos(e) * far]); look = outof(s.look ?? [0, -5, 0]); eye.y = Math.max(eye.y, height(eye.x, eye.z) + 2); }
  stage.begin(eye.x, eye.z); const o = stage.origin; cam.near = s.eye ? 0.1 : 0.4; cam.position.set(eye.x - o.x, eye.y, eye.z - o.z); cam.fov = s.fov ?? 60; cam.lookAt(look.x - o.x, look.y, look.z - o.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  for (const c of hangar.values()) c.group.visible = false; stage.caster = null;
  if (s.craft) { let c = hangar.get(s.craft); if (!c) { hangar.set(s.craft, c = createCraft(s.craft, { fine: false, level: Math.min(2, quality) })); c.group.rotation.order = "YXZ"; stage.scene.add(c.group); } const [x, z, turn] = s.stands ?? [0, 0, 0.6], p = outof([x, 0, z]), f = createFlight(SPECS[s.craft], { x: p.x, z: p.z, y: p.y + SPECS[s.craft].stand, heading: at.way + turn, speed: 0 }); f.onSand = true; f.rest = 9; poseWings(f, { x: 0, y: 0, beat: 0, fold: 0 }, pose, 1); for (let i = 0; i < 60; i++) poseWings(f, { x: 0, y: 0, beat: 0, fold: 0 }, pose, 0.05); const { rise, pitch } = stance(f); c.group.visible = true; c.group.position.set(f.x - o.x, f.y + rise, f.z - o.z); c.group.rotation.set(pitch, -f.heading, 0); c.update(pose, 0, t, 0.02); c.group.updateMatrixWorld(true); stage.caster = c.group; }
  const life = newDeckLife(5, false), guest = s.guest ? { x: s.guest[0], z: s.guest[1], yaw: s.guest[2] } : null, stands = s.craft ? { x: s.stands?.[0] ?? 0, z: s.stands?.[1] ?? 0, turn: s.stands?.[2] ?? 0.6, long: 5, wide: 1.6 } : null, looks = new Vector3(); if (s.fetch) { for (let i = 0; i < 60; i++) life.step(1 / 60, guest, stands); life.fetch(true, s.fetch); } for (let i = 0; i < (s.lives ?? 6) * 30; i++) life.step(1 / 30, guest, stands); cam.getWorldDirection(looks);
  const here = Math.round(eye.x / 500) + "," + Math.round(eye.z / 500), jump = !(Math.abs(stage.time - hour) < 0.01) || here !== spot; hour = stage.time; spot = here; let time = t;
  const draw = (): void => { rocks.update(eye.x, eye.z, o, [], t, 1 / 60); ship.show({ at, t, there: 1, origin: o, eye: cam.position, time, helm: s.helm ?? helmOf(s.lives ?? 6), life, looks }); stage.draw(time, 1 / 60); time += 1 / 60; };
  await rocks.warm(eye.x, eye.z, []); stage.resize(64, Math.round(64 * H / W)); for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 30 : 3)) && i < 400; i++) { draw(); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0)); }
  stage.resize(W, H); for (let i = 0; i < (s.warm ?? 3); i++) draw();
  return { picture: canvas.toDataURL("image/jpeg", 0.92), numbers: { ...ship.numbers, at: [at.x, at.y, at.z].map(Math.round), over: Math.round(at.y - height(at.x, at.z)) } };
}
async function run(): Promise<void> {
  const look = { yaw: 0.8, pitch: 0.1, far: 120 }; let drag: PointerEvent | null = null; canvas.onpointerdown = (e) => { drag = e; }; canvas.onpointerup = () => { drag = null; }; canvas.onpointermove = (e) => { if (!drag) return; look.yaw += (e.clientX - drag.clientX) * 0.006; look.pitch = Math.min(1.4, Math.max(-1.2, look.pitch + (e.clientY - drag.clientY) * 0.005)); drag = e; }; canvas.onwheel = (e) => { look.far = Math.min(4000, Math.max(3, look.far * (1 + e.deltaY * 0.001))); };
  const fit = (): void => stage.resize(innerWidth, innerHeight); addEventListener("resize", fit); fit(); let last = 0, t = 100; const own = newDeckLife(5, false);
  const frame = (now: number): void => { requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; t += dt; ship.build(2); shipAt(LINE, t, at); const e = outof([Math.sin(look.yaw) * Math.cos(look.pitch) * look.far, Math.sin(look.pitch) * look.far, -Math.cos(look.yaw) * Math.cos(look.pitch) * look.far]), p = outof([0, -4, 0]); stage.begin(e.x, e.z); const o = stage.origin, cam = stage.camera; cam.position.set(e.x - o.x, e.y, e.z - o.z); cam.lookAt(p.x - o.x, p.y, p.z - o.z); cam.updateMatrixWorld(); rocks.update(e.x, e.z, o, [], t, dt); own.step(dt, null, null); ship.show({ at, t, there: 1, origin: o, eye: cam.position, time: t, helm: helmOf(t), life: own, looks: cam.getWorldDirection(new Vector3()) }); stage.draw(t, dt); told.value = `${ship.numbers.triangles | 0} triangles, ${ship.numbers.calls} calls, made in ${ship.numbers.built.toFixed(0)} ms, ${ship.numbers.steps} steps, the longest ${ship.numbers.worst.toFixed(1)}`; };
  requestAnimationFrame(frame);
}
Object.assign(window, { shot, stage, ship, __ready: true }); if (!q.has("bench")) void run();
