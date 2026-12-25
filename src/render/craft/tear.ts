// A tear in the cloth: a hole one can look through, the torn corner that hangs from it and flutters, and what mending
// makes of it: the corner is drawn back, a patch laid over it, and stitches go round one after the other.
//
// It takes the place of a few pieces of a panel, a vane or a feather, and moves with it. Its size is always measured in
// metres, however far the cloth it sits in is pulled apart. Nothing here allocates while it moves.
import type { Frame } from "./frame";
import type { Life } from "./life";
import { CLOTH_SIZE, SWATCH, THREAD } from "./sheet";

export interface TearPlan {
  /** What is torn: a panel between two ribs, a vane of the tail, or a single feather (by its rib). */
  on: { panel: number; side: 0 | 1 } | { feather: number; side: 0 | 1 } | { vane: number };
  /** The pieces of it that make room for the tear: from and to across it, from and to along it. */
  cells: readonly [number, number, number, number];
  /** Its middle, across and along, counted in pieces. */
  at: readonly [number, number];
  /** How wide and long it is (m), and on which side across the free corner lies (-1 towards the body or the front). */
  wide: number; long: number; corner: -1 | 1;
  /** The free corner may fall through the hole; otherwise it always lies outside. */
  through?: boolean;
  /** Length of a stitch (m). */
  stitch: number;
}

/** A grid of points that something is torn out of. `flip`: its triangles go round the other way; `first`: its place in the index. */
export interface Host { base: number; nu: number; nv: number; flip: boolean; first: number }
export interface Cloth { position: Float32Array; normal: Float32Array; uv: Float32Array; slack: Float32Array }

/** Points along the hinge, along each torn side; rows of the free corner; threads; pieces of the patch each way; stitches. */
const HINGE = 4, RIP = 9, RIM = HINGE + 2 * RIP, ROWS = 6, FRAYS = 13, SEWN = 5, STITCHES = 30;
const FLAP = (ROWS + 1) * (HINGE + 1), PATCH = (SEWN + 1) ** 2;
/** When the corner is back in its place, the patch down and the last stitch made, as shares of the work. */
const DRAWN = 0.24, LAID = 0.42;

