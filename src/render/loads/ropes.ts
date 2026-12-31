// The long ropes on which the great load hangs. Each holds at both shoulders of its aircraft and runs down to the ring of the load as one: straight and humming
// when it is pulled, blown out in a long bow when it is slack, in loops on the ground before all are up. One that tears whips back. All in one draw, with the
// shader and the paint of the aircraft, as the ropes with which one ties it down (render/moorings.ts).
import { Box3, SkinnedMesh, Sphere, Vector3, type DataTexture } from "three";
import { CELLS } from "../craft/cells";
import { aim, frame, type Frame } from "../craft/frame";
import { metalMaterial } from "../craft/metal";
import { Joints } from "../craft/model";
import { within } from "../craft/shadow";
import { FULL, Solid } from "../craft/solid";
import type { Load, Rope } from "../../run/load";
import { noise, rand2 } from "../../world/noise";

const MOST = 4;
/** Joints along a rope, and along each of the two legs in which it ends; how thick it is (m), and from how far on it is drawn a little stouter, so that it does not flicker and one sees it on a phone, too (m for every metre away: some pixel and a half). */
const LINKS = 18, LEG = 3, THICK = 0.03, STOUT = 0.0028;
/** It shines a little by itself: by day nobody sees that, by night it is as if the moon ran along it. */
const GLEAM = 0.75, SHINES = 0.7;
const EACH = LINKS + 2 * LEG;
/** So far below the shoulders the two legs meet (m). */
const DOWN = 4.6;
/** The air blows a slack rope out, gravity draws it down (1/m, m/s²); how fast it calms (1/s), and how often it is drawn together in a picture. */
const BLOWS = 0.011, FALLS = 11, CALMS = 2.4, DRAWN = 14;
/** An end that has torn is let go of at the aircraft after a while (s), and seen no more after longer. */
const LETS = 3.2, GONE = 7;

/** Where the two rings at the shoulders of an aircraft are, in the world. */
export interface Hook { readonly id: string; ax: number; ay: number; az: number; bx: number; by: number; bz: number }
interface Line {
  /** Where its points are and how they move beside the frame that both ends carry along. */
  at: Float64Array; v: Float64Array; /** Its ends in the last picture. */ ends: Float64Array;
  there: boolean; /** Between this point and the next one it has torn; -1: whole. */ torn: number; gone: number; way: Vector3; taut: number;
}
export interface Ropes {
  readonly mesh: SkinnedMesh | null;
  /** `dress`: the paint of an aircraft. `ring`: where they meet, in the world. */
  show(l: Load, hooks: readonly Hook[], ring: { x: number; y: number; z: number }, dress: readonly DataTexture[], eye: { x: number; y: number; z: number }, origin: { x: number; z: number }, wind: { x: number; z: number }, ground: (x: number, z: number) => number, t: number, dt: number): void;
  readonly triangles: number;
  clear(): void; dispose(): void;
}

function build(): Solid {
  const s = new Solid(FULL), cell = { ...CELLS.canvas, metres: 1.1 }; s.glow = SHINES;
  const cord = (base: number, joints: number, thick: number, sides: number): void => {
    s.cell = cell; s.home(); s.bend = (x) => { const j = Math.min(joints - 2, Math.max(0, Math.floor(x + 1e-6))); return { bone: base + j, next: Math.min(1, Math.max(0, x - j)) }; };
    const rings = (joints - 1) * 2;
    s.sheet(sides, rings, (i, k, out) => { const x = k / rings * (joints - 1), a = i / sides * 2 * Math.PI, q = thick * (1 + 0.12 * Math.cos(3 * a + x * 9)); out[0] = x; out[1] = Math.cos(a) * q; out[2] = Math.sin(a) * q; }, s.spread(sides, rings, 1, 0.12), false, (i, k) => 0.66 + 0.34 * Math.max(0, Math.cos(3 * (i / sides * 2 * Math.PI) + k * 2.1)));
    s.bend = null;
  };
  for (let r = 0; r < MOST; r++) { cord(r * EACH, LINKS, THICK, 6); for (let e = 0; e < 2; e++) cord(r * EACH + LINKS + e * LEG, LEG, THICK * 0.72, 4);
    // At its end, over the ring, hangs a small lamp: by night one sees by that where the load is.
    s.cell = CELLS.horn; s.glow = 1; s.bone = r * EACH + LINKS - 2; s.home().turned([{ x: LINKS - 1.62, r: 0.025 }, { x: LINKS - 1.46, r: 0.08 }, { x: LINKS - 1.3, r: 0.025 }], 4, false); s.glow = SHINES; }
  return s;
}

