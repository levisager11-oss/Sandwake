// A cabin: everything the pilot has round the head. One mesh with the shader the aircraft already have, whose joints are
// hands, levers and what hangs; and the glass, of which only the dusty rims are drawn.
import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, SkinnedMesh, Sphere, Vector3, type DataTexture } from "three";
import { CELLS, type Cells } from "../craft/cells";
import { frame, place, type Frame } from "../craft/frame";
import { glassMaterial } from "../craft/glass";
import { metalMaterial } from "../craft/metal";
import { Joints } from "../craft/model";
import { type Painted, type Sheets } from "../craft/paint";
import { paintSheet, type Tones } from "../craft/plates";
import { castMaterial, castPlainly, within } from "../craft/shadow";
import { CAST, FULL, Solid } from "../craft/solid";
import type { Point } from "./parts";
import { openness, type Box } from "./shade";

/** What the instruments show, and what the pilot's hands do. */
export interface Readings {
  /** Airspeed (m/s), metres above the sand, strain of the wings from 0 to 1, and whether they have seized. */
  speed: number; high: number; strain: number; seized: boolean;
  /** Metres before the storm's wall (Infinity: there is none), and how deep one is inside it, 0 to 1. */
  ahead: number; inside: number;
  /** Where the haven lies: radians to the right of the nose, and metres. */
  goal: number; way: number;
  /** The Shrike: how near its lock is, 0 to 1, and how many darts are left. */
  lock: number; darts: number;
  /** The stick (-1 to 1), beating and folding (0 to 1), and where in a beat the wings are (0 to 1). */
  x: number; y: number; beat: number; fold: number; power: number; phase: number;
  /** Which way things fall in the cabin, and how hard: (0, -1, 0) when flying level. */
  pull: Vector3;
  /** 0 by day, 1 in the night or in the storm: the instruments shine by themselves. */
  dark: number;
  /** How much everything trembles, 0 to 1. */
  tremble: number;
  t: number;
}
/** Puts a joint into place. A frame may stretch what hangs on it. */
export type Put = (joint: number, f: Frame) => void;

export interface CabinPlan {
  /** Where the eye is in the aircraft's own space, and how far down it looks by itself (radians). */
  at: Point; look: number;
  /** Each wing stands this much farther out than it does (m), so that it beats past the cabin and not through it. */
  apart: number;
  joints: number;
  sheet: {
    /** What lies under the painted faces, as (relief, roughness, metal) too. */
    ground: string; form: string;
    /** Paints the upper half of the sheet: 1024 by 512. */
    draw(s: Sheets): Iterable<void>;
    tones: Tones;
  };
  /** Everything hard, in several goes. Joint 0 never moves. */
  build(s: Solid, c: Cells): Generator<void>;
  /** What stands in the light's way, for the shade in the corners. */
  boxes: readonly Box[];
  /** Panes, each with its four corners in order; and glasses over dials: a place that faces the eye, and a radius. */
  panes: readonly (readonly [Point, Point, Point, Point])[];
  glasses: readonly { at: Frame; r: number }[];
  /** Upright glass tubes: their lower and upper end. */
  pipes?: readonly { from: Point; to: Point; r: number }[];
  /** The colour in which the instruments shine at night, and how strongly. */
  glow: readonly [number, number, number]; bright: number;
  /** One set of moving parts: called for every picture. */
  mechanism(): (r: Readings, put: Put, dt: number) => void;
}

export interface Cabin {
  /** To be placed where the eye rests, turned like the aircraft. */
  group: Group;
  at: Point; look: number; apart: number;
  readonly textures: readonly DataTexture[];
  readonly triangles: number;
  update(r: Readings, dt: number): void;
  dispose(): void;
}

