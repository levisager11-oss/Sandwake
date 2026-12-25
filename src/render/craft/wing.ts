// The hard parts of a wing: bearing, arm, elbow, the two rods of the forearm, wrist, hand, ribs, and
// the rams and wires that move them. Built for the right side; the left is mirrored. All lengths
// come from the aircraft's plan; thicknesses are the Heron's times how stout it is.
import type { Cells, CellName } from "./cells";
import { aim, frame, place } from "./frame";
import { ARM, EDGE, EDGE_JOINTS, FORE, HAND, RAM, RIB, RIB_JOINTS, WIRE } from "./joints";
import type { Ram } from "./kit";
import { bar, bolts, pin, teardrop, tubeThrough } from "./parts";
import { ribTaper, type WingPlan } from "./rig";
import { FULL, type Solid, type Stop } from "./solid";

export interface Bones {
  plan: WingPlan; rams: readonly Ram[];
  lacing(t: number, out: number[]): number[];
  stout: number;
  /** Half the length of the bearing at the shoulder (m). */
  bearing: number;
  /** What the arm, the rods of the forearm and the ribs are made of. */
  made: { arm: CellName; rods: readonly [CellName, CellName]; ribs: CellName; rings: CellName };
  /** Outline of the two plates of the hand, that carry the pins of its ribs. */
  palm: readonly (readonly [number, number])[];
  /** Corners round a rib, rings on it, and how much lies in a ring. */
  sides: number; rings(r: number): readonly number[];
  /** Height of the elbow's pulley. */
  pulley: number;
  /** Ribs may end in a thorn that stands out beyond the hem (m). */
  thorn?(r: number): number;
}

const g = frame();

