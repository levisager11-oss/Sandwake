// What lies out there for whoever lands and climbs out. Always the same, like the rocks. Every kind of place stands in
// the same net and has one line in KINDS.
import type { Craft } from "../flight/spec";
import { raiseBoat, REACH as BOAT } from "./boat";
import { raiseBones, REACH as BONES, type BonesPlace } from "./bones";
import { MIDDLE as YARD } from "./bones-form";
import { lookAhead as bridgesAhead, nearBridge } from "./bridges";
import { CAVES, layCave } from "./caves";
import { LAYOUTS, raiseCourier } from "./couriers";
import { height } from "./dunes";
import { wallNear } from "./canyon";
import { shoreNear } from "./coast";
import { atHome, floorAt, landAt, LOOKOUT } from "./lands";
import { raiseFallen, REACH as FALLEN, type Downed } from "./fallen";
import { fallOf, raiseFalls, REACH as FALLS } from "./falls";
import { raiseGiant, REACH } from "./giant";
import { firmIn, turnOf } from "./firm";
import { havensNear, lookAhead as havensAhead, nearStilts } from "./havens";
import { rand2 } from "./noise";
import { raiseObservatory, REACH as OBSERVATORY, standsIn } from "./observatory";
import { raiseShip, REACH as SHIP } from "./ship";
import { raiseStair, REACH as STAIR, SPOT, type StairPlace } from "./stair";
import { bayIn, raiseVillage, REACH as VILLAGE } from "./village";
import { CELL as ROCKS, drifted, islandIn, nearest, type Near, type Rock } from "./rocks";

export type PlaceKind = "bones" | "courier" | "giant" | "cave" | "fallen" | "ship" | "boat" | "observatory" | "falls" | "village" | "stair";
export type FindKind = "part" | "cargo" | "rare";
/** A thing to take: where its middle lies in the world, and how it lies there. */
export interface Find { x: number; y: number; z: number; kind: FindKind; turn: number; tilt: number }
/** Sand that the wind has blown together in a mound: its middle, and as with the ramps of a rock (see `rampsOf` in
 * rocks.ts) three numbers for each of ROUND directions. */
export interface Heap { x: number; z: number; at: Float32Array; swept: number }
export interface Place {
  kind: PlaceKind;
  /** Its square in the net; two whole numbers name a place for good. */
  i: number; j: number;
  x: number; z: number;
  /** Where its own -z points, like the heading of an aircraft; and whether it lies there as in a mirror. */
  turn: number; mirror: boolean;
  seed: number;
  /** Which of the arrangements, and of which aircraft. */
  layout: number; craft: Craft;
  /** How long it has lain there: 0 since last week, 1 longer than anybody remembers. */
  age: number;
  finds: Find[];
  /** Keeps a walker out of what is solid. */
  solid(at: { x: number; z: number }, y: number): void;
  heaps: Heap[];
  /** The sand here over the dunes and what is blown up against rock (m). */
  mound(x: number, z: number): number;
  /** Where one can walk in: how dark it is at eye height, 0 (open sky) to 1 (nothing to be seen without a lamp); how well one is out of the storm there, 0 to 1; and the floor, -Infinity where there is only sand.
   * Where there are floors one over the other, `y` (how high one's feet are) tells which one is meant; without it, it is the one that leads in from outside. */
  dark?(x: number, z: number, y?: number): number;
  shelter?(x: number, z: number, y?: number): number;
  floor?(x: number, z: number, y?: number): number;
  /** Where rock stands over its floor (the cave behind a waterfall): the ground there as if there were none. Its `floor`, where it has one, then counts instead of the ground over it. */
  under?(x: number, z: number): number;
  /** How firm the ground is there: on 1 (wood, salt) nobody slides or leaves a print, however steep it is. */
  firm?(x: number, z: number, y?: number): number;
  /** Where it is large enough to fly against: metres to what is solid, less than 0 in it. Asked for only as near as its reach and some 60 m. */
  stone?(x: number, y: number, z: number): number;
}

