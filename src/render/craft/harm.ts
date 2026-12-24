// Harm one can see, at five places on each aircraft, and what is left of it when it is mended. Torn cloth is worked out by
// the skin (tear.ts); here are the ribs that break and the cables that come loose. A whole aircraft pays nothing for it.
import { aim, back, copy, frame, into, lift, outOf, type Frame } from "./frame";
import { CABLE, LINKS, RIB, RIB_JOINTS, VANE, sideOf } from "./joints";
import type { Cells } from "./cells";
import type { Life } from "./life";
import { NODES, ribTaper, type Rib, type WingPlan } from "./rig";
import type { Skin } from "./skin";
import type { Solid } from "./solid";

type Point = readonly [number, number, number];
export type SorePlan =
  /** The next of the skin's tears. */
  | { kind: "cloth" }
  /** A rib of a wing, broken at one of its points: how far the rest stands off (radians), up and to the rear. An uneven point gives a sharp break. */
  | { kind: "rib"; side: 0 | 1; rib: number; at: number; up: number; rear: number }
  /** A vane of the tail that hangs from its root. */
  | { kind: "rib"; vane: number; up: number; rear: number }
  /** A cable that belongs along the hull (LINKS places on a joint of the body) and hangs `long` metres from the first of them. `out` is away from the hull. */
  | { kind: "cable"; joint: number; path: readonly Point[]; out: Point; long: number; thick: number }
  /** A wire or a rope that is there anyway, by its joint. `back`: it has come off at its front end. */
  | { kind: "cable"; wire: number; back?: boolean; out: Point; long: number; thick: number };

export interface Spot { x: number; y: number; z: number; nx: number; ny: number; nz: number }

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Of the work on a rib or a cable: when it is straight or tight again, and when each of the lashings is made. */
const STRAIGHT = 0.5, HANGS = 1.05, LASHED = [0.55, 0.68, 0.81, 0.94] as const;

