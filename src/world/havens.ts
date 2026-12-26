// The havens: where they are, what they are called, and what they are like. Always the same, like the
// rocks they lean on. Those in the dunes are cut into a cliff, those in the salt stand on stilts in the water, those of the
// coast round a lighthouse, those in the black land are iron works on an old flow, and those of the canyon hang on the walls of its gorges.
import { FAR, onCoast, outsideOf } from "./coast-spots";
import { height } from "./dunes";
import type { Hanging } from "./hanging";
import { measure } from "./hanging-lie";
import { hangOut } from "./hanging-plans";
import { hangingSolid } from "./hanging-solid";
import { FAR as HUNG, INSIDE as DEEP } from "./hanging-spots";
import { crustAt, depthOf, HOME, landAt, SALT, SEA, type Land } from "./lands";
import type { Lighthouse } from "./lighthouse";
import { layLight, meanUnder } from "./lighthouse-plans";
import { lightSolid } from "./lighthouse-solid";
import type { Works } from "./forge";
import { layForge } from "./forge-plans";
import { inBlack } from "./forge-site";
import { forgeSolid } from "./forge-solid";
import { rand2 } from "./noise";
import { drifted, islandIn, nearest, table, CELL as ROCKS, type Island, type Near, type Rock } from "./rocks";
import type { Solid } from "./shapes";
import { villageAhead } from "./shelves";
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
  /** It lies out at sea, on a stack: there is nothing to land on all the way there. */
  sea?: true;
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
const INSIDE = 2500, FIRSTS = 9000, NEWCOMERS = 5500, GATEWAY = 7000;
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
  if (rand2(i, j, 101) > 0.9 && !(j < -3 && depthOf("canyon", (i + 0.5) * NET, (j + 0.5) * NET) > 0) && !(salty && depthOf("salt", (i + 0.14) * NET, (j + 0.5) * NET) < FIRSTS) && !(dark && depthOf("black", (i + 0.86) * NET, (j + 0.5) * NET) < FIRSTS)) return null;
  const mx = (i + 0.5) * NET, mz = (j + 0.5) * NET;
  // In the canyon every haven hangs in a gorge. (The first ones one comes to are always lived in.)
  if (j < -3 && depthOf("canyon", mx, (j + 0.16) * NET) > DEEP) {
    const s = yield* villageAhead(i, j);
    if (s) return yield* grown(named(i, j, s, "canyon", { ...deck(s.x, s.z, s.wall), foot: s.top - 1, top: s.top }, rand2(i, j, 116) * (depthOf("canyon", s.x, s.z) < GATEWAY ? 0.42 : 1)));
  }
  // The rocks of the middle of the square, in an order of their own.
  const rocks: Island[] = [], n = Math.floor(NET * 0.36 / ROCKS);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { yield; const is = islandIn(Math.floor(mx / ROCKS) + a, Math.floor(mz / ROCKS) + b); if (is?.kind === "cliff") rocks.push(is); }
  rocks.sort((a, b) => rand2(Math.round(a.x), Math.round(a.z), 102) - rand2(Math.round(b.x), Math.round(b.z), 102));
  let spot: { x: number; z: number; wall: number } | null = null, rock: Island | null = null;
  for (const is of rocks) { spot = yield* besideWall(is); if (spot) { rock = is; break; } }
  const wet = !spot && salty;
  if (wet) spot = yield* inSalt(i, j);
  if (!spot && j > 3) { const c = yield* onCoast(i, j); if (c) return yield* grown(named(i, j, c, "coast", quay(i, j, c), rand2(i, j, 115), c.sea)); }
  if (!spot && dark) { const b = yield* inBlack(i, j, NET); if (b) return yield* grown(named(i, j, b, "black", deck(b.x, b.z, b.wall, b.high), rand2(i, j, 134) * (depthOf("black", b.x, b.z) < NEWCOMERS * 1.3 ? 0.42 : 1))); }
  if (!spot) return null;
  // (The first ones one comes to in the salt are always lived in.)
  const t = wet ? rand2(i, j, 114) * (depthOf("salt", spot.x, spot.z) < NEWCOMERS ? 0.42 : 1) : rand2(i, j, 104);
  return named(i, j, spot, wet ? "salt" : null, wet ? deck(spot.x, spot.z, spot.wall) : table(spot.x, spot.z), t, false, rock);
}
/** What a haven is called, what it is like (`t`: its luck, 0 to 1) and what it lacks. */
function named(i: number, j: number, spot: { x: number; z: number; wall: number }, land: Land | null, table: Rock, t: number, sea = false, rock: Island | null = null): Haven {
  // The same name must not stand next to itself: neighbours take steps that never meet.
  const name = NAMES[((i * 7 + j * 19) % NAMES.length + NAMES.length) % NAMES.length];
  const haven: Haven = {
    i, j, x: spot.x, z: spot.z, name, temper: i === FIRST[0] && j === FIRST[1] || t < 0.42 ? "warm" : t < 0.74 ? "cold" : "left",
    lacks: LACKS[Math.floor(rand2(i, j, 105) * LACKS.length)], table, land, rock, wall: spot.wall, ...(sea ? { sea } : {}),
  };
  tempers.set(haven.table, haven.temper);
  return haven;
}

