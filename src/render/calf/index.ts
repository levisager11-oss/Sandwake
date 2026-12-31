// The kid that is brought home, and its basket: one mesh, one draw call, and only while somebody carries it. It is drawn by the shader of the aircraft (craft/metal.ts), with a sheet of its own. How it holds
// itself stands in pose.ts, how somebody carries it in carry.ts. All of it is told in the scene.
import { BufferGeometry, Matrix4, SkinnedMesh, Sphere, Vector3, type Material, type Object3D } from "three";
import { back, copy, frame, lift, pitch, walk, type Frame } from "../craft/frame";
import { metalMaterial } from "../craft/metal";
import { Joints } from "../craft/model";
import type { Painted } from "../craft/paint";
import { castMaterial } from "../craft/shadow";
import { sewCalf } from "./body";
import { paintCoat } from "./coat";
import { BASKET, clamp, HIGH, JOINTS, LID, LONG, mix, NECK, smooth, STRAP, STRAW } from "./form";
import { BACK, bend, BRUSH, EARS, FACE, FEET, hide, melt, mixed, newBones, NUMBERS, POSES, spotOn, tell, THROAT, type Held, type P3, type Pose } from "./pose";

/** How it is. `mood`: how frightened, 0 to 1; `warns`: it draws itself up and will kick in a moment; `kicks`: how far its legs are out, 0 to 1, to the side `side`. `peeks`: under way it lifts its head now and then to see where it is being taken, however calm it is. */
export interface Mood { mood: number; warns: boolean; kicks: number; side: number; peeks?: boolean }
/** Where it is, in the scene. */
export interface Place {
  /** The foot of the basket: x to the left of whoever lies in it, y up, z where they look; and how large it is there. Null: no basket is seen. */
  basket: Frame | null; size: number;
  /** The two places on the back of the aircraft from which it hangs once it has been let down. */
  hangs: readonly [P3, P3] | null;
  /** Whoever comes for it: it stretches its neck out to them. */
  sees: P3 | null;
  /** Somebody has it: where its middle is, how large it is there; how far its legs hang (0: folded, as in the basket); how far it lies across their shoulders, and what holds it there; how it struggles. */
  held: { middle: Frame; size: number; hangs: number; across: number; by: Held; struggles: number } | null;
  /** Wind over it, against the way it looks (m/s). */
  wind: number;
  /** It is at home: only the basket is left. */
  gone: boolean;
}
export interface Calf {
  readonly mesh: SkinnedMesh;
  /** Every picture. `eye`: where it is seen from. */
  show(q: Mood, p: Place, eye: { x: number; y: number; z: number }, t: number, dt: number): void;
  hide(): void;
  /** Where its brow is, and the middle of its neck, in the scene. */
  readonly brow: P3; readonly neck: P3;
  /** Where its middle is, or was as long as it lay in its basket. */ readonly lies: Frame;
  /** How far it is awake. */ readonly awake: number;
  dispose(): void;
}

/** Where it lies in the basket: its middle. */
const LIES: P3 = [0, STRAW + 0.095, -0.065];
/** From here on the plainer form does (m). */
const PLAIN = 13;

interface Stock { fine: BufferGeometry; far: BufferGeometry; painted: Painted; skin: Material; shade: Material }
let stock: Promise<Stock> | null = null;
/** Sewn and painted once, in small steps, whoever asks first. */
const make = (): Promise<Stock> => stock ??= (async () => {
  let from = performance.now(); const work = paintCoat(8); for (;;) { const s = work.next(); if (s.done) return { fine: sewCalf(true), far: sewCalf(false), painted: s.value, skin: metalMaterial(s.value, undefined, "canvas"), shade: castMaterial() }; if (performance.now() - from > 3) { await new Promise((r) => setTimeout(r, 0)); from = performance.now(); } }
})();

