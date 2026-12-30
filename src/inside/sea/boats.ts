// The boats of the last sea: long, light, and with a stem and a stern that rise like the necks of birds; the same as on the walls of the havens that have been left. Described once: whoever lays them on the beach and whoever rows one gets the same surfaces.
import { clamp, mix, smooth, TAU, type P3, type Stuff } from "../form";
import type { Bar, Kit } from "../iron/kit";
import { noise } from "../../world/noise";

export interface Hull { /** How long, how wide and how deep it is (m), and how far its ends rise over its middle. */ long: number; wide: number; deep: number; rises: number; seed: number; /** So many planks to a side; so many are gone, from above. */ planks: number; lost?: number; /** Its thwarts: where along it, 0 (stern) to 1. */ thwarts: readonly number[]; paint?: P3 }
export const STRAKES: Stuff = { skin: 12, size: 0, tint: [0.265, 0.190, 0.128], shine: 0.10, rough: 0.8 }, INSIDE: Stuff = { ...STRAKES, tint: [0.225, 0.160, 0.106], shine: 0.05 }, OAK: Stuff = { skin: 2, size: 1.5, tint: [0.250, 0.178, 0.118], shine: 0.14, rough: 0.7 };
/** The one that still floats. Its middle lies at the origin, z = 0; its stem points to -z, as whoever rows looks. */
export const MINE: Hull = { long: 5.6, wide: 1.52, deep: 0.62, rises: 0.72, seed: 5, planks: 6, thwarts: [0.40, 0.66], paint: [0.050, 0.155, 0.330] };

