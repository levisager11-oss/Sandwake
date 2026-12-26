// All that is worked out once for a bridge or a pillar before it can be drawn: its skin in full and a coarse one, when the light reaches every point of them,
// and what throws its shadow.
import type { Bridge } from "../../world/bridges";
import { rest } from "../../world/steps";
import { beadsOf } from "./beads";
import { cut, type Skin } from "./cut";
import { light, type Lit } from "./sun";
import { thin } from "./thin";

/** So many faces at most the full skin has, and the coarse one. */
export const FACES = 5600, FEW = 580;
/** Points and corners there has to be room for in each. */
export const ROOM = { points: 3000, corners: FACES * 3, few: 360, less: FEW * 3 } as const;

/** What the graphics card reads of each point: where it lies, which way it faces and how open it is to the sky, and when it is lit (sun.ts); each once for this skin and once for the coarse one. */
export const PARTS = [["aAt", 3], ["aFar", 3], ["aWay", 4], ["aFarWay", 4], ["aSun", 4], ["aFarSun", 4], ["aMore", 4], ["aFarMore", 4]] as const;
export type Points = Float32Array | Int8Array | Uint8Array;
export const pointsOf = (part: number, n: number): Points => part < 2 ? new Float32Array(n * 3) : part < 4 ? new Int8Array(n * 4) : new Uint8Array(n * 4);

export interface Model {
  /** In the space of the bridge; and which point of the coarse one each of the full one becomes. */
  fine: Skin; few: Skin; became: Int32Array;
  /** The same for the graphics card, turned into the world, from its middle. */
  full: Points[]; coarse: Points[]; faces: Uint16Array; sparse: Uint16Array;
  beads: Float32Array;
}
interface Told { s: Skin; n: Float32Array; l: Lit }
function pack(b: Bridge, own: Told, far: Told, became: Int32Array | null): Points[] {
  const N = own.s.points, out = PARTS.map((_, k) => pointsOf(k, N));
  for (let i = 0; i < N; i++) [own, far].forEach(({ s, n, l }, w) => {
    const j = w && became ? became[i] : i, u = s.at[j * 3], v = s.at[j * 3 + 2], nu = n[j * 3], nv = n[j * 3 + 2], p = i * 3, q = i * 4;
    out[w][p] = -b.az * u + b.ax * v; out[w][p + 1] = s.at[j * 3 + 1]; out[w][p + 2] = b.ax * u + b.az * v;
    out[2 + w][q] = Math.round((-b.az * nu + b.ax * nv) * 127); out[2 + w][q + 1] = Math.round(n[j * 3 + 1] * 127); out[2 + w][q + 2] = Math.round((b.ax * nu + b.az * nv) * 127); out[2 + w][q + 3] = Math.round((l.sky[j] / 255 * 2 - 1) * 127);
    for (let c = 0; c < 4; c++) { out[4 + w][q + c] = l.sun[j * 4 + c]; out[6 + w][q + c] = l.more[j * 4 + c]; }
  });
  return out;
}
/** Which way each point faces, from the faces round it. */
function facing(s: Skin): Float32Array {
  const n = new Float32Array(s.points * 3), { at, faces } = s;
  for (let f = 0; f < s.corners; f += 3) {
    const a = faces[f] * 3, b = faces[f + 1] * 3, c = faces[f + 2] * 3, ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const p of [a, b, c]) { n[p] += x; n[p + 1] += y; n[p + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
/** (Along, up and across the gorge are a left hand: so its faces are turned round for the world.) */
const turned = (s: Skin): Uint16Array => { const out = new Uint16Array(s.corners); for (let i = 0; i < s.corners; i += 3) { out[i] = s.faces[i]; out[i + 1] = s.faces[i + 2]; out[i + 2] = s.faces[i + 1]; } return out; };

/** In small steps. */
export function* build(b: Bridge): Generator<undefined, Model> {
  yield* rest();
  // (Deep in the wall nobody sees it; and where it comes out of the wall its edge should run as finely as it can.)
  const { form, lie } = b, weight = (u: number, y: number, v: number): number => { const w = lie.wall(u, y, v); return w < -4 ? 0.02 : w < 3 ? 4 : 1; }, raw = yield* cut(form);
  const { skin: fine } = yield* thin(raw, FACES, weight), { skin: few, became } = yield* thin(fine, FEW, weight), beads = yield* beadsOf(form, lie);
  const lit = function* (s: Skin): Generator<undefined, Told> { const n = facing(s); yield* rest(); return { s, n, l: yield* light(s.at, n, s.points, lie, beads, b, form) }; }, near = yield* lit(fine), far = yield* lit(few);
  yield* rest();
  const full = pack(b, near, far, became); yield* rest();
  return { fine, few, became, full, coarse: pack(b, far, far, null), faces: turned(fine), sparse: turned(few), beads };
}