/** One place at most in each square of this size (m). */
export const NET = 2450;
/** As near as this to rock or to a haven there is none (m), and how much room a landing takes. */
const ROCK = 400, HAVEN = 1500, ROOM = 22;

/** What a kind of place asks for. */
interface Kind {
  kind: PlaceKind;
  /** It may have one square in so many, and which of those. (From 5 on no two of them touch.) */
  often: number; turn: number;
  /** How many arrangements there are of it. */
  layouts: number;
  /** Nothing of it lies farther from its middle than this, its sand included (m). */
  reach: number;
  /** The sand it needs: level over so many metres to all sides, so steep at most, and so far off an even slope (m). And how far from its middle one lands. */
  level: { r: number; slope: number; off: number }; land: number;
  /** Leaves everything that takes long for later (see `floor`), or comes in small steps. Null: it cannot lie there after all. */
  raise(i: number, j: number, x: number, z: number, layout: number, sand: (x: number, z: number) => number): Place | Generator<undefined, Place | null>;
}
/** The first one whose turn it is in a square and that finds room there has it. */
const KINDS: readonly Kind[] = [
  { kind: "giant", often: 6, turn: 0, layouts: 1, reach: REACH, level: { r: 50, slope: 0.09, off: 2.2 }, land: 112, raise: raiseGiant },
  { kind: "cave", often: 5, turn: 2, layouts: CAVES.length, reach: 34, level: { r: 20, slope: 0.11, off: 1.0 }, land: 88, raise: layCave },
  { kind: "courier", often: 1, turn: 0, layouts: LAYOUTS.length, reach: 16, level: { r: 9, slope: 0.16, off: 0.7 }, land: 88, raise: raiseCourier },
];
/** How far from its middle anything of a place can lie (m). */
export const reachOf = (p: Place): number => p.kind === "fallen" ? FALLEN : p.kind === "ship" ? SHIP : p.kind === "boat" ? BOAT : p.kind === "observatory" ? OBSERVATORY : p.kind === "falls" ? FALLS : p.kind === "village" ? VILLAGE : p.kind === "stair" ? STAIR : p.kind === "bones" ? BONES : KINDS.find((k) => k.kind === p.kind)!.reach;
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const TAU = Math.PI * 2;
/** The sand without the places. */
const sand = (x: number, z: number): number => drifted(x, z, height(x, z));

/** How far the ground round a place is from being a level floor: its slope, and what is left over that (m). */
function level(x: number, z: number, r: number, out: { slope: number; off: number }): void {
  const N = 8, h: number[] = [], mid = sand(x, z);
  let gx = 0, gz = 0, mean = 0;
  for (let i = 0; i < N; i++) { const a = i / N * TAU, y = sand(x + Math.cos(a) * r, z + Math.sin(a) * r); h.push(y); mean += y / N; gx += y * Math.cos(a) * 2 / N / r; gz += y * Math.sin(a) * 2 / N / r; }
  out.slope = Math.hypot(gx, gz); out.off = Math.abs(mid - mean);
  for (let i = 0; i < N; i++) { const a = i / N * TAU; out.off = Math.max(out.off, Math.abs(h[i] - mean - (gx * Math.cos(a) + gz * Math.sin(a)) * r)); }
}
const flat = { slope: 0, off: 0 };

