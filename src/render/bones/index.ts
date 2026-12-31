// The graveyard of whales as one sees it. It is put together out of sight, a little in every picture, while one is still kilometres away: everything three times, for from afar, for the air and for low flight; and what one stands before
// a fourth time, as finely as it gets, when one comes there. Whoever flies elsewhere has nothing of it: neither its shaders nor its pictures.
import { BufferAttribute, BufferGeometry, Frustum, GLSL3, LOD, Matrix4, Mesh, ShaderMaterial, Sphere, Vector2, Vector3, type IUniform, type Object3D, type PerspectiveCamera, type WebGLRenderer } from "three";
import { BY, isBones, SEEN as COMES, YARD, type BonesPlace } from "../../world/bones";
import { MIDDLE, WHALES, type Block, type Rod } from "../../world/bones-form";
import { height } from "../../world/dunes";
import { placesNear } from "../../world/places";
import { late, rest } from "../../world/steps";
import type { PerLevel, Quality } from "../stage";
import { createCast, TALL, WIDE } from "./cast";
import { createBeam, type Beam } from "./beam";
import { footMaterial, layFeet } from "./foot";
import { FRAGMENT, VERTEX } from "./look.glsl";
import { ballOf, build, undress, type Level, type Lump } from "./mesh";
import { createSkin, type BoneSkin } from "./skin";

/** From here on it is worked at, from here on it is seen (it grows out of the sand on the way between the two, while it is smaller than a point), and from here on it is forgotten again (m). */
const AHEAD = 6800, SEEN = [4600, 5200] as const, GONE = 9500;
/** Up to so far from a skeleton it is drawn in each of its levels, for each level of quality (m). */
export const FINELY: PerLevel = [16, 26, 40, 52, 120], CLEARLY: PerLevel = [70, 100, 140, 180, 560], PLAINLY: PerLevel = [280, 380, 520, 680, 1700];
/** As many parts of it are there in their finest form at once. */
export const FINEST: PerLevel = [1, 2, 2, 2, 5];
/** Time for all of it in one picture (ms). */
const BUDGET = 1.4;
/** Flakes round each. */
const CHIPS = 40;

export interface Bones {
  group: Object3D;
  readonly numbers: { triangles: number; calls: number; build: number; worst: number; waiting: boolean; points: number; drawn: number };
  /** Every picture, before it is drawn: where the camera is in the world. */
  update(x: number, y: number, z: number, origin: { x: number; z: number }, dt: number): void;
  /** Where one is oneself, and whether on foot: tells whoever asked for it that one has seen the place, and that one has found what lies in the skull. */
  visit(at: { x: number; z: number; y: number }, afoot: boolean): void;
  /** How loud the wind in the ribs is for somebody, 0 to 1, and on which side; null: not at all. */
  heard(at: { x: number; z: number; y: number }, yaw: number): { near: number; side: number } | null;
  setLevel(level: Quality): void;
  /** All that is near behind the loading screen. */
  warm(x: number, z: number): Promise<void>;
  dispose(): void;
}
/** Looks at the camera just before the picture is drawn: Three.js asks every LOD object to do so. */
class Watcher extends LOD {
  constructor(private readonly look: (camera: PerspectiveCamera) => void) { super(); this.autoUpdate = true; this.matrixAutoUpdate = false; }
  override update(camera: never): void { this.look(camera as PerspectiveCamera); }
}
/** A part of it that is drawn in one go. */
interface Piece { rods: Rod[]; blocks: Block[]; ball: Sphere; lumps: (Lump | null)[]; mesh: Mesh; level: Level; far: number; seed: number }

