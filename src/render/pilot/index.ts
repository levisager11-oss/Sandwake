// The pilots as others see them: up to four, on foot beside a wreck, running, holding a flare, climbing in, sitting behind
// somebody. They are worked out on the processor (what each joint does, how the coat swings), told to the graphics card as a
// row of numbers each, and drawn together: one draw for those who are near, one for those farther off, one for their shade.
//
// A pilot's friend knows of it what src/walk/walker.ts says, and what it is doing. Everything else, where a foot comes
// down, how the weight shifts, how the scarf blows, is made up here, the same for the same way.
import { BufferAttribute, Color, CustomBlending, DataTexture, type DataArrayTexture, DynamicDrawUsage, FloatType, Float32BufferAttribute, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Int8BufferAttribute, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, RGBAFormat, ShaderMaterial, Uint8BufferAttribute, Vector4, type IUniform, type Object3D, type PerspectiveCamera } from "three";
import type { Light } from "../api";
import { makeBody, type Body } from "./body";
import { bendBack, bendLimbs, FACE, hold, HIPS, HIPS_TURN, BREAST, LEGS, ARMS, LIMB, FOOT_TURN, KNEE_POINTS, newBones, newPose, NUMBERS, POINTS, turned, type Bones, type Pose } from "./bones";
import { FORMS, GROUND } from "./cut";
import { act, WHOLE, type Deed, type Task } from "./deeds";
import { AT_JOINTS, AT_LIMBS, AT_SKIRT, AT_TAIL, BELLY, CHEST, COLS, EACH, FINGERS, FLARE, FOOT, FORE, HAND, HEAD, JOINTS, KNEE, LIMBS, NECK, ROWS, SHIN, TAIL_COLS, THIGH, TOES, UPPER, WIDTH } from "./form";
import { go, near, newGait, type Gait, type Ground } from "./gait";
import { FRAGMENT, VERTEX } from "./pilot.glsl";
import { paintSheet } from "./sheet";
import { holdStaff, layStaff, newStaff, type Staff } from "./staff";
import { newSwing, swing, tellNets, type Swing } from "./swing";

export type { Deed } from "./deeds";

/** What is known of somebody on foot. Everything in the world (m, m/s, radians). */
export interface PilotPose {
  /** Where it stands on the sand. For "sit": the middle of the seat. */
  x: number; y: number; z: number;
  /** Where the eyes look: to the right, like a heading, and up. */
  yaw: number; pitch: number;
  /** As the walker counts them (src/walk/walker.ts). */
  pace: number; gait: number; slide: number; breath?: number;
  wind: { x: number; z: number };
  deed: Deed;
  /** How far on with it, 0 to 1 ("board" takes some 1.5 s, "rise" 2.5). */
  done: number;
  /** "mend": the place that is mended. "board": the middle of the seat it climbs onto. */
  at?: { x: number; y: number; z: number };
  /** "sit", "board": the heading of the seat; and how high the seat is over what the feet rest on (0: it sits on the sand). */
  faces?: number; seat?: number;
  /** "sit": as `at`, for the left hand; then both hold on to something, like the oars of a boat. */
  also?: { x: number; y: number; z: number };
  /** "sit" in something that leans: how far the front of the seat has risen, and its right side gone down (radians). Of an aircraft whose nose rises by `p` and whose right wing is down by `r`, a seat that looks back leans by -p and -r. */
  up?: number; roll?: number;
  /** Both hands are needed: whoever has a stick does not lean on it. */
  climbs?: boolean;
}
export interface Shown {
  pose: PilotPose;
  /** Of the scarf. */
  colour: number;
  /** How bright the flare burns that it holds up, 0 to 1 (1 if nothing is said). */
  flare?: number;
  /** Of people on foot: without a stick. */
  bare?: boolean;
  /** What it stands on, if that is not what all others stand on: the wing of an aircraft. */
  ground?: Ground;
}
export interface Pilots {
  ready: Promise<void>;
  readonly group: Object3D;
  /** Every picture: all there are, each always at the same place in the list. `ground`: height of the sand or the floor. */
  show(all: readonly (Shown | null)[], origin: { x: number; z: number }, light: Light, camera: PerspectiveCamera, ground: Ground, t: number, dt: number, /** A fire they stand round: where, and how bright (a flare is 1). */ fire?: { x: number; y: number; z: number; much: number } | null): void;
  /** What bears one of them has risen by so much (m) since the last picture, as a deck does: whatever of them stands in the world, planted feet and hanging cloth, goes along. */
  lift(n: number, by: number): void;
  /** What they are made of, for whoever draws them in another light (render/inside/visitors.ts); null until it is there. */
  readonly made: { body: Body; sheet: DataTexture } | null;
  /** For looking at one of the three forms from any distance (0 near, 1 plain, 2 a speck). */
  only: number | null;
  /** Where the head of its flare is, in the world. */
  flareOf(n: number, out: { x: number; y: number; z: number }): void;
  /** Where its eyes are, in the world. */
  eyesOf(n: number, out: { x: number; y: number; z: number }): void;
  /** Where its breast is, for whatever it carries on it: of places told as they are while it stands straight (x to its right, y up, z behind), where x, y and z point now, and where the place under its feet is; in the world. */
  breastOf(n: number, out: Float64Array): void;
  readonly numbers: { triangles: readonly number[]; points: number; calls: number; work: number };
  dispose(): void;
}

