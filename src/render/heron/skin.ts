// The skin of the wings and the cloth of the tail: a soft surface worked out anew for every picture.
//
// Between two neighbouring ribs hangs one panel. Its points lie on straight lines from rib to rib
// and are then pushed out of that plane: by the air that fills it, by its own slack when the ribs
// come together, and by ripples where nothing pulls it tight. Nothing here allocates.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three";
import type { WingSide } from "../../core/types";
import { aim, copy, frame, type Frame } from "./frame";
import { lacing, onHull } from "./hull";
import { EDGE_JOINTS, VANES } from "./joints";
import { FOREARM, NODES, RIBS, createRig, ribTaper, ribThick, solve, type WingRig } from "./rig";
import { vaneHalf, vaneLength } from "./tail";
import type { Plan } from "./paint-cloth";

/** Points across a panel and along its ribs. */
const NU = 8, NV = NODES - 1;
const PANEL = (NU + 1) * (NV + 1);
/** The strip in front of the arm. */
const FU = 10, FV = 4;
const FRONT = (FU + 1) * (FV + 1);
const WING = RIBS * PANEL + FRONT;
const VU = 4, VV = 9;
const VANE = (VU + 1) * (VV + 1);
export const SKIN_POINTS = 2 * WING + VANES * VANE;

/** How far the free edge draws in between two ribs, panel by panel from the body outwards. */
const SCALLOP = [0.06, 0.065, 0.075, 0.12, 0.13, 0.13];
/** How deep a panel bellies when the air fills it, as a share of its width. */
const BELLY = [0.075, 0.095, 0.1, 0.1, 0.1, 0.09];

/** The wing cloth on its painted sheet: metres of the stretched-out wing to texture coordinates. */
export const SHEET = { x0: 0.2, x1: 7.9, z0: -0.95, z1: 3.15, rows: 440, tailRows: 144, size: 1024 };

/** Where the leading edge starts: on the neck, so that body and wing flow into each other. */
const NOSE = onHull(-1.02, 74 * Math.PI / 180, 0.01, [0, 0, 0]);

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;

export interface Skin {
  geometry: BufferGeometry;
  /** Where the seams go: the right wing stretched out flat. */
  plan: Plan;
  /** Shapes one wing; `edge` receives the points of the leading edge for its leather roll. */
  wing(side: number, rig: WingRig, pose: WingSide, speed: number, shiver: number, t: number): void;
  tail(vanes: readonly Frame[], flex: number, shiver: number, t: number): void;
  /** EDGE_JOINTS frames along the leading edge of each side, x along it, stretched to the next. */
  edges: Frame[][];
}