/** In small steps, so that it can be done in flight without a hitch. */
function* build(i: number, j: number): Generator<undefined, Place | null> {
  // Every other row is moved by half a square: so no way between two havens passes all of them by.
  const mx = (i + 0.5 + (j & 1) * 0.5) * NET, mz = (j + 0.5) * NET;
  // (There is one on the rim of the volcano, and only there.)
  if (standsIn(mx, mz, NET)) return yield* raiseObservatory(i, j, sand);
  // (And one in each of the four bays of the coast.)
  { const bay = bayIn(mx, mz, NET); if (bay >= 0) return yield* raiseVillage(i, j, bay, sand); }
  if (!atHome(mx, mz, NET * 0.5)) {
    const { land } = landAt(mx, mz);
    if (land === "salt") return yield* inSalt(i, j, mx, mz);
    yield;
    const fall = land === "canyon" && (yield* fallOf(i, j, NET));
    return fall ? yield* raiseFalls(i, j, fall) : null;
  }
  const near: { x: number; z: number; r: number }[] = [];
  for (let a = Math.floor((mx - NET) / ROCKS); a <= Math.floor((mx + NET) / ROCKS); a++) for (let b = Math.floor((mz - NET) / ROCKS); b <= Math.floor((mz + NET) / ROCKS); b++) {
    const is = islandIn(a, b);
    if (is) near.push({ x: is.x, z: is.z, r: is.size + ROCK });
    yield;
  }
  while (!havensAhead(mx, mz, NET + HAVEN, 0)) yield;
  for (const h of havensNear(mx, mz, NET + HAVEN)) near.push({ x: h.x, z: h.z, r: HAVEN });
  for (const kind of KINDS) {
    if (mod(i + 3 * j, kind.often) !== kind.turn) continue;
    const at = yield* room(i, j, mx, mz, kind, near);
    // Neighbours never show the same.
    const made = at && kind.raise(i, j, at.x, at.z, mod(i + 2 * j, kind.layouts), sand), place = made && "next" in made ? yield* made : made;
    if (place) return place;
  }
  return null;
}
/** Where no ship stands, but one could, there lies a boat this often. */
const BOATS = 0.5;
/** What stands in the salt: there it is level everywhere, but only dry, firm crust bears it. */
function* inSalt(i: number, j: number, mx: number, mz: number): Generator<undefined, Place | null> {
  const at = yield* firmIn(i, j, mx, mz);
  if (!at) return null;
  while (!havensAhead(mx, mz, NET + HAVEN, 0)) yield;
  const free = at.filter((o) => havensNear(o.x, o.z, HAVEN).length === 0)[0];
  if (!free) return null;
  if (yield* turnOf(i, j, NET)) return yield* raiseShip(i, j, free.x, free.z, 0, sand);
  return rand2(i, j, 294) < BOATS ? raiseBoat(i, j, free.x, free.z, 0, sand) : null;
}
/** Looks for the best ground a kind of place can have in a square. */
function* room(i: number, j: number, mx: number, mz: number, { level: { r: wide, slope, off }, land: from }: Kind, near: readonly { x: number; z: number; r: number }[]): Generator<undefined, { x: number; z: number } | null> {
  let best: { x: number; z: number; bad: number } | null = null;
  for (let k = 0; k < 30; k++) {
    // The later ones are looked for farther out.
    const a = rand2(i * 37 + k, j, 201) * TAU, r = NET * (0.10 + 0.32 * Math.sqrt((k + rand2(i, j * 37 + k, 202)) / 30)), x = Math.round(mx + Math.cos(a) * r), z = Math.round(mz + Math.sin(a) * r);
    if (near.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) continue;
    level(x, z, wide, flat);
    yield;
    if (flat.slope > slope || flat.off > off) continue;
    let bad = flat.slope * 4 + flat.off + r / NET * 1.5;
    // In the open, not at the bottom of a hole: one should see it from the air, and it should see the sun.
    const y = sand(x, z);
    for (let q = 0; q < 6; q++) bad += Math.max(0, sand(x + Math.cos(q * TAU / 6) * 150, z + Math.sin(q * TAU / 6) * 150) - y - 6) * 0.03;
    yield;
    // And one has to be able to land near by.
    let land = Infinity;
    for (let q = 0; q < 8 && land > 0.8; q++) { const b = q / 8 * TAU; level(x + Math.cos(b) * from, z + Math.sin(b) * from, ROOM, flat); yield; if (flat.slope < 0.14) land = Math.min(land, flat.off + flat.slope * 5); }
    if (land > 1.7) continue;
    bad += land;
    if (!best || bad < best.bad) best = { x, z, bad };
    if (best.bad < 1.7) break;
  }
  yield;
  return best;
}