export const MOST = 4;
/** From these distances on (m, through an ordinary lens) the plainer forms do, and from the last on nobody is seen. */
export const PLAIN = 40, SPECK = 260, GONE = 900;
/** How long it takes from one thing it does to the next (s): longer if it is far from there, for each metre the hips have to go. */
const TURNS = 0.42, EACH_METRE = 0.55;

interface One { gait: Gait; bones: Bones; pose: Pose; shown: Pose; off: Pose; since: number; lasts: number; deed: Deed; there: boolean; x: number; y: number; z: number; yaw: number; /** Where x, y and z of its own space point in the world. */ turn: Float64Array; aloft: boolean; swing: Swing; out: number; flare: number; task: Task; form: number; /** No pilot: it goes with a stick, unless it has left that at home. */ staff: Staff | null; bare: boolean }
const one = (n: number, wanderer = false): One => ({ staff: wanderer ? newStaff() : null, bare: false, gait: newGait((n * 0.37 + 0.13) % 1), bones: newBones(), pose: newPose(), shown: newPose(), off: newPose(), since: 9, lasts: TURNS, deed: "none", there: false, x: 0, y: 0, z: 0, yaw: 0, turn: new Float64Array(9), aloft: false, swing: newSwing(), out: 0, flare: 0, task: { x: 0, y: 0, z: 0, given: false, lx: 0, ly: 0, lz: 0, both: false, faces: 0, seat: 0, yaw: 0, pitch: 0 }, form: 0 });

/** Numbers of a pose that are places, directions, turns to the right: what has to be moved when the ground under them is another one. */
const PLACES = [HIPS, ARMS, ARMS + LIMB, LEGS, LEGS + LIMB], WAYS = [ARMS + POINTS, ARMS + LIMB + POINTS, LEGS + KNEE_POINTS, LEGS + LIMB + KNEE_POINTS], TURNED = [HIPS_TURN, BREAST, FACE, LEGS + FOOT_TURN, LEGS + LIMB + FOOT_TURN];

/** What throws a pilot's shadow: from joint to joint, how thick; those of the left side follow by themselves. */
const CASTS: readonly (readonly [number, number, number, number])[] = [[CHEST, NECK, 0.150, 0.120], [BELLY, CHEST, 0.140, 0.150]];
const PAIRS: readonly (readonly [number, number, number, number])[] = [[UPPER, FORE, 0.074, 0.060], [FORE, HAND, 0.060, 0.045], [HAND, FINGERS, 0.040, 0.034], [SHIN, FOOT, 0.062, 0.050], [THIGH, KNEE, 0.090, 0.070]];

