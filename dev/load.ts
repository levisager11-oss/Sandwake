// A page for looking at the great load: practice pilots carry it from one haven's table to the next, each in a game of its own with a net between them that
// is as bad as one likes (dev/haulers.ts). What one sees is what one of these games sees. From the address: quality (0 to 3), hour, and as in the form load, kinds,
// delay, who, eye; `time`: begin so many seconds into the flight. Drag to look round. With `bench` nothing is drawn by itself: `shot({ ... })` from outside takes
// one picture after the other, see `Shot`.
import { Vector3 } from "three";
import { createHauling, type Hauler, type Hauling } from "./haulers";
import type { Craft as Kind } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { stance, VIEW } from "../src/formation";
import type { Pose } from "../src/core/types";
import type { Flight } from "../src/flight/flight";
import { createChase } from "../src/render/camera";
import { createCraft, type Craft } from "../src/render/craft";
import type { Hook, LoadModel } from "../src/render/load";
import { createPlaces } from "../src/render/places";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { newLoad, type Load, type LoadKind } from "../src/run/load";
import { havenIn } from "../src/world/havens";
import { height, WIND, WIND_SPEED } from "../src/world/dunes";
import { drifted } from "../src/world/rocks";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180;
const canvas = document.getElementById("c") as HTMLCanvasElement, form = document.getElementById("f") as HTMLFormElement, told = document.getElementById("o") as HTMLOutputElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16.4) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins });
stage.scene.add(rocks.group, places.group);

const loads = new Map<LoadKind, LoadModel>(), hangar = new Map<string, { body: Craft; pose: Pose }>();
function loadOf(kind: LoadKind): LoadModel { let l = loads.get(kind); if (!l) { loads.set(kind, l = places.createLoad(kind)); while (!l.build(50)); stage.scene.add(l.group); } for (const o of loads.values()) o.group.visible = o === l; return l; }
function craftOf(kind: Kind, n: number): { body: Craft; pose: Pose } { const key = kind + n; let c = hangar.get(key); if (!c) { hangar.set(key, c = { body: createCraft(kind, { fine: false, level: Math.min(2, quality) }), pose: newPose() }); c.body.group.rotation.order = "YXZ"; stage.scene.add(c.body.group); } return c; }

/** Everybody's aircraft and the load, as the game of `h` has them. Gives back where the ropes hold. */
function show(h: Hauler, t: number, dt: number, eye: Vector3): void {
  const { origin } = stage, at = new Vector3(), hooks: Hook[] = [], shown = new Set<string>(); let dress: Craft["textures"] | null = null;
  const one = (id: string, n: number, f: Flight, hands: Hauler["hands"]): void => {
    const kind = f.spec.name.toLowerCase() as Kind, c = craftOf(kind, n), { rise, pitch } = stance(f); shown.add(kind + n); c.body.group.visible = true; if (dt > 0) poseWings(f, hands, c.pose, dt);
    c.body.group.position.set(f.x - origin.x, f.y + rise, f.z - origin.z); c.body.group.rotation.set(pitch, -f.heading, -f.roll); c.body.update(c.pose, f.speed, f.t, dt); c.body.group.updateMatrixWorld();
    const hook = { id, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0 }; c.body.hitch(2, at); hook.ax = at.x + origin.x; hook.ay = at.y; hook.az = at.z + origin.z; c.body.hitch(3, at); hook.bx = at.x + origin.x; hook.by = at.y; hook.bz = at.z + origin.z; hooks.push(hook); if (n === h.n) dress = c.body.textures;
  };
  one(h.id, h.n, h.f, h.hands); for (const [id, p] of h.friends) if (p.there) one(id, Number(id.slice(1)), p.f, p.hands);
  for (const [key, c] of hangar) if (!shown.has(key)) c.body.group.visible = false;
  stage.caster = craftOf(h.f.spec.name.toLowerCase() as Kind, h.n).body.group;
  carry(h.load, hooks, dress, h.around.ground, t, dt, eye);
}
function carry(l: Load, hooks: Hook[], dress: Craft["textures"] | null, ground: (x: number, z: number) => number, t: number, dt: number, eye: Vector3): void {
  loadOf(l.kind).show({ load: l, hooks, dress, eye: { x: eye.x + stage.origin.x, y: eye.y, z: eye.z + stage.origin.z }, origin: stage.origin, wind: { x: WIND.x * WIND_SPEED, z: WIND.z * WIND_SPEED }, ground, light: stage.uniforms.uLamp.value as Vector3, t, dt });
}