const kept = new Map<string, Place | null>();
let begun: { key: string; work: Generator<undefined, Place | null> } | null = null;
/** How many have been worked out so far. */
let made = 0;
function keep(key: string, p: Place | null): Place | null { made++; if (kept.size > 300) kept.delete(kept.keys().next().value!); kept.set(key, p); return p; }
/** The place in a square of the net, or none; all of the work at once. */
export function placeIn(i: number, j: number): Place | null {
  const key = i + "," + j, known = kept.get(key);
  if (known !== undefined) return known;
  const work = begun?.key === key ? begun.work : build(i, j);
  if (begun?.key === key) begun = null;
  for (;;) { const r = work.next(); if (r.done) return keep(key, r.value); }
}

/** The squares that may hold something within `far` of here. */
function squares(x: number, z: number, far: number, each: (i: number, j: number) => void): void {
  for (let j = Math.floor((z - far) / NET); j <= Math.floor((z + far) / NET); j++) { const off = (j & 1) * 0.5; for (let i = Math.floor((x - far) / NET - off); i <= Math.floor((x + far) / NET - off); i++) each(i, j); }
}
/** Works for at most about `ms` on the places within `far` of here that are not known yet, the nearest first. True when all are. */
export function lookAhead(x: number, z: number, far: number, ms: number): boolean {
  const until = performance.now() + ms;
  // (Whoever stands beside a friend's wreck does not wait for what lies kilometres away.)
  do if (!layOn(x, z, far, true) && !lookOn(x, z, far) && !layOn(x, z, far)) return true; while (performance.now() < until);
  return false;
}
/** The one place that is seen from much farther away than all others: the square it stands in, and from how far it is worked out (m). */
const MARK = ((j: number): { i: number; j: number; key: string; far: number } => { const i = Math.floor(LOOKOUT.x / NET - (j & 1) * 0.5); return { i, j, key: i + "," + j, far: 10800 }; })(Math.floor(LOOKOUT.z / NET));
export const landmark = (x: number, z: number): Place | null => Math.hypot(LOOKOUT.x - x, LOOKOUT.z - z) < MARK.far ? kept.get(MARK.key) ?? null : null;
/** The stair beside Varrak stands in no square: that haven is so near that the net leaves the place out. There is only this one; it stands there in one of its two ways, and once it has
 * been opened it is another place at the same spot, so that whoever shows it begins anew. */
let stair: StairPlace | null = null, opened = false;
export function stairOpens(yes: boolean): void { if (yes === opened) return; opened = yes; if (stair) stair = raiseStair(yes, sand); }
const byStair = (x: number, z: number, far: number): boolean => Math.abs(SPOT.x - x) < far && Math.abs(SPOT.z - z) < far;
/** The graveyard of whales stands in no square either: it is larger than what the net has room for, and lies where the net has nothing near. There is only the one, and from the air it is seen from afar: so it is worked out from so far off (m). */
const FAR_BONES = 7500, byBones = (x: number, z: number, far: number): boolean => Math.abs(YARD.x - x) < far && Math.abs(YARD.z - z) < far;
let bones: BonesPlace | null = null, digs: Generator<undefined, BonesPlace> | null = null;
function dig(): void { const r = (digs ??= raiseBones(sand)).next(); if (r.done) { bones = r.value; digs = null; } }
/** One small step on those of the net. False if all are known. */
function lookOn(x: number, z: number, far: number): boolean {
  if (!stair && byStair(x, z, far)) { stair = raiseStair(opened, sand); return true; }
  if (!bones && byBones(x, z, Math.max(far, FAR_BONES))) { dig(); return true; }
  if (!begun && !kept.has(MARK.key) && Math.hypot(LOOKOUT.x - x, LOOKOUT.z - z) < MARK.far) begun = { key: MARK.key, work: build(MARK.i, MARK.j) };
  if (!begun) {
    let least = Infinity, key = "", at: [number, number] | null = null;
    squares(x, z, far, (i, j) => { const d = Math.hypot((i + 0.5 + (j & 1) * 0.5) * NET - x, (j + 0.5) * NET - z), k = i + "," + j; if (d < least && !kept.has(k)) { least = d; key = k; at = [i, j]; } });
    if (!at) return false;
    begun = { key, work: build(at[0], at[1]) };
  }
  const r = begun.work.next();
  if (r.done) { keep(begun.key, r.value); begun = null; }
  return true;
}

