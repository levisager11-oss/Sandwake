// The havens in the dune sea: where they are, what they are called, and what they are like.
// Always the same, like the rocks they lean on.
import { height } from "./dunes";
import { rand2 } from "./noise";
import { drifted, islandIn, nearest, table, CELL as ROCKS, type Island, type Near, type Rock } from "./rocks";

export type Temper = "warm" | "cold" | "left";
export type Lack = "letters" | "seeds" | "water" | "ore" | "glass" | "medicine" | "cloth" | "oil";
export interface Haven {
  /** Its square in the net; two whole numbers name a haven for good. */
  i: number; j: number;
  x: number; z: number;
  name: string; temper: Temper; lacks: Lack;
  /** Where one lands. */
  table: Rock;
  /** The rock it leans on, and the direction from the table to its wall. */
  rock: Island | null; wall: number;
}

/** The haven of the very first flight: whoever outruns the storm for the first time is waved at. */
const FIRST = [-2, -2];
/** One haven at most in each square of this size (m). */
export const NET = 10800;
const NAMES = ["Ashkeld", "Morrun", "Ilvane", "Ossen", "Karrow", "Yshel", "Varrak", "Oremund", "Lissane", "Hollin", "Brack", "Ennor", "Quill", "Sarrow", "Thaddel", "Umbrin", "Weyra", "Zephane", "Korr", "Maldis", "Nerrin", "Ophar", "Pellan", "Rusk", "Selm", "Torvane", "Uldar", "Vesk", "Wend", "Yarrol", "Aldane", "Berrick", "Corveth", "Dessa", "Eskel", "Fennar", "Gorrim", "Hesk", "Imber", "Jorrin", "Keth", "Lorn", "Mirrow", "Nauth", "Orrel", "Perrin", "Quenna", "Rhost", "Sevrin", "Tamsel", "Ulm Tarr", "Vannic", "Wrenna", "Yldan", "Zarrel", "Old Ketter", "Two Lamps", "Last Water"];
const LACKS: Lack[] = ["letters", "seeds", "water", "ore", "glass", "medicine", "cloth", "oil"];
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/** Open sand close to a wall: near enough for bridges and ropes, far enough for a landing that runs
 * too long, and with free air on the other side. */
function* besideWall(is: Island): Generator<undefined, { x: number; z: number; wall: number } | null> {
  let best: { x: number; z: number; wall: number; bad: number } | null = null;
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    yield;
    // From outside towards the rock until the wall is close.
    for (let d = is.size * 1.7 + 220; d > 60; d -= 14) {
      const x = Math.round(is.x + c * d), z = Math.round(is.z + s * d), sand = height(x, z), y = drifted(x, z, sand) + 26;
      if (nearest(x, y, z, near).d > 108) continue;
      if (near.d < 76) break;
      let rough = 0;
      for (let q = 0; q < 8; q++) rough = Math.max(rough, height(x + Math.cos(q * Math.PI / 4) * 80, z + Math.sin(q * Math.PI / 4) * 80) - height(x, z));
      // Free air for the approach, away from the wall.
      const wx = near.nx, wz = near.nz, l = Math.hypot(wx, wz) || 1;
      let tight = 0;
      for (const far of [150, 300, 480]) { nearest(x + wx / l * far, y + far * 0.12, z + wz / l * far, near); tight += Math.max(0, 70 - near.d); }
      const bad = rough + tight * 1.5 + (y - 26 - sand) * 0.8; // (not high up on sand blown against the wall)
      if (!best || bad < best.bad) best = { x, z, wall: Math.atan2(-wx, wz), bad };
      break;
    }
  }
  return best && best.bad < 160 ? best : null;
}

/** In small steps, so that it can be done in flight without a hitch. */
function* build(i: number, j: number): Generator<undefined, Haven | null> {
  if (rand2(i, j, 101) > 0.9) return null;
  const mx = (i + 0.5) * NET, mz = (j + 0.5) * NET;
  // The rocks of the middle of the square, in an order of their own.
  const rocks: Island[] = [], n = Math.floor(NET * 0.36 / ROCKS);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { yield; const is = islandIn(Math.floor(mx / ROCKS) + a, Math.floor(mz / ROCKS) + b); if (is?.kind === "cliff") rocks.push(is); }
  rocks.sort((a, b) => rand2(Math.round(a.x), Math.round(a.z), 102) - rand2(Math.round(b.x), Math.round(b.z), 102));
  let spot: { x: number; z: number; wall: number } | null = null, rock: Island | null = null;
  for (const is of rocks) { spot = yield* besideWall(is); if (spot) { rock = is; break; } }
  if (!spot) return null;
  const t = rand2(i, j, 104);
  // The same name must not stand next to itself: neighbours take steps that never meet.
  const name = NAMES[((i * 7 + j * 19) % NAMES.length + NAMES.length) % NAMES.length];
  const haven: Haven = {
    i, j, x: spot.x, z: spot.z, name, temper: i === FIRST[0] && j === FIRST[1] || t < 0.42 ? "warm" : t < 0.74 ? "cold" : "left",
    lacks: LACKS[Math.floor(rand2(i, j, 105) * LACKS.length)], table: table(spot.x, spot.z), rock, wall: spot.wall,
  };
  tempers.set(haven.table, haven.temper);
  return haven;
}