/** A hand that swings to its place like a real one: quickly, a little too far, and never quite still. */
export function swing(stiff: number, damp = 0.55): { v: number; to(x: number, dt: number): number; at: number } {
  let known = false;
  const s = {
    v: 0, at: 0,
    to(x: number, dt: number): number {
      if (!known) { known = true; s.at = x; }
      for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) { const h = Math.min(left, 0.008); s.v += (stiff * stiff * (x - s.at) - 2 * damp * stiff * s.v) * h; s.at += s.v * h; }
      return s.at;
    },
  };
  return s;
}
/** Something that hangs on a cord: which way it points (in the cabin's space), pulled by what one feels. */
export function hanging(quick = 7, damp = 0.12): { way: Vector3; step(pull: Vector3, dt: number): Vector3 } {
  const way = new Vector3(0, -1, 0), v = new Vector3(), want = new Vector3();
  return {
    way,
    step(pull, dt) {
      for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) {
        const h = Math.min(left, 0.008);
        v.addScaledVector(want.copy(pull), quick * quick * h).multiplyScalar(1 - 2 * damp * quick * h);
        way.addScaledVector(v, h).normalize();
        v.addScaledVector(way, -v.dot(way)); // it stays on its cord
      }
      return way;
    },
  };
}
/** Reads a scale: values and the angles or places that belong to them, both rising; straight between two. */
export function scale(...marks: readonly (readonly [number, number])[]): (v: number) => number {
  return (v) => {
    if (v <= marks[0][0]) return marks[0][1];
    for (let i = 1; i < marks.length; i++) if (v <= marks[i][0]) { const [a, p] = marks[i - 1], [b, q] = marks[i]; return p + (q - p) * (v - a) / (b - a); }
    return marks[marks.length - 1][1];
  };
}

function glazing(plan: CabinPlan): BufferGeometry | null {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
  const add = (x: number, y: number, z: number, a: number, b: number, c: number, u: number, v: number): number => { pos.push(x, y, z); nor.push(a, b, c); uv.push(u, v); return pos.length / 3 - 1; };
  // Of a pane the outer third of a third: eight strips' worth of it, no more.
  const INNER = 0.15;
  for (const q of plan.panes) {
    const at = (u: number, v: number): [number, number, number] => [0, 1, 2].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v) as [number, number, number];
    const a = new Vector3(...q[0]), n = new Vector3().subVectors(new Vector3(...q[1]), a).cross(new Vector3().subVectors(new Vector3(...q[3]), a)).normalize();
    if (n.dot(a) > 0) n.negate(); // towards the eye
    const put = (u: number, v: number): number => { const p = at(u, v), bend = 0.35; return add(p[0], p[1], p[2], n.x + (p[0] - (q[0][0] + q[2][0]) / 2) * bend, n.y + (p[1] - (q[0][1] + q[2][1]) / 2) * bend, n.z + (p[2] - (q[0][2] + q[2][2]) / 2) * bend, u, v); };
    const out = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => put(u, v)), inner = [[INNER, INNER], [1 - INNER, INNER], [1 - INNER, 1 - INNER], [INNER, 1 - INNER]].map(([u, v]) => put(u, v));
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; index.push(out[k], out[m], inner[m], out[k], inner[m], inner[k]); }
  }
  for (const { at: f, r } of plan.glasses) {
    // Domed a little, so that the sky wanders over it.
    const rings = [0, 0.4, 0.75, 1], n = 28, ids = rings.map((q) => Array.from({ length: q ? n + 1 : 1 }, (_, i) => {
      const a = i / n * Math.PI * 2, x = Math.sin(a) * q * r, y = Math.cos(a) * q * r, z = r * 0.1 * (1 - q * q) + r * 0.13, lean = 0.42 * q;
      const nx = Math.sin(a) * lean, ny = Math.cos(a) * lean;
      return add(f[0] * x + f[3] * y + f[6] * z + f[9], f[1] * x + f[4] * y + f[7] * z + f[10], f[2] * x + f[5] * y + f[8] * z + f[11], f[0] * nx + f[3] * ny + f[6], f[1] * nx + f[4] * ny + f[7], f[2] * nx + f[5] * ny + f[8], 0.5, 2.5);
    }));
    for (let i = 0; i < n; i++) { index.push(ids[0][0], ids[1][i + 1], ids[1][i]); for (let k = 1; k < rings.length - 1; k++) index.push(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k][i], ids[k + 1][i + 1], ids[k + 1][i]); }
  }
  for (const { from: a, to: b, r } of plan.pipes ?? []) {
    // The half that faces the eye.
    const n = 10, up = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), side = new Vector3().crossVectors(up, new Vector3(-a[0], -a[1], -a[2])).normalize(), out = new Vector3().crossVectors(side, up);
    const ids = [a, b].map((p) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n - 0.5) * Math.PI, c = Math.cos(t), s = Math.sin(t), x = side.x * s + out.x * c, y = side.y * s + out.y * c, z = side.z * s + out.z * c; return add(p[0] + x * r, p[1] + y * r, p[2] + z * r, x, y, z, 0.5, 2.5); }));
    for (let i = 0; i < n; i++) index.push(ids[0][i], ids[0][i + 1], ids[1][i + 1], ids[0][i], ids[1][i + 1], ids[1][i]);
  }
  if (!index.length) return null;
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** Metres of surface that a square of plain material shows here: seen from an arm's length, not from twenty metres. */
const FINE = 0.6;
const NEAR_CELLS = Object.fromEntries(Object.entries(CELLS).map(([k, c]) => [k, { ...c, metres: FINE }])) as Cells;
const SMOOTH = 8;