/** Who came down today: where, and the wreck, once it has been laid down (null: there was no room for it). */
interface Down { site: Downed; place?: Place | null }
let came: Down[] = [], down: Place[] = [], laying: { of: Down; work: Generator<undefined, Place | null> } | null = null;
/** From now on these lie in the desert beside all else, and no others; null: none. Each is laid down by `lookAhead` when somebody comes near. Those that lie there already stay as they are. */
export function fallenHere(list: readonly Downed[] | null): void {
  const same = (a: Downed, b: Downed): boolean => a.x === b.x && a.z === b.z && a.craft === b.craft && a.name === b.name && (a.fell === undefined) === (b.fell === undefined);
  came = (list ?? []).map((site) => came.find((o) => same(o.site, site)) ?? { site });
  down = came.flatMap((o) => o.place ? [o.place] : []);
  if (laying && !came.includes(laying.of)) laying = null;
  tell();
}
/** Where friends have come down: since when, where one looks for them, and whether it is settled where the wreck lies. */
export interface FriendDown { fell: number; x: number; z: number; lies: boolean }
export const friendsDown = (): readonly FriendDown[] => friendly;
let friendly: FriendDown[] = [];
function tell(): void { friendly = came.flatMap(({ site, place }) => site.fell === undefined ? [] : [{ fell: site.fell, x: place?.x ?? site.x, z: place?.z ?? site.z, lies: place !== undefined }]); }
/** One small step on the nearest of them (`friends`: of those alone). False if all lie there. */
function layOn(x: number, z: number, far: number, friends = false): boolean {
  if (friends && (!came.length || laying && laying.of.site.fell === undefined)) return false;
  if (!laying) {
    let least = far, of: Down | null = null;
    for (const o of came) if (o.place === undefined && (!friends || o.site.fell !== undefined)) { const d = Math.hypot(o.site.x - x, o.site.z - z); if (d <= least) { least = d; of = o; } }
    if (!of) return false;
    laying = { of, work: lay(of.site) };
  }
  const r = laying.work.next();
  if (r.done) { laying.of.place = r.value; if (r.value) down.push(r.value); laying = null; tell(); }
  return true;
}
/** So far from where somebody came down their wreck may lie, if there is no room for it (m); and so far from a haven's table it does at least: a friend's, who has nearly made it, a little closer. */
const ASIDE = 150, TABLE = 190, NEARLY = 110;
function* lay(site: Downed): Generator<undefined, Place | null> {
  // (What else lies there has to be known first: nobody lies in the giant into which they flew.)
  while (lookOn(site.x, site.z, ASIDE + 120)) yield;
  while (!bridgesAhead(site.x, site.z, ASIDE + 260, 0.3)) yield;
  let best: { x: number; z: number; bad: number } | null = null;
  // (A friend stands beside theirs, and others fly there: it rather lies aslant than somewhere else.)
  const friend = site.fell !== undefined, steep = friend ? 0.45 : 0.24, rough = friend ? 1.3 : 0.8;
  for (let k = 0; k < 40 && (best?.bad ?? 1) > 0.8; k++) {
    const a = k * 2.4, r = ASIDE * Math.sqrt(k / 39), x = site.x + Math.cos(a) * r, z = site.z + Math.sin(a) * r;
    yield;
    level(x, z, 7, flat);
    if (flat.slope > steep || flat.off > rough || floorAt(x, z, sand(x, z)) === "sea") continue; // (the sea keeps what falls into it)
    const bad = friend ? flat.slope + flat.off * 0.5 + r * 0.06 : flat.slope * 3 + flat.off + r * 0.012;
    if (best && bad > best.bad) continue;
    yield;
    if (nearBridge(x, sand(x, z) + 2, z, nearest(x, sand(x, z) + 2, z, stone)).d < 14 || havensNear(x, z, friend ? NEARLY : TABLE).length || (friend && nearStilts(x, sand(x, z) + 2, z, clear()).d < 14) || placesNear(x, z, 140, true).some((p) => p !== bones && Math.hypot(p.x - x, p.z - z) < reachOf(p) + 16) || bones && bones.stone!(x, sand(x, z) + 2, z) < 14) continue;
    best = { x, z, bad };
  }
  yield;
  return best && raiseFallen(site, best.x, best.z, sand);
}
const stone: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, clear = (): Near => { stone.d = 60; return stone; };

