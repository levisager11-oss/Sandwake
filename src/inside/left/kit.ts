// What the rooms of an abandoned haven are made of: what is left of those in the dunes, sand over it, and things that have been moved from where they stood.
import { clamp, mix, onFloor, TAU, type P3, type Room, type Stuff, type Surface } from "../form";
import { maker, type Make } from "../things";

/** Sand that has blown in, and bronze gone green. (`size` is what the shader knows them by: left.glsl.ts.) */
export const SAND: Stuff = { skin: 1, size: 7.77, tint: [0.655, 0.535, 0.405], shine: 0.02, rough: 1 }, BRONZE: Stuff = { skin: 1, size: 6.66, tint: [0.165, 0.235, 0.185], shine: 0.42, rough: 0.7 };
/** Wood that nobody has oiled for a long time; brass that nobody has rubbed. */
export const GREY: Stuff = { skin: 2, size: 1.6, tint: [0.150, 0.124, 0.100], shine: 0.05, rough: 1.5 }, DULL: Stuff = { skin: 1, size: 0.4, tint: [0.27, 0.200, 0.110], shine: 0.85, rough: 0.4 }, EARTH: Stuff = { skin: 13, size: 0, tint: [0.345, 0.270, 0.215], shine: 0.06, rough: 0.5 };
export const made = (f: (m: Make) => void): Surface[] => { const s: Surface[] = []; f(maker(s, [])); return s; };
/** The same pieces somewhere else: their own three directions become these (a right-handed set), and what was their middle lies at `o`. */
export const moved = (pieces: readonly Surface[], o: P3, x: P3, y: P3, z: P3, as = ""): Surface[] => pieces.map((s) => ({ ...s, name: as + s.name, lay: s.lay ?? undefined, at: (u, v) => { const p = s.at(u, v); return [0, 1, 2].map((k) => o[k] + p[0] * x[k] + p[1] * y[k] + p[2] * z[k]) as unknown as P3; } }));
/** Its grain runs up and down, not round it: for posts. */
export const upright = (pieces: readonly Surface[]): Surface[] => pieces.map((s) => s.lay && s.stuff.skin === 2 ? { ...s, lay: (p: P3, u: number, v: number): [number, number] => { const [a, b] = s.lay!(p, u, v); return [b, a]; } } : s);
/** Turned (about the upright), then tipped over towards that side. */
export function tipped(pieces: readonly Surface[], o: P3, turn: number, tip: number, to: number, as = ""): Surface[] {
  const c = Math.cos(tip), s = Math.sin(tip), ax: P3 = [Math.cos(to), 0, -Math.sin(to)], rot = (p: P3): P3 => { const d = p[0] * ax[0] + p[2] * ax[2], q: P3 = [ax[1] * p[2] - ax[2] * p[1], ax[2] * p[0] - ax[0] * p[2], ax[0] * p[1] - ax[1] * p[0]]; return [p[0] * c + q[0] * s + ax[0] * d * (1 - c), p[1] * c + q[1] * s, p[2] * c + q[2] * s + ax[2] * d * (1 - c)]; };
  return moved(pieces, o, rot([Math.cos(turn), 0, -Math.sin(turn)]), rot([0, 1, 0]), rot([Math.sin(turn), 0, Math.cos(turn)]), as);
}
/** Sand on a floor between two sides, as `h` tells how high; `nu`, `nv` pieces. */
export const strewn = (name: string, x0: number, x1: number, z0: number, z1: number, h: (x: number, z: number) => number, nu: number, nv: number): Surface => ({ name, stuff: SAND, nu, nv, at: (u, v) => { const x = mix(x0, x1, u), z = mix(z1, z0, v); return [x, h(x, z), z]; }, lay: onFloor });
/** The rest of a cloth: its upper edge from `a` to `b`, torn off below; `long`: how much of it is left, across it. */
export const rag = (name: string, stuff: Stuff, a: P3, b: P3, long: (u: number) => number, nu = 14, nv = 5, hangs = 5): Surface => {
  const w = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / w, dz = (b[2] - a[2]) / w; return { name, stuff, nu, nv, hangs, at: (u, v) => { const q = (0.035 * Math.sin(u * 19 + 1) + 0.02 * Math.sin(u * 43)) * (1.3 - 0.6 * v), l = long(u) * (1 - v); return [mix(a[0], b[0], u) - dz * q, mix(a[1], b[1], u) - l - 0.03 * Math.sin(u * TAU * 2.5) ** 2 * v, mix(a[2], b[2], u) + dx * q]; }, lay: (_, u, v) => [u * w, long(clamp(u, 0, 1)) * (v - 1)] };
};
export { onFloor };
/** A lamp like the one in the guest's hand (render/inside/lantern.ts), put out and put down: tank, glass gone, four posts, a cap, a handle. */
export const oldLamp = (stuff: Stuff, round = 14): Surface[] => made((m) => {
  m.turned("old lamp", stuff, 0, 0, 0, [[0.030, 0], [0.056, 0.012], [0.050, 0.028], [0.069, 0.074], [0.058, 0.106], [0.054, 0.119]], { round, fine: round > 16 ? 2 : 1 }); m.add("old lamp top", stuff, round, 1, (u, v) => { const a = TAU * u, q = 0.055 * (1 - v); return [Math.sin(a) * q, 0.119 + 0.006 * v, Math.cos(a) * q]; }); for (let k = 0; k < 4; k++) { const a = 0.55 + TAU * k / 4, x = Math.sin(a) * 0.050, z = Math.cos(a) * 0.050; m.log("old lamp post " + k, stuff, [x, 0.116, z], [x, 0.228, z], 0.0032, 0.0032, 4); }
  m.turned("old lamp cap", stuff, 0, 0, 0, [[0.045, 0.224], [0.057, 0.229], [0.045, 0.248], [0.018, 0.270], [0.024, 0.284], [0.001, 0.299]], { round, fine: 1 }); m.add("old lamp handle", stuff, 10, 4, (u, v) => { const a = mix(-0.6, Math.PI + 0.6, u) - Math.PI / 2, b = TAU * v, q = 0.052 + 0.0045 * Math.cos(b); return [-0.054 - Math.cos(a) * q * 0.8, 0.105 + Math.sin(a) * q * 1.25, 0.0045 * Math.sin(b)]; });
});
/** For the light that one's own lamp gets back from the walls: it is worked out for lamps at these places, which nobody ever sees; and behind the door it is dark. (left.glsl.ts turns it up only where the guest is.) */
export const unseen = (at: readonly P3[], bright = 1): NonNullable<Room["beyond"]> => [{ sheet: [[-1.1, -0.1, 12.95], [1.1, -0.1, 12.95], [-1.1, 2.6, 12.95], [1.1, 2.6, 12.95]], glow: { at: [0, 1.3, 13.3], size: 0.3, light: [0.5 * bright, 0.5 * bright, 0.5 * bright] } }, ...at.map((p) => ({ sheet: [[0, -20, 0], [0.01, -20, 0], [0, -20, 0.01], [0.01, -20, 0.01]] as const, glow: { at: p, size: 0.3, light: [bright, bright, bright] as P3 } }))];
/** How bright one sees in all rooms here, by day and at night, and what one's own lamp has to be multiplied with so that it looks the same in both. */
export const SEES = { eyes: [9, 26] as const, burn: [1 / 9, 1 / 26] as const } as const;
