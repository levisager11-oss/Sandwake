// The havens: where they are, what they are called, and what they are like. Always the same, like the
// rocks they lean on. Those in the dunes are cut into a cliff, those in the salt stand on stilts in the water, those in the
// black land are iron works on an old flow.
import { height } from "./dunes";
import { crustAt, depthOf, landAt, SALT, type Land } from "./lands";
import type { Works } from "./forge";
import { layOut as layOutForge } from "./forge-plans";
import { inBlack, type Ground } from "./forge-site";
import { solidOf as solidOfForge } from "./forge-solid";
import { rand2 } from "./noise";
import { drifted, islandIn, nearest, table, CELL as ROCKS, type Island, type Near, type Rock } from "./rocks";
import { OVER, WIDE, type Village } from "./stilts";
import { layOut } from "./stilts-plans";
import { solidOf } from "./stilts-solid";

export type Temper = "warm" | "cold" | "left";
export type Lack = "letters" | "seeds" | "water" | "ore" | "glass" | "medicine" | "cloth" | "oil";
export interface Haven {
  /** Its square in the net; two whole numbers name a haven for good. */
  i: number; j: number;
  x: number; z: number;
  name: string; temper: Temper; lacks: Lack;
  /** Where one lands. */
  table: Rock;
  /** The land it lies in; null: the dunes. */
  land: Land | null;
  /** The rock it leans on (none in the other lands), and the direction from the table to its wall, or to its houses. */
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

/** So far inside the salt a haven stands at least (m), and where that border has only just been crossed there is always one. */
const INSIDE = 2500, FIRSTS = 9000, NEWCOMERS = 5500;
/** Water all round, far from any shore, and nothing in the air: a place for stilts. */
function* inSalt(i: number, j: number): Generator<undefined, { x: number; z: number; wall: number } | null> {
  for (let k = 0; k < 70; k++) {
    // From the middle of the square outwards.
    const a = rand2(i * 71 + k, j, 111) * Math.PI * 2, r = NET * 0.36 * Math.sqrt((k + rand2(i, j * 71 + k, 112)) / 70), x = Math.round((i + 0.5) * NET + Math.cos(a) * r), z = Math.round((j + 0.5) * NET + Math.sin(a) * r);
    yield;
    if (landAt(x, z).land !== "salt" || depthOf("salt", x, z) < INSIDE) continue;
    // Most come from the dunes: they find the table before the houses.
    const wall = Math.atan2(x, -z) + (rand2(i, j, 113) - 0.5) * 2.2, mx = x + Math.sin(wall) * 50, mz = z - Math.cos(wall) * 50;
    let dry = false;
    for (let ring = 0; ring < 4 && !dry; ring++) { for (let q = 0; q < 16 && !dry; q++) dry = crustAt(mx + Math.cos(q * Math.PI / 8) * (ring * 68), mz + Math.sin(q * Math.PI / 8) * (ring * 68)).water < 1; yield; }
    if (!dry && nearest(x, SALT + OVER, z, near).d > 118) return { x, z, wall };
  }
  return null;
}

/** In small steps, so that it can be done in flight without a hitch. */
function* build(i: number, j: number): Generator<undefined, Haven | null> {
  const salty = i < -3 && landAt((i + 0.14) * NET, (j + 0.5) * NET).land === "salt";
  const dark = i > 3 && landAt((i + 0.86) * NET, (j + 0.5) * NET).land === "black";
  if (rand2(i, j, 101) > 0.9 && !(salty && depthOf("salt", (i + 0.14) * NET, (j + 0.5) * NET) < FIRSTS) && !(dark && depthOf("black", (i + 0.86) * NET, (j + 0.5) * NET) < FIRSTS)) return null;
  const mx = (i + 0.5) * NET, mz = (j + 0.5) * NET;
  // The rocks of the middle of the square, in an order of their own.
  const rocks: Island[] = [], n = Math.floor(NET * 0.36 / ROCKS);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { yield; const is = islandIn(Math.floor(mx / ROCKS) + a, Math.floor(mz / ROCKS) + b); if (is?.kind === "cliff") rocks.push(is); }
  rocks.sort((a, b) => rand2(Math.round(a.x), Math.round(a.z), 102) - rand2(Math.round(b.x), Math.round(b.z), 102));
  let spot: { x: number; z: number; wall: number } | null = null, rock: Island | null = null;
  for (const is of rocks) { spot = yield* besideWall(is); if (spot) { rock = is; break; } }
  const wet = !spot && salty;
  if (wet) spot = yield* inSalt(i, j);
  const lava: Ground | null = !spot && dark ? yield* inBlack(i, j, NET) : null; spot ??= lava;
  if (!spot) return null;
  // (The first ones one comes to in the salt are always lived in.)
  const t = wet ? rand2(i, j, 114) * (depthOf("salt", spot.x, spot.z) < NEWCOMERS ? 0.42 : 1) : lava ? rand2(i, j, 134) * (depthOf("black", spot.x, spot.z) < NEWCOMERS * 1.3 ? 0.42 : 1) : rand2(i, j, 104);
  // The same name must not stand next to itself: neighbours take steps that never meet.
  const name = NAMES[((i * 7 + j * 19) % NAMES.length + NAMES.length) % NAMES.length];
  const haven: Haven = {
    i, j, x: spot.x, z: spot.z, name, temper: i === FIRST[0] && j === FIRST[1] || t < 0.42 ? "warm" : t < 0.74 ? "cold" : "left",
    lacks: LACKS[Math.floor(rand2(i, j, 105) * LACKS.length)], table: wet ? deck(spot.x, spot.z, spot.wall) : lava ? deck(spot.x, spot.z, spot.wall, lava.high) : table(spot.x, spot.z), land: wet ? "salt" : lava ? "black" : null, rock, wall: spot.wall,
  };
  tempers.set(haven.table, haven.temper);
  if (lava) yield* layForge(haven);
  return haven;
}

/** A landing table of timber on stilts, or of stone on piers: whoever lives there has built it, over ground that lies at `low`. */
const deck = (x: number, z: number, turn: number, low = SALT): Rock => ({ kind: "table", timber: true, x, z, foot: low - 1, top: low + OVER, r: WIDE, leanX: 0, leanZ: 0, long: 1, turn, seed: 0 });

interface Stilts { village: Village; solid: ReturnType<typeof solidOf> }
const stilts = new WeakMap<Haven, Stilts>();
function stiltsOf(h: Haven): Stilts {
  let s = stilts.get(h);
  if (!s) { const village = layOut(h.i, h.j, h.temper); stilts.set(h, s = { village, solid: solidOf(village) }); }
  return s;
}
/** The village of a haven in the salt; null for one at a cliff. */
export const villageOf = (h: Haven): Village | null => h.land === "salt" ? stiltsOf(h).village : null;
interface Forge { works: Works; solid: ReturnType<typeof solidOf> }
const forges = new WeakMap<Haven, Forge>();
/** Lays out the works of a haven in the black land, a little at a time. */
function* layForge(h: Haven): Generator<undefined, void> {
  const s = Math.sin(h.wall), c = Math.cos(h.wall), works = yield* layOutForge(h.i, h.j, h.temper, h.wall, (x, q) => height(h.x + c * x - s * q, h.z + s * x + c * q) - h.table.top);
  yield;
  forges.set(h, { works, solid: solidOfForge(works) });
}
/** The iron works of a haven in the black land; null for any other. */
export const worksOf = (h: Haven): Works | null => forges.get(h)?.works ?? null;

/** What a village on stilts or an iron works puts in one's way, if that is nearer than what `out` tells already. Costs next to nothing
 * elsewhere, and knows only of havens that have been worked out: those are all one can get to. */
export function nearStilts(x: number, y: number, z: number, out: Near): Near {
  if (x > -HOME_WEST && x < HOME_WEST) return out;
  const h = kept.get(Math.floor(x / NET) + "," + Math.floor(z / NET));
  if (!h?.land || Math.abs(x - h.x) > ASKED || Math.abs(z - h.z) > ASKED) return out;
  const works = forges.get(h), solid = works?.solid ?? stiltsOf(h).solid, far = works?.works.far ?? stiltsOf(h).village.far, s = Math.sin(h.wall), c = Math.cos(h.wall), dx = x - h.x, dz = z - h.z, a = c * dx + s * dz, b = far - s * dx + c * dz, up = y - h.table.top;
  const hit = solid(a, up, b, out.d);
  if (hit) { out.d = hit.d; out.nx = c * hit.nx - s * hit.nz; out.ny = hit.ny; out.nz = s * hit.nx + c * hit.nz; out.rock = null; }
  return out;
}
/** Nothing of the salt lies farther east than this, nothing of the black land farther west than the same on the other side, and nothing of a village farther from its table (m). */
const HOME_WEST = 42000, ASKED = 330;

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
