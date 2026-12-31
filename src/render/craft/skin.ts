// The skin of the wings, the cloth of the tail and the ribbons: a soft surface worked out anew for every picture.
//
// Between two neighbouring ribs hangs one panel. Its points lie on straight lines from rib to rib
// and are then pushed out of that plane: by the air that fills it, by its own slack when the ribs
// come together, and by waves that the wind drives from the leading edge to the hem wherever
// nothing pulls the cloth tight. Ribs beyond the last panel carry a feather each. Nothing here allocates.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three";
import type { WingSide } from "../../core/types";
import { aim, copy, frame, type Frame } from "./frame";
import { EDGE_JOINTS } from "./joints";
import { HEM, LONG, SHORT, softSide, type Life, type Soft } from "./life";
import { NODES, createRig, ribTaper, solve, type WingPlan, type WingRig } from "./rig";
import { CLOTH_SIZE, LONGER, WIDER, wingU, wingV, type Sheet } from "./sheet";
import type { TailPlan } from "./tail";
import { createTear, tearPoints, type Cloth, type Host, type Tear, type TearPlan } from "./tear";

/** A strip of cloth made fast at one end only. */
export interface Ribbon {
  /** Made fast on the body, the neck, the tail's hub, or at the end of a rib (then `at` counts from there). */
  on: "body" | "neck" | "tail" | number;
  /** 0 right, 1 left; what sits on a rib needs it. Given in the aircraft's space, the left one already mirrored. */
  side: number;
  at: readonly [number, number, number];
  length: number; wide: number;
  /** Its piece on the sheet. */
  piece: number;
  /** Stretches along it. */
  parts: number;
  /** 0 a light ribbon, 1 as heavy as a chain: it hangs more and flutters less. */
  heavy?: number;
  /** Narrow and wide by turns, like the links of a chain. */
  links?: boolean;
  /** A torn strip: it gets narrower, unevenly. */
  ragged?: boolean;
}

export interface SkinPlan {
  wing: WingPlan; tail: TailPlan; sheet: Sheet;
  /** Where the skin is laced to the body, from front to rear (t 0 to 1). */
  lacing(t: number, out: number[]): number[];
  /** Where the leading edge starts on the neck, and where it ends on the hand (x out, z back). */
  nose: readonly number[]; front: readonly [number, number];
  /** Panels, from the body outwards. The ribs after the last panel carry single feathers. */
  panels: number;
  /** How far the free edge draws in between two ribs, and how deep a panel bellies, as a share of its width. */
  scallop: readonly number[]; belly: readonly number[];
  /** Stretches across a panel and along its ribs. */
  across: number; along: number;
  /** The point of the leading rib at which the last panel begins on it. */
  leads: number;
  /** What a sail has lost, side by side (0 right): how much is torn off at its free edge at a place across it (shares), and which of its pieces are gone. */
  torn?(side: number, panel: number, u: number): number;
  gone?(side: number, panel: number, u: number, v: number): boolean;
  /** Pieces of a panel, across and along, that throw its shadow. */
  plain?: readonly [number, number];
  /** Width of a single feather before and behind its rib. */
  feather?: { ahead(r: number, v: number): number; behind(r: number, v: number): number };
  ribbons: readonly Ribbon[];
  /** Height of the body below ribbons (m). */
  floor(z: number): number;
  /** Where the cloth can tear. */
  tears?: readonly TearPlan[];
}

const NR = NODES - 1;
/** The strip in front of the arm. */
const FU = 10, FV = 4, FRONT = (FU + 1) * (FV + 1);
const VU = 4, VV = 9, VANE = (VU + 1) * (VV + 1);
/** Stretches across and along a single feather. */
const QU = 4, QV = 12, QUILL = (QU + 1) * (QV + 1);

/** Where the seams go: the right wing stretched out flat, seen from above: [out, back] in metres. */
export interface Plan {
  /** The lacing on the body, then the ribs, each from its root to its end. */
  ribs: [number, number][][];
  /** The free edge of every panel. */
  hems: [number, number][][];
  /** The ribs beyond the last panel, each of which carries a single feather. */
  quills: [number, number][][];
  /** The leading edge from the neck to the hand. */
  edge: [number, number][];
  elbow: [number, number]; wrist: [number, number];
}

/** A sine good enough for waves in cloth, from a table: thousands of them are needed for a picture. */
const TURN = 1024, SINE = Float32Array.from({ length: TURN }, (_, i) => Math.sin((i + 0.5) / TURN * 2 * Math.PI)), PER = TURN / (2 * Math.PI);
const sine = (x: number): number => SINE[(x * PER + 1048576) & (TURN - 1)];

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;