export async function createCalf(): Promise<Calf> {
  const { fine, far, skin, shade } = await make(), joints = new Joints(JOINTS), mesh = new SkinnedMesh(fine, skin); mesh.bindMode = "detached"; mesh.skeleton = joints; mesh.customDepthMaterial = shade; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.boundingSphere = new Sphere(new Vector3(), 2);
  const bones = newBones(), now: Pose = Float64Array.from(POSES.asleep), want: Pose = Float64Array.from(POSES.asleep), middle = frame(), lies = frame(), wicker = frame(), strap = frame(), brow = [0, 0, 0], neck = [0, 0, 0], p = [0, 0, 0]; let fear = 0, wakes = 0, hides = 0, up = 0, leaps = 0, side = 1, reach = 0, turned = 0, nods = 0, fresh = true, plain = false;
  const kid: Calf = {
    mesh, brow: brow as unknown as P3, neck: neck as unknown as P3, lies, get awake() { return wakes; },
    hide() { mesh.visible = false; fresh = true; },
    show(q, at, eye, t, dt) {
      const { held } = at, h = Math.min(0.1, dt), to = (a: number, b: number, rate: number): number => fresh ? b : a + (b - a) * (1 - Math.exp(-rate * h)); fear = to(fear, q.mood, 4); const near = at.sees && !held ? 1 : 0; reach = to(reach, near, 2.6);
      // Asleep, until something frightens it; awake at once, and slowly asleep again. From here on it presses itself into the corner. (Whoever takes it out of the basket does it so gently that it sleeps on.)
      const wants = Math.max(smooth(0.05, 0.16, fear), q.peeks ? smooth(-0.25, 0.05, Math.sin(t * 0.16 + 1.2)) : 0); wakes = to(wakes, wants, wants > wakes ? 5 : 0.5); hides = to(hides, held ? 0 : smooth(0.34, 0.58, fear) * (1 - 0.8 * reach), 4); up = to(up, q.warns ? 1 : 0, 9);
      if (q.kicks > leaps) { leaps = q.kicks; side = q.side < 0 ? -1 : 1; } else leaps = to(leaps, q.kicks, 9);
      const rough = held?.struggles ?? 0, shivers = (0.35 * hides + 0.65 * up) * (0.6 + 0.4 * fear), shake = (n: number): number => shivers * Math.sin(t * (47 + 7 * n) + n * 2.1), awake = wakes * (1 - hides), blows = clamp(at.wind / 40, 0, 1);
      // It looks about, now here, now there, and stays there for a while; frightened it does so quickly.
      const pace = 0.42 + 0.9 * smooth(0.12, 0.3, fear), beat = Math.floor(t * pace), way = (n: number): number => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5; return (s - Math.floor(s)) * 2 - 1; }, turn0 = mix(way(beat - 1), way(beat), smooth(0, 0.35, t * pace - beat)), nod0 = mix(way(beat + 40), way(beat + 41), smooth(0.05, 0.4, t * pace - beat));
      const wish = mixed(want, POSES.asleep, POSES.awake, wakes); mixed(wish, wish, POSES.hides, hides); if (leaps > 0.02) mixed(wish, wish, POSES.kicks, smooth(0, 0.5, leaps));
      if (held) { mixed(wish, wish, POSES.hangs, held.hangs); /* (Asleep its head hangs, too.) */ wish[THROAT] += 1.15 * held.hangs * (1 - wakes); wish[FACE] += 0.25 * held.hangs * (1 - wakes); mixed(wish, wish, POSES.across, held.across); }
      wish[THROAT + 1] += 0.55 * turn0 * awake * (1 - reach); wish[THROAT] += 0.14 * nod0 * awake; wish[FACE + 1] += 0.45 * turn0 * awake * (1 - 0.6 * reach); wish[FACE] += 0.16 * nod0 * awake + 0.10 * Math.sin(t * 1.5) * rough; wish[THROAT] += 0.05 * shake(5);
      if (at.sees && reach > 0 && !fresh) {
        // (Its own neck knows where the hand is: turned into the space of its breast.)
        const b = bones.at[2], d = [at.sees[0] - b[9], at.sees[1] - b[10], at.sees[2] - b[11]], x = b[0] * d[0] + b[1] * d[1] + b[2] * d[2], y = b[3] * d[0] + b[4] * d[1] + b[5] * d[2], z = b[6] * d[0] + b[7] * d[1] + b[8] * d[2]; turned = to(turned, clamp(Math.atan2(x, Math.max(0.05, z)), -1.5, 1.5), 5); nods = to(nods, clamp(0.55 - Math.atan2(y - 0.10, Math.hypot(x, z)), -0.4, 1.0), 5);
        wish[THROAT + 1] += 0.75 * turned * reach * wakes; wish[FACE + 1] += 0.35 * turned * reach * wakes; wish[THROAT] = mix(wish[THROAT], nods, 0.8 * reach * wakes);
      }
      // The ears turn, each by itself, to whatever there is to be heard; the wind lays them back and shakes them.
      for (const e of [0, 1]) { const flick = smooth(0.965, 1, Math.sin(t * (1.1 + 0.27 * e) + 2 * e)) * Math.sin(t * 26), hears = way(Math.floor(t * 0.9 + e * 0.5) + 70 * e); wish[EARS + 2 * e] += awake * (0.22 * hears + 0.30 * flick) + blows * (0.75 + 0.16 * Math.sin(t * 21 + 2 * e) + 0.10 * Math.sin(t * 34.7 + e)); wish[EARS + 2 * e + 1] += 0.12 * awake * hears + blows * 0.12 * Math.sin(t * 27.1 + 3 * e); }
      wish[BRUSH] += awake * 0.5 * smooth(0.9, 1, Math.sin(t * 0.9)) * Math.sin(t * 17) + 0.6 * rough * Math.sin(t * 13);
      // It struggles: its back twists, its legs run.
      if (rough > 0) { wish[BACK] += 0.30 * rough * Math.sin(t * 9.1); wish[BACK + 1] += 0.34 * rough * Math.sin(t * 7.3 + 1); for (let l = 0; l < 4; l++) { wish[FEET + 4 * l + 2] += 0.13 * rough * Math.sin(t * 12.5 + l * 1.9); wish[FEET + 4 * l + 1] += 0.06 * rough * Math.max(0, Math.cos(t * 12.5 + l * 1.9)); } }
      const quick = 1 - Math.exp(-(leaps > 0.05 || rough > 0 ? 16 : 6.5) * h); for (let i = 0; i < NUMBERS; i++) now[i] = fresh ? wish[i] : now[i] + (wish[i] - now[i]) * quick;
      const breath = Math.sin(t * (1.7 + 7 * fear)) * (0.006 + 0.004 * fear); 
      // --- Where all of it is ---
      const m = joints.boneMatrices as Float32Array, { basket, size } = at;
      if (basket) { copy(wicker, basket); lift(wicker, leaps * 0.16 * side + 0.012 * shake(1)); walk(wicker, size * 0.012 * shake(2), size * leaps * 0.035, size * 0.010 * shake(3)); tell(m, BASKET, wicker, size, [0, 0, 0]); } else hide(m, BASKET);
      if (at.gone) { for (let j = BASKET + 1; j < STRAP; j++) hide(m, j); hide(m, LID); }
      else {
        if (held) copy(middle, held.middle); else {
          spotOn(wicker, LIES[0] + 0.085 * hides + 0.010 * shake(4), LIES[1] + breath + 0.015 * hides + 0.03 * up + 0.105 * awake + 0.20 * leaps, LIES[2] - 0.02 * hides, size, p); copy(middle, wicker); middle.set(p, 9); back(middle, 0.22 * (1 - wakes) - 0.50 * hides); lift(middle, -0.38 * side * leaps + 0.05 * hides); /* (Awake it sits up, or one would see nothing of it from behind.) */ pitch(middle, -0.34 * awake + 0.40 * leaps); copy(lies, middle);
        }
        bend(bones, middle, held ? held.size : size, now, held ? held.by : null); for (let j = BASKET + 1; j < STRAP; j++) tell(m, j, bones.at[j], bones.size);
        // (Now and then it blinks.)
        if (wakes < 0.35 || Math.sin(t * 0.83) * Math.sin(t * 1.31 + 1) > 0.965) tell(m, LID, bones.at[4], bones.size); else hide(m, LID);
        spotOn(bones.at[4], 0, 0.05, 0.03, bones.size, brow); spotOn(bones.at[NECK], 0, 0.13, 0.03, bones.size, neck);
      }
      for (const k of [0, 1] as const) {
        const a = at.hangs?.[k]; if (!a || !basket) { hide(m, STRAP + k); continue; } spotOn(wicker, 0, HIGH, (k ? -1 : 1) * LONG * 0.8, size, p); const d = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1e-3;
        // (As broad as it is, along the basket; drawn out as far as it hangs down.)
        for (let i = 0; i < 3; i++) { strap[6 + i] = d[i] / l; strap[i] = wicker[6 + i]; } const n = strap[0] * strap[6] + strap[1] * strap[7] + strap[2] * strap[8]; for (let i = 0; i < 3; i++) strap[i] -= n * strap[6 + i]; const w = Math.hypot(strap[0], strap[1], strap[2]) || 1; for (let i = 0; i < 3; i++) strap[i] /= w; strap[3] = strap[7] * strap[2] - strap[8] * strap[1]; strap[4] = strap[8] * strap[0] - strap[6] * strap[2]; strap[5] = strap[6] * strap[1] - strap[7] * strap[0]; strap.set(a, 9);
        tell(m, STRAP + k, strap, 1, [0, 0, 0]); const o = (STRAP + k) * 16; for (let i = 8; i < 11; i++) m[o + i] *= l;
      }
      const c = held && !at.gone ? held.middle : basket ?? middle, away = Math.hypot(c[9] - eye.x, c[10] - eye.y, c[11] - eye.z); plain = away > PLAIN * (plain ? 0.94 : 1.06); mesh.geometry = plain ? far : fine;
      const s = mesh.boundingSphere!; s.center.set(c[9], c[10], c[11]); s.radius = 1.3 * size + (basket && held ? Math.hypot(c[9] - basket[9], c[10] - basket[10], c[11] - basket[11]) : 0) + (at.hangs ? 1.5 : 0); mesh.visible = !!basket || !at.gone; fresh = false;
    },
    dispose() { mesh.removeFromParent(); joints.dispose(); },
  };
  return kid;
}
export { POSES };
