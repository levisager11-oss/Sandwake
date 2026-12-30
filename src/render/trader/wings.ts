// The great wings of the trader's ship: a spar as thick as somebody is wide, a second one behind it, ten long ribs swept back, and cloth sewn together from old sails between them; ropes over short masts keep the spar straight. One wing is made and drawn four times;
// how it lies follows from its stroke (world/trader-form.ts), point by point on the graphics card.
import { BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from "three";
import { before, behind, WING } from "../../world/trader-form";
import { ROPE, IRON, TAU, WOOD } from "../havens/kit";
import { SAIL } from "./look.glsl";

/** Ribs, and how far back the inner ones sweep on their way (share of the wing's length). */
const RIBS = 11, SWEEP = 0.115;
/** Where a place on the cloth is: `w` along the ribs' feet (0 to 1), `u` from the front edge back. */
function onCloth(w: number, u: number): [s: number, a: number] {
  const s = Math.min(1, w + SWEEP * u * u * (1 - w) * 1.6 * Math.min(1, w * 6 + 0.25)), q = w * RIBS, notch = Math.sin(Math.PI * (q - Math.floor(q))) ** 2 * (0.05 + 0.13 * w), front = before(s) - 0.12; return [s, front + (behind(s) * (1 - notch) - front) * u];
}

export function* wing(level: number): Generator<void, InstancedBufferGeometry> {
  const at: number[] = [], off: number[] = [], normal: number[] = [], on: number[] = [], how: number[] = [], index: number[] = [];
  const point = (s: number, a: number, belly: number, o: readonly [number, number, number], n: readonly [number, number, number], p: readonly [number, number, number, number], stuff: number, dice: number, open: number, dye = 0): number => { at.push(s, a, belly); off.push(...o); normal.push(...n); on.push(...p); how.push(stuff, dice, open, dye); return at.length / 3 - 1; };
  // The cloth: closer together towards the hem, and points on every rib.
  const each = level > 1 ? 4 : level > 0 ? 3 : 2, nu = RIBS * each, nv = level > 0 ? 11 : 7, first = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const w = i / nu, u = j / nv, [s, a] = onCloth(w, u), q = w * RIBS, free = Math.sin(Math.PI * (q - Math.floor(q + 1e-9))), [, hem] = onCloth(w, 1), [, front] = onCloth(w, 0);
    point(s, a, free * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.07)) * (1 - 0.55 * w), [0, 0, 0], [0, 1, 0.14 * (1 - 2 * u)], [s * WING.long, front - a + 0.4 * w * 9, Math.min(q - Math.floor(q), Math.ceil(q) - q) * 2, a - hem], SAIL, 0.37, 1);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = first + j * (nu + 1) + i; index.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
  yield;
  /** A round timber through places on the wing, `up` over its cloth (m). */
  const tube = (path: readonly (readonly [s: number, a: number, up: number, r: number])[], sides: number, stuff: number, dice: number, lashed = 0, open = 0.85): void => {
    let long = 0; const n = path.length, base = at.length / 3;
    for (let i = 0; i < n; i++) {
      const [s, a, up, r] = path[i], p = path[Math.max(0, i - 1)], q = path[Math.min(n - 1, i + 1)], dx = (q[0] - p[0]) * WING.long, dy = q[2] - p[2], dz = q[1] - p[1], l = Math.hypot(dx, dy, dz) || 1, t = [dx / l, dy / l, dz / l]; if (i) long += Math.hypot((s - path[i - 1][0]) * WING.long, a - path[i - 1][1]);
      // Two ways across it: one as nearly upwards as can be.
      const k = t[1], b = [-t[0] * k, 1 - t[1] * k, -t[2] * k], m = Math.hypot(b[0], b[1], b[2]) || 1; b[0] /= m; b[1] /= m; b[2] /= m; const c = [t[1] * b[2] - t[2] * b[1], t[2] * b[0] - t[0] * b[2], t[0] * b[1] - t[1] * b[0]];
      for (let e = 0; e <= sides; e++) { const g = e / sides * TAU, x = Math.cos(g), y = Math.sin(g), d: [number, number, number] = [b[0] * x + c[0] * y, b[1] * x + c[1] * y, b[2] * x + c[2] * y]; point(s, a, 0, [d[0] * r, up + d[1] * r, d[2] * r], d, [long, g * r, lashed, r], stuff, dice, open); }
      if (i) for (let e = 0; e < sides; e++) { const o = base + i * (sides + 1) + e; index.push(o - sides - 1, o - sides, o + 1, o - sides - 1, o + 1, o); }
    }
  };
  const line = (n: number, f: (t: number) => readonly [number, number, number, number]): (readonly [number, number, number, number])[] => Array.from({ length: n + 1 }, (_, i) => f(i / n)), fine = level > 0;
  // Two spars, of three timbers each, lashed where they overlap.
  tube(line(fine ? 22 : 14, (t) => [t * 0.995, before(t) - 0.32, 0.05, 0.10 + 0.42 * (1 - t) ** 0.9]), fine ? 8 : 6, WOOD, 0.2, 1); tube(line(fine ? 16 : 10, (t) => [t * 0.80, before(t * 0.80) - 0.4 - (4.6 - 3.4 * t), -0.16, 0.06 + 0.24 * (1 - t)]), fine ? 6 : 5, WOOD, 0.6, 1); yield;
  // Ribs under the cloth, and a thin lath over each of them that holds it.
  for (let i = 0; i <= RIBS; i++) { const w = i / RIBS, thick = 0.15 - 0.07 * w; if (i < RIBS) tube(line(fine ? 9 : 6, (t) => { const [s, a] = onCloth(w, t * 1.015); return [s, a, -0.10 - thick * (1 - t), thick * (1 - 0.72 * t)]; }), fine ? 5 : 4, WOOD, 0.1 + 0.071 * i, 1, 0.6); if (fine) tube(line(7, (t) => { const [s, a] = onCloth(w, 0.02 + t * 0.95); return [s, a, 0.035, 0.032]; }), 3, WOOD, 0.4 + 0.05 * i, 0, 1); }
  yield;
  // Short masts on the spar, above and below, and over them the ropes that take the strain.
  for (const e of [1, -1]) { const h = e > 0 ? 2.5 : 3.1; for (const [s, k] of [[0.20, 1], [0.46, 0.62]] as const) tube([[s, before(s) - 0.35, 0, 0.13], [s, before(s) - 0.35, e * h * k, 0.075]], 5, WOOD, 0.5); const rope = (a: readonly [number, number], b: readonly [number, number], c = 0.045): void => { for (const d of [-0.25, 0.25]) tube(line(1, (t) => { const s = a[0] + (b[0] - a[0]) * t; return [s, before(s) - 0.35 + d, a[1] + (b[1] - a[1]) * t, c]; }), 3, ROPE, 0.3); }; rope([0.015, 0.2 * e], [0.20, e * h]); rope([0.20, e * h], [0.46, e * h * 0.62]); rope([0.46, e * h * 0.62], [0.80, 0.1 * e], 0.036); rope([0.20, e * h], [0.46, 0.15 * e], 0.030); rope([0.20, 0.2 * e], [0.46, e * h * 0.62], 0.030);
    // And back to the second spar, across the cloth.
    for (const [s, k] of [[0.20, 1], [0.46, 0.62]] as const) for (const d of [-0.07, 0.07]) tube(line(1, (t) => [s + d * t, before(s) - 0.35 - 6.2 * k ** 0.4 * t, e * h * k * (1 - t), 0.028]), 3, ROPE, 0.3); }
  // Rings of iron where the spar sits in the shoulder.
  for (const s of [0.004, 0.028]) tube([[s - 0.004, before(s) - 0.32, 0.05, 0.60], [s + 0.004, before(s) - 0.32, 0.05, 0.60]], fine ? 10 : 7, IRON, 0.5);
  yield;
  const base = new BufferGeometry(), g = new InstancedBufferGeometry(); for (const [name, list, n] of [["aAt", at, 3], ["aOff", off, 3], ["aNormal", normal, 3], ["aOn", on, 4], ["aHow", how, 4]] as const) base.setAttribute(name, new Float32BufferAttribute(list, n)); base.setIndex(index);
  g.index = base.index; for (const name of Object.keys(base.attributes)) g.setAttribute(name, base.getAttribute(name));
  g.setAttribute("aWing", new InstancedBufferAttribute(new Float32Array([-1, -WING.z, 0, 0.13, 1, -WING.z, 0, 0.44, -1, WING.z, 1, 0.71, 1, WING.z, 1, 0.92]), 4)); g.instanceCount = 4;
  return g;
}
