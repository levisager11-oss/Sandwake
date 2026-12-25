// Takes points out of a skin where it is as good as flat, edge by edge, those that change it least first. Each point that goes is told where
// it went: so the fine skin can glide into the coarse one from far away, and when one takes the place of the other nothing changes in the picture.
// (After the method of Garland and Heckbert, in the quick way of going round all faces again and again with a limit that rises.)
import { late, rest } from "../../world/steps";
import type { Skin } from "./cut";

/** How much a point counts: those deep in the wall hardly. */
export type Weight = (x: number, y: number, z: number) => number;

/** In small steps. Gives the same skin with at most so many faces, and for each point of the old one which of the new it has become. */
export function* thin(s: Skin, most: number, weight: Weight): Generator<undefined, { skin: Skin; became: Int32Array }> {
  const N = s.points, at = new Float64Array(N * 3), Q = new Float64Array(N * 10), faces = s.faces.slice(0, s.corners), F = s.corners / 3, dead = new Uint8Array(F), dirty = new Uint8Array(F), cost = new Float64Array(F * 4), way = new Float64Array(F * 3), into = new Int32Array(N), border = new Uint8Array(N);
  for (let i = 0; i < N * 3; i++) at[i] = s.at[i];
  for (let i = 0; i < N; i++) into[i] = i;
  yield* rest();
  // Which faces meet in a point: lists that are chained together, one link for each corner.
  let first = new Int32Array(N), count = new Int32Array(N), links = new Int32Array(F * 9), used = 0;
  const chain = (): void => {
    count.fill(0); for (let f = 0; f < F; f++) if (!dead[f]) for (let c = 0; c < 3; c++) count[faces[f * 3 + c]]++;
    used = 0; for (let i = 0; i < N; i++) { first[i] = used; used += count[i]; count[i] = 0; }
    for (let f = 0; f < F; f++) if (!dead[f]) for (let c = 0; c < 3; c++) { const p = faces[f * 3 + c]; links[first[p] + count[p]++] = f; }
  };
  chain(); yield;
  const normal = (f: number): void => {
    const a = faces[f * 3] * 3, b = faces[f * 3 + 1] * 3, c = faces[f * 3 + 2] * 3, ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2], vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1; way[f * 3] = x / l; way[f * 3 + 1] = y / l; way[f * 3 + 2] = z / l;
  };
  for (let f = 0; f < F; f++) {
    if (f % 256 === 0 && late()) yield* rest();
    normal(f);
    const a = way[f * 3], b = way[f * 3 + 1], c = way[f * 3 + 2], p = faces[f * 3] * 3, d = -(a * at[p] + b * at[p + 1] + c * at[p + 2]), w = weight(at[p], at[p + 1], at[p + 2]);
    for (let k = 0; k < 3; k++) { const q = faces[f * 3 + k] * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; }
  }
  // Points on an open edge.
  { const seen: number[] = [], times: number[] = []; for (let i = 0; i < N; i++) { if (i % 256 === 0 && late()) yield* rest(); seen.length = times.length = 0; for (let k = 0; k < count[i]; k++) for (let c = 0; c < 3; c++) { const p = faces[links[first[i] + k] * 3 + c], n = seen.indexOf(p); if (n < 0) { seen.push(p); times.push(1); } else times[n]++; } for (let n = 0; n < seen.length; n++) if (times[n] === 1) border[seen[n]] = 1; } }

  const best = [0, 0, 0], q = new Float64Array(10);
  const off = (x: number, y: number, z: number): number => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  /** What it costs to make one of two points, and where that would lie. */
  const joined = (i: number, j: number): number => {
    for (let k = 0; k < 10; k++) q[k] = Q[i * 10 + k] + Q[j * 10 + k];
    const [a, b, c, d, e, f, g, h, m] = q, det = a * (e * h - f * f) - b * (b * h - f * c) + c * (b * f - e * c), I = i * 3, J = j * 3, mx = (at[I] + at[J]) / 2, my = (at[I + 1] + at[J + 1]) / 2, mz = (at[I + 2] + at[J + 2]) / 2, long = (at[I] - at[J]) ** 2 + (at[I + 1] - at[J + 1]) ** 2 + (at[I + 2] - at[J + 2]) ** 2;
    if (Math.abs(det) > 1e-3 && !(border[i] && border[j])) {
      const x = -(d * (e * h - f * f) - b * (g * h - f * m) + c * (g * f - e * m)) / det, y = -(a * (g * h - f * m) - d * (b * h - f * c) + c * (b * m - g * c)) / det, z = -(a * (e * m - g * f) - b * (b * m - g * c) + d * (b * f - e * c)) / det;
      // (Never far away from the two.)
      if ((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 < long) { best[0] = x; best[1] = y; best[2] = z; return Math.max(0, off(x, y, z)) + 1e-5 * long; }
    }
    const e0 = off(at[I], at[I + 1], at[I + 2]), e1 = off(at[J], at[J + 1], at[J + 2]), e2 = off(mx, my, mz), least = Math.min(e0, e1, e2);
    if (least === e2) { best[0] = mx; best[1] = my; best[2] = mz; } else { const o = least === e0 ? I : J; best[0] = at[o]; best[1] = at[o + 1]; best[2] = at[o + 2]; }
    return Math.max(0, least) + 1e-5 * long;
  };
  const price = (f: number): void => { let least = Infinity; for (let c = 0; c < 3; c++) least = Math.min(least, cost[f * 4 + c] = joined(faces[f * 3 + c], faces[f * 3 + (c + 1) % 3])); cost[f * 4 + 3] = least; };
  for (let f = 0; f < F; f++) { price(f); if (f % 128 === 0 && late()) yield* rest(); }
  /** Whether a face round `i` would turn over or become a needle if that point went to `best`; marks those that vanish. */
  const gone = new Uint8Array(4096);
  const flips = (i: number, j: number, base: number): boolean => {
    for (let k = 0; k < count[i]; k++) {
      const f = links[first[i] + k]; gone[base + k] = 0; if (dead[f]) continue;
      const c = faces[f * 3] === i ? 0 : faces[f * 3 + 1] === i ? 1 : 2, a = faces[f * 3 + (c + 1) % 3], b = faces[f * 3 + (c + 2) % 3];
      if (a === j || b === j) { gone[base + k] = 1; continue; }
      const A = a * 3, B = b * 3; let ux = at[A] - best[0], uy = at[A + 1] - best[1], uz = at[A + 2] - best[2], vx = at[B] - best[0], vy = at[B + 1] - best[1], vz = at[B + 2] - best[2];
      const lu = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1, lv = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1; ux /= lu; uy /= lu; uz /= lu; vx /= lv; vy /= lv; vz /= lv;
      if (Math.abs(ux * vx + uy * vy + uz * vz) > 0.997) return true;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
      if ((x * way[f * 3] + y * way[f * 3 + 1] + z * way[f * 3 + 2]) / l < 0.25) return true;
    }
    return false;
  };
  let left = F;
  for (let turn = 0; turn < 90 && left > most; turn++) {
    if (turn && turn % 4 === 0) { chain(); yield; }
    dirty.fill(0);
    const limit = 1e-4 * (turn + 3) ** 3.6;
    for (let f = 0; f < F && left > most; f++) {
      if (f % 64 === 0 && late()) yield* rest();
      if (dead[f] || dirty[f] || cost[f * 4 + 3] > limit) continue;
      for (let c = 0; c < 3; c++) {
        if (cost[f * 4 + c] > limit) continue;
        const i = faces[f * 3 + c], j = faces[f * 3 + (c + 1) % 3]; if (border[i] !== border[j]) continue;
        joined(i, j);
        if (count[i] + count[j] > 2000 || flips(i, j, 0) || flips(j, i, 2048)) continue;
        at[i * 3] = best[0]; at[i * 3 + 1] = best[1]; at[i * 3 + 2] = best[2]; for (let k = 0; k < 10; k++) Q[i * 10 + k] += Q[j * 10 + k]; into[j] = i;
        // All faces of both belong to the first from now on.
        if (used + count[i] + count[j] > links.length) { const more = new Int32Array(links.length * 2); more.set(links); links = more; }
        const from = used;
        for (const [p, base] of [[i, 0], [j, 2048]] as const) for (let k = 0; k < count[p]; k++) {
          const g = links[first[p] + k]; if (dead[g]) continue;
          if (gone[base + k]) { dead[g] = 1; left--; continue; }
          for (let e = 0; e < 3; e++) if (faces[g * 3 + e] === j) faces[g * 3 + e] = i;
          dirty[g] = 1; normal(g); price(g); links[used++] = g;
        }
        first[i] = from; count[i] = used - from; count[j] = 0;
        break;
      }
    }
  }
  yield* rest();
  // What is left, numbered anew.
  const name = new Int32Array(N).fill(-1), out = new Int32Array(left * 3); let points = 0, corners = 0;
  for (let f = 0; f < F; f++) if (!dead[f]) for (let c = 0; c < 3; c++) { const p = faces[f * 3 + c]; if (name[p] < 0) name[p] = points++; out[corners++] = name[p]; }
  const places = new Float32Array(points * 3), became = new Int32Array(N);
  for (let i = 0; i < N; i++) if (name[i] >= 0) for (let c = 0; c < 3; c++) places[name[i] * 3 + c] = at[i * 3 + c];
  for (let i = 0; i < N; i++) { let r = i; while (into[r] !== r) r = into[r]; into[i] = r; became[i] = Math.max(0, name[r]); }
  return { skin: { at: places, points, faces: out, corners }, became };
}