/** Moves a pilot on and works out all of it. Nothing of this needs a graphics card. */
export function step(o: One, p: PilotPose, flare: number, ground: Ground, dt: number, cloth: boolean): void {
  const { gait, bones, pose: v } = o, whole = WHOLE.has(p.deed);
  // (Whoever has climbed onto something stands there with both feet, and not still with one of them where they came from.)
  if (o.there && !whole && WHOLE.has(o.deed) && Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) > 0.3) gait.fresh = true;
  go(gait, { ...p, pace: whole ? 0 : p.pace }, v, bones, ground, dt, whole);
  if (whole) gait.yaw = p.deed === "sit" ? p.faces ?? p.yaw : p.deed === "board" ? gait.yaw : p.yaw;
  const yaw = gait.yaw, c = Math.cos(yaw), s = Math.sin(yaw), task = o.task, at = p.at, sits = p.deed === "sit", T = o.turn;
  turned(T, 0, yaw, sits ? p.up ?? 0 : 0, sits ? p.roll ?? 0 : 0);
  task.given = !!at; if (at) { const dx = at.x - p.x, dz = at.z - p.z; task.x = dx * c + dz * s; task.y = at.y - p.y; task.z = -dx * s + dz * c; } task.both = !!at && !!p.also; if (p.also) { const dx = p.also.x - p.x, dz = p.also.z - p.z; task.lx = dx * c + dz * s; task.ly = p.also.y - p.y; task.lz = -dx * s + dz * c; }
  task.faces = near((p.faces ?? yaw) - yaw); task.seat = p.seat ?? 0.42; task.yaw = near(p.yaw - yaw); task.pitch = p.pitch;
  // (However the seat leans, the eyes look where they look.)
  if (sits && (p.up || p.roll)) { const l = Math.cos(p.pitch), x = Math.sin(p.yaw) * l, y = Math.sin(p.pitch), z = -Math.cos(p.yaw) * l, a = T[0] * x + T[1] * y + T[2] * z, b = T[3] * x + T[4] * y + T[5] * z, d = T[6] * x + T[7] * y + T[8] * z; task.yaw = Math.atan2(a, -d); task.pitch = Math.asin(Math.max(-1, Math.min(1, b))); }
  if (p.deed !== "none") act(p.deed, p.done, gait, task, v, bones);
  if (o.staff && !o.bare) holdStaff(o.staff, { deed: p.deed, done: p.done, pace: whole ? 0 : p.pace, gait: p.gait, seat: task.seat, aloft: sits && task.seat > 0.1, climbs: !!p.climbs, low: (x, z) => ground(p.x + x * c - z * s, p.z + x * s + z * c) - p.y }, v, dt);
  // From one thing to the next: what was seen last, as it lies in the new place, fades into what is wanted now.
  if (o.there && p.deed !== o.deed) {
    const turn = near(o.yaw - yaw), k = Math.cos(turn), l = Math.sin(turn), mx = (o.x - p.x) * c + (o.z - p.z) * s, mz = -(o.x - p.x) * s + (o.z - p.z) * c, my = o.y - p.y, w = o.shown;
    for (const i of PLACES) { const a = w[i], b = w[i + 2]; w[i] = a * k - b * l + mx; w[i + 1] += my; w[i + 2] = a * l + b * k + mz; }
    for (const i of WAYS) { const a = w[i], b = w[i + 2]; w[i] = a * k - b * l; w[i + 2] = a * l + b * k; }
    for (const i of TURNED) w[i] += turn;
    for (let i = 0; i < NUMBERS; i++) o.off[i] = w[i] - v[i];
    for (const i of TURNED) o.off[i] = near(o.off[i]);
    o.since = 0; o.lasts = TURNS + EACH_METRE * Math.min(1.5, Math.hypot(o.off[HIPS], o.off[HIPS + 1], o.off[HIPS + 2]));
  }
  if (!o.there) o.since = 9;
  o.deed = p.deed; o.there = true; o.since += dt;
  if (o.since < o.lasts) { const t = o.since / o.lasts, k = 1 - t * t * t * (10 - 15 * t + 6 * t * t); for (let i = 0; i < NUMBERS; i++) v[i] += o.off[i] * k; }
  o.shown.set(v); o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = yaw;
  bendBack(bones, v); bendLimbs(bones, v);
  o.out += ((p.deed === "flare" ? 1 : 0) - o.out) * (1 - Math.exp(-(p.deed === "flare" ? 9 : 16) * dt)); if (o.out < 0.02 && p.deed !== "flare") o.out = 0;
  if (o.staff && !o.bare) layStaff(bones, o.staff); else hold(bones, o.staff ? 0 : o.out);
  o.flare = o.staff ? 0 : p.deed === "flare" ? flare * Math.min(1, o.out * 1.2) : 0;
  o.aloft = sits && task.seat > 0.1 || p.deed === "board";
  swing(o.swing, bones, { x: p.x, y: p.y, z: p.z, turn: T, windX: p.wind.x, windZ: p.wind.z, under: sits ? 0 : p.deed === "board" && at && p.done > 0.75 ? task.y : -0.02, floor: sits ? -task.seat : -0.02, laps: whole }, dt, cloth);
}