/** All that only shows on an aircraft that is or was harmed: `h` and the number of the place while it is, `m` for what mends it, piece by piece. */
export function buildSores(s: Solid, sores: readonly SorePlan[], wing: WingPlan, cells: Cells): void {
  const g = frame(), made = "horn";
  let cable = 0;
  s.shade = 1; s.mirror = false;
  sores.forEach((p, n) => {
    if (p.kind === "cloth") return;
    if (p.kind === "rib") {
      const vane = "vane" in p, rib = vane ? null : wing.ribs[p.rib], share = vane ? 0 : p.at / (NODES - 1), thick = rib ? rib.thick * ribTaper(share) : 0.03, x = rib ? rib.length * share : 0.42, k = thick / 0.045;
      const j = vane ? VANE + p.vane : sideOf(p.side, wing.ribs.length) + RIB + p.rib * RIB_JOINTS, step = rib ? rib.length / (RIB_JOINTS - 1) : 1;
      s.mirror = !vane && p.side === 1; s.bone = j;
      if (rib) s.bend = (at) => { const i = Math.min(RIB_JOINTS - 2, Math.max(0, Math.floor(at / step))); return { bone: j + i, next: Math.min(1, Math.max(0, at / step - i)) }; };
      s.extra("h" + n, () => {
        // Splinters stand out of the break both ways, pale inside.
        s.cell = cells.canvas; s.shade = 1;
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4, way = i % 2 ? 1 : -1, c = Math.cos(a) * thick, d = Math.sin(a) * thick, long = (0.11 + 0.055 * ((i * 7) % 4)) * k, far = 1.6 + 0.55 * ((i * 5) % 3);
          aim(g, x - way * 0.07 * k, c * 0.85, d * 0.85, x + way * long, c * far, d * far, 0, 0.3, 1);
          s.place(g).turned([{ x: 0, r: 0.013 * k, q: 0.02 * k }, { x: long * 0.6, r: 0.009 * k, q: 0.014 * k }, { x: long + 0.07 * k, r: 0.001 }], 4, false);
        }
        // What held there has burst: a strip of its skin stands off.
        aim(g, x - 0.12 * k, thick * 0.9, 0, x + 0.12 * k, thick * 2.6, thick * 0.6, 0, 0.3, 1);
        s.cell = cells[made]; s.place(g).turned([{ x: 0, r: 0.012 * k, q: 0.034 * k }, { x: 0.2 * k, r: 0.008 * k, q: 0.026 * k }, { x: 0.3 * k, r: 0.002, q: 0.008 * k }], 4, false);
      });
      // Two slats along the break, bound on with cord.
      const long = 0.3 * k, r = thick * 1.12;
      s.extra("m" + n + "0", () => {
        s.cell = cells.steel; s.shade = 0.9;
        for (const a of [0.7, 2.6, 4.5]) { const c = Math.cos(a) * r, d = Math.sin(a) * r; aim(g, x - long, c, d, x + long, c, d, 0, Math.cos(a), Math.sin(a)); s.place(g).turned([{ x: 0, r: 0.011 * k, q: 0.02 * k }, { x: long * 2, r: 0.011 * k, q: 0.02 * k }], 4); }
      });
      [-0.72, 0, 0.72].forEach((t, i) => s.extra("m" + n + (i + 1), () => cord(s, cells, x + long * t, r + 0.01 * k, 0.012 * k, 6)));
      s.bend = null; s.mirror = false;
      return;
    }
    const j = CABLE + LINKS * cable++, { thick } = p;
    // (The last link carries the end by itself: the joint there is not stretched.)
    s.bend = (at) => { const i = Math.min(LINKS - 2, Math.max(0, Math.floor(at))); return { bone: j + i, next: i < LINKS - 2 ? Math.max(0, at - i) : 0 }; };
    s.every = 1;
    s.extra("h" + n, () => {
      s.cell = cells.leather; s.shade = 0.8;
      s.home().turned(Array.from({ length: (LINKS - 1) * 4 + 1 }, (_, i) => ({ x: i / 4, r: thick * (i % 2 ? 1.08 : 0.94) })), 6, false);
      s.bend = null; s.shade = 1;
      if ("path" in p) {
        // The clamp it still hangs on.
        const [x, y, z] = p.path[0], [u, v, w] = p.out, k = thick / 0.016;
        s.bone = p.joint; s.cell = cells.bronze;
        aim(g, x - u * 0.04, y - v * 0.04, z - w * 0.04, x + u * 0.03 * k, y + v * 0.03 * k, z + w * 0.03 * k, 0, 0, 1);
        s.place(g).turned([{ x: 0, r: 0.045 * k }, { x: 0.035, r: 0.045 * k }, { x: 0.042, r: 0.034 * k }, { x: 0.04 + 0.03 * k, r: 0.03 * k }, { x: 0.044 + 0.03 * k, r: 0.02 * k }], 8);
      }
      s.bone = j + LINKS - 1;
      // Its end: a brass sleeve, and strands that have sprung open.
      const e = LINKS - 1, k = thick / 0.016;
      s.cell = cells.bronze; s.home().turned([{ x: e - 0.05 * k, r: thick * 1.3 }, { x: e - 0.04 * k, r: thick * 1.9 }, { x: e + 0.05 * k, r: thick * 1.9 }, { x: e + 0.06 * k, r: thick * 1.2 }], 8);
      s.cell = cells.rod;
      for (let i = 0; i < 7; i++) { const a = i * 0.9, l = (0.09 + 0.02 * (i % 3)) * k, w = (0.02 + 0.012 * (i % 3)) * k; aim(g, e + 0.05 * k, 0, 0, e + 0.05 * k + l, Math.cos(a) * w, Math.sin(a) * w, 0, 1, 0.3); s.place(g).turned([{ x: 0, r: 0.0035 * k }, { x: l * 1.05, r: 0.002 * k }], 3, false); }
    });
    s.bend = null; s.every = 0;
    if ("path" in p) {
      s.bone = p.joint;
      // Held down by straps, each with two rivets.
      [1, 3, 5].forEach((at, i) => s.extra("m" + n + i, () => {
        const [x, y, z] = p.path[at], [ax, ay, az] = p.path[at - 1], [bx, by, bz] = p.path[Math.min(LINKS - 1, at + 1)], k = thick / 0.016, { out: [u, v, w] } = p;
        const dx = bx - ax, dy = by - ay, dz = bz - az, cx = dy * w - dz * v, cy = dz * u - dx * w, cz = dx * v - dy * u;
        aim(g, x, y, z, x + cx, y + cy, z + cz, u, v, w);
        s.cell = cells.leather; s.shade = 1;
        s.place(g).turned([{ x: -0.085 * k, r: 0.006 * k, q: 0.03 * k, y: -0.004 * k }, { x: -0.035 * k, r: 0.006 * k, q: 0.03 * k }, { x: -0.022 * k, r: 0.006 * k, q: 0.028 * k, y: 0.02 * k }, { x: 0.022 * k, r: 0.006 * k, q: 0.028 * k, y: 0.02 * k }, { x: 0.035 * k, r: 0.006 * k, q: 0.03 * k }, { x: 0.085 * k, r: 0.006 * k, q: 0.03 * k, y: -0.004 * k }], 4);
        s.cell = cells.rod;
        for (const q of [-0.06, 0.06]) { const f = copy(frame(), g); f[9] += f[0] * q * k + f[3] * 0.004 * k; f[10] += f[1] * q * k + f[4] * 0.004 * k; f[11] += f[2] * q * k + f[5] * 0.004 * k; aim(f, f[9], f[10], f[11], f[9] + g[3], f[10] + g[4], f[11] + g[5], g[0], g[1], g[2]); s.place(f).turned([{ x: 0, r: 0.012 * k }, { x: 0.006 * k, r: 0.012 * k }, { x: 0.012 * k, r: 0.006 * k }], 6); }
      }));
    } else {
      // Spliced with cord, on the wire itself.
      s.bone = p.wire;
      [0.36, 0.5, 0.64].forEach((at, i) => s.extra("m" + n + i, () => cord(s, cells, at, thick * 1.2, thick * 0.5, 6)));
    }
  });
  s.shade = 1; s.bone = 0;
}