/** Points a tear needs. */
export const tearPoints = ({ cells: [i0, i1, j0, j1] }: TearPlan): number => 2 * (i1 - i0 + j1 - j0) + 3 * RIM + FLAP + FRAYS * 3 + PATCH + STITCHES * 4;

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const chance = (n: number, k: number): number => { const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

export interface Tear {
  readonly plan: TearPlan;
  /** 0 as new, 1 torn or being mended, 2 mended. */
  readonly state: 0 | 1 | 2;
  /** Triangles it adds at most (numbers of the index). */
  readonly room: number;
  /** Sets how torn it is, and whether it ever was. True if other triangles have to be drawn now. */
  set(much: number, ever: boolean): boolean;
  /** The triangles of the host it hides, and its own. */
  hide(index: Uint16Array, whole: ArrayLike<number>): void;
  add(index: Uint16Array, at: number): number;
  /** Follows its host. The trunk says where down is, `life` how hard the air blows to the rear. */
  update(cloth: Cloth, trunk: Frame, life: Life, t: number, dt: number): void;
  /** Its middle and which way it faces, in the space of the cloth. */
  where(cloth: Cloth, out: { x: number; y: number; z: number; nx: number; ny: number; nz: number }): void;
}

export function createTear(plan: TearPlan, host: Host, base: number, seed: number): Tear {
  const { nu, nv, flip } = host, [i0, i1, j0, j1] = plan.cells, W = i1 - i0, H = j1 - j0, OUTER = 2 * (W + H);
  const rim = base + OUTER + 2 * RIM, flap = rim + RIM, fray = flap + FLAP, patch = fray + FRAYS * 3, sewn = patch + PATCH;

  // The tear laid flat, in metres round its middle: across (p) and along (q). The free corner is where both rips meet.
  const w = plan.wide / 2, l = plan.long / 2, C = [plan.corner * w, l], A = [plan.corner * w, -l], B = [-plan.corner * w, l];
  const edge: [number, number][] = [];
  for (let i = 0; i < HINGE; i++) edge.push([A[0] + (B[0] - A[0]) * i / HINGE, A[1] + (B[1] - A[1]) * i / HINGE]);
  for (const [from, to, k] of [[B, C, 1], [C, A, 2]] as const) for (let i = 0; i < RIP; i++) {
    // Torn along its threads, in small steps, and gaping: something has always been lost.
    const t = i / RIP, off = i ? (0.1 + 0.5 * chance(seed + i, k)) * 0.055 * (0.5 + plan.wide) : 0, dx = to[0] - from[0], dy = to[1] - from[1], n = Math.hypot(dx, dy), out = Math.sign(dy * (from[0] + dx / 2) - dx * (from[1] + dy / 2));
    edge.push([from[0] + dx * t + dy / n * off * out, from[1] + dy * t - dx / n * off * out]);
  }
  const corners = [0, 1, 2, 3].map((k): [number, number] => { const a = [-1, 1, 1, -1][k], b = [-1, -1, 1, 1][k]; return [a * (w + 0.07 * (0.6 + 0.8 * chance(seed, 10 + k))), b * (l + 0.07 * (0.6 + 0.8 * chance(seed, 20 + k)))]; });
  /** A place on the patch: shares across and along. */
  const quilt = (u: number, v: number, k: 0 | 1): number => (corners[0][k] * (1 - u) + corners[1][k] * u) * (1 - v) + (corners[3][k] * (1 - u) + corners[2][k] * u) * v;

  /** Whether the hole's outline goes round as the frame does. */
  const way = Math.sign(edge.reduce((sum, [x, y], i) => { const [p, q] = edge[(i + 1) % RIM]; return sum + x * q - p * y; }, 0));

  // Triangles. All go round the same way, as seen on the flat tear, and are turned over where the host's do.
  const own: number[] = [], loose: number[] = [], mended: number[] = [];
  const tri = (list: number[], a: number, b: number, c: number): void => { if (flip) list.push(a, b, c); else list.push(a, c, b); };
  {
    // From the straight frame of pieces to a ring round the hole: whichever side is behind goes on.
    const frame: [number, number][] = [];
    for (let i = 0; i < W; i++) frame.push([i0 + i, j0]);
    for (let j = 0; j < H; j++) frame.push([i1, j0 + j]);
    for (let i = 0; i < W; i++) frame.push([i1 - i, j1]);
    for (let j = 0; j < H; j++) frame.push([i0, j1 - j]);
    const turn = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x)), mid = [(i0 + i1) / 2, (j0 + j1) / 2], outer = frame.map(([a, b]) => Math.atan2((b - mid[1]) / H, (a - mid[0]) / W));
    const round = edge.map((_, i) => (way > 0 ? i : RIM - 1 - i)), inner = round.map((i) => Math.atan2((edge[i][1] - C[1] / 3) / plan.long, (edge[i][0] - C[0] / 3) / plan.wide));
    const start = inner.reduce((best, a, i) => (Math.abs(turn(a - outer[0])) < Math.abs(turn(inner[best] - outer[0])) ? i : best), 0), ring = (k: number): number => base + OUTER + round[(start + k) % RIM];
    let a = 0, b = turn(inner[start] - outer[0]);
    for (let i = 0, k = 0; i < OUTER || k < RIM;) {
      const an = a + (turn(outer[(i + 1) % OUTER] - outer[i % OUTER])), bn = b + turn(inner[(start + k + 1) % RIM] - inner[(start + k) % RIM]), o = base + i % OUTER;
      if (k >= RIM || (i < OUTER && an <= bn)) { tri(own, o, base + (i + 1) % OUTER, ring(k)); i++; a = an; } else { tri(own, o, ring(k + 1), ring(k)); k++; b = bn; }
    }
    // Two more rings, closer and closer, to the rim.
    for (let r = 0; r < 2; r++) for (let n = 0; n < RIM; n++) { const from = base + OUTER + r * RIM, p = from + round[n], q = from + round[(n + 1) % RIM]; tri(own, p, q, q + RIM); tri(own, p, q + RIM, p + RIM); }
    // The free corner narrows from the hinge to its tip; its rows run as the hinge does.
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < HINGE; c++) { const a = flap + r * (HINGE + 1) + c, d = a + HINGE + 1; if (way > 0) { tri(loose, a, a + 1, d); tri(loose, a + 1, d + 1, d); } else { tri(loose, a, d, a + 1); tri(loose, a + 1, d, d + 1); } }
    for (let n = 0; n < FRAYS; n++) tri(loose, fray + n * 3, fray + n * 3 + 1, fray + n * 3 + 2);
    for (let r = 0; r < SEWN; r++) for (let c = 0; c < SEWN; c++) { const a = patch + r * (SEWN + 1) + c, d = a + SEWN + 1; tri(mended, a, a + 1, d); tri(mended, a + 1, d + 1, d); }
    for (let n = 0; n < STITCHES; n++) { const a = sewn + n * 4; tri(mended, a, a + 2, a + 1); tri(mended, a, a + 3, a + 2); }
  }
  // The hinge, and the way from it to the free corner, square to it: `foot` is where that one leaves it (a share of the hinge).
  const hx = B[0] - A[0], hy = B[1] - A[1], hl = Math.hypot(hx, hy), foot = ((C[0] - A[0]) * hx + (C[1] - A[1]) * hy) / hl ** 2, sx = C[0] - A[0] - hx * foot, sy = C[1] - A[1] - hy * foot, sl = Math.hypot(sx, sy);

  let state: 0 | 1 | 2 = 0, much = 0, swing = 0, known = false;
  const P = new Float64Array(3), N = new Float64Array(3), UV = new Float64Array(2), hinge = new Float64Array(3), out0 = new Float64Array(3), up0 = new Float64Array(3), seen = new Float64Array(3);
  let ka = 1, kb = 1, gust = 0; // pieces to a metre, across and along; and how far the air has torn it open

  /** The surface of the host at a place counted in its pieces. */
  function at(c: Cloth, a: number, b: number): void {
    const i = clamp(Math.floor(a), 0, nu - 1), j = clamp(Math.floor(b), 0, nv - 1), f = a - i, g = b - j, p0 = host.base + j * (nu + 1) + i, p1 = p0 + 1, p2 = p0 + nu + 1, p3 = p2 + 1, low = f + g <= 1;
    const w0 = low ? 1 - f - g : 0, w1 = low ? f : 1 - g, w2 = low ? g : 1 - f, w3 = low ? 0 : f + g - 1;
    for (let k = 0; k < 3; k++) {
      P[k] = c.position[p0 * 3 + k] * w0 + c.position[p1 * 3 + k] * w1 + c.position[p2 * 3 + k] * w2 + c.position[p3 * 3 + k] * w3;
      N[k] = c.normal[p0 * 3 + k] * w0 + c.normal[p1 * 3 + k] * w1 + c.normal[p2 * 3 + k] * w2 + c.normal[p3 * 3 + k] * w3;
    }
    const n = Math.hypot(N[0], N[1], N[2]) || 1; N[0] /= n; N[1] /= n; N[2] /= n;
    for (let k = 0; k < 2; k++) UV[k] = c.uv[p0 * 2 + k] * w0 + c.uv[p1 * 2 + k] * w1 + c.uv[p2 * 2 + k] * w2 + c.uv[p3 * 2 + k] * w3;
  }
  /** The same, in metres from the middle of the tear. It never leaves its frame. */
  const A0 = plan.at[0], B0 = plan.at[1], pad = 0.14;
  const across = (p: number): number => clamp(A0 + p * ka * (1 + gust), i0 + pad, i1 - pad), along = (q: number): number => clamp(B0 + q * kb * (1 + gust), j0 + pad, j1 - pad);
  function write(c: Cloth, k: number, off: number): void {
    const n = k * 3;
    for (let i = 0; i < 3; i++) { c.position[n + i] = P[i] + N[i] * off; c.normal[n + i] = N[i]; }
    c.uv[k * 2] = UV[0]; c.uv[k * 2 + 1] = UV[1]; c.slack[k] = 0.4;
  }

  return {
    plan, room: own.length + loose.length + mended.length,
    get state() { return state; },
    set(now, ever) {
      const was = state, patched = much < 1 - DRAWN;
      much = clamp(now, 0, 1);
      state = much > 0 ? 1 : ever ? 2 : 0;
      if (!state) known = false;
      return state !== was || patched !== much < 1 - DRAWN;
    },
    hide(index, whole) {
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const from = host.first + (j * nu + i) * 6, gone = state > 0 && i >= i0 && i < i1 && j >= j0 && j < j1;
        for (let k = 0; k < 6; k++) index[from + k] = gone ? 0 : whole[from + k];
      }
    },
    add(index, from) {
      for (const list of state ? [own, ...(state === 1 ? [loose] : []), ...(much < 1 - DRAWN ? [mended] : [])] : []) { index.set(list, from); from += list.length; }
      return from;
    },
    where(c, out) {
      at(c, across(C[0] / 3), along(C[1] / 3));
      out.x = P[0]; out.y = P[1]; out.z = P[2]; out.nx = N[0]; out.ny = N[1]; out.nz = N[2];
    },
    update(c, trunk, life, t, dt) {
      // How far apart its pieces lie just now.
      let da = 0, db = 0;
      at(c, A0 - 0.8, B0); seen[0] = P[0]; seen[1] = P[1]; seen[2] = P[2]; at(c, A0 + 0.8, B0); da = Math.hypot(P[0] - seen[0], P[1] - seen[1], P[2] - seen[2]);
      at(c, A0, B0 - 0.8); seen[0] = P[0]; seen[1] = P[1]; seen[2] = P[2]; at(c, A0, B0 + 0.8); db = Math.hypot(P[0] - seen[0], P[1] - seen[1], P[2] - seen[2]);
      ka = 1.6 / Math.max(0.02, da); kb = 1.6 / Math.max(0.02, db);
      gust = 0.85 * life.wind * smooth(1 - DRAWN, 1, much);

      let k = base;
      const frameAt = (a: number, b: number): void => { at(c, a, b); write(c, k++, 0); };
      for (let i = 0; i < W; i++) frameAt(i0 + i, j0);
      for (let j = 0; j < H; j++) frameAt(i1, j0 + j);
      for (let i = 0; i < W; i++) frameAt(i1 - i, j1);
      for (let j = 0; j < H; j++) frameAt(i0, j1 - j);
      const am = across(C[0] / 3), bm = along(C[1] / 3);
      for (let n = 0; n < RIM; n++) {
        const a = across(edge[n][0]), b = along(edge[n][1]);
        // A hand's breadth outside the hole, halfway from there to the frame, and the rim itself, whose torn sides curl up a little.
        const dp = edge[n][0] - C[0] / 3, dq = edge[n][1] - C[1] / 3, more = 0.09 / Math.hypot(dp, dq), a1 = across(edge[n][0] + dp * more), b1 = along(edge[n][1] + dq * more);
        const x = a1 - am, y = b1 - bm, far = Math.min(Math.abs(x) > 1e-6 ? ((x > 0 ? i1 : i0) - am) / x : 1e6, Math.abs(y) > 1e-6 ? ((y > 0 ? j1 : j0) - bm) / y : 1e6);
        at(c, am + x * (1 + far) / 2, bm + y * (1 + far) / 2); write(c, base + OUTER + n, 0);
        at(c, a1, b1); write(c, base + OUTER + RIM + n, 0);
        at(c, a, b); write(c, rim + n, state === 2 || n < HINGE ? 0 : 0.012 * chance(seed + n, 5));
      }
      if (state === 1) hang(c, trunk, life, t, dt);
      if (much < 1 - DRAWN) sew(c);
    },
  };

  /** The free corner on its hinge, and the threads round the hole. */
  function hang(c: Cloth, trunk: Frame, life: Life, t: number, dt: number): void {
    const done = 1 - much, drawn = smooth(0, DRAWN, done);
    at(c, across(A[0]), along(A[1])); seen[0] = P[0]; seen[1] = P[1]; seen[2] = P[2];
    at(c, across(B[0]), along(B[1]));
    let l0 = 0;
    for (let i = 0; i < 3; i++) { hinge[i] = P[i] - seen[i]; l0 += hinge[i] ** 2; }
    l0 = Math.sqrt(l0) || 1;
    at(c, across(C[0]), along(C[1]));
    let on = 0;
    for (let i = 0; i < 3; i++) { hinge[i] /= l0; out0[i] = P[i] - seen[i]; on += out0[i] * hinge[i]; }
    let l1 = 0, l2 = 0, dot = 0;
    at(c, A0, B0);
    // `out0` points from the hinge to the closed corner, `up0` away from the cloth.
    for (let i = 0; i < 3; i++) { out0[i] -= hinge[i] * on; l1 += out0[i] ** 2; }
    l1 = Math.sqrt(l1) || 1;
    for (let i = 0; i < 3; i++) { out0[i] /= l1; dot += N[i] * out0[i]; }
    let flat = 0;
    for (let i = 0; i < 3; i++) flat += N[i] * hinge[i];
    for (let i = 0; i < 3; i++) { up0[i] = N[i] - out0[i] * dot - hinge[i] * flat; l2 += up0[i] ** 2; }
    l2 = Math.sqrt(l2) || 1;
    for (let i = 0; i < 3; i++) up0[i] /= l2;
    // It falls where weight and wind pull it; lying on the cloth it cannot go through it.
    const wind = life.wind, blown = Math.sqrt(wind), fall = 1.1 * (1 - 0.9 * blown), rear = 0.06 + 1.1 * blown;
    const fx = -trunk[1] * fall, fy = -trunk[4] * fall, fz = -trunk[7] * fall + rear;
    let to = Math.atan2(fx * up0[0] + fy * up0[1] + fz * up0[2], fx * out0[0] + fy * out0[1] + fz * out0[2]);
    if (!plan.through && to < 0) to = to < -Math.PI / 2 ? Math.PI - 0.16 : 0.12;
    if (!known) { swing = to; known = true; }
    // In flight the air gets under it and throws it about.
    swing += (to * (1 - wind) + 0.75 * wind - swing) * (1 - Math.exp(-7.5 * dt));
    const run = 5 * t + 34 * life.blown, high = 0.1 + 0.75 * wind + 0.12 * Math.max(0, Math.sin(t * 0.9 + seed));
    const step = l1 / ROWS, open = 1 - drawn;
    let x = 0, y = 0;
    for (let r = 0; r <= ROWS; r++) {
      const s = r / ROWS, half = (1 - s) * (0.92 + 0.12 * chance(seed + r, 8)) + 0.03;
      const wave = high * (0.35 + 0.65 * s) * (Math.sin(s * 4.6 - run) + 0.45 * Math.sin(s * 8.3 - run * 1.7 + seed));
      const angle = open * (swing * Math.min(1, 0.45 + 0.4 * r) + (r ? wave : 0) + (plan.through ? 0 : 0.1 * s));
      if (r) { x += Math.cos(angle) * step; y += Math.sin(angle) * step; }
      const cs = Math.cos(angle), sn = Math.sin(angle), twist = open * 0.3 * high * s * Math.sin(run * 0.7 + s * 3 + seed);
      for (let q = 0; q <= HINGE; q++) {
        // Its place when closed; then where it hangs.
        const u = r ? 0.5 + s * (foot - 0.5) + (q / HINGE - 0.5) * half : q / HINGE;
        at(c, across(A[0] + hx * u + sx * s), along(A[1] + hy * u + sy * s));
        const at3 = (flap + r * (HINGE + 1) + q) * 3, aside = (u - 0.5) * l0, lift = twist * aside * 2;
        for (let i = 0; i < 3; i++) {
          const free = seen[i] + hinge[i] * (l0 / 2 + aside) + out0[i] * (x - sn * lift) + up0[i] * (y + cs * lift);
          c.position[at3 + i] = r ? P[i] + (free - P[i]) * Math.min(1, open * 4) : P[i];
          c.normal[at3 + i] = r ? up0[i] * cs - out0[i] * sn + (N[i] - (up0[i] * cs - out0[i] * sn)) * (1 - Math.min(1, open * 4)) : N[i];
        }
        const k = flap + r * (HINGE + 1) + q; c.uv[k * 2] = UV[0]; c.uv[k * 2 + 1] = UV[1]; c.slack[k] = 0.8;
      }
    }
    // Threads that hang from the torn sides, thinner than a finger.
    for (let n = 0; n < FRAYS; n++) {
      const e = HINGE + 1 + Math.floor(n * (2 * RIP - 2) / FRAYS), long = (0.025 + 0.06 * chance(seed + n, 3)) * (0.6 + plan.wide) * (0.25 + 0.75 * open), [p, q] = edge[e], thin = 0.004 * (0.6 + plan.wide);
      at(c, across(p), along(q));
      const a = (fray + n * 3) * 3, sway = 0.3 * Math.sin(run * 1.3 + n * 2.1) * (0.3 + wind), px = -p / w, py = -q / l, len = Math.hypot(px, py) || 1;
      for (let i = 0; i < 3; i++) {
        const inward = (hinge[i] * (px * hx + py * hy) / hl + out0[i] * (px * sx + py * sy) / sl) / len, f = (i === 0 ? fx : i === 1 ? fy : fz) * 0.75;
        c.position[a + i] = P[i] - hinge[i] * thin; c.position[a + 3 + i] = P[i] + hinge[i] * thin; c.position[a + 6 + i] = P[i] + (inward * 0.7 + f + up0[i] * sway) * long;
        for (let v = 0; v < 3; v++) c.normal[a + v * 3 + i] = N[i];
      }
      for (let v = 0; v < 3; v++) { const k = fray + n * 3 + v; c.uv[k * 2] = UV[0]; c.uv[k * 2 + 1] = UV[1]; c.slack[k] = 0; }
    }
  }

  /** The patch, rolled out from one side, and the stitches as far as they have got. */
  function sew(c: Cloth): void {
    const done = 1 - much, laid = smooth(DRAWN, LAID, done), S = CLOTH_SIZE;
    for (let r = 0; r <= SEWN; r++) for (let q = 0; q <= SEWN; q++) {
      const v0 = r / SEWN, u = q / SEWN, v = Math.min(v0, laid), over = v0 - v, k = patch + r * (SEWN + 1) + q, brim = q === 0 || r === 0 || q === SEWN || r === SEWN;
      // (The outermost row lies close to the edge, so that the edge is seen to have a thickness.)
      const near = (x: number): number => x < 0.21 && x > 0 ? 0.05 : x > 0.79 && x < 1 ? 0.95 : x, uu = near(u), vv = v0 <= laid ? near(v) : v;
      at(c, across(quilt(uu, vv, 0)), along(quilt(uu, vv, 1)));
      write(c, k, brim ? 0.002 : 0.011 + 0.35 * plan.long * Math.min(over, 0.2) * (r % 2 ? 1 : 0.6));
      c.uv[k * 2] = (SWATCH.x + SWATCH.w * (0.02 + 0.96 * u)) / S; c.uv[k * 2 + 1] = (SWATCH.y + SWATCH.h * (0.02 + 0.96 * v0)) / S; c.slack[k] = 0.25;
    }
    const made = clamp((done - LAID) / (1 - LAID), 0, 1) * STITCHES;
    for (let n = 0; n < STITCHES; n++) {
      // Round the patch, a little unevenly, as hands do.
      const s = (n + 0.5 + 0.3 * (chance(seed + n, 31) - 0.5)) / STITCHES * 4, side = Math.floor(s), f = s - side, there = clamp(made - n, 0, 1);
      const u = side === 0 ? f : side === 1 ? 1 : side === 2 ? 1 - f : 0, v = side === 0 ? 0 : side === 1 ? f : side === 2 ? 1 : 1 - f;
      const x = quilt(u, v, 0), y = quilt(u, v, 1), ox = side === 1 ? 1 : side === 3 ? -1 : 0, oy = side === 0 ? -1 : side === 2 ? 1 : 0, slant = 0.35 + 0.3 * (chance(seed + n, 33) - 0.5), half = plan.stitch / 2, thin = 0.005 + 0.05 * half;
      for (let e = 0; e < 4; e++) {
        const far = (e < 2 ? 1 : -1) * half * (0.35 + 0.65 * there) - (e < 2 ? 0.2 : 0) * half, wide = (e === 0 || e === 3 ? 1 : -1) * thin * (there > 0 ? 1 : 0), k = sewn + n * 4 + e;
        at(c, across(x + ox * far + -oy * (wide + far * slant)), along(y + oy * far + ox * (wide + far * slant)));
        write(c, k, there > 0 ? (e < 2 ? 0.006 : 0.016) : -0.01);
        c.uv[k * 2] = (THREAD.x + THREAD.w * (e % 3 ? 0.6 : 0.4)) / S; c.uv[k * 2 + 1] = (THREAD.y + THREAD.h * (0.2 + 0.6 * n / STITCHES + (e < 2 ? 0.05 : 0))) / S; c.slack[k] = 0;
      }
    }
  }
}