export function createRopes(): Ropes {
  const joints = new Joints(MOST * EACH), solid = build(), body = solid.geometry(), seen = within(), f = frame(), lines: Line[] = Array.from({ length: MOST }, () => ({ at: new Float64Array(LINKS * 3), v: new Float64Array(LINKS * 3), ends: new Float64Array(6), there: false, torn: -1, gone: 0, way: new Vector3(0, -1, 0), taut: 0 }));
  let mesh: SkinnedMesh | null = null, worn: DataTexture | null = null;
  const put = (j: number, g: Frame | null): void => { const m = joints.boneMatrices as Float32Array, a = j * 16; if (!g) { m.fill(0, a, a + 15); m[a + 15] = 1; return; } for (let k = 0; k < 4; k++) { m[a + k * 4] = g[k * 3]; m[a + k * 4 + 1] = g[k * 3 + 1]; m[a + k * 4 + 2] = g[k * 3 + 2]; m[a + k * 4 + 3] = k === 3 ? 1 : 0; } };
  /** Each joint stands where its metre of the straight cord has to go. `thin`: for each its share of the thickness. */
  function lay(base: number, n: number, at: Float64Array, ox: number, oz: number, eye: { x: number; y: number; z: number }, thin: (i: number) => number): void {
    for (let i = 0; i < n; i++) {
      const p = i * 3, q = Math.min(n - 1, i + 1) * 3, b = Math.max(0, i - 1) * 3, end = i === n - 1, x = at[p] - ox, y = at[p + 1], z = at[p + 2] - oz;
      const d = aim(f, x, y, z, end ? 2 * x - at[b] + ox : at[q] - ox, end ? 2 * y - at[b + 1] : at[q + 1], end ? 2 * z - at[b + 2] + oz : at[q + 2] - oz, 0.013, 1, 0.021);
      const wide = thin(i) * Math.max(1, Math.hypot(at[p] - eye.x, y - eye.y, at[p + 2] - eye.z) * STOUT / THICK);
      for (let k = 0; k < 3; k++) { f[k] *= d; f[9 + k] -= f[k] * i; f[3 + k] *= wide; f[6 + k] *= wide; }
      put(base + i, f);
    }
  }
  const legs = new Float64Array(LEG * 3), to = new Vector3();

  /** Towards the straight line between its ends, by the share `k`: with the little it sags, and a hum. */
  function straighten(l: Line, n: number, a: Vector3, b: { x: number; y: number; z: number }, t: number, k: number): void {
    const { at } = l; if (k >= 1) { at[0] = a.x; at[1] = a.y; at[2] = a.z; const e = (LINKS - 1) * 3; at[e] = b.x; at[e + 1] = b.y; at[e + 2] = b.z; }
    for (let i = 1; i < LINKS - 1; i++) { const u = i / (LINKS - 1), p = i * 3, sag = 4 * u * (1 - u), hum = 0.02 * k * Math.sin(t * 61 + n * 2) * sag; at[p] += (a.x + (b.x - a.x) * u + hum - at[p]) * k; at[p + 1] += (a.y + (b.y - a.y) * u - 0.16 * sag - at[p + 1]) * k; at[p + 2] += (a.z + (b.z - a.z) * u + hum - at[p + 2]) * k; }
  }
  /** One rope on by a picture. `long`: how long it is, `a`: the knot below the aircraft, `b`: the ring. */
  function move(l: Line, n: number, rope: Rope, long: number, a: Vector3, b: { x: number; y: number; z: number }, wind: { x: number; z: number }, ground: (x: number, z: number) => number, low: boolean, let_go: boolean, t: number, dt: number): void {
    const { at, v, ends } = l, N = LINKS, far = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), whole = Math.max(long * 0.9 + rope.out - DOWN - 0.6, 4), free = rope.holds ? -1 : l.torn;
    if (!l.there) {
      // It has just been laid out: straight, or in loops over the ground.
      const loose = low ? 1.3 : 0.2; for (let i = 0; i < N; i++) { const u = i / (N - 1), w = loose * Math.sin(u * Math.PI) * Math.sin(u * 15 + n * 2), dx = b.x - a.x, dz = b.z - a.z, q = Math.hypot(dx, dz) || 1; at[i * 3] = a.x + dx * u - dz / q * w; at[i * 3 + 1] = a.y + (b.y - a.y) * u; at[i * 3 + 2] = a.z + dz * u + dx / q * w; }
      v.fill(0); l.there = true; ends.set([a.x, a.y, a.z, b.x, b.y, b.z]);
    }
    const ax = a.x - ends[0], ay = a.y - ends[1], az = a.z - ends[2], bx = b.x - ends[3], by = b.y - ends[4], bz = b.z - ends[5]; ends.set([a.x, a.y, a.z, b.x, b.y, b.z]);
    if (dt <= 0) return;
    // (Pulled straight there is nothing to work out.)
    if (rope.holds && l.taut > 0.99 && far > whole * 0.999) { straighten(l, n, a, b, t, 1); v.fill(0); return; }
    const calm = Math.exp(-CALMS * dt), seg = whole / (N - 1);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), p = i * 3, w = free < 0 ? u : i <= free ? 0 : 1;
      // Both ends carry it along; what the air does to it goes by how fast that is.
      const mx = ax + (bx - ax) * w, my = ay + (by - ay) * w, mz = az + (bz - az) * w, vx = mx / dt + v[p] - wind.x, vy = my / dt + v[p + 1], vz = mz / dt + v[p + 2] - wind.z, s = Math.min(90, Math.hypot(vx, vy, vz)) * BLOWS;
      const flap = free < 0 ? 0 : 16 * Math.min(1, s * 3); // (an end that flies free cracks like a whip)
      v[p] = (v[p] + (-vx * s + flap * noise(t * 3.1 - u * 5, n * 7.3, 741)) * dt) * calm; v[p + 1] = (v[p + 1] + (-vy * s - FALLS + flap * noise(t * 2.7 - u * 5, n * 7.3 + 30, 742)) * dt) * calm; v[p + 2] = (v[p + 2] + (-vz * s + flap * noise(t * 2.9 - u * 5, n * 7.3 + 60, 743)) * dt) * calm;
      at[p] += mx + v[p] * dt; at[p + 1] += my + v[p + 1] * dt; at[p + 2] += mz + v[p + 2] * dt;
    }
    const was = kept; was.set(at); const last = (N - 1) * 3;
    for (let k = 0; k < DRAWN; k++) {
      if (!let_go) { at[0] = a.x; at[1] = a.y; at[2] = a.z; } if (rope.holds || free >= 0) { at[last] = b.x; at[last + 1] = b.y; at[last + 2] = b.z; }
      for (let j = 0; j < N - 1; j++) {
        const i = k & 1 ? N - 2 - j : j; if (i === free) continue;
        const p = i * 3, q = p + 3, dx = at[q] - at[p], dy = at[q + 1] - at[p + 1], dz = at[q + 2] - at[p + 2], d = Math.hypot(dx, dy, dz); if (d <= seg || d < 1e-6) continue;
        const h = (d - seg) / d, pin = i === 0 && !let_go, pin1 = i === N - 2, g = pin ? 0 : pin1 ? 1 : 0.5, e = pin ? 1 : pin1 ? 0 : 0.5;
        at[p] += dx * h * g; at[p + 1] += dy * h * g; at[p + 2] += dz * h * g; at[q] -= dx * h * e; at[q + 1] -= dy * h * e; at[q + 2] -= dz * h * e;
      }
    }
    // Pulled straight it is straight, whatever the points have made of it, and hums a little.
    l.taut += ((free < 0 && rope.holds ? Math.min(1, Math.max(0, (far / whole - 0.965) / 0.035)) : 0) - l.taut) * (1 - Math.exp(-14 * dt)); if (l.taut > 0.995) l.taut = 1;
    if (l.taut > 0.001) straighten(l, n, a, b, t, l.taut);
    for (let i = 0; i < N; i++) {
      const p = i * 3; let rests = false;
      if (low) { const g = ground(at[p], at[p + 2]) + THICK; if (at[p + 1] < g) { at[p + 1] = g; rests = true; } }
      for (let q = 0; q < 3; q++) { v[p + q] += (at[p + q] - was[p + q]) / dt; if (rests) v[p + q] *= 0.5; }
      const s = Math.hypot(v[p], v[p + 1], v[p + 2]); if (s > 45) for (let q = 0; q < 3; q++) v[p + q] *= 45 / s;
    }
  }
  const kept = new Float64Array(LINKS * 3), knot = new Vector3();
  return {
    get mesh() { return mesh; }, triangles: solid.triangles,
    show(load, hooks, ring, dress, eye, origin, wind, ground, t, dt) {
      if (!mesh || worn !== dress[0]) {
        const paint = { map: dress[0], form: dress[1] };
        if (mesh) { (mesh.material as { dispose(): void }).dispose(); mesh.material = metalMaterial(paint, seen); }
        else { mesh = new SkinnedMesh(body, metalMaterial(paint, seen)); mesh.bindMode = "detached"; mesh.skeleton = joints; mesh.boundingBox = new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1)); mesh.boundingSphere = new Sphere(new Vector3(), 2); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; }
        const { material: m } = mesh as unknown as { material: ReturnType<typeof metalMaterial> }; m.emissive.setRGB(1, 0.93, 0.8); m.emissiveIntensity = GLEAM;
        worn = dress[0];
      }
      load.ropes.forEach((rope, n) => {
        const l = lines[n], base = n * EACH, h = hooks.find((q) => q.id === rope.id);
        if (!rope.holds && (l.gone += dt) > GONE || !h && !l.there || n >= MOST) { for (let j = 0; j < EACH; j++) put(base + j, null); l.there = false; return; }
        if (rope.holds) { l.gone = 0; l.torn = -1; }
        else if (l.torn < 0) {
          // It has torn, a little below the aircraft: both ends fly apart. (Set down where it belongs it is simply let go of.)
          l.torn = load.fate === "there" ? 0 : 2 + Math.floor(4 * rand2(n, Math.round(load.t), 744));
          if (l.taut > 0.3 && load.fate !== "there") for (let i = 1; i < LINKS - 1; i++) { const up = i <= l.torn, p = i * 3, q = (up ? 0 : LINKS - 1) * 3, d = Math.hypot(l.at[q] - l.at[p], l.at[q + 1] - l.at[p + 1], l.at[q + 2] - l.at[p + 2]) || 1, u = up ? i / l.torn : (LINKS - 1 - i) / (LINKS - 2 - l.torn); for (let k = 0; k < 3; k++) l.v[p + k] += (l.at[q + k] - l.at[p + k]) / d * 26 * u; }
        }
        const go = !rope.holds && (l.gone > LETS || l.torn === 0 || !h), mid = h ? to.set((h.ax + h.bx) / 2, (h.ay + h.by) / 2, (h.az + h.bz) / 2) : to.set(l.at[0], l.at[1], l.at[2]);
        // The legs meet where the rope pulls to; slowly, so that a knot does not dance.
        const p = l.there ? 6 : (LINKS - 1) * 3; if (l.there) knot.set(l.at[p], l.at[p + 1], l.at[p + 2]); else knot.set(ring.x, ring.y, ring.z);
        knot.sub(mid); if (rope.holds && l.taut > 0.5) knot.set(ring.x - mid.x, ring.y - mid.y, ring.z - mid.z); const far = knot.length(); if (far > 0.5) l.way.lerp(knot.divideScalar(far), l.there ? 1 - Math.exp(-7 * dt) : 1).normalize();
        const down = h ? Math.min(DOWN, 0.55 * Math.hypot(ring.x - mid.x, ring.y - mid.y, ring.z - mid.z)) : 0; knot.copy(mid).addScaledVector(l.way, down);
        const under = ground(mid.x, mid.z), low = Math.min(mid.y, ring.y) - Math.max(under, ground(ring.x, ring.z)) < 12 + rope.out * 0.4 || !rope.holds; if (low && h) knot.y = Math.max(knot.y, ground(knot.x, knot.z) + 0.03);
        move(l, n, rope, load.long, knot, ring, wind, ground, low, go, t, dt);
        lay(base, LINKS, l.at, origin.x, origin.z, eye, (i) => l.torn < 0 || rope.holds ? 1 : i === l.torn || i === l.torn + 1 ? 0 : 1);
        for (let e = 0; e < 2; e++) {
          if (!h || go) { for (let j = 0; j < LEG; j++) put(base + LINKS + e * LEG + j, null); continue; }
          const x = e ? h.bx : h.ax, y = e ? h.by : h.ay, z = e ? h.bz : h.az, slack = 0.10 * (1 - l.taut); for (let j = 0; j < LEG; j++) { const u = j / (LEG - 1); legs[j * 3] = x + (l.at[0] - x) * u; legs[j * 3 + 1] = y + (l.at[1] - y) * u - slack * 4 * u * (1 - u); legs[j * 3 + 2] = z + (l.at[2] - z) * u; }
          lay(base + LINKS + e * LEG, LEG, legs, origin.x, origin.z, eye, () => 1);
        }
      });
      for (let n = load.ropes.length; n < MOST; n++) for (let j = 0; j < EACH; j++) put(n * EACH + j, null);
      joints.boneTexture!.needsUpdate = true;
    },
    clear() { for (const l of lines) { l.there = false; l.torn = -1; l.gone = 0; l.taut = 0; } },
    dispose() { body.dispose(); if (mesh) (mesh.material as { dispose(): void }).dispose(); joints.dispose(); },
  };
}