/** Half its width and the height of its edge at a place along it (`t`: 0 stern, 1 stem). */
export const beamOf = (h: Hull, t: number): number => h.wide / 2 * Math.max(0, Math.sin(Math.PI * clamp(t, 0, 1))) ** 0.62 * (1 + 0.10 * (0.5 - t));
export const edgeOf = (h: Hull, t: number): number => { const k = Math.abs(t * 2 - 1); return h.deep * (1 + 0.10 * k) + h.rises * k ** 3.4 * (t > 0.5 ? 1.12 : 0.94); };
const keelOf = (h: Hull, t: number): number => { const k = Math.abs(t * 2 - 1); return h.rises * 0.62 * k ** 5.5; };
/** A place on its skin: `s` 0 at the keel, 1 at the edge; `out` how far outside of it (m). x is to the right of whoever looks at the stem. */
export function skinAt(h: Hull, t: number, s: number, side: number, out: number): P3 {
  const b = beamOf(h, t), k = keelOf(h, t), e = edgeOf(h, t), bilge = 1 - (1 - s) ** 2.35, lap = 0.011 * (1 - (s * h.planks) % 1), x = b * bilge + out + (s < 0.995 ? lap : 0), y = mix(k, e, mix(s ** 1.75, s, smooth(0.72, 1, Math.abs(t * 2 - 1)))), sag = 0.012 * noise(t * 5 + h.seed, s * 3, 901);
  return [side * (x + sag), y - 0.4 * out * (1 - s), h.long * (0.5 - t)];
}
/** (Towards its ends the pieces grow shorter: there it is bent most.) */
const smoother = (t: number): number => mix(t, 0.5 - 0.5 * Math.cos(Math.PI * t), 0.75);
/** Lays a boat out. `put` brings a place of its own space into the room. */
export function boat(k: Kit, name: string, h: Hull, put: (p: P3) => P3): void {
  const nu = 20, { planks, seed } = h, top = (t: number): number => { if (!h.lost) return 1; const q = noise(t * 3.1 + seed * 3, 2, 902); return 1 - h.lost / planks * smooth(-0.25, 0.55, q); };
  for (const side of [1, -1]) for (const [what, out] of [["out", 0.016], ["in", -0.016]] as const) {
    // (Seen from the starboard side the stem lies to the right; from inside it is the other way round.)
    const rightward = (side > 0) === (what === "out"), rows: P3[][] = []; for (let j = 0; j <= planks; j++) for (const f of j === planks || what === "in" ? [0] : [0, 0.94]) { const s = (j + f) / planks; rows.push(Array.from({ length: nu + 1 }, (_, i) => { const t0 = i / nu, t = rightward ? t0 : 1 - t0; return put(skinAt(h, 0.0016 + 0.9968 * smoother(t), Math.min(s, top(t)), side, out)); })); }
    const s0 = k.net(`${name} ${what} ${side}`, what === "out" ? STRAKES : INSIDE, rows, (_, u, v) => [u * h.long * 1.08 + seed, v * 1.35 + 0.24 * (seed % 5)], { spread: [h.long * 1.08, 1.3] }); if (what === "out" && h.paint) s0.stuff = { ...STRAKES, tint: [mix(0.265, h.paint[0], 0.86), mix(0.19, h.paint[1], 0.86), mix(0.128, h.paint[2], 0.86)] };
  }
  const bars: Bar[] = [], ribs: Bar[] = [], along = (s: number, side: number, out: number, up: number, a = 0.0, b = 1.0, n = 16): P3[] => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n), p = skinAt(h, clamp(t, 0.012, 0.988), s, side, out); return put([p[0], p[1] + up, p[2]]); });
  if (!h.lost) for (const side of [1, -1]) { bars.push({ at: along(1, side, 0.012, 0.005), r: 0.028, flat: 0.022 }, { at: along(1, side, -0.032, -0.012, 0.05, 0.95), r: 0.016, flat: 0.03 }); }
  // Stem and stern: one long bent timber from end to end, that grows into a neck at each of them.
  const neck = (e: number): P3[] => { const t = e > 0 ? 1 : 0, y = edgeOf(h, t), z = h.long / 2 * -e; return [[0, 0.62 * h.rises * 0.6, z + e * 0.42], [0, mix(keelOf(h, t), y, 0.45), z + e * 0.10], [0, y + 0.02, z - e * 0.03], [0, y + 0.17 * h.rises + 0.05, z - e * 0.10], [0, y + 0.40 * h.rises + 0.08, z - e * 0.07], [0, y + 0.52 * h.rises + 0.10, z + e * 0.06]].map((p) => put(p as unknown as P3)); };
  bars.push({ at: neck(1), r: [0.030, 0.034, 0.036, 0.033, 0.028, 0.018], flat: 0.055 }, { at: neck(-1), r: [0.030, 0.034, 0.036, 0.033, 0.028, 0.018], flat: 0.050 }, { at: Array.from({ length: 13 }, (_, i) => { const t = mix(0.04, 0.96, i / 12); return put([0, keelOf(h, t) - 0.018, h.long * (0.5 - t)]); }), r: 0.032, flat: 0.036 });
  // Ribs, and what one sits on.
  const many = Math.round(h.long / 0.62); for (let i = 1; i < many; i++) { const t = i / many; if (h.lost && noise(i * 1.7, seed, 903) > 0.35) continue; const reach = h.lost ? 1 : 0.97, arc: P3[] = []; for (let j = -4; j <= 4; j++) { const s = Math.abs(j) / 4 * reach, p = skinAt(h, t, s, j < 0 ? -1 : 1, -0.034); arc.push(put([p[0], p[1] + 0.012, p[2]])); } ribs.push({ at: arc, r: 0.019, flat: 0.024 }); }
  for (const t of h.thwarts) { const b = beamOf(h, t) - 0.03, y = edgeOf(h, t) - 0.17, z = h.long * (0.5 - t); bars.push({ at: [-b, -b * 0.5, 0, b * 0.5, b].map((x) => put([x, y, z])), r: 0.115, flat: 0.019, sawn: true }); }
  k.bars(name + " timbers", OAK, bars, 8, { spread: [0.7, 7] }); k.bars(name + " ribs", OAK, ribs, 4, { spread: [0.4, 6] });
  if (!h.lost) { const b = beamOf(h, 0.5) * 0.50, y = 0.10; k.add(name + " boards", { ...INSIDE, rough: 0.6 }, 4, 8, (u, v) => { const t = mix(0.16, 0.84, v), w = Math.min(b, beamOf(h, t) * 0.62); return put([mix(-w, w, u), y + keelOf(h, t), h.long * (0.5 - t)]); }, (_, u, v) => [v * h.long * 0.7, u * 0.7]); }
}
/** An oar: a round loom, a long narrow blade. `at` 0 its grip, 1 the tip of its blade; lying along +x from the origin, where it rests on the edge. */
export const OAR = { in_: 0.62, out: 2.15, blade: 0.70 } as const;
export function oar(k: Kit, name: string, put: (p: P3) => P3): void {
  const { in_, out, blade } = OAR, up = put([0, 1, 0]), o = put([0, 0, 0]); k.bars(name, { ...OAK, tint: [0.330, 0.245, 0.165] }, [{ at: [-in_, -in_ + 0.12, -in_ + 0.13, 0, out - blade, out - blade + 0.05].map((x) => put([x, 0, 0])), r: [0.016, 0.017, 0.024, 0.026, 0.020, 0.018] }], 8, { spread: [0.4, 3] });
  k.bars(name + " blade", { ...OAK, tint: [0.045, 0.150, 0.330], shine: 0.22 }, [{ at: [out - blade, out - blade * 0.72, out - blade * 0.3, out - 0.05, out].map((x) => put([x, 0, 0])), r: [0.020, 0.058, 0.072, 0.066, 0.040], flat: 0.009, up: [up[0] - o[0], up[1] - o[1], up[2] - o[2]] }], 8, { spread: [0.4, 0.9] }); void TAU;
}
