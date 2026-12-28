// The nets that hang in the houses in the sea: where each hangs and how it falls. Too fine for the mesh of a room; whoever draws them (render/inside/works/coast.ts) draws their cords.
import { mix, type P3 } from "../form";
import { HALL, inBay, shell } from "./hall";

export interface Net { /** A place on it, u to the right and v down, 0 to 1; how wide and how long it is (m), so many pieces. */ at(u: number, v: number): P3; wide: number; long: number; nu: number; nv: number; /** Where its light is taken from. */ lit: P3; dye: P3 }
const A = inBay(3), C = inBay(13), M = inBay(5), swag = (B: ReturnType<typeof inBay>, x0: number, x1: number, top: number, long: number, sag: number, belly: number, dice: number) => (u: number, v: number): P3 => { const x = mix(x0, x1, u), folds = 0.045 * Math.sin(u * 19 + dice + v * 2.0) * (0.35 + v), y = top - sag * 4 * u * (1 - u) - long * v * (1 - 0.13 * Math.cos(u * 6.3 + dice)), q = shell(Math.max(0.1, y)) - 0.13 - belly * Math.sin(Math.PI * Math.min(1, v * 0.9)) * (0.6 + 0.4 * Math.sin(u * 5 + dice)) + folds; return B(x, y, q); };
/** The bundle of glass balls that hangs in its net from a block, over everybody's heads: where, and how large. */
export const BUNDLE = { at: [-3.55, 4.05, 2.55] as P3, r: 0.44, top: 5.6 } as const;
export const NETS: readonly Net[] = [
  { at: swag(A, -1.42, 1.42, 4.28, 1.95, 0.42, 0.20, 0.4), wide: 3.1, long: 2.0, nu: 22, nv: 12, lit: A(0, 3.2, 7.2), dye: [0.20, 0.135, 0.085] },
  { at: swag(C, -1.42, 1.36, 4.28, 1.70, 0.55, 0.26, 2.1), wide: 3.1, long: 1.8, nu: 22, nv: 12, lit: C(0, 3.2, 7.2), dye: [0.115, 0.145, 0.135] },
  // Over a pole to be mended: it falls down to the floor before whoever sits there, and lies there in heaps.
  { at: (u, v) => { const x = mix(-1.25, 0.75, u), fall = Math.min(1, v / 0.72), lies = Math.max(0, v - 0.72) / 0.28, w = 0.05 * Math.sin(u * 17) + 0.035 * Math.sin(u * 31 + v * 6); return M(x + 0.12 * Math.sin(v * 5) * lies, mix(2.12 - 0.10 * Math.sin(u * 3.14), 0.03 + 0.07 * Math.abs(Math.sin(u * 13 + lies * 7)), fall ** 1.05), 7.62 - 0.10 * fall + w * (0.3 + fall) - 0.62 * lies); }, wide: 2.2, long: 2.9, nu: 24, nv: 18, lit: M(0, 1.2, 7.0), dye: [0.235, 0.165, 0.10] },
  { at: (u, v) => { const a = u * Math.PI * 2, { at: c, r, top } = BUNDLE, q = v < 0.35 ? mix(0.03, r * 0.80, Math.sin(v / 0.35 * 1.4)) : r * 1.04 * Math.sin(Math.PI * (0.27 + 0.73 * (v - 0.35) / 0.65)) ** 0.8, y = v < 0.35 ? mix(top - 0.55, c[1] + r * 0.66, v / 0.35) : c[1] + r * Math.cos(Math.PI * (0.27 + 0.73 * (v - 0.35) / 0.65)); return [c[0] + Math.sin(a) * q * (1 + 0.05 * Math.sin(a * 5)), y, c[2] + Math.cos(a) * q]; }, wide: 2.7, long: 2.3, nu: 26, nv: 18, lit: [-3.3, 4.2, 2.2], dye: [0.165, 0.115, 0.075] },
]; void HALL;
