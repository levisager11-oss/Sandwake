// When the light reaches each place of a bridge or a pillar. Sun and moon always go the same way round the sky; so for every place it is enough to know
// between which moments of the day it is lit, and as they go on its shadows glide along by themselves, at any hour and as sharp as they are at noon.
import { Vector3 } from "three";
import type { Lie } from "../../world/bridge-lie";
import { late, rest } from "../../world/steps";
import { paleAt, sunAt } from "../light";
import { FLOOR } from "../../world/lands";

/** A way round the sky: at the angle a it stands at `mid` + cos(a) `up` + sin(a) `along`. */
interface Way { mid: Vector3; up: Vector3; along: Vector3 }
const way = (at: (hour: number, out: Vector3) => Vector3, noon: number): Way => { const p = at(noon, new Vector3()), q = at(noon + 12, new Vector3()), r = at(noon + 6, new Vector3()), mid = p.clone().add(q).multiplyScalar(0.5); return { mid, up: p.sub(mid), along: r.sub(mid) }; };
export const SUN = way(sunAt, 12), MOON = way(paleAt, 23.2);
/** Angles between which each of them is looked at: from rise to set, and as long as the moon lights the night. */
export const HALF = { sun: 1.62, moon: 1.95 } as const;
/** Where on its way a light stands, 0 to 1 between those angles. */
export function along(w: Way, dir: Vector3, half: number): number {
  const x = dir.x - w.mid.x, y = dir.y - w.mid.y, z = dir.z - w.mid.z, a = Math.atan2((x * w.along.x + y * w.along.y + z * w.along.z), (x * w.up.x + y * w.up.y + z * w.up.z));
  return a / half * 0.5 + 0.5;
}

/** What the light of each point is told in, eight bytes: sun from, to, from, to; moon from, to; between when the sun lights the ground below; and how open it lies to the sky. (The last two halves of a byte would not do.) */
export interface Lit { sun: Uint8Array; more: Uint8Array; sky: Uint8Array }

/** Directions from which the sky is looked at: eight all round at three heights, each for as much of it as the others. (What is left of it means the same as on the ground, see `sky` in ground.ts: or the rock would stand out from the wall.) */
const SKY = Array.from({ length: 24 }, (_, i) => { const a = (i % 8 + (i >> 3) / 3) * Math.PI / 4, up = ((i >> 3) + 0.5) / 3, flat = Math.sqrt(1 - up * up); return [Math.cos(a) * flat, up, Math.sin(a) * flat] as const; });
const CELL_U = 14, CELL_V = 11, SUNS = 25, MOONS = 15;