/** `j` is the first joint of this side. */
export function buildWing(s: Solid, side: number, j: number, cells: Cells, own: Bones): void {
  const { rams, stout: k, bearing: b } = own;
  s.mirror = side === 1;
  s.shade = 1;

  // On the body: the bearing the whole wing turns in, held between the two hoops of the yoke.
  s.bone = 0;
  const { x: sx, y: sy } = own.plan.shoulder;
  aim(g, sx, sy, -b, sx, sy, b, 0, 1, 0);
  s.cell = cells.bronze;
  for (const from of [0, 2 * b - 0.155 * k]) s.place(g).turned([{ x: from, r: 0.1 * k }, { x: from + 0.01 * k, r: 0.17 * k }, { x: from + 0.03 * k, r: 0.19 * k }, { x: from + 0.13 * k, r: 0.19 * k }, { x: from + 0.15 * k, r: 0.17 * k }, { x: from + 0.155 * k, r: 0.1 * k }], 14);
  s.cell = cells.rod;
  s.place(g).turned([{ x: -0.05 * k, r: 0.05 * k }, { x: -0.03 * k, r: 0.07 * k }, { x: 2 * b + 0.03 * k, r: 0.07 * k }, { x: 2 * b + 0.05 * k, r: 0.05 * k }], 10);
  // Lugs for the rams.
  s.cell = cells.steel;
  for (const ram of rams) {
    const [x, y, z] = ram.from;
    aim(g, x, y, z - 0.09 * k, x, y, z + 0.09 * k, 0, 1, 0);
    s.place(g).turned([{ x: 0, r: ram.r * 0.9 }, { x: 0.03 * k, r: ram.r * 1.05 }, { x: 0.15 * k, r: ram.r * 1.05 }, { x: 0.18 * k, r: ram.r * 0.9 }], 10);
  }

  // The skin is laced to a leather roll along the flank.
  s.cell = cells.leather;
  const roll: number[][] = [];
  for (let i = 0; i <= 12; i++) roll.push([...own.lacing(i / 12, [0, 0, 0])]);
  tubeThrough(s, roll, (t) => (0.045 - 0.015 * t) * k, 6);

  buildArm(s, j, cells, own);
  buildForearm(s, j, cells, own);
  buildHand(s, j, cells, own);
  for (let r = 0; r < own.plan.ribs.length; r++) buildRib(s, j, r, cells, own);

  // Leading edge: a leather roll from the shoulder to the wrist. It is bent along at every step.
  s.cell = cells.leather;
  const steps = EDGE_JOINTS - 1;
  s.every = 1;
  s.bend = (x) => {
    const k = Math.min(steps - 1, Math.max(0, Math.floor(x)));
    return { bone: j + EDGE + k, next: Math.min(1, Math.max(0, x - k)) };
  };
  const edge: Stop[] = [];
  for (let i = 0; i <= steps * 3; i++) edge.push({ x: i / 3, r: (0.05 - 0.012 * (i / (steps * 3))) * k, q: (0.062 - 0.016 * (i / (steps * 3))) * k });
  s.place(place(g, 0, 0, 0)).turned(edge, 8, false);
  s.bend = null;

  rams.forEach((ram, i) => {
    const r = ram.r;
    s.bone = j + RAM + i * 2;
    s.cell = cells.steel;
    const long = ram.barrel;
    s.place(place(g, 0, 0, 0)).turned([
      { x: -0.02, r: r * 0.7 }, { x: 0.06, r: r * 0.8 }, { x: 0.08, r }, { x: 0.13, r }, { x: 0.14, r: r * 0.86 },
      { x: long - 0.1, r: r * 0.86 }, { x: long - 0.09, r: r * 1.08 }, { x: long - 0.02, r: r * 1.08 }, { x: long, r: r * 0.8 },
    ], 12);
    s.bone = j + RAM + i * 2 + 1;
    if (ram.rod) {
      s.cell = cells.rod;
      s.place(place(g, 0, 0, 0)).turned([{ x: 0.04, r: r * 0.5 }, { x: ram.rod, r: r * 0.5 }], 10);
    } else {
      // Folds of leather, modelled one metre long and squeezed to what is needed.
      s.cell = cells.leather;
      const folds: Stop[] = [];
      for (let k = 0; k < 10; k++) folds.push({ x: k / 10, r: r * 0.72 }, { x: (k + 0.5) / 10, r: r * (1.32 - 0.12 * Math.abs(k - 4.5) / 4.5) });
      folds.push({ x: 1, r: r * 0.72 });
      s.place(place(g, 0, 0, 0)).turned(folds, 12);
      s.bone = j + ARM;
    }
    // The eye it is pinned with. On the bellows it sits on the arm, so that it is never squeezed.
    const [ex, ey, ez] = ram.rod ? [0, 0, 0] : ram.to;
    s.cell = cells.bronze;
    s.place(place(g, ex, ey, ez)).turned([{ x: -0.06, r: r * 0.6 }, { x: -0.03, r: r * 0.95 }, { x: 0.05, r: r * 0.95 }, { x: 0.09, r: r * 0.6 }], 12);
  });

  // Tendons: thin wires of length one, stretched to fit.
  s.cell = cells.rod;
  const strand = s.detail === FULL ? 6 : 4;
  for (let w = 0; w < 4; w++) {
    s.bone = j + WIRE + w;
    s.place(place(g, 0, 0, 0)).turned([{ x: 0, r: 0.013 * Math.sqrt(k) }, { x: 1, r: 0.013 * Math.sqrt(k) }], strand, false);
  }
  s.mirror = false;
}