interface Shot {
  load?: LoadKind; kinds?: Kind[]; from?: [number, number]; to?: [number, number]; delay?: number; who?: number;
  /** So many seconds into the flight. Without it the load stands alone on the table. `there`: when it has just been set down, and so many seconds after. */
  time?: number; there?: number;
  /** The eye: round the load, in degrees from its front (or, `sun`, from the sun), so far off (m), and how high over its middle; what it looks at, over the middle. Or behind the aircraft of `who`. */
  eye?: "pilot"; az?: number; sun?: number; far?: number; up?: number; look?: number; fov?: number;
  /** Steps back and up behind the aircraft, and looks down (see `hangs` in render/camera.ts). */
  hangs?: number;
  hour?: number; w?: number; h?: number; settle?: number; turn?: number; plain?: boolean;
  /** Fallen into the sand here, so far beside the table (m). */
  fallen?: number;
}
let hauling: Hauling | null = null, key = "", hour = NaN, spot = ""; const chase = createChase();
async function shot(s: Shot): Promise<{ picture: string; numbers: unknown }> {
  const from = havenIn(...(s.from ?? [0, 0]))!, to = havenIn(...(s.to ?? [1, 0]))!, kind = s.load ?? "bell", W = s.w ?? 640, H = s.h ?? 360, cam = stage.camera, eye = cam.position, tables = [from.table, to.table]; if (s.hour !== undefined) stage.time = s.hour;
  let l: Load, h: Hauler | null = null, t = 20; const ground = (x: number, z: number): number => { for (const k of tables) if (Math.hypot(x - k.x, z - k.z) < k.r) return k.top; return drifted(x, z, height(x, z), tables); };
  if (s.time !== undefined || s.there !== undefined) {
    const k = [kind, s.kinds, s.delay, s.from, s.to].join(); if (k !== key || !hauling || s.time !== undefined && hauling.now / 1000 > s.time) { key = k; hauling = createHauling({ kinds: s.kinds ?? ["heron", "swift"], load: kind, from, to, net: { delay: s.delay ?? 90, jitter: 40, loss: 0.05, clock: 8 } }); chase.reset(hauling.all[0].f); for (const m of loads.values()) m.clear(); }
    h = hauling.all[s.who ?? 0]; chase.distance = VIEW[h.f.spec.name.toLowerCase() as Kind].far; if ("hangs" in chase) (chase as { hangs: number }).hangs = s.hangs ?? 0;
    // The last seconds with all that moves, so that ropes and wings are where they would be.
    let end = s.time ?? Infinity, seen = 0; for (;;) { const left = end - hauling.now / 1000; if (left <= 0 || hauling.now > 500000) break; hauling.step(); chase.update(h.f, h.around, W / H, 1 / 60); if (s.there !== undefined && end === Infinity && h.load.fate === "there") end = hauling.now / 1000 + s.there; if (left < 6 || h.load.rests > 0 && seen++ < 400) { stage.begin(h.f.x, h.f.z); eye.set(chase.x - stage.origin.x, chase.y, chase.z - stage.origin.z); show(h, hauling.now / 1000, 1 / 60, eye); } }
    l = h.load; t = hauling.now / 1000;
  } else {
    const a = s.fallen ?? 0, x = from.table.x + a, z = from.table.z; l = newLoad(kind, { x, y: ground(x, z), z, turn: (s.turn ?? 0) * DEG }, []); if (a) { Object.assign(l, { ux: 0.9, uz: 0.35, y: l.y - 0.2, fate: "lost" }); }
  }
  const { x, y, z } = l; stage.begin(h && s.eye ? h.f.x : x, h && s.eye ? h.f.z : z); const o = stage.origin; cam.near = s.eye ? 0.4 : 0.15;
  if (s.eye && h) { eye.set(chase.x - o.x, chase.y, chase.z - o.z); cam.rotation.set(chase.look, -chase.heading, -chase.roll, "YXZ"); cam.fov = s.fov ?? chase.fov; }
  else { const lamp = stage.uniforms.uLamp.value as Vector3, a = s.sun !== undefined ? Math.atan2(lamp.x, -lamp.z) + s.sun * DEG : l.turn + (s.az ?? 30) * DEG, far = s.far ?? 9; let ey = y + (s.up ?? 1); const ex = x + Math.sin(a) * far, ez = z - Math.cos(a) * far; ey = Math.max(ey, ground(ex, ez) + 0.8); eye.set(ex - o.x, ey, ez - o.z); cam.fov = s.fov ?? 45; cam.lookAt(x - o.x, y + (s.look ?? 0), z - o.z); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const here = Math.round(x / 500) + "," + Math.round(z / 500), jump = !(Math.abs(stage.time - hour) < 0.01) || here !== spot; hour = stage.time; spot = here;
  if (!h) { stage.caster = null; for (const c of hangar.values()) c.body.group.visible = false; }
  const draw = (): void => { rocks.update(x, z, o, tables, t, 1 / 60); if (h) show(h, t, 0, eye); else carry(l, [], null, ground, t, 0, eye); stage.draw(t, 1 / 60); };
  const model = loadOf(kind); model.only = s.plain === undefined ? null : s.plain ? 1 : 0;
  await rocks.warm(x, z, tables); await places.warm(x, z);
  stage.resize(64, Math.round(64 * H / W)); for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 40 : 4)) && i < 400; i++) { draw(); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; }
  stage.resize(W, H); for (let i = 0; i < 4; i++) draw();
  return { picture: canvas.toDataURL("image/png"), numbers: { ...model.numbers, programs: stage.renderer.info.programs?.length, load: { up: +(l.y - ground(x, z)).toFixed(1), v: +Math.hypot(l.vx, l.vz).toFixed(1), tilt: +Math.hypot(l.ux, l.uz).toFixed(2), fate: l.fate, ropes: l.ropes.map((r) => +r.pull.toFixed(1)) }, t } };
}

