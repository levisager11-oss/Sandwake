// The hearth of an abandoned haven: the same as in the dunes, and cold for a very long time. The pots still stand on the table, under dust; sand has run in through the hole for the smoke; and the frieze, which was painted long before the first fire, will be there when nobody remembers either.
import { hearthRoom, HEARTH } from "../dunes/hearth";
import { clamp, mix, smooth, TAU, WORN, type P3, type Room, type Surface } from "../form";
import { CLAY, IRON, LINEN, of, picture, woven } from "../things";
import { EARTH, GREY, made, SAND, SEES, strewn, tipped, unseen } from "./kit";

const GONE = /^(lamp|loaf|dough|flour|cloth|stew|onions|herbs|sack [12]|stool|jug|bowl|jar 1|lid|pan hook 1|pan 1|pot [03])/;
/** What has run in below the hole for the smoke: where, how far, how steep. */
const HEAP = { x: -1.42, z: 16.2, r: 1.25, k: 0.66 } as const;
export const heaped = (x: number, z: number): number => { const d = Math.sqrt((x - HEAP.x) ** 2 + (z - HEAP.z) ** 2 + 0.03), v = (HEAP.r + 0.10 * Math.sin(x * 5 + z * 3) - d) / 0.14; return HEAP.k * 0.14 * Math.log(1 + Math.exp(Math.min(40, v))) + 0.022 * Math.sin(x * 1.9 + 1) * Math.sin(z * 1.6 + 2) - 0.022 + 0.10 * Math.exp((14 - z) * 2.2) * smooth(0.6, 1.6, Math.abs(x)); };
export function leftHearth(): Room {
  const was = hearthRoom(), { w, z0, z1 } = HEARTH, surfaces: Surface[] = was.surfaces.filter((s) => !GONE.test(s.name)), put = (...s: Surface[]): void => { surfaces.push(...s); };
  // (The pictures of an abandoned haven lie in another order: stuff.ts.)
  for (const [i, s] of surfaces.entries()) if (s.name.endsWith(" frieze")) surfaces[i] = { ...s, stuff: { ...picture(4, 1.2), tint: [0.86, 0.84, 0.80] } }; else if (s.stuff === CLAY) surfaces[i] = { ...s, stuff: EARTH }; else if (/^(wood|coal|table|shelf|pole|beam)/.test(s.name) && s.stuff.skin === 2) surfaces[i] = { ...s, stuff: { ...s.stuff, tint: mixed(s.stuff.tint, GREY.tint, 0.55), shine: 0.04 } };
  put(strewn("sand ", -w + 0.02, w - 0.02, z0 + 0.02, z1 - 0.02, heaped, 24, 24)); surfaces.push({ name: "sand in the smoke hole", stuff: SAND, nu: 10, nv: 2, at: (u, v) => { const a = TAU * u, r = 0.36 * (1 - v), c = Math.cos(0.36 * Math.PI), s = Math.sin(0.36 * Math.PI), n = [-c / w ** 2, s / HEARTH.rise ** 2 * HEARTH.rise], l = Math.hypot(n[0] * w, n[1]), nx = n[0] * w / l, ny = n[1] / l; void ny; const x = -w * c + r * Math.sin(a) * s * 0.98, z = 16.2 + r * Math.cos(a); return [x, HEARTH.wall + HEARTH.rise * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) - 0.012 - 0.05 * (1 - r / 0.36) + nx * 0, z]; } });
  put(...made((m) => {
    // Three bowls stand where three have eaten, each with its spoon; the jug has fallen over.
    const h = 0.76; for (const [k, x, z, t] of [[0, 1.44, 16.05, 0.7], [1, 1.98, 16.45, 2.8], [2, 1.46, 16.95, 1.6]] as const) { m.turned("bowl " + k, EARTH, x, h, z, [[0.045, 0], [0.085, 0.022], [0.112, 0.062]], { round: 18 }); m.turned("bowl in " + k, EARTH, x, h, z, [[0.001, 0.014], [0.070, 0.026], [0.108, 0.062]], { round: 18, inner: true }); m.log("spoon " + k, GREY, [x + 0.02 * Math.sin(t), h + 0.03, z + 0.02 * Math.cos(t)], [x + 0.17 * Math.sin(t), h + 0.078, z + 0.17 * Math.cos(t)], 0.007, 0.005, 6); }
    m.soft("rag on the table", woven([LINEN[0] * 0.5, LINEN[1] * 0.46, LINEN[2] * 0.40], 0.05), 1.98, h, 17.35, 0.12, 0.022, 0.17, 0.5);
    m.turned("jar 1", EARTH, -w + 0.42, 0, 15.75, [[0.13, 0], [0.26, 0.22], [0.335, 0.52]], { round: 26 }); m.turned("jar 1 in", EARTH, -w + 0.42, 0, 15.75, [[0.001, 0.10], [0.24, 0.24], [0.318, 0.52]], { round: 26, inner: true });
  }));
  // (Its upper half is gone: the edge is broken.)
  for (const [i, s] of surfaces.entries()) if (s.name.startsWith("jar 1")) { const { at } = s; surfaces[i] = { ...s, at: (u, v) => { const p = at(u, v), a = Math.atan2(p[0] + w - 0.42, p[2] - 15.75), over = p[1] / 0.52; return [p[0], p[1] + over ** 5 * (0.10 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 5) + 0.04 * Math.sin(a * 11 + 2)), p[2]]; } }; }
  put(...tipped(made((m) => m.turned("jug", of(WORN, [0.10, 0.17, 0.185], 0.3, 0.4), 0, 0, 0, [[0.06, 0], [0.095, 0.08], [0.085, 0.17], [0.045, 0.23], [0.058, 0.28]], { round: 20, soft: true })), [1.62, 0.76 + 0.082, 17.38], 0.4, 1.52, 0.9), ...tipped(made((m) => m.stool("stool", GREY, 0, 0, 0.17, 0.42, 0.4)), [-0.55, 0.15, 17.75], 0.3, 1.68, 0.5));
  put(...tipped(made((m) => { m.turnedAlong("ladle bowl", IRON, [0, 0, 0], [[0.001, 0], [0.032, 0.006], [0.045, 0.030]], [0, 1, 0]); m.log("ladle", IRON, [0.04, 0.03, 0], [0.34, 0.10, 0.02], 0.006, 0.005, 6); }), [0.62, 0.31, z1 - 0.72], 2.4, 0.1, 0));
  const { solid } = was; return {
    ...was, name: "left-hearth", surfaces, lamps: [], openings: [], beyond: unseen([[-0.5, 1.5, 15.2], [0.6, 1.4, 17.6], [-1.7, 1.3, 18.2], [0.4, 2.4, 16.6]]), ...SEES, white: undefined,
    floor: (x, z) => Math.max(0, z > z0 ? heaped(clamp(x, -w, w), Math.min(z, z1)) : 0),
    solid(at, y) { solid(at, y); const dx = at.x + 0.55, dz = at.z - 17.75, d = Math.hypot(dx, dz) || 1e-6; if (d < 0.52) { at.x = -0.55 + dx / d * 0.52; at.z = 17.75 + dz / d * 0.52; } solid(at, y); },
  };
}
const mixed = (a: P3, b: P3, t: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