const kept = new Map<string, Haven | null>(), tempers = new WeakMap<Rock, Temper>();
/** What kind of haven a landing table belongs to. */
export const temperOf = (table: Rock): Temper | undefined => tempers.get(table);
export function havenIn(i: number, j: number): Haven | null {
  const key = i + "," + j;
  let h = kept.get(key);
  if (h === undefined) {
    const work = begun?.key === key ? begun.work : build(i, j);
    if (begun?.key === key) begun = null;
    let r = work.next();
    while (!r.done) r = work.next();
    keep(key, h = r.value);
  }
  return h;
}
function keep(key: string, h: Haven | null): void { if (kept.size > 400) kept.delete(kept.keys().next().value!); kept.set(key, h); }

let begun: { key: string; work: Generator<undefined, Haven | null> } | null = null;
/** Works for at most about `ms` on the havens within `far` of a place that are not known yet. True when all are. */
export function lookAhead(x: number, z: number, far: number, ms: number): boolean {
  const until = performance.now() + ms;
  do {
    if (!begun) {
      let best = Infinity, at: [number, number] | null = null;
      for (let i = Math.floor((x - far) / NET); i <= Math.floor((x + far) / NET); i++) for (let j = Math.floor((z - far) / NET); j <= Math.floor((z + far) / NET); j++) {
        const d = Math.hypot((i + 0.5) * NET - x, (j + 0.5) * NET - z);
        if (d < best && !kept.has(i + "," + j)) { best = d; at = [i, j]; }
      }
      if (!at) return true;
      begun = { key: at[0] + "," + at[1], work: build(at[0], at[1]) };
    }
    const r = begun.work.next();
    if (r.done) { keep(begun.key, r.value); begun = null; }
  } while (performance.now() < until);
  return false;
}
/** All havens within `far` metres, the nearest first. */
export function havensNear(x: number, z: number, far: number): Haven[] {
  const out: Haven[] = [];
  for (let i = Math.floor((x - far) / NET); i <= Math.floor((x + far) / NET); i++) for (let j = Math.floor((z - far) / NET); j <= Math.floor((z + far) / NET); j++) {
    const h = havenIn(i, j);
    if (h && Math.hypot(h.x - x, h.z - z) <= far) out.push(h);
  }
  return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
}
/** Counts the rock along a way, square by square, so that it can be done in flight without a hitch. */
export function* countRock(ax: number, az: number, bx: number, bz: number): Generator<undefined, number> {
  const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, wide = ROCKS * 0.71 + 1300;
  let much = 0;
  for (let i = Math.floor((Math.min(ax, bx) - 1300) / ROCKS); i <= Math.floor((Math.max(ax, bx) + 1300) / ROCKS); i++) for (let j = Math.floor((Math.min(az, bz) - 1300) / ROCKS); j <= Math.floor((Math.max(az, bz) + 1300) / ROCKS); j++) {
    if (Math.abs(((i + 0.5) * ROCKS - ax) * uz - ((j + 0.5) * ROCKS - az) * ux) > wide) continue;
    const is = islandIn(i, j);
    yield;
    if (!is || is.kind === "wreck") continue;
    const along = (is.x - ax) * ux + (is.z - az) * uz, off = Math.abs((is.x - ax) * uz - (is.z - az) * ux);
    if (along > 500 && along < l - 500) much += Math.max(0, 1 - Math.max(0, off - is.size) / 420) * (is.kind === "needles" ? 1 : 0.7);
  }
  return Math.min(1, much / (l / 3600));
}
/** How much rock lies along a way: 0 open sand, 1 full of it. */
export function rockOn(ax: number, az: number, bx: number, bz: number): number {
  const work = countRock(ax, az, bx, bz);
  let r = work.next();
  while (!r.done) r = work.next();
  return r.value;
}
