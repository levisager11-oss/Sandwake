// The light that falls into the giant and into the ship through their holes, with the dust in it: the few shafts that matter most
// from where one is, in one draw with the places' own shader. They wander with the sun and go out with it.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type IUniform, type ShaderMaterial, type Texture, type Vector3 } from "three";
import type { Hole } from "../../world/giant-form";
import { hull, type Half } from "../../world/giant-ground";
import { rand2 } from "../../world/noise";
import type { Place } from "../../world/places";
import { EYES } from "../../walk/walker";
import type { Inside } from "./index";
import { MOTE, SHAFT } from "./mould";

/** Shafts at once, pieces along each, grains of dust; and from so near they are seen (m). */
const MANY = 14, ALONG = 6, DUST = 126, SEEN = 60;
/** What has to be known of a kind of place for that. */
export interface Lit<P extends Place> {
  is(p: Place): p is P;
  /** The hull that counts where one is (in the place's own space), and how far one is from the torn end of it, if it has one. */
  hull(p: P, z: number): Half;
  outside(h: Half, s: number): number;
  /** Whether somebody stands where the edges of a shadow are seen from near by, though it is not indoors. */
  about?(p: P, x: number, y: number, z: number): boolean;
  /** How much of the light the dust in there shows, if it is less than in a hull. */
  thin?: number;
  /** So far round one's eye the finer shadows go (m), if its rooms are smaller than a hull. */
  round?: number;
  /** Whether light ends at a spot of a hull. */
  ends(p: P, h: Half, s: number, x: number, y: number): boolean;
}
interface Shaft { hole: Hole | null; half: Half | null; is: number; on: number; long: number; at: [number, number, number]; wide: number }