/** Something a storm has blown free: it lies there from then on, beside what the net holds. The last few are remembered. */
const bared: Place[] = [];
/** The storm lays a courier bare, between 110 and 240 m from here, where the ground allows it; in small steps. `luck`: 0 to 1, another one each time. Null if there is no room for it. */
export function* layBare(x: number, z: number, luck: number): Generator<undefined, Place | null> {
  const n = Math.floor(luck * 4096);
  let best: { x: number; z: number; bad: number } | null = null;
  for (let k = 0; k < 40; k++) {
    const a = rand2(n, k, 211) * TAU, r = 110 + 130 * rand2(k, n, 212), px = Math.round(x + Math.cos(a) * r), pz = Math.round(z + Math.sin(a) * r);
    // (Couriers lie in the dunes alone: on salt or water there is nothing to blow away.)
    if (!atHome(px, pz, 20) || byBones(px, pz, BONES) || islandsAbout(px, pz) || havensNear(px, pz, HAVEN * 0.4).length || bared.some((p) => Math.hypot(p.x - px, p.z - pz) < 90) || placesNear(px, pz, 90, true).length) continue;
    yield;
    level(px, pz, 9, flat);
    const bad = flat.slope * 4 + flat.off + r / 400;
    if (flat.slope < 0.2 && flat.off < 0.9 && (!best || bad < best.bad)) best = { x: px, z: pz, bad };
  }
  if (!best) return null;
  yield;
  // (Numbers that no square of the net has.)
  const place = raiseCourier(100000 + n, 7 * n, best.x, best.z, n % LAYOUTS.length, sand);
  if (bared.push(place) > 6) bared.shift();
  return place;
}
/** Whether rock stands within 60 m of a place. */
function islandsAbout(x: number, z: number): boolean {
  for (let a = Math.floor((x - ROCKS) / ROCKS); a <= Math.floor((x + ROCKS) / ROCKS); a++) for (let b = Math.floor((z - ROCKS) / ROCKS); b <= Math.floor((z + ROCKS) / ROCKS); b++) { const is = islandIn(a, b); if (is && Math.hypot(is.x - x, is.z - z) < is.size + 60) return true; }
  return false;
}
/** All places within `far` metres, the nearest first. `known`: only those that have been worked out already, which costs nothing. */
export function placesNear(x: number, z: number, far: number, known = false): Place[] {
  const out: Place[] = [];
  if (!known) while (layOn(x, z, far + ASIDE)) { /* until all of them lie there */ }
  squares(x, z, far, (i, j) => { const p = known ? kept.get(i + "," + j) : placeIn(i, j); if (p && Math.hypot(p.x - x, p.z - z) <= far) out.push(p); });
  if (!known && !stair && byStair(x, z, far)) stair = raiseStair(opened, sand);
  if (stair && Math.hypot(stair.x - x, stair.z - z) <= far) out.push(stair);
  if (!known && byBones(x, z, far)) while (!bones) dig();
  if (bones && Math.hypot(YARD.x - x, YARD.z - z) <= far) out.push(bones);
  for (const p of bared) if (Math.hypot(p.x - x, p.z - z) <= far) out.push(p);
  for (const p of down) if (Math.hypot(p.x - x, p.z - z) <= far) out.push(p);
  return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
}