/** In small steps. at: points (u, y, v), way: how each faces; beads: u, y, v, r. (tx, tz): along the gorge in the world, (ax, az): across it. */
export function* light(at: Float32Array, normal: Float32Array, points: number, lie: Lie, beads: Float32Array, s: { ax: number; az: number }, box: { u0: number; u1: number; v0: number; v1: number }): Generator<undefined, Lit> {
  const own = (d: Vector3): readonly [number, number, number] => [-d.x * s.az + d.z * s.ax, d.y, d.x * s.ax + d.z * s.az];
  // Up to which height the gorge lies in the shade, for a direction of light: a net of places, looked up between them.
  const nu = Math.ceil((box.u1 - box.u0) / CELL_U) + 2, nv = Math.ceil((box.v1 - box.v0) / CELL_V) + 2, map = function* (d: readonly [number, number, number]): Generator<undefined, Float32Array> {
    const out = new Float32Array(nu * nv), flat = Math.hypot(d[0], d[2]) || 1e-3, du = d[0] / flat, dv = d[2] / flat, slope = Math.max(0, d[1] / flat);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (i === 0 && late()) yield* rest();
      const u = box.u0 + i * CELL_U, v = box.v0 + j * CELL_V; let top = FLOOR;
      for (let t = 12; t < 800 && top < lie.top - slope * t + 1; t = t * 1.16 + 3) top = Math.max(top, lie.ground(u + du * t, v + dv * t) - slope * t);
      out[j * nu + i] = top;
    }
    return out;
  };
  const maps = function* (w: Way, half: number, n: number): Generator<undefined, Float32Array[]> { const all: Float32Array[] = []; for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 2 - 1) * half; all.push(yield* map(own(new Vector3().copy(w.mid).addScaledVector(w.up, Math.cos(a)).addScaledVector(w.along, Math.sin(a))))); } return all; };
  const suns = yield* maps(SUN, HALF.sun, SUNS), moons = yield* maps(MOON, HALF.moon, MOONS), skies: Float32Array[] = []; for (const [x, y, z] of SKY) skies.push(yield* map([x, y, z]));
  let o = 0, fu = 0, fv = 0;
  const seek = (u: number, v: number): void => { const a = Math.max(0, Math.min(nu - 1.001, (u - box.u0) / CELL_U)), b = Math.max(0, Math.min(nv - 1.001, (v - box.v0) / CELL_V)), i = Math.floor(a), j = Math.floor(b); o = j * nu + i; fu = a - i; fv = b - j; };
  const read = (m: Float32Array): number => { const p = m[o] + (m[o + 1] - m[o]) * fu, q = m[o + nu] + (m[o + nu + 1] - m[o + nu]) * fu; return p + (q - p) * fv; };

  const shut: number[] = []; // from, to, from, to: when no light comes
  const close = (from: number, to: number): void => { let n = shut.length; while (n > 0 && shut[n - 2] > from) n -= 2; shut.splice(n, 0, from, to); };
  /** Between which angles a height over the shade is less than 0. */
  const under = (all: readonly Float32Array[], y: number, half: number): void => {
    let was = 0, from = NaN; const n = all.length - 1;
    for (let i = 0; i <= n; i++) {
      const now = y - read(all[i]), a = (i / n * 2 - 1) * half, step = 2 * half / n;
      if (i === 0) { if (now < 0) from = a; } else if (now < 0 && was >= 0) from = a - step * now / (now - was); else if (now >= 0 && was < 0) { close(from, a - step * now / (now - was)); from = NaN; }
      was = now;
    }
    if (from === from) close(from, half);
  };
  const ways = [SUN, MOON].map((w) => ({ mid: own(w.mid), up: own(w.up), along: own(w.along) })), dot = (a: readonly number[], x: number, y: number, z: number): number => a[0] * x + a[1] * y + a[2] * z;
  /** Between which angles a direction lies nearer to c than the cosine `least` (both not of length one). Gives false if it never does. */
  const within = (w: typeof ways[0], x: number, y: number, z: number, least: number, half: number): void => {
    const p = dot(w.up, x, y, z), q = dot(w.along, x, y, z), r = Math.hypot(p, q), k = (least - dot(w.mid, x, y, z)) / (r || 1e-9); if (k >= 1) return;
    if (k <= -1) { close(-half, half); return; }
    const mid = Math.atan2(q, p), wide = Math.acos(k);
    for (const turn of [-1, 0, 1]) { const a = mid + turn * 2 * Math.PI - wide, b = a + 2 * wide; if (b > -half && a < half) close(Math.max(a, -half), Math.min(b, half)); }
  };
  const open: number[] = [];
  /** What is left between all of these: the two longest pieces, in turn. */
  const left = (half: number): void => { open.length = 0; let end = -half; for (let i = 0; i < shut.length; i += 2) { if (shut[i] > end + 0.01) open.push(end, shut[i]); end = Math.max(end, shut[i + 1]); } if (end < half - 0.01) open.push(end, half); };
  const byte = (a: number, half: number): number => Math.round((a / half * 0.5 + 0.5) * 255), out: Lit = { sun: new Uint8Array(points * 4), more: new Uint8Array(points * 4), sky: new Uint8Array(points) }, ahead = new Float64Array(beads.length / 4 * 5);
  for (let i = 0; i < points; i++) {
    if (late()) yield* rest();
    const nu_ = normal[i * 3], ny = normal[i * 3 + 1], nv_ = normal[i * 3 + 2]; let u = at[i * 3] + nu_ * 1.3, y = at[i * 3 + 1] + ny * 1.3, v = at[i * 3 + 2] + nv_ * 1.3;
    // (What lies just under the face of the wall is lit as that face is.)
    const deep = lie.wall(u, y, v); if (deep < 2.5) v -= Math.sign(v) * Math.min(14, 2.5 - deep);
    seek(u, v);
    // (A ball that lies behind the place, seen the way that faces, never stands before a light.)
    let M = 0; for (let b = 0; b < beads.length; b += 4) { const x = beads[b] - u, h = beads[b + 1] - y, z = beads[b + 2] - v, r = beads[b + 3], d = x * x + h * h + z * z - r * r; if (d <= 4 || x * nu_ + h * ny + z * nv_ < -r) continue; const l = Math.sqrt(d); ahead[M] = x; ahead[M + 1] = h; ahead[M + 2] = z; ahead[M + 3] = l; ahead[M + 4] = d; M += 5; }
    for (const [n, half, all] of [[0, HALF.sun, suns], [1, HALF.moon, moons]] as const) {
      shut.length = 0; under(all, y, half);
      // Turned away from the light.
      within(ways[n], -nu_, -ny, -nv_, 0.03, half);
      for (let b = 0; b < M; b += 5) within(ways[n], ahead[b], ahead[b + 1], ahead[b + 2], ahead[b + 3], half);
      left(half);
      let one = -1, two = -1, long = 0;
      for (let k = 0; k < open.length; k += 2) if (open[k + 1] - open[k] > long) { long = open[k + 1] - open[k]; one = k; }
      long = 0.03; for (let k = 0; k < open.length; k += 2) if (k !== one && open[k + 1] - open[k] > long) { long = open[k + 1] - open[k]; two = k; }
      const a = one < 0 ? 0 : open[one], b = one < 0 ? 0 : open[one + 1];
      if (n) { out.more[i * 4] = byte(a, half); out.more[i * 4 + 1] = byte(b, half); }
      else { const c = two < 0 ? b : open[two], e = two < 0 ? b : open[two + 1], first = c >= a; out.sun[i * 4] = byte(first ? a : c, half); out.sun[i * 4 + 1] = byte(first ? b : e, half); out.sun[i * 4 + 2] = byte(first ? c : a, half); out.sun[i * 4 + 3] = byte(first ? e : b, half); }
    }
    shut.length = 0; under(suns, lie.ground(u, v) + 2, HALF.sun); left(HALF.sun);
    { let long = 0, one = -1; for (let k = 0; k < open.length; k += 2) if (open[k + 1] - open[k] > long) { long = open[k + 1] - open[k]; one = k; } out.more[i * 4 + 2] = byte(one < 0 ? 0 : open[one], HALF.sun); out.more[i * 4 + 3] = byte(one < 0 ? 0 : open[one + 1], HALF.sun); }
    let sum = 0;
    for (let k = 0; k < SKY.length; k++) {
      const [x, h, z] = SKY[k], off = x * nu_ + h * ny + z * nv_; if (off < -0.12) continue;
      let free = Math.min(1, 0.5 + off * 4) * Math.min(1, Math.max(0, (y - read(skies[k])) / 24 + 0.5));
      for (let b = 0; b < M && free > 0; b += 5) { const c = ahead[b] * x + ahead[b + 1] * h + ahead[b + 2] * z; if (c > 0 && c * c > ahead[b + 4]) free = 0; }
      sum += free;
    }
    out.sky[i] = Math.round(255 * sum / SKY.length);
  }
  return out;
}