/** A landing table of timber on stilts, over ground that lies at `low`. */
const deck = (x: number, z: number, turn: number, low = SALT): Rock => ({ kind: "table", timber: true, x, z, foot: low - 1, top: low + OVER, r: WIDE, leanX: 0, leanZ: 0, long: 1, turn, seed: 0 });

/** One of stone, on piers and arches: so high over the rock on which its village stands, and between 13 and 25 m over the rock below itself. */
function quay(i: number, j: number, s: { x: number; z: number; wall: number }): Rock {
  const own = height(s.x, s.z), top = Math.min(own + 25, Math.max(own + 13, meanUnder(rockAt(s.x, s.z, s.wall)) + 16 + 5 * rand2(i, j, 125)));
  return { ...deck(s.x, s.z, s.wall), foot: own - 1, top: Math.round(top * 10) / 10 };
}
/** The ground in the space of a haven whose table stands at a place (heights over the sea). */
const rockAt = (x0: number, z0: number, wall: number, far = FAR): Lighthouse["lie"] => {
  const s = Math.sin(wall), c = Math.cos(wall), X = (x: number, z: number): number => x0 + s * (far - z) + c * x, Z = (x: number, z: number): number => z0 - c * (far - z) + s * x;
  return { ground: (x, z) => height(X(x, z), Z(x, z)), out: () => 0 };
};

/** What has been built in a haven that is not cut into rock: its plan, and what of it one can run into. One line for each land; what
 * takes long (it has to ask for the ground a thousand times) goes in small steps, and is done when the haven is found (`grown`). */
