// Where somebody is stranded beside a way, and where one sets down to fetch them. Never just anywhere if it can be helped: before a cave, in the shadow of
// the carrier wreck, beside a crashed courier, on the rim of a gorge. So whoever goes there finds what they would have flown past.
//
// All of it follows from the journey's seed, the leg and the land itself: every game of a group comes to the same, whoever has been there before.
import type { Vec3 } from "../core/types";
import { windAt } from "../world/air";
import { bayAt } from "../world/bays";
import { isCave } from "../world/caves";
import { out } from "../world/couriers";
import { height } from "../world/dunes";
import { ventsNear } from "../world/embers";
import { havensNear } from "../world/havens";
import { crackAt, crustAt, floorAt, landAt, RIFT } from "../world/lands";
import { rand2 } from "../world/noise";
import { lookAhead, nearestStone, placeIn, reachOf, NET, type Place } from "../world/places";
import { drifted, type Near } from "../world/rocks";

/** What one finds them beside. */
export type By = "cave" | "giant" | "wreck" | "rim" | "sand";
export interface Camp { x: number; z: number; by: By }
/** Where one sets down: the same that the helping hand asks for (src/flight/landing.ts). */
export interface Ground { x: number; z: number; top: number; r: number }
interface At { x: number; z: number }
/** How dangerous a way is: 0 safe, 1 hard, 2 crazy. (The same as `Danger` of a journey.) */
type Danger = 0 | 1 | 2;

/** So far beside the way they are (m); so far on it, of all of it; and never nearer to a haven than this (m). */
export const ASIDE = [300, 900] as const, ALONG = [0.30, 0.78] as const, CLEAR = 1500;
/** (Along the coast there is often nothing but sea there: then somebody waits farther off.) */
const WIDER = [200, 2000] as const;
/** So much level ground there is round where one sets down (m); and so far that lies from the camp: near enough to run, and too far for a wing to reach it. */
export const ROOM = 16, NEAR = 30, FAR = 78;
/** Out from there it has to be free so far (m) in at least so many of eight directions: that is how one comes in and gets away. */
const OUT = [30, 55, 85, 120, 170] as const, WAYS = 5;
/** Where the air climbs faster than this nobody sets down (m/s); so far behind a cliff's edge over the sea they wait therefore, instead of right at it (m). */
const LIFTS = 2, BEHIND = 62, air: Vec3 = { x: 0, y: 0, z: 0 };
const TAU = 2 * Math.PI, near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, EIGHT = Array.from({ length: 8 }, (_, k) => [Math.sin(k * TAU / 8), -Math.cos(k * TAU / 8)] as const);

/** The ground as it lies there for everybody: the sand, and what is blown up against rock. (Not what is only known to whoever has been near.) */
const sand = (x: number, z: number): number => drifted(x, z, height(x, z));
/** Something stands beside one, nearer than `room` (m). (By the gorges the ground itself is told as rock: that lies below.) */
const beside = (x: number, y: number, z: number, room: number): boolean => nearestStone(x, y, z, near).d < room && Math.hypot(near.nx, near.nz) > 0.6;