function buildArm(s: Solid, j: number, cells: Cells, own: Bones): void {
  const { stout: k, made, rams } = own, L = own.plan.arm, a = L / 1.5;
  /** Places along the arm in shares of the Heron's, thicknesses in its measure. */
  const on = (list: readonly (readonly [number, number, number])[]): Stop[] => list.map(([x, r, q]) => ({ x: x * a, r: r * k, q: q * k }));
  s.bone = j + ARM;
  // The hub that turns in the bearing, under a leather gaiter.
  aim(g, 0, 0, -0.26 * k, 0, 0, 0.26 * k, 0, 1, 0);
  s.cell = cells.steel;
  s.place(g).turned([{ x: 0, r: 0.13 * k }, { x: 0.02 * k, r: 0.155 * k }, { x: 0.5 * k, r: 0.155 * k }, { x: 0.52 * k, r: 0.13 * k }], 14);
  s.cell = cells.leather;
  s.place(place(g, 0, 0, 0)).turned(on([[0.02, 0.17, 0.25], [0.09, 0.2, 0.27], [0.13, 0.17, 0.235], [0.18, 0.19, 0.25], [0.22, 0.16, 0.215], [0.27, 0.172, 0.225], [0.31, 0.145, 0.19]]), 14, false);
  // The arm: an oval spar in lapped sleeves.
  s.cell = cells[made.arm];
  s.place(g).turned(on([[0.26, 0.13, 0.18], [0.29, 0.185, 0.245], [0.35, 0.196, 0.255], [0.62, 0.176, 0.225], [0.63, 0.155, 0.2], [0.95, 0.142, 0.18], [0.96, 0.156, 0.195], [1.0, 0.156, 0.195], [1.01, 0.134, 0.17], [1.3, 0.118, 0.14]]), 12);
  s.cell = cells.leather;
  s.place(g).turned(on([[0.66, 0.152, 0.196], [0.68, 0.167, 0.21], [0.91, 0.157, 0.198], [0.93, 0.142, 0.18]]), 12, false);
  // Horns for the rams.
  s.cell = cells.steel;
  for (const ram of rams) {
    const [x, y, z] = ram.to;
    bar(s, [x, y * 0.4, z], [x, y, z], 0.07 * k, 0.05 * k, [1, 0, 0]);
    aim(g, x, y, z - 0.07 * k, x, y, z + 0.07 * k, 0, 1, 0);
    s.place(g).turned([{ x: 0, r: 0.035 * k }, { x: 0.14 * k, r: 0.035 * k }], 8);
  }
  // Elbow: two cheeks above and below, a barrel between them on the forearm.
  for (const y of [0.125 * k, -0.125 * k]) {
    s.cell = cells.bronze;
    s.place(place(g, L, y, 0)).plate(teardrop(0.17 * k, 0.38 * k, 12), 0.05 * k, 0.012 * k);
    pin(s, L, y, 0, 0.085 * k, 0.09 * k, cells.steel, 12);
  }
  s.cell = cells.rod;
  bolts(s, L, 0.15 * k, 0, 0.125 * k, 6, 0.014 * k);
  hinges(s, cells, own, "arm");
}

/** Hinges of the ribs that sit on the arm or the forearm. */
function hinges(s: Solid, cells: Cells, own: Bones, on: "arm" | "fore"): void {
  // (The arm is thicker: there they stand behind it.)
  const { stout: k } = own, z = on === "arm" ? 0.13 * k : 0;
  for (const rib of own.plan.ribs) if (rib.on === on) {
    s.cell = cells.bronze;
    s.place(place(g, rib.x, 0, 0.03 * k + z)).block(0.15 * k, 0.17 * k, 0.3 * k, 0.02 * k);
    pin(s, rib.x, 0, 0.09 * k + z, 0.055 * k, 0.22 * k, cells.steel, 10);
  }
}

function buildForearm(s: Solid, j: number, cells: Cells, own: Bones): void {
  const { stout: k, made } = own, L = own.plan.forearm, a = L / 2.05;
  s.bone = j + FORE;
  pin(s, 0, 0, 0, 0.135 * k, 0.19 * k, cells.steel, 14);
  const rod = (list: readonly (readonly [number, number, number])[]): Stop[] => list.map(([x, r, z]) => ({ x: x < 0 ? L + x * k : x * a, r: r * k, z: z * k }));
  // Two rods like radius and ulna, the rear one stronger and slightly bowed.
  s.cell = cells[made.rods[0]];
  s.place(place(g, 0, 0, 0)).turned(rod([[0.05, 0.075, 0.045], [0.16, 0.085, 0.075], [0.18, 0.07, 0.08], [0.7, 0.066, 0.1], [1.3, 0.06, 0.095], [-0.24, 0.056, 0.07], [-0.22, 0.07, 0.07], [-0.06, 0.062, 0.045]]), 9);
  s.cell = cells[made.rods[1]];
  s.place(g).turned(rod([[0.05, 0.06, -0.045], [0.15, 0.062, -0.075], [0.17, 0.044, -0.08], [0.8, 0.04, -0.1], [1.4, 0.04, -0.09], [-0.2, 0.04, -0.065], [-0.18, 0.052, -0.062], [-0.05, 0.05, -0.045]]), 7);
  // Clamps that tie them together.
  s.cell = cells.steel;
  for (const x of [0.42, 0.78, 1.42, 1.72]) s.place(place(g, x * a, 0, 0.002)).block(0.065 * k, 0.13 * k, (0.31 - 0.05 * (x / 2.05)) * k, 0.018 * k);
  hinges(s, cells, own, "fore");
  // Pulley for the tendons on the elbow.
  pin(s, 0, own.pulley, 0, 0.075 * k, 0.05 * k, cells.rod, 12);
  // Wrist cheeks.
  for (const y of [0.09 * k, -0.09 * k]) {
    s.cell = cells.bronze;
    s.place(place(g, L, y, 0)).plate(teardrop(0.13 * k, 0.26 * k, 10), 0.04 * k, 0.01 * k);
    pin(s, L, y, 0, 0.065 * k, 0.075 * k, cells.steel, 10);
  }
}