/** See `lift` in `Pilots`. */
export function lifted(o: One, by: number): void { o.y += by; for (const f of o.gait.feet) f.y += by; const { swing: s } = o; s.y += by; for (let k = 1; k < s.at.length; k += 3) { s.at[k] += by; s.was[k] += by; } }

/** Writes its row of numbers. `zero`: the place the numbers count from, in the world. */
export function tell(o: One, out: Float32Array, row: number, ox: number, oz: number, dye: Color, n: number): void {
  const at = row * WIDTH * 4, { m, spots } = o.bones, T = o.turn;
  out.set([o.x - ox, o.y, o.z - oz, 1, dye.r, dye.g, dye.b, o.flare, T[0] * spots[0] + T[3] * spots[1] + T[6] * spots[2], T[2] * spots[0] + T[5] * spots[1] + T[8] * spots[2], 0, n * 0.27, o.aloft ? 1 : 0], at);
  // Joints: turned from the body's space into the world's.
  for (let j = 0; j < JOINTS; j++) {
    const i = j * 12, a = at + (AT_JOINTS + j * 3) * 4;
    for (let k = 0; k < 4; k++) { const x = m[i + k * 3], y = m[i + k * 3 + 1], z = m[i + k * 3 + 2]; out[a + k] = T[0] * x + T[3] * y + T[6] * z; out[a + 4 + k] = T[1] * x + T[4] * y + T[7] * z; out[a + 8 + k] = T[2] * x + T[5] * y + T[8] * z; }
  }
  let l = at + AT_LIMBS * 4;
  const end = (x: number, y: number, z: number, r: number): void => { out[l] = T[0] * x + T[3] * y + T[6] * z; out[l + 1] = T[1] * x + T[4] * y + T[7] * z; out[l + 2] = T[2] * x + T[5] * y + T[8] * z; out[l + 3] = r; l += 4; };
  const limb = (a: number, b: number, r0: number, r1: number): void => { end(spots[a * 3], spots[a * 3 + 1], spots[a * 3 + 2], r0); end(spots[b * 3], spots[b * 3 + 1], spots[b * 3 + 2], r1); };
  // The head stands over its joint; the shoulders are a bar across.
  { const h = HEAD * 12, f = (y: number, r: number): void => end(m[h + 3] * y + m[h + 9], m[h + 4] * y + m[h + 10], m[h + 5] * y + m[h + 11], r); f(1.625, 0.092); f(1.672, 0.097); }
  limb(UPPER, UPPER + EACH, 0.085, 0.085);
  for (const [a, b, r0, r1] of CASTS) limb(a, b, r0, r1);
  for (const [a, b, r0, r1] of PAIRS) for (const e of [0, EACH]) limb(a + e, b + e, r0, r1);
  // The skirts, each as a leg-wide sack from the belt to its hem; and the scarf. (These stand in the world already.)
  const q = o.swing.at, raw = (x: number, y: number, z: number, r: number): void => { out[l] = x - o.x; out[l + 1] = y - o.y; out[l + 2] = z - o.z; out[l + 3] = r; l += 4; };
  for (let e = 0; e < 2; e++) for (const r of [1, ROWS - 1]) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < COLS; k++) { const i = (e * COLS * ROWS + k * ROWS + r) * 3; x += q[i]; y += q[i + 1]; z += q[i + 2]; }
    raw(x / COLS, y / COLS + (r > 1 ? 0.06 : 0), z / COLS, r > 1 ? 0.150 : 0.125);
  }
  const first = 2 * COLS * ROWS; for (const [a, b] of [[1, 4], [4, 8]]) for (const r of [a, b]) { const i = (first + r * TAIL_COLS) * 3; raw((q[i] + q[i + 3]) / 2, (q[i + 1] + q[i + 4]) / 2, (q[i + 2] + q[i + 5]) / 2, 0.055); }
  // (The feet come last: see `past` in pilot.glsl.ts.)
  for (const e of [0, EACH]) limb(FOOT + e, TOES + e, 0.048, 0.036);
  tellNets(o.swing, o.x, o.y, o.z, out, at + AT_SKIRT * 4, at + AT_TAIL * 4);
}