/** Nobody can stand there, let alone an aircraft: water, crust that breaks, a crack that glows, a vent. */
function gives(x: number, z: number, y: number): boolean {
  const floor = floorAt(x, z, y); if (floor === "sea" || floor === "water" || bayAt(x, z)) return true;
  const { land } = landAt(x, z);
  if (land === "salt") { const c = crustAt(x, z); return c.water > 0 || c.thin > 0; }
  if (land === "black") { const c = crackAt(x, z); return c.hot > 0.12 && c.far < RIFT + 10; }
  return false;
}
/** How badly a place suits to set down on; Infinity: not at all. */
function rough(x: number, z: number, about: readonly Place[]): number {
  const y = sand(x, z); if (gives(x, z, y) || about.some((p) => Math.hypot(p.x - x, p.z - z) < reachOf(p) + 24)) return Infinity;
  let most = 0; for (const [s, c] of EIGHT) for (const d of [8, ROOM]) { const h = sand(x + s * d, z + c * d); most = Math.max(most, Math.abs(h - y) / d); }
  if (most > 0.2) return Infinity;
  if (beside(x, y + 4, z, 30) || ventsNear(x, z, 190).length) return Infinity;
  for (const [s, c] of EIGHT) if (gives(x + s * 24, z + c * 24, sand(x + s * 24, z + c * 24))) return Infinity;
  let free = 0; for (const [s, c] of EIGHT) if (OUT.every((d) => { const px = x + s * d, pz = z + c * d, py = sand(px, pz); return py - y < 1.5 + 0.07 * d && !beside(px, Math.max(py, y) + 5 + 0.10 * d, pz, 18); })) free++;
  if (free < WAYS) return Infinity;
  // (Behind the edge of a cliff the wind from the sea climbs as fast as wings sink: there one does not get down at all.)
  const lifts = Math.max(windAt(x, y + 4, z, 0, air).y, windAt(x, y + 20, z, 0, air).y); return lifts > LIFTS ? Infinity : 60 * most + 1.5 * (8 - free) + 4 * Math.max(0, lifts - 1);
}
/** Whether somebody can run from one place to the other: nothing in between is too steep for sand to bear, and nothing is water. (Seen from above the foot of a wall is near its rim.) */
function reaches(a: At, b: At): boolean {
  const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 2.5); let was = sand(a.x, a.z);
  for (let k = 1; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, y = sand(x, z); if (Math.abs(y - was) > 0.42 * l / n || gives(x, z, y) || beside(x, y + 1.5, z, 1.6)) return false; was = y; }
  return true;
}
/** Where one sets down to fetch somebody from there: the best ground near by. Null: there is none. */
export function landingBy(camp: At, about: readonly Place[] = placesBy(camp, 700)): Ground | null { const key = camp.x + "," + camp.z, known = grounds.get(key); return known !== undefined ? known : through(seekLanding(camp, about)); }
const grounds = new Map<string, Ground | null>();
function* seekLanding(camp: At, about: readonly Place[]): Generator<undefined, Ground | null> {
  const key = camp.x + "," + camp.z, known = grounds.get(key); if (known !== undefined) return known;
  let best: At | null = null, least = Infinity;
  for (let r = NEAR; r <= FAR; r += 12) for (let k = 0, n = Math.round(r / 4); k < n; k++) {
    yield; const a = k / n * TAU + r, x = Math.round(camp.x + Math.sin(a) * r), z = Math.round(camp.z - Math.cos(a) * r); if (0.12 * (r - NEAR) >= least) continue;
    const bad = rough(x, z, about) + 0.12 * (r - NEAR); if (bad < least && reaches(camp, { x, z })) { least = bad; best = { x, z }; }
  }
  const ground = best && { ...best, top: sand(best.x, best.z), r: ROOM }; if (grounds.size > 200) grounds.delete(grounds.keys().next().value!); grounds.set(key, ground); return ground;
}

/** The places of the desert's own net round here (nothing that has fallen or been blown free since), always in the same order. */
function placesBy({ x, z }: At, far: number): Place[] {
  const all: Place[] = [];
  for (let j = Math.floor((z - far) / NET); j <= Math.floor((z + far) / NET); j++) { const off = (j & 1) * 0.5; for (let i = Math.floor((x - far) / NET - off); i <= Math.floor((x + far) / NET - off); i++) { const p = placeIn(i, j); if (p && Math.hypot(p.x - x, p.z - z) <= far) all.push(p); } }
  return all;
}
/** A way as one sees it from its beginning: how far along it something lies, and how far to its right. */
export interface Line { from: At; l: number; ux: number; uz: number }
export const lineOf = (from: At, to: At): Line => { const l = Math.hypot(to.x - from.x, to.z - from.z) || 1; return { from, l, ux: (to.x - from.x) / l, uz: (to.z - from.z) / l }; };
export const along = (w: Line, p: At): number => (p.x - w.from.x) * w.ux + (p.z - w.from.z) * w.uz;
export const right = (w: Line, p: At): number => (p.z - w.from.z) * w.ux - (p.x - w.from.x) * w.uz;
const at = (w: Line, u: number, side: number): At => ({ x: w.from.x + w.ux * u - w.uz * side, z: w.from.z + w.uz * u + w.ux * side });