export const createShafts = <P extends Place>(of_: Lit<P>) => (_shared: Record<string, IUniform>, _past: Record<string, IUniform>, eye: Vector3, _skins: Texture, light: ShaderMaterial): Inside => {
  const each = (ALONG + 1) * 2, points = MANY * each + DUST * 4, at = new Float32Array(points * 3), normal = new Int8Array(points * 4), on = new Float32Array(points * 4), how = new Uint8Array(points * 4), index: number[] = [], geometry = new BufferGeometry();
  const shafts: Shaft[] = Array.from({ length: MANY }, () => ({ hole: null, half: null, is: 0, on: 0, long: 0, at: [0, 0, 0], wide: 1 }));
  for (let k = 0; k < MANY; k++) for (let j = 0; j <= ALONG; j++) for (const e of [0, 1]) { const o = k * each + j * 2 + e; on[o * 4] = e * 2 - 1; on[o * 4 + 1] = j / ALONG; how[o * 4] = SHAFT; how[o * 4 + 2] = 255 * rand2(k, 1, 571); if (j < ALONG && !e) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  for (let k = 0; k < DUST; k++) {
    const d = (c: number): number => rand2(k, c, 572), o = MANY * each + k * 4, r = Math.sqrt(d(1)) * 0.8, a = d(2) * 6.283;
    for (let q = 0; q < 4; q++) { on.set([q & 1 ? 1 : -1, q & 2 ? 1 : -1, d(3), 0], (o + q) * 4); normal.set([127 * r * Math.cos(a), 127 * r * Math.sin(a), 0, 0], (o + q) * 4); how[(o + q) * 4] = MOTE; how[(o + q) * 4 + 2] = 255 * d(4); }
    index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  for (const [name, a, n, unit] of [["aAt", at, 3, false], ["aNormal", normal, 4, true], ["aOn", on, 4, false], ["aHow", how, 4, true]] as const) { const b = new BufferAttribute(a, n, unit); b.setUsage(DynamicDrawUsage); geometry.setAttribute(name, b); }
  geometry.setIndex(index);
  const mesh = new Mesh(geometry, light);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.16; // (after everything that stands there)

  let of: P | null = null, wait = 0;
  const sun: [number, number, number] = [0, 1, 0], own = (p: Place, x: number, z: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn); return [(c * x + s * z) * (p.mirror ? -1 : 1), c * z - s * x]; };
  /** A direction in the place's own space as a half has it: along, aside, up. */
  const inHull = (h: Half, d: readonly [number, number, number]): [number, number, number] => [d[0] * h.a[0] + d[1] * h.a[1] + d[2] * h.a[2], d[0] * h.x[0] + d[1] * h.x[1] + d[2] * h.x[2], d[0] * h.y[0] + d[1] * h.y[1] + d[2] * h.y[2]];
  /** How far the light gets through a hole, until it meets the floor or a wall. */
  function reach(p: P, h: Half, hole: Hole, l: readonly [number, number, number]): number {
    for (let t = 0.8; t < 16; t += 0.35) if (of_.ends(p, h, hole.at[0] - l[0] * t, hole.at[1] - l[1] * t, hole.at[2] - l[2] * t)) return t;
    return 16;
  }
  return {
    mesh,
    show(place, _far, zero, caster, _again, lamp, origin, _t, dt) {
      const p = place && of_.is(place) ? place : null;
      if (p !== of) { of = p; for (const s of shafts) { s.hole = null; s.is = 0; } wait = 0; }
      mesh.visible = false;
      if (!p || lamp.y < 0.03) return;
      const [ex, ez] = own(p, eye.x + origin.x - p.x, eye.z + origin.z - p.z), half = of_.hull(p, ez), [es, ea, eu] = hull(half, ex, eye.y, ez);
      if (Math.hypot(of_.outside(half, es), ea, eu) > SEEN) return;
      // Whoever is inside sees the edges of the light on the floor from near by: there the shadows are finer. (In steps, so that not every step on foot asks for new ones.)
      if (caster) {
        const deep = of_.about?.(p, eye.x + origin.x, eye.y - EYES, eye.z + origin.z) ? 1 : p.shelter!(eye.x + origin.x, eye.z + origin.z, eye.y - EYES), x = Math.round((eye.x + origin.x - p.x) / 6) * 6, z = Math.round((eye.z + origin.z - p.z) / 6) * 6, was = caster.look;
        if (deep <= 0) caster.look = null; else if (deep > 0.15 && (!was || Math.hypot(eye.x + origin.x - p.x - was.x, eye.z + origin.z - p.z - was.z) > 6)) caster.look = { x, y: eye.y - zero, z, r: of_.round ?? 19 };
      }
      const [lx, lz] = own(p, lamp.x, lamp.z); sun[0] = lx; sun[1] = lamp.y; sun[2] = lz;
      const l = inHull(half, sun);
      if ((wait -= dt) < 0) {
        // Every half second the holes that matter most are looked for anew; what is no longer among them fades out first.
        wait = 0.5;
        const best = half.holes.filter((h) => h.size < 20).map((hole) => { const falls = -(hole.into[0] * l[0] + hole.into[1] * l[1] + hole.into[2] * l[2]), d = Math.hypot(hole.at[0] - es, hole.at[1] - ea, hole.at[2] - eu); return { hole, worth: falls > 0.12 ? falls * Math.sqrt(hole.size) / (1 + d * d / 260) : 0 }; }).filter((b) => b.worth > 0).sort((a, b) => b.worth - a.worth).slice(0, MANY);
        for (const s of shafts) s.on = s.hole && best.some((b) => b.hole === s.hole) ? 1 : 0;
        for (const { hole } of best) if (!shafts.some((s) => s.hole === hole)) { const s = shafts.find((o) => o.is < 0.01 && !o.on); if (s) { s.hole = hole; s.half = half; s.on = 1; s.is = 0; } }
        for (const s of shafts) if (s.hole && s.on) s.long = reach(p, half, s.hole, l);
      }
      const c = Math.cos(p.turn), n = Math.sin(p.turn), side = p.mirror ? -1 : 1;
      shafts.forEach((s, k) => {
        s.is += (s.on - s.is) * (1 - Math.exp(-2.2 * dt));
        const { hole, half: h } = s;
        if (!hole || !h) return;
        const d = hole.at[0] - h.s0, X = h.o[0] + h.a[0] * d + h.x[0] * hole.at[1] + h.y[0] * hole.at[2], Y = h.o[1] + h.a[1] * d + h.x[1] * hole.at[1] + h.y[1] * hole.at[2] - zero, Z = h.o[2] + h.a[2] * d + h.x[2] * hole.at[1] + h.y[2] * hole.at[2], x = c * X * side - n * Z, z = n * X * side + c * Z;
        const falls = Math.max(0.2, -(hole.into[0] * l[0] + hole.into[1] * l[1] + hole.into[2] * l[2])), wide = Math.min(hole.a, hole.b) * (0.75 + 0.25 * falls), strong = 255 * (of_.thin ?? 1) * s.is * Math.min(1, falls * 1.6) * (hole.size < 0.4 ? 0.6 : 1);
        const set = (o: number): void => { at[o * 3] = x; at[o * 3 + 1] = Y; at[o * 3 + 2] = z; on[o * 4 + 3] = s.long; how[o * 4 + 1] = strong; };
        for (let q = 0; q < each; q++) { const o = k * each + q; set(o); on[o * 4 + 2] = wide; }
        for (let q = k; q < DUST; q += MANY) for (let v = 0; v < 4; v++) { const o = MANY * each + q * 4 + v; set(o); how[o * 4 + 3] = 127 * wide; }
      });
      for (const name of ["aAt", "aOn", "aHow"]) geometry.getAttribute(name).needsUpdate = true;
      mesh.position.set(p.x - origin.x, zero, p.z - origin.z); mesh.visible = true;
    },
    dispose() { geometry.dispose(); },
  };
};