/** What the cloth and leather of all of them is painted with: painted once, whoever asks first. */
let painted: Promise<DataArrayTexture> | null = null;
/** `sand`: the uniforms of the sand, whose light and heights the pilots share. `wanderer`: not pilots but people on foot, with a hood and a stick (wanderer.ts); drawn by the same shader. */
export function createPilots(sand: Record<string, IUniform>, wanderer = false): Pilots {
  const group = new Group(), all = Array.from({ length: MOST }, (_, n) => one(n, wanderer)), data = new Float32Array(WIDTH * MOST * 4), told = new DataTexture(data, WIDTH, MOST, RGBAFormat, FloatType);
  told.minFilter = told.magFilter = NearestFilter; told.generateMipmaps = false; told.needsUpdate = true;
  const flares = Array.from({ length: 4 }, () => new Vector4()), sheet: IUniform = { value: null }, own: Record<string, IUniform> = { uTold: { value: told }, uSheet: sheet, uTime: { value: 0 }, uSunWide: { value: 0.006 }, uFlares: { value: flares } };
  // (The same shader for the pilots and for their shade on the sand. Both are laid on in the same way, or it would be built twice.)
  const uniforms = { ...sand, ...own }, look = (depthWrite: boolean): ShaderMaterial => new ShaderMaterial({ name: "pilots", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: 2, depthWrite, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const dressed = look(true), laid = look(false);
  const meshes: Mesh<InstancedBufferGeometry, ShaderMaterial>[] = [], rows: InstancedBufferAttribute[] = [], numbers = { triangles: [0, 0, 0] as readonly number[], points: 0, calls: 0, work: 0 };
  const add = (g: InstancedBufferGeometry, m: ShaderMaterial, order: number): void => {
    const a = new InstancedBufferAttribute(new Float32Array(MOST), 1); a.setUsage(DynamicDrawUsage); g.setAttribute("aRow", a); g.instanceCount = 0; rows.push(a);
    const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.renderOrder = order; meshes.push(mesh); group.add(mesh);
  };
  let sewn: Body | null = null;
  function dress(body: Body): void {
    sewn = body;
    for (let f = 0; f < FORMS; f++) {
      const g = new InstancedBufferGeometry(); g.index = body.geometry.index; for (const name of Object.keys(body.geometry.attributes)) g.setAttribute(name, body.geometry.attributes[name]);
      g.setDrawRange(body.forms[f].from, body.forms[f].count); add(g, dressed, 0.2);
    }
    numbers.triangles = body.triangles; numbers.points = body.points;
  }
  // Their shade is there from the start, and with it the shader: so it is built behind the loading screen with all others.
  add(shade(), laid, 0.16);
  const colour = new Color(), breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  async function build(): Promise<void> {
    const steps = makeBody(wanderer); let from = performance.now();
    const rest = async (): Promise<void> => { if (performance.now() - from > (wanderer ? 3 : 5)) { await breathe(); from = performance.now(); } };
    for (;;) { const s = steps.next(); if (s.done) { dress(s.value); break; } await rest(); }
    sheet.value = await (painted ??= (async () => { const paint = paintSheet(); for (;;) { const s = paint.next(); if (s.done) return s.value; await rest(); } })());
  }
  const model: Pilots = {
    ready: build(), group, numbers, only: null, get made() { return sewn && sheet.value ? { body: sewn, sheet: sheet.value as DataTexture } : null; },
    show(list, origin, light, camera, ground, t, dt, fire = null) {
      if (meshes.length < 4 || !sheet.value) return;
      const began = performance.now(), counts = [0, 0, 0, 0], e = camera.matrixWorld.elements, lens = camera.projectionMatrix.elements[5] / 1.66, flat = 1 - light.dir.y * light.dir.y;
      own.uTime.value = t % 3600; own.uSunWide.value = Math.max(0.004, (sand.uSunSoft?.value ?? 0.006) * flat);
      for (let n = 0; n < MOST; n++) {
        const o = all[n], it = list[n]; flares[n].w = 0;
        if (!it) { o.there = false; o.gait.fresh = true; o.swing.there = false; continue; }
        const p = it.pose, dx = p.x - origin.x - e[12], dy = p.y + 1 - e[13], dz = p.z - origin.z - e[14], far = Math.hypot(dx, dy, dz) / lens;
        if (far > GONE * 1.1) { o.there = false; o.gait.fresh = true; o.swing.there = false; continue; }
        // (Whoever is suddenly somewhere else altogether, as after a long gap between two pictures, does not come sliding from there.)
        if (o.there && Math.hypot(p.x - o.x, p.z - o.z) > 60) { o.there = false; o.gait.fresh = true; o.swing.there = false; }
        o.bare = !!it.bare; step(o, p, it.flare ?? 1, it.ground ?? ground, dt, far < 160);
        tell(o, data, n, origin.x, origin.z, colour.set(it.colour), n);
        if (o.flare > 0) { spot(o, FLARE, 0, there); flares[n].set(there.x - origin.x, there.y, there.z - origin.z, o.flare * (0.9 + 0.2 * Math.sin(t * 31) * Math.sin(t * 17.3))); }
        // Behind the eye, or beside what it sees, nobody is drawn.
        const ahead = -(dx * e[8] + dy * e[9] + dz * e[10]), aside = Math.abs(dx * e[0] + dy * e[1] + dz * e[2]), room = camera.aspect / camera.projectionMatrix.elements[5];
        if (ahead < -2.5 || aside > Math.max(0, ahead) * room + 3.2 + (light.dir.y < 0.4 ? 9 : 3) || far > GONE) continue;
        // (The change waits for a clear step either way.)
        o.form = far > SPECK * (o.form === 2 ? 0.94 : 1.06) ? 2 : far > PLAIN * (o.form >= 1 ? 0.94 : 1.06) ? 1 : 0; o.form = model.only ?? o.form;
        rows[1 + o.form].setX(counts[1 + o.form]++, n); if (far < SPECK * 1.5) rows[0].setX(counts[0]++, n);
      }
      if (fire) flares[MOST - 1].set(fire.x - origin.x, fire.y, fire.z - origin.z, fire.much * (0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3)));
      told.needsUpdate = true; numbers.calls = 0;
      meshes.forEach((m, k) => { m.geometry.instanceCount = counts[k]; m.visible = counts[k] > 0; if (counts[k]) { rows[k].needsUpdate = true; numbers.calls++; } });
      numbers.work = performance.now() - began;
    },
    lift(n, by) { if (all[n].there) lifted(all[n], by); },
    flareOf(n, out) { spot(all[n], FLARE, 0, out); }, eyesOf(n, out) { spot(all[n], HEAD, 1, out); },
    breastOf(n, out) { const o = all[n], { m } = o.bones, T = o.turn; for (let r = 0; r < 4; r++) { const i = CHEST * 12 + r * 3, x = m[i], y = m[i + 1], z = m[i + 2]; for (let k = 0; k < 3; k++) out[r * 3 + k] = T[k] * x + T[3 + k] * y + T[6 + k] * z; } out[9] += o.x; out[10] += o.y; out[11] += o.z; },
    dispose() { for (const m of meshes) m.geometry.dispose(); dressed.dispose(); laid.dispose(); told.dispose(); group.removeFromParent(); },
  };
  return model;
}
const there = { x: 0, y: 0, z: 0 };
/** Where a joint is in the world, or (`eyes`) the place between the eyes. */
function spot(o: One, joint: number, eyes: number, out: { x: number; y: number; z: number }): void {
  const { m, spots } = o.bones, T = o.turn, h = joint * 12, f = (k: number): number => eyes ? m[h + 3 + k] * 1.658 - m[h + 6 + k] * 0.095 + m[h + 9 + k] : spots[joint * 3 + k], x = f(0), y = f(1), z = f(2);
  out.x = o.x + T[0] * x + T[3] * y + T[6] * z; out.y = o.y + T[1] * x + T[4] * y + T[7] * z; out.z = o.z + T[2] * x + T[5] * y + T[8] * z;
}
/** The cloth on which the shade lies: finer near the feet. */
function shade(): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(), A = 8, L = 18, on: number[] = [], index: number[] = [];
  for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) { on.push(i / A * 2 - 1, j / L); if (i < A && j < L) { const o = j * (A + 1) + i; index.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2); } }
  const n = on.length / 2, how = new Uint8Array(n * 4); for (let k = 0; k < n; k++) how[k * 4 + 3] = GROUND;
  g.setAttribute("position", new Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aOn", new Float32BufferAttribute(on, 2)); g.setAttribute("aHow", new Uint8BufferAttribute(how, 4));
  g.setAttribute("aNormal", new Int8BufferAttribute(new Int8Array(n * 4), 4, true)); g.setAttribute("aLook", new Uint8BufferAttribute(new Uint8Array(n * 4), 4, true)); g.setIndex(new BufferAttribute(new Uint16Array(index), 1));
  return g;
}
export { one as newOne }; export type { One };