/** Nobody gets deeper into a wall than this in one step before it throws them out (m). */
const INSIDE = -4;
/** The nearest rock, as `nearest` in rocks.ts tells it, or the nearest place that is as solid as one: for whoever flies. */
const wall: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
export function nearestStone(x: number, y: number, z: number, out: Near, extra: readonly Rock[] = []): Near {
  nearStilts(x, y, z, nearest(x, y, z, out, extra));
  // (The walls of the canyon and the cliffs of the coast are rock as well.)
  // They think of the land behind them as rock up to the height of their rim. But in many places it lies some metres lower, and what is over the ground is air: there is no wall there, however "deep inside" one is.
  if ((wallNear(x, y, z, wall) || shoreNear(x, y, z, wall)) && wall.d < out.d && (wall.d > INSIDE || y < height(x, z))) Object.assign(out, wall);
  nearBridge(x, y, z, out);
  if (bones && byBones(x, z, BONES + 60)) against(bones, x, y, z, out);
  const beside = stair && byStair(x, z, STAIR + 60), p = beside ? stair : squareOf(x, z);
  return !p?.stone || !beside && Math.hypot(x - p.x, z - p.z) > far + 60 ? out : against(p, x, y, z, out);
}
/** What is solid of one place, if that is nearer than what is known already. */
function against(p: Place, x: number, y: number, z: number, out: Near): Near {
  const d = p.stone!(x, y, z);
  if (d >= out.d) return out;
  out.d = d; out.rock = null;
  // Which way it faces only matters close by; from farther off it is simply away from its middle.
  const e = 0.35, near = d < 7, nx = near ? p.stone!(x + e, y, z) - p.stone!(x - e, y, z) : x - p.x, ny = near ? p.stone!(x, y + e, z) - p.stone!(x, y - e, z) : 0, nz = near ? p.stone!(x, y, z + e) - p.stone!(x, y, z - e) : z - p.z, l = Math.hypot(nx, ny, nz);
  if (l > 1e-6) { out.nx = nx / l; out.ny = ny / l; out.nz = nz / l; } else { out.nx = out.nz = 0; out.ny = 1; }
  return out;
}

let hereI = NaN, hereJ = NaN, here: Place | null | undefined, told = -1, far = 0;
/** The place of the square one is in, if it is known; `far` tells how far it goes. */
function squareOf(x: number, z: number): Place | null | undefined {
  const j = Math.floor(z / NET), i = Math.floor(x / NET - (j & 1) * 0.5);
  if (i !== hereI || j !== hereJ || (here === undefined && told !== made)) { hereI = i; hereJ = j; told = made; here = kept.get(i + "," + j); far = here ? reachOf(here) : 0; }
  return here;
}
/** The sand blown together at places, over the dunes and what lies against rock (m): part of the ground one lands and
 * walks on. Costs next to nothing, and knows only of places that have been worked out: those are all one can get to. */
export function moundAt(x: number, z: number): number {
  const here = squareOf(x, z);
  // (No place lies so near the edge of its square that its sand would reach into the next one.)
  let up = here && Math.abs(x - here.x) < far && Math.abs(z - here.z) < far ? here.mound(x, z) : 0;
  if (stair && byStair(x, z, STAIR)) up = Math.max(up, stair.mound(x, z));
  if (bones && byBones(x, z, BONES)) up = Math.max(up, bones.mound(x, z));
  for (const p of bared) if (Math.abs(x - p.x) < 16 && Math.abs(z - p.z) < 16) up = Math.max(up, p.mound(x, z));
  for (const p of down) if (Math.abs(x - p.x) < FALLEN && Math.abs(z - p.z) < FALLEN) up = Math.max(up, p.mound(x, z));
  return up;
}