/** Every place that lies beside a way, `far` at most, once each, in the order in which one comes by. */
export function placesAlong(w: Line, far: number): Place[] {
  const all = new Set<Place>(); for (let u = 0; u <= w.l; u += NET / 2) for (const p of placesBy(at(w, u, 0), far + NET / 2)) if (Math.abs(right(w, p)) <= far && along(w, p) > 0 && along(w, p) < w.l) all.add(p);
  return [...all].sort((a, b) => along(w, a) - along(w, b));
}
/** Works for about `ms` on what lies beside a way, long before anybody asks for it. True once all of it is known: then `rescueAt` takes a moment, else as long as it takes. */
export function lookBeside(from: At, to: At, ms: number): boolean {
  const w = lineOf(from, to), until = performance.now() + ms;
  for (let u = 0; u <= w.l; u += NET / 2) { const p = at(w, u, 0); if (!lookAhead(p.x, p.z, WIDER[1] + 200 + NET / 2, Math.max(0, until - performance.now()))) return false; }
  return true;
}

/** Where somebody can sit there: on ground that bears, not steep, clear of what stands about. */
const sits = (x: number, z: number): boolean => { const y = sand(x, z); return !gives(x, z, y) && EIGHT.every(([s, c]) => Math.abs(sand(x + s * 3, z + c * 3) - y) < 1) && !beside(x, y + 1.5, z, 2.2); };
/** Where they may sit beside something hidden, the best first. */
function* bySomething(p: Place, dice: number): Generator<At> {
  if (isCave(p)) { for (const m of p.cave.form.mouths) for (const far of [9, 13, 17]) for (const aside of dice < 0.5 ? [4.5, -4.5, 0] : [-4.5, 4.5, 0]) yield out(p, m.x + m.nx * far - m.nz * aside, m.z + m.nz * far + m.nx * aside); return; }
  if (p.kind === "giant") {
    // In its shadow: on its north side, as near to its hull as one gets there.
    for (let k = 0; k < 12; k++) { const a = Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3 + (dice - 0.5) * 0.6, s = Math.sin(a), c = -Math.cos(a); for (let r = reachOf(p); r > 8; r -= 3) { const x = p.x - s * r, z = p.z - c * r; if (p.stone!(x, sand(x, z) + 1.5, z) < 13) { yield { x, z }; break; } } }
    return;
  }
  for (let k = 0; k < 12; k++) { const a = (dice + k / 12) * TAU; yield { x: p.x + Math.sin(a) * 13, z: p.z - Math.cos(a) * 13 }; }
}
/** How far the edge of a gorge or a cliff is from there and which way (one steps back from it), or null: how deep it goes down within 60 m. */
function edge(x: number, z: number): { s: number; c: number; far: number } | null {
  const y = sand(x, z); for (const far of [20, 34, 48]) for (const [s, c] of EIGHT) if (y - sand(x + s * (far + 8), z + c * (far + 8)) > 34) return { s, c, far };
  return null;
}

const KINDS: Partial<Record<Place["kind"], By>> = { cave: "cave", giant: "giant", courier: "wreck", boat: "wreck" };
const kept = new Map<string, Camp | null>();
const keyOf = (seed: number, leg: number, from: At, to: At, danger: Danger, which: number, not: At | null): string => [seed, leg, from.x, from.z, to.x, to.z, danger, which, not?.x].join();
/** The same in small steps, for whoever flies meanwhile: runs until it is known, and `campAt` with the same numbers then knows it at once. (What lies beside the way has to be known already: see `lookBeside`.) */
export function* seeking(seed: number, leg: number, from: At, to: At, danger: Danger, far: readonly [number, number], which: number, not: At | null = null): Generator<undefined, Camp | null> {
  const key = keyOf(seed, leg, from, to, danger, which, not), known = kept.get(key); if (known !== undefined) return known;
  const camp = yield* seek(seed, leg, lineOf(from, to), danger, far, which, not);
  if (kept.size > 60) kept.delete(kept.keys().next().value!); kept.set(key, camp); return camp;
}
const through = <T>(work: Generator<undefined, T>): T => { for (;;) { const r = work.next(); if (r.done) return r.value; } };
/**
 * Where somebody is stranded on a leg from one haven to the next, or null: there is nowhere one could fetch them. Always the same for the same numbers.
 * (All of the work at once, unless `rescueSoon` has done it before.)
 */