interface Own { salt?: Village; coast?: Lighthouse; black?: Works; canyon?: Hanging; far: number; solid: Solid }
const OWN: Partial<Record<Land, (h: Haven) => Generator<undefined, Own>>> = {
  *salt(h) { const salt = layOut(h.i, h.j, h.temper); return { salt, far: salt.far, solid: solidOf(salt) }; },
  *black(h) { const s = Math.sin(h.wall), c = Math.cos(h.wall), black = yield* layForge(h.i, h.j, h.temper, h.wall, (x, q) => height(h.x + c * x - s * q, h.z + s * x + c * q) - h.table.top); yield; return { black, far: black.far, solid: forgeSolid(black) }; },
  *coast(h) { const coast = yield* layLight(h.i, h.j, h.temper, lieOf(h), FAR, h.table.top - SEA, !!h.sea); return { coast, far: coast.far, solid: lightSolid(coast) }; },
  *canyon(h) { const { ground } = rockAt(h.x, h.z, h.wall, HUNG), lie = yield* measure((x, z) => ground(x, z) - h.table.top, HUNG), canyon = yield* hangOut(h.i, h.j, h.temper, lie, HUNG); return { canyon, far: canyon.far, solid: hangingSolid(canyon) }; },
};
const built = new WeakMap<Haven, Own>();
function* grown(h: Haven): Generator<undefined, Haven> { built.set(h, yield* OWN[h.land!]!(h)); return h; }
function ownOf(h: Haven): Own | null {
  if (!h.land || !OWN[h.land]) return null;
  if (!built.has(h)) { const work = grown(h); while (!work.next().done) { /* all of it at once */ } }
  return built.get(h)!;
}
/** The rock under a haven of the coast, in its own space: heights from the table's top, and how far outside of its edge a place is. */
function lieOf(h: Haven): Lighthouse["lie"] {
  const s = Math.sin(h.wall), c = Math.cos(h.wall), rock = rockAt(h.x, h.z, h.wall), out = outsideOf(h.x, h.z, !!h.sea);
  return { ground: (x, z) => rock.ground(x, z) - h.table.top, out: (x, z) => out(h.x + s * (FAR - z) + c * x, h.z - c * (FAR - z) + s * x) };
}
/** The village of a haven in the salt, that of one in the coast, the works of one in the black land, and the village of one in the canyon; null for others. */
export const villageOf = (h: Haven): Village | null => ownOf(h)?.salt ?? null;
export const lighthouseOf = (h: Haven): Lighthouse | null => ownOf(h)?.coast ?? null;
export const worksOf = (h: Haven): Works | null => ownOf(h)?.black ?? null;
export const hangingOf = (h: Haven): Hanging | null => ownOf(h)?.canyon ?? null;
/** What a haven of its own kind puts in one's way, if that is nearer than what `out` tells already. Costs next to nothing
 * elsewhere, and knows only of havens that have been worked out: those are all one can get to. */
export function nearStilts(x: number, y: number, z: number, out: Near): Near {
  if (Math.abs(x) < HOME && Math.abs(z) < HOME) return out;
  // (What belongs to one never lies farther from its table than this, but it may reach into the next square.)
  for (let a = Math.floor((x - ASKED) / NET); a <= Math.floor((x + ASKED) / NET); a++) for (let b = Math.floor((z - ASKED) / NET); b <= Math.floor((z + ASKED) / NET); b++) {
    const h = kept.get(a + "," + b);
    if (!h?.land || Math.abs(x - h.x) > ASKED || Math.abs(z - h.z) > ASKED) continue;
    const own = ownOf(h); if (!own) continue;
    const s = Math.sin(h.wall), c = Math.cos(h.wall), dx = x - h.x, dz = z - h.z, hit = own.solid(c * dx + s * dz, y - h.table.top, own.far - s * dx + c * dz, out.d);
    if (hit) { out.d = hit.d; out.nx = c * hit.nx - s * hit.nz; out.ny = hit.ny; out.nz = s * hit.nx + c * hit.nz; out.rock = null; }
    beside.get(h)?.(x, y, z, out);
  }
  return out;
}
/** What somebody has added to a haven since (its ladder, see ladders.ts): asked like all the rest of it, in the world. */
const beside = new WeakMap<Haven, (x: number, y: number, z: number, out: Near) => void>();
export const standsBy = (h: Haven, solid: (x: number, y: number, z: number, out: Near) => void): void => { beside.set(h, solid); };
/** Nothing of a haven lies farther from its table (m). */
const ASKED = 420;
/** How still the air is round a quay on the cliffs, 0 to 1: the wind from the sea goes through under its arches, and does not throw up whoever wants to land. In a gorge as
 * well: where one hangs the wind has gone down to the river.
 * As cheap as `nearStilts`, and it knows of the same havens. */
export function stillAt(x: number, y: number, z: number): number {
  let most = 0;
  for (let a = Math.floor((x - STILL) / NET); a <= Math.floor((x + STILL) / NET); a++) for (let b = Math.floor((z - STILL) / NET); b <= Math.floor((z + STILL) / NET); b++) {
    const h = kept.get(a + "," + b); if (h?.land !== "coast" && h?.land !== "canyon") continue;
    const far = (STILL - Math.hypot(x - h.x, z - h.z)) / 170, high = (h.table.top + 190 - y) / 90; if (far > 0 && high > 0) most = Math.max(most, Math.min(1, far) * Math.min(1, high));
  }
  return most * most * (3 - 2 * most);
}
/** From here on one begins to feel it (m from the middle of the table). */
const STILL = 330;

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