export interface Skin {
  geometry: BufferGeometry;
  plan: Plan;
  /** Shapes one wing. `neck` carries the spot where the leading edge starts. */
  wing(side: number, rig: WingRig, soft: Soft, life: Life, neck: Frame, fold: number): void;
  tail(vanes: readonly Frame[], flex: number, shiver: number, t: number): void;
  /** `sand`: height of the sand under the body at z 0, and how much it rises to the rear. */
  ribbons(rigs: readonly WingRig[], neck: Frame, hub: Frame, life: Life, speed: number, t: number, dt: number, sand?: readonly [number, number]): void;
  /** What is torn or mended, after everything else has its shape. `trunk` says where down is. */
  torn(trunk: Frame, life: Life, t: number, dt: number): void;
  readonly tears: readonly Tear[]; readonly cloth: Cloth;
  /** Tears it (1), mends it bit by bit (down to 0); whether it `ever` was torn decides if a patch is left. */
  tear(n: number, much: number, ever: boolean): void;
  /** To be called when all of it is shaped. */
  done(): void;
  /** So many of its first points belong to the two wings; and where, behind those of the tail, its ribbons begin. */
  readonly wings: readonly [number, number];
  /** The ribbons at the nape are shown. */
  plumes: boolean;
  /** How far these are tied up, 0 to 1: they would beat whoever sits behind the pilot about the ears. */
  tied: number;
  /** Turns to the few triangles that throw the shadow, and back. */
  cast(on: boolean): void;
  /** EDGE_JOINTS frames along the leading edge of each side, x along it, stretched to the next. */
  edges: Frame[][];
}