/** `sand`: the sand's own uniforms. `early`: builds a shader beside the pictures before it is needed. */
export function createBones(o: { sand: Record<string, IUniform>; renderer: WebGLRenderer | null; early(things: Object3D): Promise<void>; level?: Quality; /** One has come to the graveyard; one stands before what lies in the oldest skull. Told once for each time one comes. */ sighted?(): void; found?(): void }): Bones {
  const group = new Watcher(look), numbers = { triangles: 0, calls: 0, build: 0, worst: 0, waiting: false, points: 0, drawn: 0 }, cast = createCast(o.renderer, o.sand);
  let level: Quality = o.level ?? 2, place: BonesPlace | null = null, skin: BoneSkin | null = null, material: ShaderMaterial | null = null, pieces: Piece[] = [], shade: BufferGeometry | null = null, feet: Mesh<BufferGeometry, ShaderMaterial> | null = null, beam: Beam | null = null;
  let work: Generator<undefined, void> | null = null, state: "none" | "builds" | "waits" | "there" = "none", since = 0, owed = 0, ground = 45, finer: { of: Piece; run: Generator<undefined, Lump> } | null = null;
  const told = { sighted: false, found: false };
  const rise = { value: 0 }, fine = { value: 1 }, seen = { value: 1 }, yard = { value: new Vector2() }, eye = new Vector3(), ear = new Vector3();
  /** Its sand, measured once: a point every five metres. */
  const N = 184, CELL = 5, net = new Float32Array((N + 1) * (N + 1)), sandAt = (x: number, z: number): number => { const u = Math.min(N - 0.001, Math.max(0, x / CELL + N / 2)), v = Math.min(N - 0.001, Math.max(0, z / CELL + N / 2)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * (N + 1) + i; return (net[k] * (1 - f) + net[k + 1] * f) * (1 - g) + (net[k + N + 1] * (1 - f) + net[k + N + 2] * f) * g; };

  function* raise(p: BonesPlace): Generator<undefined, void> {
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { if (i % 16 === 0 && late()) yield* rest(); const x = MIDDLE.x + (i - N / 2) * CELL, z = MIDDLE.z + (j - N / 2) * CELL; net[j * (N + 1) + i] = height(x, z) + p.mound(x, z); }
    ground = sandAt(0, 0);
    skin = createSkin(); yield* skin.paint();
    material = new ShaderMaterial({ name: "bones", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...o.sand, ...cast.own, uOutside: { value: skin.outside }, uShell: { value: skin.shell }, uInside: { value: skin.inside }, uRise: rise, uFine: fine } });
    const put = (rods: Rod[], blocks: Block[]): void => { const mesh = new Mesh(new BufferGeometry(), material!); mesh.visible = false; mesh.renderOrder = 0.14; mesh.castShadow = mesh.receiveShadow = false; pieces.push({ rods, blocks, ball: ballOf([...rods, ...blocks]), lumps: [null, null, null, null], mesh, level: 3, far: 1e9, seed: pieces.length }); };
    // The oldest in three parts, for one stands in it and not before it; some of the others two by two.
    const all = p.bones.skeletons, first = all[0], heads = first.blocks.filter((b) => b.shape === "skull"), jaws = first.rods.filter((r) => r.part === "jaw"), { mark, skull } = p.bones;
    const byHead = (r: { x: number; z: number }): boolean => Math.hypot(r.x - skull.o[0], r.z - skull.o[2]) < 30, small = first.rods.filter((r) => r.part === "iron" || r.part === "rope");
    const c = Math.cos(mark.turn), s = Math.sin(mark.turn), k = 0.80, shell: Block = { shape: "ear", o: [mark.x - MIDDLE.x, mark.y + 0.24 * k, mark.z - MIDDLE.z], x_: [c * 0.77, -0.64, s * 0.77], y_: [0.64 * c, 0.77, 0.64 * s], z_: [-s, 0, c], size: [k, k, k], dice: 0.6, x: mark.x - MIDDLE.x, y: mark.y, z: mark.z - MIDDLE.z, r: 1 };
    put([...jaws.filter(byHead), ...small.filter(byHead)], [...heads, shell]); ear.set(...shell.o);
    const ribs = first.rods.filter((r) => r.part === "rib"), joints = first.blocks.filter((b) => b.shape !== "skull"), others = [...jaws, ...small].filter((r) => !byHead(r)), inFront = joints.slice(0, 7), line = inFront[6], next = joints[7], cut_ = (r: { x: number; z: number }): boolean => (r.x - (line.o[0] + next.o[0]) / 2) * (next.o[0] - line.o[0]) + (r.z - (line.o[2] + next.o[2]) / 2) * (next.o[2] - line.o[2]) < 0;
    put([...ribs, ...others].filter(cut_), inFront); put([...ribs, ...others].filter((r) => !cut_(r)), joints.slice(7));
    const pairs = [[4, 11], [5, 10], [6, 14], [9, 13]]; for (let n = 1; n < all.length; n++) { const pair = pairs.find((q) => q.includes(n)); if (!pair) put(all[n].rods, all[n].blocks); else if (pair[0] === n) put(pair.flatMap((q) => all[q].rods), pair.flatMap((q) => all[q].blocks)); }
    for (const l of [3, 2, 1] as const) for (const q of pieces) { q.lumps[l] = yield* build(q.rods, q.blocks, q.ball, sandAt, l, 0); dress(q.lumps[l]!); }
    // What throws the shadows: all of them as one, as they look from the air.
    const plain = (q: Piece): Lump => q.lumps[q === pieces[0] ? 1 : 2]!; // (But the oldest skull more finely: light falls through its blowhole.)
    let points = 0, corners = 0; for (const q of pieces) { points += plain(q).points; corners += plain(q).triangles * 3; }
    const at = new Float32Array(points * 3), index = new Uint32Array(corners); let a = 0, b = 0;
    for (const p of pieces) { const { center: m } = p.ball, { geometry: g, step } = plain(p), from = g.getAttribute("aAt").array, i = g.index!.array, zero = a / 3; for (let q = 0; q < from.length; q += 4) { at[a++] = m.x + from[q] * step; at[a++] = m.y + from[q + 1] * step; at[a++] = m.z + from[q + 2] * step; } for (let q = 0; q < i.length; q++) index[b++] = i[q] + zero; if (late()) yield* rest(); }
    shade = new BufferGeometry(); shade.setAttribute("position", new BufferAttribute(at, 3)); shade.setIndex(new BufferAttribute(index, 1));
    feet = new Mesh(yield* layFeet(all, sandAt), footMaterial(o.sand, { ...cast.own, uYard: yard, uSeen: seen })); feet.frustumCulled = false; feet.matrixAutoUpdate = false; feet.renderOrder = 0.13; feet.visible = false; group.add(feet); // (after the sand, and before what stands on it)
    beam = createBeam({ ...o.sand, ...cast.own }, skull, mark.y); group.add(beam.mesh);
    for (const q of pieces) { q.mesh.geometry = q.lumps[3]!.geometry; group.add(q.mesh); }
    numbers.points = pieces.reduce((n, q) => n + q.lumps.reduce((m, l) => m + (l?.points ?? 0), 0), 0);
  }
  /** (Its numbers are steps of its own, and its mesh is as large as one of them.) */
  function dress(l: Lump): void { l.geometry.boundingSphere = new Sphere(new Vector3(), 32767); }

  function forget(): void {
    for (const q of pieces) { for (const l of q.lumps) l?.geometry.dispose(); group.remove(q.mesh); }
    pieces = []; shade?.dispose(); shade = null; if (feet) { group.remove(feet); feet.geometry.dispose(); feet.material.dispose(); feet = null; } if (beam) { group.remove(beam.mesh); beam.dispose(); beam = null; } skin?.dispose(); skin = null; material?.dispose(); material = null; work = null; finer = null; state = "none"; place = null; told.sighted = told.found = false; undress();
  }
  function go(until: number): boolean {
    while (work) { if (work.next().done) { work = null; if (state === "builds" && warming) state = "there"; /* (behind the loading screen the first picture may take its time) */ else if (state === "builds") { state = "waits"; void o.early(group).then(() => { if (state === "waits") { state = "there"; since = 0; } }); } } if (performance.now() >= until) return !work; }
    // The finest form of what one comes to, one after the other.
    if (state === "there" && !finer) {
      const want = pieces.filter((q) => !q.lumps[0] && q.far < FINELY[level] * 1.6 + 12).sort((p, q) => p.far - q.far)[0], had = pieces.filter((q) => q.lumps[0]).sort((p, q) => q.far - p.far);
      if (want) { if (had.length >= FINEST[level] && had[0].far > want.far + 10) { had[0].lumps[0]!.geometry.dispose(); had[0].lumps[0] = null; if (had[0].level === 0) choose(had[0], 1); had.shift(); } if (had.length < FINEST[level]) finer = { of: want, run: build(want.rods, want.blocks, want.ball, sandAt, 0, CHIPS) }; }
    }
    while (finer) { const r = finer.run.next(); if (r.done) { dress(r.value); finer.of.lumps[0] = r.value; finer = null; } if (performance.now() >= until) return !finer; }
    return true;
  }
  const choose = (q: Piece, to: Level): void => { q.level = to; q.mesh.geometry = q.lumps[to]!.geometry; q.mesh.scale.setScalar(q.lumps[to]!.step); };

  const frustum = new Frustum(), lens = new Matrix4(), ball = new Sphere(), origin = { x: 0, z: 0 };
  function look(camera: PerspectiveCamera): void {
    if (state !== "there") return;
    eye.setFromMatrixPosition(camera.matrixWorld); cast.hand();
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); numbers.triangles = feet?.visible ? feet.geometry.index!.count / 3 : 0; numbers.calls = (feet?.visible ? 1 : 0) + (beam?.mesh.visible ? 1 : 0);
    for (const q of pieces) { if (!q.mesh.visible) continue; ball.center.copy(q.mesh.position); ball.radius = q.ball.radius; if (frustum.intersectsSphere(ball)) { numbers.calls++; numbers.triangles += q.lumps[q.level]!.triangles; } }
  }
  let warming = false;
  const model: Bones = {
    group, numbers,
    update(x, y, z, at, dt) {
      const began = performance.now(), far = Math.hypot(x - MIDDLE.x, z - MIDDLE.z); origin.x = at.x; origin.z = at.z;
      if (state !== "none" && far > GONE) forget();
      if (state === "none") { if (far < AHEAD && (place = placesNear(MIDDLE.x, MIDDLE.z, 5, true).find(isBones) ?? null)) { state = "builds"; work = raise(place); } else { cast.update(null, eye, eye, at, 0, 0); return; } }
      const left = (warming ? 14 : BUDGET) - owed; numbers.waiting = left <= 0 || !go(began + left); owed = warming ? 0 : Math.min(12, Math.max(0, owed + performance.now() - began - BUDGET));
      if (state === "there") {
        since += dt;
        // (It has come out of the sand by the time one could make it out; and if it was late, it does so within some seconds.)
        const away = Math.min(1, Math.max(0, (far - SEEN[0]) / (SEEN[1] - SEEN[0]))), late_ = Math.max(0, 1 - since / 3.5), sunk = warming ? 0 : Math.max(away, late_); rise.value = 42 * sunk * sunk * (3 - 2 * sunk);
        for (const q of pieces) {
          const m = q.ball.center; q.mesh.position.set(MIDDLE.x + m.x - at.x, m.y, MIDDLE.z + m.z - at.z);
          q.far = Math.max(0, Math.hypot(MIDDLE.x + m.x - x, m.y - y, MIDDLE.z + m.z - z) - q.ball.radius * 0.8);
          const keeps = (to: number, l: Level): boolean => q.far < to * (q.level <= l ? 1.12 : 1), to: Level = q.lumps[0] && keeps(FINELY[level], 0) ? 0 : keeps(CLEARLY[level], 1) ? 1 : keeps(PLAINLY[level], 2) ? 2 : 3;
          if (to !== q.level || q.mesh.scale.x === 1) choose(q, to); q.mesh.visible = sunk < 1;
        }
        beam?.show(Math.hypot(x - place!.bones.mark.x, z - place!.bones.mark.z, y - place!.bones.mark.y), o.sand.uLamp.value as Vector3, at);
        yard.value.set(MIDDLE.x - at.x, MIDDLE.z - at.z); seen.value = 1 - sunk; if (feet) feet.visible = sunk < 1 && far < YARD + 900;
        eye.set(x - at.x, y, z - at.z); cast.update(shade, o.sand.uLamp.value as Vector3, eye, at, ground, sunk < 1 ? 1 - sunk : 0, place!.bones.skull, ear); numbers.drawn = cast.drawn;
      }
      numbers.build = performance.now() - began; numbers.worst = Math.max(numbers.worst * 0.995, numbers.build);
    },
    visit(at, afoot) {
      if (state === "none" || !place) return;
      if (!told.sighted && Math.hypot(at.x - MIDDLE.x, at.z - MIDDLE.z) < COMES && at.y - ground < 260) { told.sighted = true; o.sighted?.(); }
      if (afoot && !told.found && Math.hypot(at.x - place.bones.mark.x, at.z - place.bones.mark.z) < BY) { told.found = true; o.found?.(); }
    },
    heard(at, yaw) {
      if (state === "none" || !place) return null;
      // (Every ribcage is heard for itself; the nearest counts, and the larger the more.)
      let near = 0, side = 0; for (const [n, w] of WHALES.entries()) { if (w.ribs === 1) continue; const dx = MIDDLE.x + w.x - at.x, dz = MIDDLE.z + w.z - at.z, far = Math.hypot(dx, dz, Math.max(0, at.y - ground - 20)), loud = w.long / WHALES[0].long / (1 + (far / (n ? 34 : 48)) ** 2); if (loud > near) { near = loud; side = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(30, far); } }
      return near > 0.01 ? { near: Math.min(1, near), side } : null;
    },
    setLevel(l) { level = l; cast.setSize(WIDE[l], TALL[l]); },
    async warm(x, z) {
      if (Math.hypot(x - MIDDLE.x, z - MIDDLE.z) > AHEAD) return;
      warming = true; try { for (let n = 0; n < 4000 && (state !== "there" || numbers.waiting); n++) { model.update(x, 80, z, origin, 0); await new Promise((r) => setTimeout(r, 0)); } } finally { warming = false; since = 1e3; }
    },
    dispose() { forget(); cast.dispose(); group.removeFromParent(); },
  };
  model.setLevel(level);
  return model;
}
