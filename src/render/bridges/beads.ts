// What throws the shadow of a bridge or a pillar: some hundred balls that fill its rock. Whether the light reaches a place past them is a small sum, on the
// graphics card for the ground (blockers.ts) and on the processor for the rock itself (sun.ts) and for whoever flies by.
import type { Form } from "../../world/bridge-form";
import type { Lie } from "../../world/bridge-lie";
import { late, rest } from "../../world/steps";

/** So many at most. */
export const BEADS = 128;
/** Between two places where the rock is looked at (m), and the least radius of a ball. */
const STEP = 5, LEAST = 3;
/** What covers no more than this share of the rock is not worth a ball. */
const ENOUGH = 0.0016;
/** In small steps: u, y, v and radius of each. */
export function* beadsOf(f: Form, lie: Lie): Generator<undefined, Float32Array> {
  const at: number[] = [], out: number[] = [];
  yield* rest();
  for (let v = f.v0 + STEP / 2; v < f.v1; v += STEP) for (let y = f.y0 + STEP / 2; y < f.y1; y += STEP) for (let u = f.u0 + STEP / 2; u < f.u1; u += STEP) {
    if (late()) yield* rest();
    const d = f.core(u, y, v);
    // (Where there is nothing near by the next places are empty too.)
    if (d > STEP * 2) { u += Math.floor(d / STEP * 0.75 - 1) * STEP; continue; }
    if (d < -1.8 && lie.wall(u, y, v) > -3 && y > lie.ground(u, v)) at.push(u, y, v, Math.max(LEAST, 0.9 - d));
  }
  // How thick the rock is round each place: the radius of the largest ball it lies in. What is slim counts for more: its shadow is as long as that of what is massive.
  const N = at.length / 4, every = Math.ceil(N / 2000), open = new Float32Array(N), worth = new Float32Array(N);
  const within = (i: number, each: (k: number) => void): void => { const x = at[i * 4], y = at[i * 4 + 1], z = at[i * 4 + 2], q = at[i * 4 + 3] ** 2; for (let k = 0; k < N; k++) { const a = at[k * 4] - x, b = at[k * 4 + 1] - y, c = at[k * 4 + 2] - z; if (a * a + b * b + c * c < q) each(k); } };
  for (let i = 0; i < N; i += every) { if (late()) yield* rest(); const r = at[i * 4 + 3]; within(i, (k) => { if (r > open[k]) open[k] = r; }); }
  let all = 0; for (let i = 0; i < N; i++) all += open[i] = 1 / Math.max(6, open[i]) ** 1.5;
  // One after the other the ball that covers most of what no other covers yet. (What one is worth can only fall: so only those at the head of the line are counted anew.)
  const count = (i: number): number => { let n = 0; within(i, (k) => { n += open[k]; }); return n; };
  for (let i = 0; i < N; i += every) { if (late()) yield* rest(); worth[i] = count(i); }
  while (out.length < BEADS * 4) {
    let best = -1;
    for (;;) {
      let head = -1; for (let i = 0; i < N; i++) if (head < 0 || worth[i] > worth[head]) head = i;
      if (head < 0 || worth[head] <= 0) break;
      if (head === best) break;
      if (late()) yield* rest();
      worth[head] = count(head); best = head;
      let top = true; for (let i = 0; i < N && top; i++) top = worth[i] <= worth[head]; if (top) break;
    }
    if (best < 0 || worth[best] <= all * ENOUGH) break;
    within(best, (k) => { open[k] = 0; }); worth[best] = 0; out.push(at[best * 4], at[best * 4 + 1], at[best * 4 + 2], at[best * 4 + 3] * 1.12 + 0.8);
  }
  return Float32Array.from(out);
}