function buildHand(s: Solid, j: number, cells: Cells, own: Bones): void {
  const { stout: k } = own;
  s.bone = j + HAND;
  pin(s, 0, 0, 0, 0.1 * k, 0.14 * k, cells.steel, 14);
  // Two palm plates carry the pins of its ribs.
  for (const y of [0.066 * k, -0.066 * k]) {
    s.cell = cells.bronze;
    s.place(place(g, 0, 0, 0)).plate(own.palm, 0.034 * k, 0.009 * k, y);
  }
  for (const rib of own.plan.ribs) if (rib.on === "hand") pin(s, rib.x, 0, rib.z, 0.05 * k, 0.2 * k, cells.rod, 10);
  s.cell = cells.leather;
  s.place(place(g, 0.12 * k, 0.085 * k, 0.02 * k)).block(0.16 * k, 0.03 * k, 0.22 * k, 0.012 * k);
}

function buildRib(s: Solid, j: number, r: number, cells: Cells, own: Bones): void {
  const rib = own.plan.ribs[r], L = rib.length, step = L / (RIB_JOINTS - 1), { thick } = rib, { made, sides } = own;
  // Thick at the knuckle and thin as a pencil at the end; the leading one is the strongest.
  const at = (x: number): number => thick * ribTaper(x / L), c = thick / 0.064;
  s.every = step;
  s.bend = (x) => {
    const k = Math.min(RIB_JOINTS - 2, Math.max(0, Math.floor(x / step)));
    return { bone: j + RIB + r * RIB_JOINTS + k, next: Math.min(1, Math.max(0, x / step - k)) };
  };
  // A shaft between knuckles of metal.
  s.cell = cells[made.ribs];
  const shaft: Stop[] = [], n = 10;
  for (let i = 0; i <= n; i++) {
    const x = 0.06 * c + (L - 0.06 * c) * (i / n), k = at(x);
    shaft.push({ x, r: k * 0.95, q: k * 1.08 });
  }
  s.place(place(g, 0, 0, 0)).turned(shaft, sides);
  s.cell = cells[made.rings];
  const k0 = at(0);
  s.place(g).turned([{ x: -0.05 * c, r: k0 * 0.8, q: k0 * 1.1 }, { x: -0.03 * c, r: k0 * 1.05, q: k0 * 1.35 }, { x: 0.1 * c, r: k0 * 1.2, q: k0 * 1.3 }, { x: 0.22 * c, r: k0 * 1.08, q: k0 * 1.18 }, { x: 0.23 * c, r: k0 * 0.9 }], sides + 1);
  for (const t of own.rings(r)) {
    const x = L * t, k = at(x);
    s.place(g).turned([
      { x: x - 0.1 * c, r: k * 1.0 }, { x: x - 0.085 * c, r: k * 1.32 }, { x: x - 0.04 * c, r: k * 1.4 }, { x: x - 0.02 * c, r: k * 1.75, q: k * 1.6 }, { x: x + 0.02 * c, r: k * 1.75, q: k * 1.6 },
      { x: x + 0.04 * c, r: k * 1.4 }, { x: x + 0.085 * c, r: k * 1.32 }, { x: x + 0.1 * c, r: k * 1.0 },
    ], sides + 1, false);
  }
  // A shoe at the end holds the hem.
  const e = at(L);
  s.place(g).turned([{ x: L - 0.1 * c, r: e * 1.1 }, { x: L - 0.08 * c, r: e * 1.7 }, { x: L + 0.02 * c, r: e * 1.5 }, { x: L + 0.05 * c, r: e * 0.6 }], sides);
  const thorn = own.thorn?.(r) ?? 0;
  if (thorn > 0) { s.cell = cells.steel; s.place(g).turned([{ x: L, r: e * 1.35 }, { x: L + thorn * 0.45, r: e * 0.95, y: -0.04 * thorn }, { x: L + thorn, r: 0.004, y: -0.2 * thorn }], sides); }
  s.bend = null;
}