/** What one watches: a flight that begins again when it is over. */
async function run(): Promise<void> {
  const pick = (name: string): string => (form.elements.namedItem(name) as HTMLSelectElement).value, eye = stage.camera.position, look = { yaw: 0.5, pitch: 0.12, far: 26 }; let drag: PointerEvent | null = null;
  for (const name of ["load", "kinds", "delay", "who", "eye"]) if (q.has(name)) (form.elements.namedItem(name) as HTMLSelectElement).value = q.get(name)!;
  canvas.onpointerdown = (e) => { drag = e; canvas.setPointerCapture(e.pointerId); }; canvas.onpointerup = () => { drag = null; }; canvas.onpointermove = (e) => { if (!drag) return; look.yaw += (e.clientX - drag.clientX) * 0.006; look.pitch = Math.min(1.3, Math.max(-0.6, look.pitch + (e.clientY - drag.clientY) * 0.005)); drag = e; };
  canvas.onwheel = (e) => { look.far = Math.min(160, Math.max(5, look.far * (1 + e.deltaY * 0.001))); };
  const fit = (): void => stage.resize(innerWidth, innerHeight); addEventListener("resize", fit); fit();
  const from = havenIn(0, 0)!, to = havenIn(1, 0)!, tables = [from.table, to.table]; let last = 0;
  const begin = (): void => { const d = Number(pick("delay")); for (const m of loads.values()) m.clear(); hauling = createHauling({ kinds: pick("kinds").split(",") as Kind[], load: pick("load") as LoadKind, from, to, net: { delay: d, jitter: d ? 40 : 0, loss: d ? 0.05 : 0, clock: d ? 8 : 0 } }); for (const until = num("time", 0) * 1000; hauling.now < until;) hauling.step(); chase.reset(hauling.all[0].f); };
  form.onsubmit = (e) => { e.preventDefault(); begin(); }; form.onchange = (e) => { if (!["who", "eye"].includes((e.target as HTMLSelectElement).name)) begin(); };
  await rocks.warm(from.x, from.z, tables); await places.warm(from.x, from.z); begin();
  const frame = (now: number): void => {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; const g = hauling!; let left = dt; while (left > 1e-4) { const s = Math.min(left, 1 / 60); g.step(s * 1000); left -= s; }
    const h = g.all[Math.min(g.all.length - 1, Number(pick("who")))], l = h.load; if (g.all.every((p) => p.run.end) || l.fate === "lost" && l.rests > 4) begin();
    chase.distance = VIEW[h.f.spec.name.toLowerCase() as Kind].far; if ("hangs" in chase) (chase as { hangs: number }).hangs = l.fate === "carried" && l.up ? 1 : 0; chase.update(h.f, h.around, innerWidth / innerHeight, dt);
    const near = pick("eye") === "load", a = l.turn * 0 + h.f.heading + look.yaw + Math.PI, ex = near ? l.x + Math.sin(a) * Math.cos(look.pitch) * look.far : chase.x, ez = near ? l.z - Math.cos(a) * Math.cos(look.pitch) * look.far : chase.z, ey = near ? Math.max(l.y + Math.sin(look.pitch) * look.far, h.around.ground(ex, ez) + 1) : chase.y;
    stage.begin(ex, ez); const { origin: o } = stage; eye.set(ex - o.x, ey, ez - o.z); if (near) stage.camera.lookAt(l.x - o.x, l.y, l.z - o.z); else stage.camera.rotation.set(chase.look, -chase.heading, -chase.roll, "YXZ"); stage.camera.fov = near ? 55 : chase.fov; stage.camera.updateProjectionMatrix(); stage.camera.updateMatrixWorld();
    show(h, g.now / 1000, dt, eye); rocks.update(ex, ez, o, tables, g.now / 1000, dt); places.update(ex, ez, ey, o, g.now / 1000, dt); stage.draw(g.now / 1000, dt);
    const own = l.ropes[h.n]; told.value = `${(g.now / 1000).toFixed(0)} s  ${l.fate}  ${(h.run.left / 1000).toFixed(1)} km\npull ${Math.hypot(h.felt.ax, h.felt.ay, h.felt.az).toFixed(1)} m/s²  rope ${own.pull.toFixed(1)}  worn ${own.worn.toFixed(2)}${h.felt.groans > 0.4 ? "  groans" : ""}${h.felt.rings > 0.05 ? "  rings" : ""}`;
  };
  requestAnimationFrame(frame);
}
Object.assign(window, { shot, stage, loads, __ready: true });
if (q.has("bench")) form.className = "gone"; else void run();