export function createSkin(own: SkinPlan): Skin {
  const { wing: bones, tail: fan, sheet } = own, RIBS = bones.ribs.length, PANELS = own.panels, FEATHERS = RIBS - PANELS, VANES = fan.vanes, NU = own.across, NV = own.along;
  const PANEL = (NU + 1) * (NV + 1), WING = PANELS * PANEL + FRONT + FEATHERS * QUILL;
  const strips = own.ribbons.map((r) => (r.parts + 1) * 2), WHOLE = 2 * WING + VANES * VANE + strips.reduce((a, b) => a + b, 0);
  const plans = own.tears ?? [], POINTS = WHOLE + plans.reduce((sum, p) => sum + tearPoints(p), 0);
  const position = new Float32Array(POINTS * 3), normal = new Float32Array(POINTS * 3);
  const uv = new Float32Array(POINTS * 2), slack = new Float32Array(POINTS);
  const index: number[] = [], plain: number[] = [], firsts = new Map<number, number>();
  for (let k = WHOLE; k < POINTS; k++) normal[k * 3 + 1] = 1;

  // Rows of points: 0 is the lacing on the body, then the ribs. Position and up direction.
  const lines = new Float64Array((PANELS + 1) * NODES * 6);
  const rest = new Float64Array(PANELS * NODES);
  const spare = [0, 0, 0];

  // Which two points of a rib a place on the panel lies between. The free edge is scalloped.
  // (Both wings may be torn in other places.)
  const SAIL = PANELS * PANEL, row = new Uint8Array(2 * SAIL), part = new Float32Array(2 * SAIL);
  const across = new Float32Array(NU + 1), wave = new Float32Array(NU + 1), along = new Float32Array(2 * SAIL);
  // How far waves and the hem's flutter lift each point, and how far behind the leading edge it lies.
  const loft = new Float32Array(2 * SAIL), whip = new Float32Array(2 * SAIL), behind = new Float32Array(2 * SAIL);
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    // Drawn flat where it leaves the ribs, round in the middle.
    across[i] = (4 * u * (1 - u)) ** 1.35;
    wave[i] = Math.sin(2 * Math.PI * u);
  }
  for (let side = 0; side < 2; side++) for (let p = 0; p < PANELS; p++) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU, v = j / NV, k = side * SAIL + p * PANEL + j * (NU + 1) + i;
    const w = v * (1 - own.scallop[p] * (4 * u * (1 - u)) ** 0.8 * v) * (1 - (own.torn?.(side, p, u) ?? 0) * v * v), at = Math.min(NR - 1e-4, w * NR);
    row[k] = Math.floor(at); part[k] = at - row[k];
    // Tied down where it meets the bones, fullest past the middle, a little tighter at the hem.
    const start = clamp(w / 0.32, 0, 1);
    along[k] = start * (2 - start) * (1 - 0.4 * w ** 4);
    loft[k] = across[i] * start * (0.3 + 0.7 * v);
    whip[k] = across[i] * Math.max(0, (v - 0.55) / 0.45) ** 1.6;
  }

  function readLines(rig: WingRig): void {
    for (let j = 0; j < NODES; j++) {
      own.lacing(j / NR, spare);
      const at = j * 6;
      lines[at] = spare[0]; lines[at + 1] = spare[1]; lines[at + 2] = spare[2];
      lines[at + 3] = 0; lines[at + 4] = 1; lines[at + 5] = 0;
    }
    for (let r = 0; r < PANELS; r++) {
      const from = r === RIBS - 1 ? own.leads : 0, thick = bones.ribs[r].thick;
      for (let j = 0; j < NODES; j++) {
        // The last panel may begin some way along the leading rib.
        const x = from + (NR - from) * j / NR, i = Math.min(NR - 1, x | 0), k = x - i, h = 1 - k, f = rig.ribs[r][i], g = rig.ribs[r][i + 1], at = ((r + 1) * NODES + j) * 6;
        // The cloth is sewn to the underside of the rib, which stands proud of it.
        const under = thick * ribTaper(x / NR) * 0.55, ux = f[3] * h + g[3] * k, uy = f[4] * h + g[4] * k, uz = f[5] * h + g[5] * k;
        lines[at] = f[9] * h + g[9] * k - ux * under; lines[at + 1] = f[10] * h + g[10] * k - uy * under; lines[at + 2] = f[11] * h + g[11] * k - uz * under;
        lines[at + 3] = ux; lines[at + 4] = uy; lines[at + 5] = uz;
      }
    }
  }

  const width = (p: number, j: number): number => {
    const a = (p * NODES + j) * 6, b = a + NODES * 6;
    const x = lines[b] - lines[a], y = lines[b + 1] - lines[a + 1], z = lines[b + 2] - lines[a + 2];
    return Math.sqrt(x * x + y * y + z * z);
  };

  const edges = [0, 1].map(() => Array.from({ length: EDGE_JOINTS }, () => frame()));
  const depth = new Float64Array(NODES), loose = new Float64Array(NODES), second = new Float64Array(NODES);

  function wing(side: number, rig: WingRig, soft: Soft, life: Life, neck: Frame, fold: number): void {
    const m = side === 1 ? -1 : 1, start = side * WING;
    readLines(rig);
    const { waves } = life, kLong = 2 * Math.PI / LONG, kShort = 2 * Math.PI / SHORT, kHem = 2 * Math.PI / HEM;
    const w0 = waves[0] + side * 2, w1 = waves[1] + side * 1.3, w2 = waves[2] + side * 0.7;
    for (let p = 0; p < PANELS; p++) {
      const air = soft.air[p], limp = soft.slack[p];
      // Slack cloth stands up when air presses it and hangs when nothing does. On the way from one
      // to the other it snaps through an S instead of vanishing.
      const way = clamp(air * 2.2 - 0.3, -1, 1), torn = Math.sqrt(1 - way * way);
      for (let j = 0; j < NODES; j++) {
        const w0 = rest[p * NODES + j], w = width(p, j);
        const spare = clamp(1 - w / (w0 + 0.02), 0, 1);
        // The cloth is laced with rubber and draws in by itself; only part of the slack hangs.
        const hang = Math.min(0.3, 0.5 * Math.sqrt(0.4 * w * w0 * spare) * (1 - 0.35 * spare));
        depth[j] = w0 * own.belly[p] * air * (1 - 0.6 * spare) + hang * way;
        second[j] = hang * torn * 0.55;
        loose[j] = spare;
      }
      // Taut cloth hardly stirs; loose cloth lets every wave through. Closed up, there is no room for them.
      const room = clamp(width(p, NR - 1) / rest[p * NODES + NR - 1], 0.12, 1);
      const high = life.ripple * (0.1 + 0.9 * limp) * room, flap = life.flutter * room;
      const a = p * NODES * 6, b = a + NODES * 6, base = start + p * PANEL;
      for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
        const q = side * SAIL + p * PANEL + k, r = row[q], f = part[q], g = 1 - f, u = i / NU, o = 1 - u;
        const a0 = a + r * 6, a1 = a0 + 6, b0 = b + r * 6, b1 = b0 + 6;
        const ag = o * g, af = o * f, bg = u * g, bf = u * f;
        const l = loose[r] * g + loose[r + 1] * f;
        const far = behind[q];
        const push = (depth[r] * g + depth[r + 1] * f) * along[q] * across[i]
          + (second[r] * g + second[r + 1] * f) * along[q] * wave[i]
          + high * loft[q] * (sine(far * kLong - w0 + p * 1.3) + 0.55 * sine(far * kShort - w1 + p * 2.9 + u * 1.7))
          + flap * whip[q] * sine(far * kHem - w2 + p * 2.1);
        const at = (base + k) * 3;
        const nx = lines[a0 + 3] * ag + lines[a1 + 3] * af + lines[b0 + 3] * bg + lines[b1 + 3] * bf;
        const ny = lines[a0 + 4] * ag + lines[a1 + 4] * af + lines[b0 + 4] * bg + lines[b1 + 4] * bf;
        const nz = lines[a0 + 5] * ag + lines[a1 + 5] * af + lines[b0 + 5] * bg + lines[b1 + 5] * bf;
        position[at] = m * (lines[a0] * ag + lines[a1] * af + lines[b0] * bg + lines[b1] * bf + nx * push);
        position[at + 1] = lines[a0 + 1] * ag + lines[a1 + 1] * af + lines[b0 + 1] * bg + lines[b1 + 1] * bf + ny * push;
        position[at + 2] = lines[a0 + 2] * ag + lines[a1 + 2] * af + lines[b0 + 2] * bg + lines[b1 + 2] * bf + nz * push;
        slack[base + k] = Math.min(1, l * 1.5 + 0.8 * limp);
      }
      normals(base, NU, NV, m);
    }
    front(start + PANELS * PANEL, side, rig, soft.air[0], soft.slack[0] * life.ripple, w0, neck, m);
    for (let q = 0; q < FEATHERS; q++) feather(start + PANELS * PANEL + FRONT + q * QUILL, PANELS + q, rig, soft, life, w2 + q * 1.9, m);
    gather(side, clamp(fold, 0, 1));
  }

  /** One feather on its own rib: stiff in front of it, soft behind, so that its rear edge gives way to the air. */
  function feather(base: number, r: number, rig: WingRig, soft: Soft, life: Life, run: number, m: number): void {
    const { ahead, behind } = own.feather!, frames = rig.ribs[r], air = soft.ribs[r], flap = 0.004 + 1.3 * life.flutter + 0.022 * life.wind;
    for (let j = 0; j <= QV; j++) {
      const v = j / QV, x = v * NR, i = Math.min(NR - 1, x | 0), k = x - i, h = 1 - k, f = frames[i], g = frames[i + 1];
      const lead = ahead(r, v), rear = behind(r, v);
      for (let n = 0; n <= QU; n++) {
        const s = n / QU * 2 - 1, z = s < 0 ? s * lead : s * rear, far = Math.abs(s);
        const y = -0.12 * far * z * (s < 0 ? -1 : 1) + (s > 0 ? s * rear * (0.5 * air * v) + s * v * flap * sine(v * 9 + s - run) : 0);
        const at = (base + j * (QU + 1) + n) * 3;
        position[at] = m * (f[9] * h + g[9] * k + (f[3] * h + g[3] * k) * y + (f[6] * h + g[6] * k) * z);
        position[at + 1] = f[10] * h + g[10] * k + (f[4] * h + g[4] * k) * y + (f[7] * h + g[7] * k) * z;
        position[at + 2] = f[11] * h + g[11] * k + (f[5] * h + g[5] * k) * y + (f[8] * h + g[8] * k) * z;
      }
    }
    // Across a feather runs from front to rear, across a panel from the body outwards: the other way round.
    normals(base, QU, QV, -m);
  }

  /** The ribbons at the nape are shown, and the wing reaches to the neck: not so from within. */
  let plumes = true, tied = 0;
  /** The strip between the leading edge and the arm. */
  function front(base: number, side: number, rig: WingRig, air: number, high: number, run: number, neck: Frame, m: number): void {
    const { arm, fore, hand, inner } = rig, long = bones.forearm, [fx0, fz0] = own.front, { nose } = own;
    // The leading edge runs from the body to the front of the hand.
    const ex = hand[9] + hand[0] * fx0 + hand[6] * fz0, ey = hand[10] + hand[1] * fx0 + hand[7] * fz0, ez = hand[11] + hand[2] * fx0 + hand[8] * fz0;
    const wx = fore[9] + fore[0] * long, wy = fore[10] + fore[1] * long, wz = fore[11] + fore[2] * long;
    const list = edges[side];
    // The neck turns, and with it the place where the edge is made fast. The left side sees it mirrored.
    const hx = nose[0] * m;
    let nx = m * (neck[9] + neck[0] * hx + neck[3] * nose[1] + neck[6] * nose[2]), ny = neck[10] + neck[1] * hx + neck[4] * nose[1] + neck[7] * nose[2], nz = neck[11] + neck[2] * hx + neck[5] * nose[1] + neck[8] * nose[2];
    // (From within there is no neck: it begins at the shoulder.)
    if (!plumes) { const at = bones.shoulder; nx = at.x + 0.12 * long / 2; ny = at.y + 0.02; nz = at.z - 0.2 * long / 2; }
    for (let i = 0; i <= FU; i++) {
      const u = i / FU;
      // The rear side follows the arm to the elbow and the forearm to the wrist.
      let bx, by, bz;
      if (u < 0.4) {
        const k = u / 0.4;
        bx = arm[9] + (fore[9] - arm[9]) * k; by = arm[10] + (fore[10] - arm[10]) * k; bz = arm[11] + (fore[11] - arm[11]) * k;
      } else {
        const k = (u - 0.4) / 0.6;
        bx = fore[9] + (wx - fore[9]) * k; by = fore[10] + (wy - fore[10]) * k; bz = fore[11] + (wz - fore[11]) * k;
      }
      // The edge is a taut line that the air bends back and up a little.
      const bow = 4 * u * (1 - u);
      const fx = nx + (ex - nx) * u, fy = ny + (ey - ny) * u + bow * (0.03 + 0.05 * air), fz = nz + (ez - nz) * u + bow * 0.05;
      for (let j = 0; j <= FV; j++) {
        const v = j / FV, k = base + j * (FU + 1) + i, at = k * 3;
        // Drawn over the arm's front like the skin in a bird's elbow: arched, highest near the arm.
        const deep = Math.min(1, Math.hypot(bx - fx, by - fy, bz - fz));
        const up = v * (1 - v) * ((0.34 + 0.25 * air) * deep + 3.4 * high * bow * sine(v * 5.2 + u * 2.2 - run));
        position[at] = m * (fx + (bx - fx) * v + inner[3] * up);
        position[at + 1] = fy + (by - fy) * v + inner[4] * up;
        position[at + 2] = fz + (bz - fz) * v + inner[5] * up;
        slack[k] = 0.3;
      }
    }
    for (let e = 0; e < EDGE_JOINTS; e++) {
      const i = Math.round((e / (EDGE_JOINTS - 1)) * FU), i1 = Math.min(FU, Math.round(((e + 1) / (EDGE_JOINTS - 1)) * FU));
      const a = (base + i) * 3, b = (base + i1) * 3, f = list[e];
      if (i1 > i) {
        const d = aim(f, position[a] * m, position[a + 1], position[a + 2], position[b] * m, position[b + 1], position[b + 2], 0, 1, 0);
        f[0] *= d; f[1] *= d; f[2] *= d;
      } else {
        copy(f, list[e - 1]);
        f[9] = position[a] * m; f[10] = position[a + 1]; f[11] = position[a + 2];
      }
    }
    normals(base, FU, FV, m);
  }

  // Folding pushes the cloth in front of the arm together from both sides. Its paint would be
  // squeezed to streaks, so it is laid on anew at its true width: the rest hides in the folds.
  const shut = [-1, -1];
  let laid = true;
  function gather(side: number, fold: number): void {
    const k = fold * fold * (3 - 2 * fold);
    if (Math.abs(k - shut[side]) < 0.004) return;
    shut[side] = k;
    const base = side * WING + PANELS * PANEL, mid = (restX[0] + restX[FU]) / 2 - 0.2, reach = 0.22 * (bones.arm + bones.forearm);
    for (let j = 0; j <= FV; j++) for (let i = 0; i <= FU; i++) {
      const q = base + j * (FU + 1) + i, flat = restX[j * (FU + 1) + i], x = flat + (mid + reach * (i / FU - 0.5) - flat) * k;
      uv[q * 2] = wingU(sheet, x);
    }
    laid = true;
  }

  /** Upward normals of one patch from its neighbouring points. */
  function normals(base: number, nu: number, nv: number, m: number): void {
    const w = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = base + j * w + i;
      const l = (i > 0 ? k - 1 : k) * 3, r = (i < nu ? k + 1 : k) * 3, a = (j > 0 ? k - w : k) * 3, b = (j < nv ? k + w : k) * 3;
      const ax = position[r] - position[l], ay = position[r + 1] - position[l + 1], az = position[r + 2] - position[l + 2];
      const bx = position[b] - position[a], by = position[b + 1] - position[a + 1], bz = position[b + 2] - position[a + 2];
      let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax;
      // (Where cloth is folded onto itself there is no direction: a phone's graphics card would answer with black holes.)
      const l2 = x * x + y * y + z * z;
      if (l2 < 1e-16) { normal[k * 3] = 0; normal[k * 3 + 1] = 1; normal[k * 3 + 2] = 0; continue; }
      const s = m / Math.sqrt(l2);
      normal[k * 3] = x * s; normal[k * 3 + 1] = y * s; normal[k * 3 + 2] = z * s;
    }
  }

  // Vanes keep their shape; it is worked out once and carried along by their quills.
  const paddle = new Float64Array(VANES * VANE * 6);
  let longest = 0, widest = 0;
  for (let k = 0; k < VANES; k++) { longest = Math.max(longest, fan.length(k)); for (let v = 0; v <= 1; v += 0.05) widest = Math.max(widest, fan.half(k, v)); }
  for (let k = 0; k < VANES; k++) {
    const L = fan.length(k);
    for (let j = 0; j <= VV; j++) for (let i = 0; i <= VU; i++) {
      const s = (i / VU) * 2 - 1, at = (k * VANE + j * (VU + 1) + i) * 6;
      // Closer together towards the round end.
      const v = Math.sin((j / VV) * Math.PI / 2), vv = 0.05 + 0.95 * v, half = fan.half(k, vv);
      paddle[at] = vv * L;
      paddle[at + 1] = -0.16 * Math.abs(s) ** 1.4 * half;
      paddle[at + 2] = s * half + fan.curve(k, vv);
      // Leans outwards from the quill like the roof of a tent.
      const ny = 1, nz = 0.2 * Math.sign(s) * Math.abs(s) ** 0.4, l = Math.hypot(ny, nz);
      paddle[at + 3] = 0; paddle[at + 4] = ny / l; paddle[at + 5] = nz / l;
    }
  }

  function tail(vanes: readonly Frame[], flex: number, shiver: number, t: number): void {
    const start = 2 * WING;
    for (let k = 0; k < VANES; k++) {
      const f = vanes[k];
      for (let q = 0; q < VANE; q++) {
        const at = (k * VANE + q) * 6, to = (start + k * VANE + q) * 3;
        const x = paddle[at], z = paddle[at + 2], share = x / longest;
        const y = paddle[at + 1] + flex * share * share + (0.004 + 0.03 * shiver) * Math.abs(z) * 3 * sine(x * 5 - t * 31 + k * 2.3);
        const ny = paddle[at + 4], nz = paddle[at + 5], nx = -flex * share;
        for (let c = 0; c < 3; c++) {
          position[to + c] = f[c] * x + f[3 + c] * y + f[6 + c] * z + f[9 + c];
          normal[to + c] = f[c] * nx + f[3 + c] * ny + f[6 + c] * nz;
        }
      }
    }
  }

  // Where the end each ribbon is made fast at was a picture ago, and how fast it rises: the ribbon stays behind.
  const held = new Float64Array(own.ribbons.length * 2);
  let known = false;
  function ribbons(rigs: readonly WingRig[], neck: Frame, hub: Frame, life: Life, speed: number, t: number, dt: number, sand?: readonly [number, number]): void {
    let base = 2 * WING + VANES * VANE;
    const { wind } = life, blown = Math.sqrt(wind);
    for (let n = 0; n < own.ribbons.length; n++) {
      const r = own.ribbons[n], m = r.side ? -1 : 1, on = r.on;
      if (on === "neck" && !plumes) { position.fill(0, base * 3, (base + strips[n]) * 3); base += strips[n]; continue; }
      let x = r.at[0], y = r.at[1], z = r.at[2];
      if (typeof on === "number") { const f = rigs[r.side].ribs[on][NR], out = x; x = m * (f[9] + f[0] * out); y += f[10] + f[1] * out; z += f[11] + f[2] * out; }
      else if (on !== "body") {
        const f = on === "neck" ? neck : hub, px = x, py = y, pz = z;
        x = f[9] + f[0] * px + f[3] * py + f[6] * pz; y = f[10] + f[1] * px + f[4] * py + f[7] * pz; z = f[11] + f[2] * px + f[5] * py + f[8] * pz;
      }
      if (dt > 0) { const rise = known ? clamp((y - held[n * 2]) / dt, -25, 25) : 0; held[n * 2 + 1] += (rise - held[n * 2 + 1]) * (1 - Math.exp(-18 * dt)); held[n * 2] = y; }
      // It points where the air goes; without any it hangs.
      const long = on === "neck" && r.at[1] > 0 ? r.length * (1 - 0.76 * tied) : r.length, step = long / r.parts, rise = held[n * 2 + 1] / Math.max(14, speed), free = typeof on === "number", w = r.wide / 2;
      const heavy = r.heavy ?? 0, run = (9 * t + 13 * life.blown) * (1 - 0.45 * heavy) + n * 2.4, high = (0.05 + 0.34 * wind * (free ? 1 : 0.62)) * (1 - 0.6 * heavy), short = (free ? 2.6 : 1.5) + 2.4 / r.length;
      for (let i = 0; i <= r.parts; i++) {
        const s = i / r.parts, k = (base + i * 2) * 3;
        // The slope of a wave that runs along it and grows towards the free end.
        const swing = high * (0.25 + 0.75 * s), lean = swing * (sine(s * r.length * short - run) + 0.4 * sine(s * r.length * short * 1.7 - run * 1.6 + n));
        const down = 1 - blown * (0.93 - 0.1 * s) * (1 - 0.32 * heavy), dy = -down * 1.1 - rise * (1 - 0.6 * s) + lean, dx = -life.aside * 0.3 * s * wind + 0.5 * swing * sine(s * r.length * short * 0.6 - run * 0.55 + n * 1.3), dz = 0.12 + blown;
        const l = step / Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (i > 0) { x += dx * l; y += dy * l; z += dz * l; }
        if (!free) { const low = own.floor(z) + 0.03; if (y < low) y = low; }
        if (sand) { const low = sand[0] + sand[1] * z + 0.02; if (y < low) y = low; }
        // It turns about its length a little, so that now its face shows and now its edge.
        const roll = 1.9 * swing * sine(s * r.length * 1.7 - run * 0.4 + n * 0.8), c = w * (1 - 0.5 * roll * roll), d = w * roll, e = (s > 0.999 ? 0.35 : 1) * (r.links && i % 2 ? 0.34 : 1) * (r.ragged ? (1 - 0.62 * s) * (0.62 + 0.38 * sine(i * 2.31 + n * 1.7)) + 0.04 : 1);
        position[k] = x - c * e; position[k + 1] = y - d * e; position[k + 2] = z;
        position[k + 3] = x + c * e; position[k + 4] = y + d * e; position[k + 5] = z;
        const q = dy / dz, len = 1 / Math.sqrt(1 + q * q + roll * roll);
        normal[k] = normal[k + 3] = -roll * len; normal[k + 1] = normal[k + 4] = len; normal[k + 2] = normal[k + 5] = -q * len;
      }
      base += strips[n];
    }
    if (dt > 0) known = true;
  }

  // Everything below happens once: widths, texture coordinates and triangles of the wing at rest.
  const still: WingSide = { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0 };
  const calm = softSide(RIBS), quiet = { waves: new Float64Array(3), ripple: 0, flutter: 0, wind: 0 } as unknown as Life, straight = frame();
  const restX = new Float64Array(FRONT), coat = new BufferAttribute(uv, 2);
  coat.setUsage(DynamicDrawUsage);
  const rig = createRig(bones);
  solve(bones, rig, still, 0, 0, 0);
  readLines(rig);
  for (let p = 0; p < PANELS; p++) for (let j = 0; j < NODES; j++) rest[p * NODES + j] = width(p, j);

  const flat = (k: number): [number, number] => [position[k * 3], position[k * 3 + 2]];
  for (let side = 1; side >= 0; side--) {
    wing(side, rig, calm, quiet, straight, 0);
    for (let k = 0; k < SAIL; k++) { const at = (side * WING + k) * 3; behind[side * SAIL + k] = position[at + 2] + 0.3 * Math.abs(position[at]); }
  }
  for (let k = 0; k < FRONT; k++) restX[k] = position[(PANELS * PANEL + k) * 3];
  shut[0] = shut[1] = -1;
  const plan: Plan = {
    ribs: Array.from({ length: PANELS + 1 }, (_, r) => Array.from({ length: NODES }, (_, j): [number, number] => [lines[(r * NODES + j) * 6], lines[(r * NODES + j) * 6 + 2]])),
    hems: Array.from({ length: PANELS }, (_, p) => Array.from({ length: NU + 1 }, (_, i) => flat(p * PANEL + NV * (NU + 1) + i))),
    quills: rig.ribs.slice(PANELS).map((r) => r.map((f): [number, number] => [f[9], f[11]])),
    edge: Array.from({ length: FU + 1 }, (_, i) => flat(PANELS * PANEL + i)),
    elbow: [rig.fore[9], rig.fore[11]], wrist: [rig.hand[9], rig.hand[11]],
  };

  /** Triangles between the points at `us` and `vs` of a patch that is `nu` wide. */
  const net = (out: number[], base: number, nu: number, us: readonly number[], vs: readonly number[], flip: boolean, gone?: (i: number, j: number) => boolean): void => {
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) {
      if (gone?.((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue;
      const a = base + vs[j] * (nu + 1) + us[i], b = base + vs[j] * (nu + 1) + us[i + 1], c = base + vs[j + 1] * (nu + 1) + us[i], d = base + vs[j + 1] * (nu + 1) + us[i + 1];
      if (flip) out.push(a, b, c, b, d, c); else out.push(a, c, b, b, c, d);
    }
  };
  const every = (n: number, parts: number): number[] => Array.from({ length: parts + 1 }, (_, i) => Math.round(i * n / parts));
  /** All of a patch for the eye, and `cu` by `cv` pieces of it for the shadow. */
  const grid = (base: number, nu: number, nv: number, flip: boolean, cu: number, cv: number, gone?: (i: number, j: number) => boolean): void => {
    firsts.set(base, index.length);
    net(index, base, nu, every(nu, nu), every(nv, nv), flip, gone);
    if (cu) net(plain, base, nu, every(nu, cu), every(nv, cv), flip, gone);
  };
  const [plainU, plainV] = own.plain ?? [Math.ceil(NU / 2), 5];
  const S = CLOTH_SIZE;
  for (let side = 0; side < 2; side++) {
    wing(side, rig, calm, quiet, straight, 0);
    for (let k = side * WING; k < side * WING + PANELS * PANEL + FRONT; k++) {
      uv[k * 2] = wingU(sheet, Math.abs(position[k * 3]));
      uv[k * 2 + 1] = wingV(sheet, position[k * 3 + 2], side);
    }
    for (let p = 0; p < PANELS; p++) grid(side * WING + p * PANEL, NU, NV, side === 1, plainU, plainV, own.gone && ((i, j) => own.gone!(side, p, i / NU, j / NV)));
    grid(side * WING + PANELS * PANEL, FU, FV, side === 1, 5, 2);
    for (let q = 0; q < FEATHERS; q++) {
      const base = side * WING + PANELS * PANEL + FRONT + q * QUILL, r = PANELS + q, piece = sheet.pieces[VANES + q], { ahead, behind } = own.feather!;
      let most = 0;
      for (let v = 0; v <= 1; v += 0.05) most = Math.max(most, ahead(r, v), behind(r, v));
      for (let j = 0; j <= QV; j++) for (let i = 0; i <= QU; i++) {
        const k = base + j * (QU + 1) + i, s = i / QU * 2 - 1, v = j / QV, z = s < 0 ? s * ahead(r, v) : s * behind(r, v);
        uv[k * 2] = (piece.x + piece.w * (0.02 + 0.96 * v / LONGER)) / S;
        uv[k * 2 + 1] = (piece.y + piece.h * (0.5 + z / (most * WIDER))) / S;
        slack[k] = 0.15;
      }
      grid(base, QU, QV, side === 0, 2, 4);
    }
  }
  for (let k = 0; k < VANES; k++) {
    const base = 2 * WING + k * VANE, piece = sheet.pieces[k];
    for (let q = 0; q < VANE; q++) {
      const at = (k * VANE + q) * 6, x = paddle[at], z = paddle[at + 2] - fan.curve(k, x / fan.length(k));
      uv[(base + q) * 2] = (piece.x + piece.w * (0.02 + 0.96 * x / (longest * LONGER))) / S;
      uv[(base + q) * 2 + 1] = (piece.y + piece.h * (0.5 + z / (widest * WIDER))) / S;
      slack[base + q] = 0.2;
    }
    grid(base, VU, VV, true, 2, 3);
  }
  own.ribbons.reduce((base, r, k) => {
    const piece = sheet.pieces[r.piece];
    for (let i = 0; i <= r.parts; i++) for (let e = 0; e < 2; e++) {
      const q = base + i * 2 + e;
      uv[q * 2] = (piece.x + piece.w * (0.02 + 0.96 * i / r.parts)) / S;
      uv[q * 2 + 1] = (piece.y + piece.h * (0.12 + 0.76 * e)) / S;
      slack[q] = 0.1;
    }
    grid(base, 1, r.parts, false, 0, 0);
    return base + strips[k];
  }, 2 * WING + VANES * VANE);

  const geometry = new BufferGeometry();
  const moving = (a: Float32Array, size: number): BufferAttribute => {
    const b = new BufferAttribute(a, size);
    b.setUsage(DynamicDrawUsage);
    return b;
  };
  const cloth = { position, normal, uv, slack };
  const pos = moving(position, 3), nor = moving(normal, 3), sl = moving(slack, 1);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("normal", nor);
  geometry.setAttribute("uv", coat);
  geometry.setAttribute("slack", sl);
  // What is torn stands behind everything else: its points, and its triangles before those for the shadow.
  const hostOf = ({ on }: TearPlan): Host => {
    if ("vane" in on) return { base: 2 * WING + on.vane * VANE, nu: VU, nv: VV, flip: true, first: 0 };
    if ("panel" in on) return { base: on.side * WING + on.panel * PANEL, nu: NU, nv: NV, flip: on.side === 1, first: 0 };
    return { base: on.side * WING + PANELS * PANEL + FRONT + (on.feather - PANELS) * QUILL, nu: QU, nv: QV, flip: on.side === 0, first: 0 };
  };
  let next = WHOLE;
  const tears = plans.map((p, n) => { const h = hostOf(p), tear = createTear(p, { ...h, first: firsts.get(h.base)! }, next, 7 + 13 * n); next += tearPoints(p); return tear; });
  const room = tears.reduce((sum, r) => sum + r.room, 0), list = Uint16Array.from([...index, ...new Array<number>(room).fill(0), ...plain]), triangles = new BufferAttribute(list, 1);
  geometry.setIndex(triangles);
  let shown = index.length, harmed = false;
  geometry.setDrawRange(0, shown);
  /** While nothing is torn only the points that are used go to the graphics card. */
  const parts = ([[pos, 3], [nor, 3], [coat, 2], [sl, 1]] as const).map(([a, size]) => ({ a, range: { start: 0, count: WHOLE * size } }));

  return {
    get plumes() { return plumes; }, set plumes(on) { plumes = on; }, get tied() { return tied; }, set tied(much) { tied = much; },
    geometry, wings: [2 * WING, 2 * WING + VANES * VANE], plan, edges, wing, tail, ribbons, tears, cloth,
    tear(n, much, ever) {
      if (!tears[n].set(much, ever)) return;
      shown = index.length; harmed = false;
      for (const r of tears) { r.hide(list, index); shown = r.add(list, shown); harmed ||= r.state > 0; }
      triangles.needsUpdate = true; geometry.setDrawRange(0, shown);
    },
    torn(trunk, life, t, dt) {
      if (harmed) { for (const r of tears) if (r.state) r.update(cloth, trunk, life, t, dt); laid = true; }
    },
    cast(on) { geometry.setDrawRange(on ? index.length + room : 0, on ? plain.length : shown); },
    done() {
      pos.needsUpdate = nor.needsUpdate = sl.needsUpdate = true;
      if (laid) { coat.needsUpdate = true; laid = false; }
      if (!harmed && plans.length) for (const { a, range } of parts) if (!a.updateRanges.length) a.updateRanges.push(range);
    },
  };
}