export function createSkin(): Skin {
  const position = new Float32Array(SKIN_POINTS * 3), normal = new Float32Array(SKIN_POINTS * 3);
  const uv = new Float32Array(SKIN_POINTS * 2), slack = new Float32Array(SKIN_POINTS);
  const index = new Uint16Array((2 * (RIBS * NU * NV + FU * FV) + VANES * VU * VV) * 6);

  // Rows of points: 0 is the lacing on the body, then the ribs. Position and up direction.
  const lines = new Float64Array((RIBS + 1) * NODES * 6);
  const rest = new Float64Array(RIBS * NODES);
  const spare = [0, 0, 0];

  // Which two points of a rib a place on the panel lies between. The free edge is scalloped.
  const row = new Uint8Array(RIBS * PANEL), part = new Float32Array(RIBS * PANEL);
  const across = new Float32Array(NU + 1), wave = new Float32Array(NU + 1), along = new Float32Array(RIBS * PANEL);
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    // Drawn flat where it leaves the ribs, round in the middle.
    across[i] = (4 * u * (1 - u)) ** 1.35;
    wave[i] = Math.sin(2 * Math.PI * u);
  }
  for (let p = 0; p < RIBS; p++) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU, v = j / NV, k = p * PANEL + j * (NU + 1) + i;
    const w = v * (1 - SCALLOP[p] * (4 * u * (1 - u)) ** 0.8 * v), at = Math.min(NV - 1e-4, w * NV);
    row[k] = Math.floor(at); part[k] = at - row[k];
    // Tied down where it meets the bones, fullest past the middle, a little tighter at the hem.
    const start = clamp(w / 0.32, 0, 1);
    along[k] = start * (2 - start) * (1 - 0.4 * w ** 4);
  }

  function readLines(rig: WingRig): void {
    for (let j = 0; j < NODES; j++) {
      lacing(j / NV, spare);
      const at = j * 6;
      lines[at] = spare[0]; lines[at + 1] = spare[1]; lines[at + 2] = spare[2];
      lines[at + 3] = 0; lines[at + 4] = 1; lines[at + 5] = 0;
    }
    for (let r = 0; r < RIBS; r++) for (let j = 0; j < NODES; j++) {
      const f = rig.ribs[r][j], at = ((r + 1) * NODES + j) * 6;
      // The cloth is sewn to the underside of the rib, which stands proud of it.
      const under = ribThick(r) * ribTaper(j / NV) * 0.55;
      lines[at] = f[9] - f[3] * under; lines[at + 1] = f[10] - f[4] * under; lines[at + 2] = f[11] - f[5] * under;
      lines[at + 3] = f[3]; lines[at + 4] = f[4]; lines[at + 5] = f[5];
    }
  }

  const width = (p: number, j: number): number => {
    const a = (p * NODES + j) * 6, b = a + NODES * 6;
    return Math.hypot(lines[b] - lines[a], lines[b + 1] - lines[a + 1], lines[b + 2] - lines[a + 2]);
  };

  const edges = [0, 1].map(() => Array.from({ length: EDGE_JOINTS }, () => frame()));
  const depth = new Float64Array(NODES), loose = new Float64Array(NODES), second = new Float64Array(NODES);

  function wing(side: number, rig: WingRig, pose: WingSide, speed: number, shiver: number, t: number): void {
    const m = side === 1 ? -1 : 1, start = side * WING;
    readLines(rig);
    const air = clamp(pose.billow, -1.3, 1.6);
    // Slack cloth stands up when air presses it and hangs when nothing does. On the way from one
    // to the other it snaps through an S instead of vanishing.
    const way = clamp(air * 2.2 - 0.3, -1, 1), torn = Math.sqrt(1 - way * way);
    const rush = 9 + speed * 0.35, lost = 1 - Math.min(1, Math.abs(air));
    for (let p = 0; p < RIBS; p++) {
      for (let j = 0; j < NODES; j++) {
        const w0 = rest[p * NODES + j], w = width(p, j);
        const spare = clamp(1 - w / (w0 + 0.02), 0, 1);
        // The cloth is laced with rubber and draws in by itself; only part of the slack hangs.
        const hang = Math.min(0.3, 0.5 * Math.sqrt(0.4 * w * w0 * spare) * (1 - 0.35 * spare));
        depth[j] = w0 * BELLY[p] * air * (1 - 0.6 * spare) + hang * way;
        second[j] = hang * torn * 0.55;
        loose[j] = spare;
      }
      const a = p * NODES * 6, b = a + NODES * 6, base = start + p * PANEL;
      for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
        const q = p * PANEL + k, r = row[q], f = part[q], g = 1 - f, u = i / NU, o = 1 - u;
        const a0 = a + r * 6, a1 = a0 + 6, b0 = b + r * 6, b1 = b0 + 6;
        const ag = o * g, af = o * f, bg = u * g, bf = u * f;
        const l = loose[r] * g + loose[r + 1] * f;
        const free = (0.006 + 0.05 * l * (0.4 + 0.6 * lost) + 0.035 * shiver) * along[q] * across[i];
        const v = r + f;
        const push = (depth[r] * g + depth[r + 1] * f) * along[q] * across[i]
          + (second[r] * g + second[r + 1] * f) * along[q] * wave[i]
          + free * Math.sin(v * 1.15 - t * rush + p * 1.7 + u * 2.4 + side * 2);
        const at = (base + k) * 3;
        const nx = lines[a0 + 3] * ag + lines[a1 + 3] * af + lines[b0 + 3] * bg + lines[b1 + 3] * bf;
        const ny = lines[a0 + 4] * ag + lines[a1 + 4] * af + lines[b0 + 4] * bg + lines[b1 + 4] * bf;
        const nz = lines[a0 + 5] * ag + lines[a1 + 5] * af + lines[b0 + 5] * bg + lines[b1 + 5] * bf;
        position[at] = m * (lines[a0] * ag + lines[a1] * af + lines[b0] * bg + lines[b1] * bf + nx * push);
        position[at + 1] = lines[a0 + 1] * ag + lines[a1 + 1] * af + lines[b0 + 1] * bg + lines[b1 + 1] * bf + ny * push;
        position[at + 2] = lines[a0 + 2] * ag + lines[a1 + 2] * af + lines[b0 + 2] * bg + lines[b1 + 2] * bf + nz * push;
        slack[base + k] = Math.min(1, l * 1.6 + 0.25 * lost);
      }
      normals(base, NU, NV, m);
    }
    front(start + RIBS * PANEL, side, rig, air, m);
  }

  /** The strip between the leading edge and the arm. */
  function front(base: number, side: number, rig: WingRig, air: number, m: number): void {
    const { arm, fore, hand, inner } = rig;
    // The leading edge runs from the body to the front of the hand.
    const ex = hand[9] + hand[0] * 0.3 - hand[6] * 0.16, ey = hand[10] + hand[1] * 0.3 - hand[7] * 0.16, ez = hand[11] + hand[2] * 0.3 - hand[8] * 0.16;
    const wx = fore[9] + fore[0] * FOREARM, wy = fore[10] + fore[1] * FOREARM, wz = fore[11] + fore[2] * FOREARM;
    const list = edges[side];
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
      const fx = NOSE[0] + (ex - NOSE[0]) * u, fy = NOSE[1] + (ey - NOSE[1]) * u + bow * (0.03 + 0.05 * air), fz = NOSE[2] + (ez - NOSE[2]) * u + bow * 0.05;
      for (let j = 0; j <= FV; j++) {
        const v = j / FV, k = base + j * (FU + 1) + i, at = k * 3;
        // Drawn over the arm's front like the skin in a bird's elbow: arched, highest near the arm.
        const up = v * (1 - v) * (0.34 + 0.25 * air) * Math.min(1, Math.hypot(bx - fx, by - fy, bz - fz));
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

  /** Upward normals of one patch from its neighbouring points. */
  function normals(base: number, nu: number, nv: number, m: number): void {
    const w = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = base + j * w + i;
      const l = (i > 0 ? k - 1 : k) * 3, r = (i < nu ? k + 1 : k) * 3, a = (j > 0 ? k - w : k) * 3, b = (j < nv ? k + w : k) * 3;
      const ax = position[r] - position[l], ay = position[r + 1] - position[l + 1], az = position[r + 2] - position[l + 2];
      const bx = position[b] - position[a], by = position[b + 1] - position[a + 1], bz = position[b + 2] - position[a + 2];
      let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax;
      const s = m / (Math.sqrt(x * x + y * y + z * z) || 1);
      normal[k * 3] = x * s; normal[k * 3 + 1] = y * s; normal[k * 3 + 2] = z * s;
    }
  }

  // Vanes keep their shape; it is worked out once and carried along by their quills.
  const paddle = new Float64Array(VANES * VANE * 6);
  for (let k = 0; k < VANES; k++) {
    const L = vaneLength(k);
    for (let j = 0; j <= VV; j++) for (let i = 0; i <= VU; i++) {
      const s = (i / VU) * 2 - 1, at = (k * VANE + j * (VU + 1) + i) * 6;
      // Closer together towards the round end.
      const v = Math.sin((j / VV) * Math.PI / 2), vv = 0.05 + 0.95 * v, half = vaneHalf(vv);
      paddle[at] = vv * L;
      paddle[at + 1] = -0.16 * Math.abs(s) ** 1.4 * half;
      paddle[at + 2] = s * half;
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
        const x = paddle[at], z = paddle[at + 2], share = x / 2.5;
        const y = paddle[at + 1] + flex * share * share + (0.004 + 0.03 * shiver) * Math.abs(z) * 3 * Math.sin(x * 5 - t * 31 + k * 2.3);
        const ny = paddle[at + 4], nz = paddle[at + 5], nx = -flex * share;
        for (let c = 0; c < 3; c++) {
          position[to + c] = f[c] * x + f[3 + c] * y + f[6 + c] * z + f[9 + c];
          normal[to + c] = f[c] * nx + f[3 + c] * ny + f[6 + c] * nz;
        }
      }
    }
  }

  // Everything below happens once: widths, texture coordinates and triangles of the wing at rest.
  const still: WingSide = { flap: 0, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0 };
  const rig = createRig();
  solve(rig, still, 0, 0, 0);
  readLines(rig);
  for (let p = 0; p < RIBS; p++) for (let j = 0; j < NODES; j++) rest[p * NODES + j] = width(p, j);

  const flat = (k: number): [number, number] => [position[k * 3], position[k * 3 + 2]];
  wing(0, rig, still, 0, 0, 0);
  const plan: Plan = {
    ribs: Array.from({ length: RIBS + 1 }, (_, r) => Array.from({ length: NODES }, (_, j): [number, number] => [lines[(r * NODES + j) * 6], lines[(r * NODES + j) * 6 + 2]])),
    hems: Array.from({ length: RIBS }, (_, p) => Array.from({ length: NU + 1 }, (_, i) => flat(p * PANEL + NV * (NU + 1) + i))),
    edge: Array.from({ length: FU + 1 }, (_, i) => flat(RIBS * PANEL + i)),
    elbow: [rig.fore[9], rig.fore[11]], wrist: [rig.hand[9], rig.hand[11]],
  };

  let n = 0;
  const grid = (base: number, nu: number, nv: number, flip: boolean): void => {
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i, b = a + 1, c = a + w, d = c + 1;
      if (flip) { index[n++] = a; index[n++] = b; index[n++] = c; index[n++] = b; index[n++] = d; index[n++] = c; }
      else { index[n++] = a; index[n++] = c; index[n++] = b; index[n++] = b; index[n++] = c; index[n++] = d; }
    }
  };
  const S = SHEET;
  for (let side = 0; side < 2; side++) {
    wing(side, rig, still, 0, 0, 0);
    for (let k = side * WING; k < (side + 1) * WING; k++) {
      const x = Math.abs(position[k * 3]), z = position[k * 3 + 2];
      uv[k * 2] = (x - S.x0) / (S.x1 - S.x0);
      uv[k * 2 + 1] = ((z - S.z0) / (S.z1 - S.z0) + side) * (S.rows / S.size);
    }
    for (let p = 0; p < RIBS; p++) grid(side * WING + p * PANEL, NU, NV, side === 1);
    grid(side * WING + RIBS * PANEL, FU, FV, side === 1);
  }
  for (let k = 0; k < VANES; k++) {
    const base = 2 * WING + k * VANE;
    for (let q = 0; q < VANE; q++) {
      const at = (k * VANE + q) * 6;
      uv[(base + q) * 2] = ((k % 3) + 0.02 + 0.96 * paddle[at] / 2.55) / 3;
      uv[(base + q) * 2 + 1] = (2 * S.rows + (Math.floor(k / 3) + 0.5 + paddle[at + 2] / 0.56) * (S.tailRows / 3)) / S.size;
      slack[base + q] = 0.2;
    }
    grid(base, VU, VV, true);
  }

  const geometry = new BufferGeometry();
  const moving = (a: Float32Array, size: number): BufferAttribute => {
    const b = new BufferAttribute(a, size);
    b.setUsage(DynamicDrawUsage);
    return b;
  };
  const pos = moving(position, 3), nor = moving(normal, 3), sl = moving(slack, 1);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("normal", nor);
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  geometry.setAttribute("slack", sl);
  geometry.setIndex(new BufferAttribute(index, 1));

  return {
    geometry, plan, edges,
    wing,
    tail(vanes, flex, shiver, t) {
      tail(vanes, flex, shiver, t);
      pos.needsUpdate = nor.needsUpdate = sl.needsUpdate = true;
    },
  };
}