export function rescueAt(seed: number, leg: number, from: At, to: At, danger: Danger): Camp | null { return through(rescuing(seed, leg, from, to, danger)); }
function* rescuing(seed: number, leg: number, from: At, to: At, danger: Danger): Generator<undefined, Camp | null> { return (yield* seeking(seed, leg, from, to, danger, ASIDE, 0)) ?? (yield* seeking(seed, leg, from, to, danger, WIDER, 2)); }
let soon: { key: string; work: Generator<undefined, Camp | null> } | null = null;
/** Works on that for about `ms`, long before it is asked for: true once it is known. One after the other, always the same until it is done. */
export function rescueSoon(seed: number, leg: number, from: At, to: At, danger: Danger, ms: number): boolean {
  const until = performance.now() + ms, key = keyOf(seed, leg, from, to, danger, 0, null); if (kept.get(key)) return true;
  if (soon?.key !== key) { if (!lookBeside(from, to, ms)) return false; soon = { key, work: rescuing(seed, leg, from, to, danger) }; }
  while (performance.now() < until) if (soon.work.next().done) { soon = null; return true; }
  return false;
}
/** The same `far` aside, for whoever calls from farther off; `which`: another one than the first. `not`: too near to that one. */
export function campAt(seed: number, leg: number, from: At, to: At, danger: Danger, far: readonly [number, number], which: number, not: At | null = null): Camp | null { return through(seeking(seed, leg, from, to, danger, far, which, not)); }
function* seek(seed: number, leg: number, w: Line, danger: Danger, [least, most]: readonly [number, number], which: number, not: At | null): Generator<undefined, Camp | null> {
  let n = 0; const luck = (): number => rand2(seed + 97 * which, leg * 512 + danger * 128 + n++, 641), first = Math.max(CLEAR, w.l * ALONG[0]), last = Math.min(w.l - CLEAR, w.l * ALONG[1]); if (last <= first) return null;
  const all = placesAlong(w, most + 200);
  /** Whether it may be there: beside the way, away from the havens, and with ground to set down on. */
  function* good(p: At, by: By): Generator<undefined, Camp | null> {
    const x = Math.round(p.x * 10) / 10, z = Math.round(p.z * 10) / 10, u = along(w, { x, z }), off = Math.abs(right(w, { x, z })); if (u < first || u > last || off < least || off > most || not && Math.hypot(not.x - x, not.z - z) < CLEAR) return null;
    return sits(x, z) && !havensNear(x, z, CLEAR * 0.8).length && (yield* seekLanding({ x, z }, all)) ? { x, z, by } : null;
  }
  // What is hidden comes first, each as likely as the other; but now and then the rim or the open sand, for whoever thinks to know where to look.
  const hidden = all.filter((p) => KINDS[p.kind]).map((p) => ({ p, d: luck() })).sort((a, b) => a.d - b.d), wild = luck(), dice = luck();
  function* byHidden(): Generator<undefined, Camp | null> { for (const { p } of hidden) for (const q of bySomething(p, dice)) { yield; const c = yield* good(q, KINDS[p.kind]!); if (c) return c; } return null; }
  // The rim of a gorge; on a crazy way as near to it as one can sit, else some steps back.
  function* byRim(): Generator<undefined, Camp | null> {
    for (let k = 0; k < 90; k++) { yield; const p = at(w, first + (last - first) * luck(), (luck() < 0.5 ? -1 : 1) * (least + (most - least) * luck())), e = edge(p.x, p.z); if (!e) continue; const back = e.far - (cut === "coast" ? BEHIND : danger > 1 ? 9 : 16), c = yield* good({ x: p.x + e.s * back, z: p.z + e.c * back }, "rim"); if (c) return c; }
    return null;
  }
  // The open sand; on a crazy way where rock stands close by.
  function* bySand(): Generator<undefined, Camp | null> {
    let best: Camp | null = null, bad = Infinity;
    for (let k = 0; k < (best ? 60 : 260) && bad > 0; k++) {
      yield; const p = at(w, first + (last - first) * luck(), (luck() < 0.5 ? -1 : 1) * (least + (most - least) * luck())), y = sand(p.x, p.z), rock = danger > 1 ? Math.max(0, nearestStone(p.x, y + 6, p.z, near).d - 95) : 0; if (rock >= bad) continue;
      const c = yield* good(p, "sand"); if (c) { bad = rock; best = c; }
    }
    return best;
  }
  const cut = landAt(w.from.x + w.ux * w.l / 2, w.from.z + w.uz * w.l / 2).land, rims = cut === "canyon" || cut === "coast", order = wild < 0.86 ? [byHidden, byRim, bySand] : rims ? [byRim, byHidden, bySand] : [bySand, byHidden];
  for (const look of order) { const c = look === byRim && !rims ? null : yield* look(); if (c) return c; }
  return null;
}