/** Some turns of cord round what lies along x. */
function cord(s: Solid, cells: Cells, x: number, r: number, thick: number, turns: number): void {
  s.cell = cells.canvas; s.shade = 1;
  const stops: { x: number; r: number }[] = [];
  for (let i = 0; i < turns; i++) stops.push({ x: x + (i - turns / 2) * thick * 1.7, r: i ? r + 0.45 * thick : r * 0.9 }, { x: x + (i - turns / 2 + 0.3) * thick * 1.7, r: r + thick }, { x: x + (i - turns / 2 + 0.7) * thick * 1.7, r: r + thick });
  stops.push({ x: x + turns / 2 * thick * 1.7, r: r * 0.9 });
  s.home().turned(stops, 9, false);
}

export interface Harm {
  readonly sores: readonly { kind: "cloth" | "rib" | "cable" }[];
  set(at: number, much: number): void;
  /** Breaks the ribs of one wing, and lets vanes hang. Before the cloth is laid on them. */
  wing(side: number, ribs: Frame[][], life: Life, t: number): void;
  tail(vanes: Frame[], life: Life, t: number): void;
  /** Loose cables, after all joints have their places. */
  cables(trunk: Frame, head: Frame, life: Life, t: number): void;
  spot(at: number, ribs: readonly Frame[][][], vanes: readonly Frame[], head: Frame, out: Spot): void;
}

export interface Bench {
  sores: readonly SorePlan[]; skin: Skin;
  bones: readonly Rib[];
  /** Chooses what shows of what `buildSores` has built. */
  wear(names: string[]): void;
  put(joint: number, f: Frame, along: number): void;
  hide(joint: number): void;
  /** Where a wire begins and ends: the joint it hangs on, stretched along it. */
  joint(n: number, out: Frame): Frame;
  /** Height of the sand under the body at z 0, and how much it rises to the rear. */
  sand: readonly [number, number];
}