/** Builds one in small pieces: whoever calls it may let a picture pass between two of them. */
export function* makeCabin(plan: CabinPlan, share = 1): Generator<void, Cabin> {
  const solid = new Solid(FULL), cast = new Solid(CAST, 0.028, 0.012);
  yield* plan.build(solid, NEAR_CELLS);
  yield;
  // Where everything is at rest, to know what lies in the shade of what.
  const rest = Array.from({ length: plan.joints }, () => frame()), still: Readings = { speed: 0, high: 0, strain: 0, seized: false, ahead: Infinity, inside: 0, goal: 0, way: 0, lock: 0, darts: 2, x: 0, y: 0, beat: 0, fold: 0, power: 0, phase: 0, pull: new Vector3(0, -1, 0), dark: 0, tremble: 0, t: 0 };
  plan.mechanism()(still, (j, f) => rest[j].set(f), 0);
  solid.soften(openness(plan.boxes), (bone) => rest[bone]);
  yield;
  yield* plan.build(cast, NEAR_CELLS);
  const body = solid.castBy(cast).geometry();
  yield;
  const metal: Painted = yield* paintSheet(plan.sheet.ground, plan.sheet.form, (s) => plan.sheet.draw(s), plan.sheet.tones, share, SMOOTH);
  yield;
  const seen = within(1), hard = metalMaterial(metal, seen), glass = glassMaterial(seen), shade = castMaterial(), joints = new Joints(plan.joints), mesh = new SkinnedMesh(body, hard), group = new Group(), panes = glazing(plan);
  hard.emissive.setRGB(...plan.glow);
  mesh.bindMode = "detached"; mesh.skeleton = joints;
  mesh.boundingBox = new Box3(new Vector3(-1, -1, -3), new Vector3(1, 1, 1)); mesh.boundingSphere = new Sphere(new Vector3(0, 0, -1), 2.5);
  castPlainly(mesh, shade, body);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  // It covers much of the picture: drawn first, whatever lies behind it costs nothing.
  mesh.renderOrder = -10;
  group.add(mesh);
  if (panes) { const m = new Mesh(panes, glass); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 20; m.userData.shadow = false; group.add(m); }
  const put: Put = (j, f) => {
    const m = joints.boneMatrices as Float32Array, a = j * 16;
    for (let k = 0; k < 4; k++) { m[a + k * 4] = f[k * 3]; m[a + k * 4 + 1] = f[k * 3 + 1]; m[a + k * 4 + 2] = f[k * 3 + 2]; m[a + k * 4 + 3] = k === 3 ? 1 : 0; }
  };
  const unmoved = place(frame(), 0, 0, 0);
  for (let j = 0; j < plan.joints; j++) put(j, unmoved);
  const move = plan.mechanism();
  move(still, put, 0);
  return {
    group, at: plan.at, look: plan.look, apart: plan.apart, textures: [metal.map, metal.form], triangles: solid.triangles,
    update(r, dt) { hard.emissiveIntensity = plan.bright * r.dark; move(r, put, dt); },
    dispose() { body.dispose(); panes?.dispose(); metal.map.dispose(); metal.form.dispose(); hard.dispose(); glass.dispose(); shade.dispose(); joints.dispose(); },
  };
}
