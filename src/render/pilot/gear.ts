// What the pilot carries: pouches on the belt, a map case on its strap, and in the hand the flare.
import { bell, BELLY, CHEST, clamp, ease, FLARE, mix, PELVIS } from "./form";
import { hang, onTrunk } from "./coat";
import { BRASS, FLAME, LEATHER, STICK, type Cut, type Point } from "./cut";

const PI = Math.PI, TAU = 2 * PI;
/** A thing with round edges, sewn from leather, with a flap: `w` wide, `h` high, `d` deep. It hangs at the angle `a` with its back to the coat. */
export function pouch(cut: Cut, a: number, y: number, w: number, h: number, d: number, off: number, big = false): void {
  const at = [0, 0, 0], out = [0, 0, 0]; onTrunk(Math.max(1.0, y), a, off, at); onTrunk(Math.max(1.0, y), a, off + 1, out);
  const l = Math.hypot(out[0] - at[0], out[2] - at[2]), nx = (out[0] - at[0]) / l, nz = (out[2] - at[2]) / l, lay = (x: number, up: number, deep: number, p: Point): void => { p.x = at[0] - nz * x + nx * deep; p.y = y + up; p.z = at[2] + nx * x + nz * deep; p.a = PELVIS; };
  const q = (t: number, n: number): number => Math.sign(t) * Math.abs(t) ** n;
  cut.net([[10, 4], big ? [6, 2] : [5, 2]], LEATHER, (u, v, p) => {
    const b = u * TAU, t = v * 2 - 1, lid = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 7)), x = q(Math.cos(b), 0.35) * w / 2 * lid, deep = d / 2 + q(Math.sin(b), 0.35) * d / 2 * (Math.sin(b) > 0 ? 1 + 0.12 * bell(t) * bell(Math.cos(b)) : 1) * lid;
    lay(x, t * h / 2, deep, p); p.u = u * (w + d) * 2; p.v = v * h; p.shade = mix(0.6, 1, v) * (Math.sin(b) < -0.3 ? 0.4 : 1); p.wear = 0.7 * ease(0.4, 0.75, Math.abs(Math.cos(b))) * ease(0.4, 0.75, Math.abs(Math.sin(b))) + 0.4 * ease(0.8, 1, Math.abs(t)); p.dust = 0.25 + 0.3 * ease(0.6, 1, v);
  }, { closed: true });
  // The flap, over the top and halfway down in front.
  cut.net([[4, 5]], LEATHER, (u, v, p) => {
    const x = (u - 0.5) * (w + 0.006), t = v * 1.0, long = h * 0.62 * (1 - 0.30 * Math.abs(u * 2 - 1) ** 3), over = d + 0.003, s = t * (over + long), rim = u === 0 || u === 1 || v === 1;
    const round = 0.010, up = s < over ? h / 2 + 0.0035 - round * ease(over - 0.02, over, s) * 0.6 : h / 2 - (s - over) - round * 0.6, deep = s < over ? s : over + 0.12 * d / 2 * bell(x / w * 1.6) * bell((up) / h * 1.4) + 0.001;
    lay(x, up, deep - (rim ? 0.0025 : 0), p); p.u = u * w + 0.3; p.v = s; p.wear = rim ? 0.95 : 0.35 * bell((s - over) / 0.02); p.shade = rim ? 0.75 : 1; p.dust = 0.4 * ease(over, 0, s);
  });
  cut.net([[6, 2]], BRASS, (u, v, p) => { const b = u * TAU, r = [0.0065, 0.005, 0][Math.round(v * 2)]; lay(Math.cos(b) * r, -h * 0.04 + Math.sin(b) * r, d + 0.004 + 0.06 * d + 0.004 * v, p); p.wear = 0.7; }, { closed: true, flip: true, steps: true });
}

export function layGear(cut: Cut): void {
  pouch(cut, 0.95, 1.035, 0.078, 0.098, 0.036, 0.010); pouch(cut, 1.52, 1.030, 0.074, 0.094, 0.040, 0.010);
  if (!cut.form) pouch(cut, -1.18, 1.040, 0.066, 0.078, 0.032, 0.010);
  // The map case hangs low on the left behind the hip.
  pouch(cut, -2.25, 0.965, 0.195, 0.150, 0.040, 0.016, true);
  // Its strap runs over the right shoulder.
  for (const front of [true, false]) cut.net([[2, 9], [1, 4]], LEATHER, (u, v, p) => {
    const w = (u - 0.5) * 0.034, a = front ? mix(0.95, -1.32, v ** 1.05) : mix(PI - 0.85, 2 * PI - 2.1, v), y = front ? mix(1.462, 1.075, v ** 0.92) : mix(1.470, 1.075, v ** 1.05), slope = front ? 0.72 : 0.80;
    onTrunk(y + (front ? -1 : 1) * w * slope, a + w * 4.0, (u === 0.5 || cut.form ? 0.0165 : 0.0125) + 0.015 * bell((v - 0.20) / 0.32) * (front ? 1 : 0), p); hang(p); if (p.x < 0 && p.b !== BELLY && p.b !== PELVIS) { p.a = CHEST; p.w = 0; }
    p.u = v * 0.55; p.v = w; p.wear = u === 0.5 ? 0.1 : 0.85; p.shade = 0.95; p.dust = 0.12;
  }, { steps: true });
  // The flare: a paper tube with a grip of wood, and what burns at its head. It is laid round its own zero, where the fist closes round it.
  cut.net([[6, 9], [4, 3]], STICK, (u, v, p) => {
    const k = cut.form ? Math.round(v * 3) * 3 : Math.round(v * 9), a = u * TAU, [y, r, wear] = [[-0.085, 0.001, 0.5], [-0.085, 0.0145, 0.8], [-0.079, 0.0155, 0.3], [0.05, 0.0140, 0], [0.058, 0.0180, 0.9], [0.066, 0.0180, 0.5], [0.068, 0.0165, 0], [0.205, 0.0165, 0], [0.214, 0.0150, 1], [0.214, 0.001, 1]][k];
    p.x = Math.cos(a) * r; p.y = y; p.z = Math.sin(a) * r; p.a = FLARE; p.u = a * 0.017; p.v = y; p.wear = wear; p.shade = 1;
  }, { closed: true, flip: true, steps: true });
  cut.net([[6, 3], [4, 2], [3, 1]], FLAME, (u, v, p) => { const a = u * TAU, r = 0.019 * Math.sin(PI * clamp(v * 0.94 + 0.03, 0, 1)) ** 0.8 * (1 - 0.35 * v); p.x = Math.cos(a) * r; p.y = 0.206 + 0.075 * v; p.z = Math.sin(a) * r; p.a = FLARE; p.u = u; p.v = v; }, { closed: true, flip: true });
}