export function createHarm({ sores, skin, bones, wear, put, hide, joint, sand }: Bench): Harm {
  let cables = 0, tears = 0, any = false, told = "";
  const all = sores.map((p) => ({ p, much: 0, asked: -1, ever: false, n: p.kind === "cable" ? cables++ : p.kind === "cloth" ? tears++ : 0, at: p.kind === "cable" ? new Float64Array(LINKS * 3) : null }));
  const f = frame(), was = frame(), turned = frame(), wire = frame();

  function dress(): void {
    const names: string[] = [];
    all.forEach(({ p, much, ever }, n) => {
      if (p.kind === "cloth" || (!much && !ever)) return;
      const done = 1 - much, tied = "path" in p;
      if (much > 0 ? p.kind === "cable" || done < LASHED[0] : tied) names.push("h" + n);
      for (let i = 0; i < (p.kind === "rib" ? 4 : 3); i++) if (done >= LASHED[i]) names.push("m" + n + i);
    });
    const now = names.join(" ");
    if (now !== told) { told = now; wear(names); }
  }

  return {
    sores: sores.map(({ kind }) => ({ kind })),
    set(at, much) {
      const s = all[at];
      if (!s || much === s.asked) return;
      s.asked = much;
      s.ever = much > 0 || (much === 0 && s.ever); s.much = Math.min(1, Math.max(0, much));
      if (s.p.kind === "cloth") skin.tear(s.n, s.much, s.ever); else dress();
      any = all.some((q) => q.p.kind !== "cloth" && (q.much > 0 || q.ever));
    },
    wing(side, ribs, life, t) {
      if (any) for (const { p, much, ever } of all) if (p.kind === "rib" && "rib" in p && p.side === side && (much > 0 || ever)) {
        // What hangs on by a few fibres works to and fro in the air. A trace of the bend always stays.
        const bent = much > 0 ? 1 - smooth(0, STRAIGHT, 1 - much) : 0, row = ribs[p.rib], play = bent * (0.02 + 0.2 * life.wind) * Math.sin(6 * t + 19 * life.blown), pivot = row[p.at];
        copy(was, pivot); copy(turned, pivot);
        back(turned, p.rear * bent + 0.03 + 0.6 * play); lift(turned, p.up * bent + 0.02 + play);
        for (let k = p.at + 1; k < NODES; k++) outOf(turned, into(was, row[k], f), row[k]);
        // (With it goes whatever sits on it farther out.)
        if (p.rib === bones.length - 1) for (let r = 0; r < p.rib; r++) if (bones[r].on === "spar" && bones[r].x > p.at) for (const q of ribs[r]) outOf(turned, into(was, q, f), q);
        back(pivot, 0.5 * p.rear * bent); lift(pivot, 0.5 * p.up * bent);
      }
    },
    tail(vanes, life, t) {
      if (any) for (const { p, much, ever } of all) if (p.kind === "rib" && "vane" in p && (much > 0 || ever)) {
        const bent = much > 0 ? 1 - smooth(0, STRAIGHT, 1 - much) : 0, play = bent * (0.02 + 0.16 * life.wind) * Math.sin(5 * t + 16 * life.blown), v = vanes[p.vane];
        back(v, p.rear * bent + 0.5 * play + 0.02); lift(v, p.up * bent + play - 0.02);
      }
    },
    cables(trunk, head, life, t) {
      if (any) for (const s of all) if (s.p.kind === "cable" && (s.much > 0 || (s.ever && "path" in s.p))) {
        const { p, much, at } = s, j = CABLE + LINKS * s.n, tight = smooth(0.05, STRAIGHT, 1 - much), a = at!;
        // Tight it lies along the hull, or is the wire it was.
        if ("wire" in p) { joint(p.wire, wire); if (tight < 1) hide(p.wire); }
        const place = (i: number, k: number): number => {
          if ("path" in p) { const [x, y, z] = p.path[i]; return p.joint ? head[9 + k] + head[k] * x + head[3 + k] * y + head[6 + k] * z : p.path[i][k]; }
          return wire[9 + k] + wire[k] * (p.back ? 1 - i / (LINKS - 1) : i / (LINKS - 1));
        };
        // Loose it hangs from its first place, and whips in the wind as ribbons do, only heavier.
        // The air draws more of it out, and only then can one see it from where one flies.
        const { wind } = life, blown = Math.sqrt(wind), long = p.long * (1 + 1.1 * wind), fat = 1 + 0.7 * wind * (1 - tight), step = long / (LINKS - 1), run = 6 * t + 17 * life.blown + 2.4 * s.n, high = 0.05 + 0.62 * wind;
        for (let i = 0; i < LINKS; i++) {
          const q = i / (LINKS - 1), k = i * 3;
          if (!i) { for (let c = 0; c < 3; c++) a[c] = place(0, c); continue; }
          const curl = 0.5 * (1 - 0.7 * blown) * Math.sin(3 + q * 5.2 + s.n), swing = high * (0.2 + 0.8 * q), down = 1.05 * (1 - blown * 0.86), lean = swing * (Math.sin(q * long * 2.2 - run) + 0.45 * Math.sin(q * long * 4.1 - run * 1.7)), off = ("wire" in p ? 0.6 : 0.24) * (1 - q) ** 3 + 0.42 * wind * (1 - 0.6 * q);
          const dx = p.out[0] * off - trunk[1] * down + 0.45 * curl + swing * 0.75 * Math.sin(q * long * 1.8 - run * 0.8 + 1), dy = p.out[1] * off - trunk[4] * down + lean, dz = p.out[2] * off - trunk[7] * down + 0.03 + curl + 1.15 * blown, l = step / Math.hypot(dx, dy, dz);
          a[k] = a[k - 3] + dx * l; a[k + 1] = Math.max(a[k - 2] + dy * l, sand[0] + sand[1] * a[k - 1] + p.thick); a[k + 2] = a[k - 1] + dz * l;
        }
        if (tight > 0) for (let i = 1; i < LINKS; i++) { const own = Math.min(1, tight * (1.6 - 0.6 * i / (LINKS - 1))), e = own * own * (3 - 2 * own); for (let c = 0; c < 3; c++) a[i * 3 + c] += (place(i, c) - a[i * 3 + c]) * e; }
        for (let i = 0; i < LINKS; i++) {
          const k = (i < LINKS - 1 ? i : i - 1) * 3, d = aim(f, a[k], a[k + 1], a[k + 2], a[k + 3], a[k + 4], a[k + 5], 1, 0.2, 0.1);
          for (let c = 3; c < 9; c++) f[c] *= fat;
          if (i < LINKS - 1) { f[0] *= d; f[1] *= d; f[2] *= d; } else { f[9] = a[i * 3]; f[10] = a[i * 3 + 1]; f[11] = a[i * 3 + 2]; }
          put(j + i, f, i);
        }
      }
    },
    spot(at, ribs, vanes, head, out) {
      const { p, n, at: a, much } = all[at];
      if (p.kind === "cloth") { skin.tears[n].where(skin.cloth, out); return; }
      if (p.kind === "rib") {
        const v = "vane" in p ? copy(f, vanes[p.vane]) : copy(f, ribs[p.side][p.rib][p.at]), m = "side" in p && p.side ? -1 : 1, x = "vane" in p ? HANGS : 0;
        out.x = m * (v[9] + v[0] * x); out.y = v[10] + v[1] * x; out.z = v[11] + v[2] * x; out.nx = m * v[3]; out.ny = v[4]; out.nz = v[5];
        return;
      }
      // (Where one takes hold of it: halfway down.)
      const i = 3;
      if (much > 0) { out.x = a![i * 3]; out.y = a![i * 3 + 1]; out.z = a![i * 3 + 2]; }
      else if ("path" in p) { const [x, y, z] = p.path[i], h = p.joint ? head : null; out.x = h ? h[9] + h[0] * x + h[3] * y + h[6] * z : x; out.y = h ? h[10] + h[1] * x + h[4] * y + h[7] * z : y; out.z = h ? h[11] + h[2] * x + h[5] * y + h[8] * z : z; }
      else { joint(p.wire, wire); out.x = wire[9] + 0.8 * wire[0]; out.y = wire[10] + 0.8 * wire[1]; out.z = wire[11] + 0.8 * wire[2]; }
      out.nx = p.out[0]; out.ny = p.out[1]; out.nz = p.out[2];
    },
  };
}
