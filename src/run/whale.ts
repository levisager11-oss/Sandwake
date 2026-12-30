// What goes on in the whale: it wanders, it listens, it comes nearer, swims below somebody for a while, and bursts out of the dune; it forgets whoever is quiet, leads whoever follows it without a sound to the graveyard of its kind, and
// lies in the sun at noon. One game thinks for it (whoever it is after, or whoever has thought for it last), all others only move it on from what they are told (src/net/whale.ts). No picture and no sound in here.
import { rand2 } from "../world/noise";
import { calmed, newSwell, type Swell } from "../world/swell";
import { APART, frameAt, inMouth, newBody, newFrame, standOn, whale as solid, type Body, type Stand } from "../world/whale-body";
import { LONG } from "../world/whale-form";
import { ahead, burst, FALLS, GONE, goOn, heaved, HEALS, HIDDEN, HIGHEST, LIES, newTrail, NOSE, reaches, STANDING, swim, SWELLS, turnTo, wayBack, type Burst, type Land, type Trail } from "../world/whale-moves";

const { abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** "roams": it wanders. "comes": it has heard somebody, and turns there. "below": it swims under them. "bursts": the sand swells, it leaps, it falls, it is gone. "rests": deep down, nothing of it is to be seen. "leads": somebody follows it
 * without a sound, and it goes home. "sleeps": it lies in the sun. "wakes": it has noticed whoever is on its back. "holds": it has somebody in its belly. */
export type Mood = "roams" | "comes" | "below" | "bursts" | "rests" | "leads" | "sleeps" | "wakes" | "holds";
export const MOODS: readonly Mood[] = ["roams", "comes", "below", "bursts", "rests", "leads", "sleeps", "wakes", "holds"];
/** Somebody it may hear. */
export interface Heard {
  who: string; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** How high over the sand (m), how loud, 0 to 1 (see `Flight.loud`), and the share of the way from which one is heard (the quiet wings of the journey: 0.5). */
  above: number; loud: number; quiet: number;
  /** In the air, in an aircraft that stands, or on foot; and somebody it leaves in peace: who is inside of something, or crashed, or where no whale may come. */
  sort: "flies" | "stands" | "walks"; spared?: boolean;
}
/** What the world is to it. */
export interface Waters { land: Land; /** Free sand round a place (m), and whether it is deep there. */ clear(x: number, z: number): number; deep(x: number, z: number): boolean }
/** Where it belongs: it stays so near to a place; `yard`: that is the graveyard of its kind, and it keeps so far off its middle (m; 0: it is not); `gate`: up to there it leads whoever follows it; `sun`: here it lies down at noon. */
export interface Home { x: number; z: number; far: number; yard: number; gate?: { x: number; z: number }; sun: boolean }
export type Told = "hears" | "forgets" | "below" | "swells" | "breaks" | "strikes" | "gone" | "leads" | "home" | "lies" | "wakes" | "dives" | "shuts";

export interface Mind {
  readonly home: Home; readonly seed: number;
  mood: Mood; /** For how long (s); and its own clock, by which it breathes and beats its fluke. */ been: number; t: number;
  /** Where its nose is, which way it goes, how fast (m/s) and in which bend (1/m); how deep its middle swims (m) and how high its wave is. */
  x: number; z: number; way: number; speed: number; bend: number; deep: number; high: number; trail: Trail;
  /** Where it wants to go; how far it wants to turn there (radians), and until when that holds (s): it looks ahead ten times a second. */ goal: { x: number; z: number }; turns: number; looks: number; /** While it is after somebody: how fast it has to be for that (m/s). */ hurry: number; /** Somebody is so near that it stays down. */ shy: boolean; /** For how long it has been on its way to its goal (s). */ lost: number;
  /** Whom it is after ("": nobody), and how much it has had of the noise: from 0 to 1. How long it has been quiet near it (s), and for how long it wants nothing more to do with anybody. */
  prey: string; heat: number; hush: number; sated: number;
  /** How it bursts out of the sand, and when it has closed its mouth on somebody (s after it has broken out; Infinity: it has not). */
  leap: Burst | null; shut: number;
  /** Since when somebody has been on its back (s), and how much noise there was. */ ridden: number; stirred: number;
  /** Goes up by one whenever another game begins to think for it (see net/whale.ts). */ epoch: number;
  /** What has happened since the list was last emptied. */ events: Told[];
}

/** From so far off it hears beating wings low over the sand (m). */
export const HEARS = 1400;
/** What is quieter than this is no noise to it; how fast it gets restless from noise (1/s); for how long it still waits when all is quiet (s), and how fast it forgets then (1/s): whoever glides for some seven seconds is forgotten. */
export const NOISE = 0.07, RESTLESS = 0.36, WAITS = 3.4, FORGETS = 1 / 3.6;
/** So restless it turns there, so restless it bursts out, and with so little left it has forgotten. */
export const TURNS = 0.3, ENOUGH = 0.8, LEFT = 0.08;
/** It swims below somebody for so long at least (s); and higher over the sand than this nobody is worth a leap (m). */
export const BELOW = 4.5, REACHED = 60;
/** After a leap it has had enough for so long (s). */
export const SATED = 55;
/** How fast it wanders, how fast it goes home before somebody who follows, how fast it comes, and the most it can do (m/s). */
export const ROAMS = 14, LEADS = 25, COMES = 34, MOST = 88;
/** How high its wave is while it wanders, comes, and swims below somebody (m). */
export const WAVE = { roams: 12.5, comes: 11, below: 4.5, leads: 11.5, holds: 8 } as const;
/** On its back one has so long until it wakes by itself (s), and then so long until it goes down. */
export const PATIENT = 90, WAKES = 12;
/** What is louder than this near its back disturbs it (a landing as soft as they come is not), and so much of it wakes it (s). */
const DISTURBS = 0.36, STIRS = 0.30, BESIDE = 90;
/** At noon it lies in the sun (hours). */
export const NOON = [10.7, 14.4] as const;
/** Whoever follows it has to be so near behind it, and has to be quiet for so long (s) until it leads them. */
const FOLLOWS = 1000, TRUSTS = 9;

export function newMind(home: Home, seed: number, x: number, z: number, way: number): Mind {
  return { home, seed, mood: "roams", been: 0, t: rand2(seed, 1, 1104) * 100, x, z, way, speed: ROAMS, bend: 0, deep: HIDDEN, high: 0, trail: newTrail(x, z, way), goal: { x: home.x, z: home.z }, turns: 0, looks: 0, hurry: COMES, shy: false, lost: 1e9, prey: "", heat: 0, hush: 0, sated: 0, leap: null, shut: Infinity, ridden: 0, stirred: 0, epoch: 1, events: [] };
}
export function become(m: Mind, mood: Mood): void { m.mood = mood; m.been = 0; if (mood !== "bursts") { m.leap = null; m.shut = Infinity; } if (mood === "roams" || mood === "rests") { m.prey = ""; wander(m); } m.hush = 0; }
/** How loud somebody is to it, 0 to 1. */
export function noise(m: Mind, h: Heard): number { return h.spared ? 0 : h.loud * max(0, 1 - hypot(h.x - m.x, h.z - m.z) / (HEARS * h.quiet)) ** 0.8; }

/** Where to next: always somewhere else round where it lives, not straight through what stands in the way. (`w` left out: as soon as it thinks again.) */
function wander(m: Mind, w?: Waters): void {
  const { home: { x, z, far, yard } } = m; if (!w) { m.lost = 1e9; return; } m.lost = 0; let most = -Infinity;
  for (let k = 0; k < 14; k++) {
    const n = Math.floor(m.t * 1000) % 100003 + k * 7, from = atan2(m.x - x, z - m.z), a = from + (rand2(m.seed, n, 1105) < 0.5 ? -1 : 1) * (0.3 + 1.0 * rand2(m.seed, n, 1106)), r = yard + 260 + (far - yard - 260) * rand2(m.seed, n, 1107), gx = x + sin(a) * r, gz = z - cos(a) * r, l = hypot(gx - m.x, gz - m.z); let free = min(200, w.clear(gx, gz)); for (const u of [0.25, 0.5, 0.75]) free = min(free, w.clear(m.x + (gx - m.x) * u, m.z + (gz - m.z) * u) + 90);
    const good = free + min(l, 1800) * 0.04 - k * 2; if (good > most) { most = good; m.goal.x = gx; m.goal.z = gz; }
  }
}

// --- Thinking -----------------------------------------------------------------------------------------
/** Decides what it does next, from what it hears. Only in the game that thinks for it. `hour`: of the day; `may`: it may come out of the sand at all. */
export function think(m: Mind, all: readonly Heard[], w: Waters, hour: number, dt: number): void {
  m.sated = max(0, m.sated - dt); let loudest: Heard | null = null, most = NOISE;
  for (const h of all) { const n = noise(m, h) * (h.who === m.prey ? 1.25 : 1); if (n > most) { most = n; loudest = h; } }
  m.shy = all.some((h) => hypot(h.x - m.x, h.z - m.z) < 230);
  let prey = all.find((h) => h.who === m.prey) ?? null;
  if (m.mood === "bursts") {
    // (Whoever flies on straight ahead is caught by their own game: see `bites`.)
    if (m.been > m.leap!.swells + GONE) { m.sated = SATED; m.heat = 0; become(m, m.shut < 90 ? "holds" : "rests"); m.events.push("gone"); }
    return;
  }
  if (m.mood === "sleeps" || m.mood === "wakes") { dozes(m, all, dt); return; }
  if (m.mood === "holds") { m.heat = clamp(m.heat + (loudest ? most * 0.12 : -0.05) * dt, 0, 1); return; }
  if (m.mood === "rests") { if (m.been > 9 || loudest && m.been > 5 && !m.sated) become(m, "roams"); if (m.been > 2) naps(m, all, hour); return; }
  if (loudest && !m.sated) { m.heat = min(1, m.heat + most * RESTLESS * dt); m.hush = 0; if (m.heat > TURNS && loudest.who !== m.prey && (!prey || noise(m, prey) < 0.6 * most)) { m.prey = loudest.who; if (m.mood === "roams" || m.mood === "leads") { become(m, "comes"); m.prey = loudest.who; m.events.push("hears"); } prey = loudest; } }
  else if ((m.hush += dt) > WAITS) m.heat = max(0, m.heat - FORGETS * dt);
  if (m.mood === "comes" || m.mood === "below") {
    if (m.heat <= LEFT || !prey || prey.spared) { become(m, "roams"); m.events.push("forgets"); return; }
    const far = hypot(prey.x - m.x, prey.z - m.z), goes = hypot(prey.vx, prey.vz), lead = m.mood === "comes" ? clamp(far / max(COMES, m.speed), 0, 9) * 0.8 : 0.5; m.goal.x = prey.x + prey.vx * lead; m.goal.z = prey.z + prey.vz * lead;
    m.hurry = m.mood === "comes" ? clamp(1.3 * goes, COMES, MOST) : clamp(goes + 0.45 * ((m.goal.x - m.x) * sin(m.way) - (m.goal.z - m.z) * cos(m.way)), 12, MOST);
    if (m.mood === "comes") { if (far < 150) { const { prey: who } = m; become(m, "below"); m.prey = who; m.events.push("below"); } return; }
    if (far > 520) { const { prey: who } = m; become(m, "comes"); m.prey = who; return; }
    // It has been below them for a while, and they are at it still: up.
    const stands = prey.sort === "stands"; if (prey.sort === "walks" || m.been < (stands ? BELOW + 4 : BELOW) || m.heat < ENOUGH || m.hush > 1 || prey.above > REACHED || far > 90 + goes) return;
    const p = aim(m, prey, w); if (p) { m.leap = p; const { prey: who } = m; become(m, "bursts"); m.leap = p; m.prey = who; m.events.push("swells"); }
    return;
  }
  follows(m, all, dt); naps(m, all, hour); if (m.mood === "roams" && (m.lost += dt) > 150) wander(m, w);
  if (hypot(m.goal.x - m.x, m.goal.z - m.z) < (m.mood === "leads" ? hypot((m.home.gate ?? m.home).x - m.goal.x, (m.home.gate ?? m.home).z - m.goal.z) < 1 ? 80 : 0 : 170)) { if (m.mood === "leads") { /* There it turns away: they have to go on by themselves. */ become(m, "roams"); m.sated = 40; const { home: h } = m, a = atan2(m.goal.x - h.x, h.z - m.goal.z) + (turnTo(m.way, atan2(m.goal.x - h.x, h.z - m.goal.z) + 0.9) > 0 ? 0.9 : -0.9); m.goal.x = h.x + sin(a) * (h.yard + 1500); m.goal.z = h.z - cos(a) * (h.yard + 1500); m.lost = 60; m.events.push("home"); } else wander(m, w); }
}
/** Where and how it has to break out to have somebody between its jaws who flies straight on; null: not here. */
export function aim(m: Mind, h: Heard, w: Waters): Burst | null {
  const v = hypot(h.vx, h.vz), stands = h.sort !== "flies", swells = stands ? STANDING : SWELLS, way = v > 7 ? atan2(h.vx, -h.vz) : m.way, fast = stands ? 5 : clamp(0.72 * v, 9, 33), sn = sin(way), cs = cos(way); let up = min(h.above + 2, HIGHEST - 1), x = h.x, z = h.z;
  for (let n = 0; n < 5; n++) {
    const t = reaches(up), soon = swells + t, on = ahead(t, fast); x = h.x + (stands ? 0 : h.vx) * soon - sn * on; z = h.z + (stands ? 0 : h.vz) * soon + cs * on;
    up = clamp(h.y + (stands ? 0 : h.vy) * 0.5 - w.land(x, z), 2, HIGHEST - 1);
  }
  for (const on of [-45, 0, 45, 90, 135, 180]) { const a = x + sn * on, b = z - cs * on; if (w.clear(a, b) < 26 || on >= 0 && on < 90 && !w.deep(a, b)) return null; }
  return { x, z, way, fast, side: rand2(m.seed, Math.floor(m.t), 1108) < 0.5 ? -1 : 1, swells };
}
/** Somebody glides along behind its wake, and it does not hear them: it goes home, to where the bones of its kind lie. */
function follows(m: Mind, all: readonly Heard[], dt: number): void {
  if (!m.home.yard) return; const sn = sin(m.way), cs = cos(m.way), after = all.some((h) => { if (h.spared || h.sort !== "flies" || noise(m, h) > NOISE) return false; const dx = h.x - m.x, dz = h.z - m.z, a = dx * sn - dz * cs; return a < 120 && a > -FOLLOWS && abs(dx * cs + dz * sn) < 380 && h.above < 420; });
  if (m.mood === "roams") { m.stirred = after ? m.stirred + dt : max(0, m.stirred - 2 * dt); if (m.stirred > TRUSTS && !m.sated && hypot(m.home.x - m.x, m.home.z - m.z) > m.home.yard + 700) { become(m, "leads"); m.stirred = 0; m.events.push("leads"); } }
  else if (m.mood === "leads") { if (after || all.some((h) => hypot(h.x - m.x, h.z - m.z) < 1700)) m.stirred = 0; else if ((m.stirred += dt) > 22) { m.stirred = 0; become(m, "roams"); } }
  if (m.mood === "leads") { const { home: h } = m, to = h.gate ?? h, a = atan2(m.x - h.x, h.z - m.z), g = atan2(to.x - h.x, h.z - to.z), off = turnTo(a, g); /* (Round the hollow, not through it.) */ if (abs(off) > 0.5 && hypot(m.x - h.x, m.z - h.z) < h.yard + 700 || abs(off) > 1.5) { const n = a + Math.sign(off) * 0.5, r = h.yard + 260; m.goal.x = h.x + sin(n) * r; m.goal.z = h.z - cos(n) * r; } else { m.goal.x = to.x; m.goal.z = to.z; } }
}
/** At noon, while nobody is near enough to see how it gets there, it lies down in the sun. */
function naps(m: Mind, all: readonly Heard[], hour: number): void {
  if (!m.home.sun || hour < NOON[0] || hour > NOON[1] - 0.5 || m.heat > 0 || m.sated > 0 || m.mood === "leads" || all.some((h) => hypot(h.x - m.x, h.z - m.z) < 1500)) return;
  const { bed } = beds.get(m) ?? {}; if (bed) lieDown(m, bed);
}
/** Where it could lie: level sand, looked for a little at a time. */
export interface Bed { x: number; z: number; way: number }
const beds = new WeakMap<Mind, { bed: Bed | null; n: number; best: number; of: Bed | null }>();
/** One step of looking for a place in the sun, near where it is. (Only what is as straight as a body can lie, and with sand all round.) */
export function seekBed(m: Mind, w: Waters, at: { x: number; z: number } = m): Bed | null {
  let q = beds.get(m); if (!q || q.of && q.bed && hypot(q.bed.x - m.x, q.bed.z - m.z) > 5200) beds.set(m, q = { bed: null, n: 0, best: Infinity, of: null }); if (q.bed) return q.bed;
  const n = q.n++, r = 260 + 1500 * rand2(m.seed, n, 1109), a = 6.2832 * rand2(m.seed, n, 1110), x = at.x + sin(a) * r, z = at.z - cos(a) * r;
  if (w.clear(x, z) > 130 && w.deep(x, z)) for (let k = 0; k < 6; k++) {
    // (Its nose lies at x, z; the line is that of least bends, and level across.)
    const way = k * Math.PI / 6 + (n % 2) * Math.PI, sn = sin(way), cs = cos(way), h: number[] = []; let mean = 0, slope = 0, off = 0, side = 0; for (let i = 0; i <= 8; i++) { const y = w.land(x - sn * i * LONG / 8, z + cs * i * LONG / 8); h.push(y); mean += y / 9; slope += y * (i - 4) / 60; }
    h.forEach((y, i) => { off = max(off, abs(y - mean - slope * (i - 4))); }); if (off + abs(slope) * 0.25 > q.best) continue; for (const i of [2, 4, 6]) side = max(side, abs(w.land(x - sn * i * LONG / 8 + cs * 11, z + cs * i * LONG / 8 + sn * 11) - w.land(x - sn * i * LONG / 8 - cs * 11, z + cs * i * LONG / 8 - sn * 11)));
    const bad = off + abs(slope) * 0.25 + side * 0.35; if (bad < q.best) { q.best = bad; q.of = { x, z, way }; }
  }
  if (q.of && (q.best < 1.5 || q.n > 260)) q.bed = q.of; return q.bed;
}
export function lieDown(m: Mind, bed: Bed): void { become(m, "sleeps"); Object.assign(m, { x: bed.x, z: bed.z, way: bed.way, speed: 0, bend: 0, deep: LIES, high: 0, trail: newTrail(bed.x, bed.z, bed.way), heat: 0, ridden: 0, stirred: 0, prey: "" }); m.events.push("lies"); }
const on: Stand = { s: 0, r: 0, y: 0 };
/** Lying there it hears only what is close by. */
function dozes(m: Mind, all: readonly Heard[], dt: number): void {
  let rides = false, loud = 0; for (const h of all) { const d = hypot(h.x - m.x + sin(m.way) * LONG / 2, h.z - m.z - cos(m.way) * LONG / 2); if (d > BESIDE + 60) continue; loud = max(loud, (h.loud - DISTURBS) * (1.3 - d / (BESIDE + 60)) * (h.quiet < 1 ? 0.6 : 1)); if (h.sort !== "flies" && d < BESIDE && standOn(solid, h.x, h.z, on).s === on.s && abs(h.y - on.y) < 6) rides = true; }
  if (m.mood === "wakes") { if (m.been > WAKES) { const who = all.filter((h) => !h.spared).sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[0]; become(m, "roams"); m.heat = 0.25; m.sated = 6; m.prey = ""; void who; m.events.push("dives"); } return; }
  if (rides) m.ridden += dt; m.stirred = max(0, m.stirred + (loud > 0 ? loud : -0.04) * dt);
  if (m.ridden > PATIENT || m.stirred > STIRS * 0.36) { become(m, "wakes"); m.stirred = 0; m.events.push("wakes"); }
}

// --- Moving -------------------------------------------------------------------------------------------
/** On by so much time: in every game alike, whoever thinks for it. */
export function move(m: Mind, w: Waters, dt: number): void {
  m.t += dt; const was = m.been; m.been += dt; const { leap } = m, ease = (v: number, to: number, rate: number): number => v + (to - v) * (1 - exp(-rate * dt));
  if (m.mood === "bursts" && leap) {
    const t = m.been - leap.swells, t0 = was - leap.swells; if (t0 < 0 && t >= 0) m.events.push("breaks"); if (t0 < FALLS && t >= FALLS) m.events.push("strikes");
    m.high = max(0, m.high - 4 * dt); m.speed = 12; m.deep = HIDDEN + 6; return;
  }
  if (m.mood === "sleeps") { m.speed = 0; m.high = 0; m.deep = LIES; return; }
  if (m.mood === "wakes") { m.high = ease(m.high, 2.2 * smooth(6, 11, m.been), 1); return; }
  const free = w.clear(m.x, m.z), wide = smooth(8, 90, free);
  const wants = m.mood === "below" || m.mood === "comes" ? m.hurry : m.mood === "leads" ? LEADS : m.mood === "rests" ? 10 : ROAMS, sinks = m.deep < HIDDEN - 1.5 && m.mood === "roams" && m.been < 12;
  // (Whoever is still on its back is let down onto the sand: it goes down first, and then on.)
  m.speed = ease(m.speed, sinks ? 1.2 : wants, m.mood === "below" ? 1.4 : m.mood === "comes" ? 0.9 : 0.5);
  m.high = ease(m.high, (m.mood === "rests" ? 0 : WAVE[m.mood as "roams"]) * wide * (m.deep > LIES + 5 ? 1 : 0.35), m.mood === "rests" ? 1.2 : 0.35); if (m.high < 0.02 && m.mood === "rests") m.high = 0;
  // Now and then its back comes through the crest of the wave, for some seconds: it breathes.
  const peeks = (m.mood === "roams" || m.mood === "leads" || m.mood === "comes") && free > 90 && !m.shy ? smooth(0.78, 0.9, sin(m.t * 0.30)) : 0;
  m.deep += clamp(HIDDEN - 6.6 * peeks - m.deep, -1.7 * dt, 2.0 * dt);
  // It looks ahead where the sand is free, and swims there in wide bends.
  if ((m.looks -= dt) <= 0) {
    m.looks = 0.1; const to = clamp(turnTo(m.way, atan2(m.goal.x - m.x, m.z - m.goal.z)), -1.3, 1.3); let least = Infinity;
    for (let k = -4; k <= 4; k++) {
      const by = k * 0.32, a = m.way + to + by; let bad = abs(by) * 0.6;
      for (const far of [60, 150, 290]) { const c = w.clear(m.x + sin(a) * far, m.z - cos(a) * far); if (c < 70) bad += (70 - c) * (far < 100 ? 0.06 : far < 200 ? 0.03 : 0.012); }
      if (bad < least) { least = bad; m.turns = to + by; }
    }
  }
  const tight = m.mood === "below" ? 60 : m.mood === "comes" ? 90 : 170; m.bend = ease(m.bend, clamp(m.turns * 1.2 / max(60, m.speed * 2), -1 / tight, 1 / tight), 1.6);
  m.way += m.bend * m.speed * dt; m.x += sin(m.way) * m.speed * dt; m.z -= cos(m.way) * m.speed * dt; goOn(m.trail, m.x, m.z);
}
/** The leap is over: it goes on from where it went down. */
export function surfaces(m: Mind, leap: Burst): void { const on = ahead(FALLS, leap.fast) + 60; m.way = leap.way; m.x = leap.x + sin(m.way) * on; m.z = leap.z - cos(m.way) * on; m.trail = newTrail(m.x, m.z, m.way); m.speed = 10; m.bend = 0; m.high = 0; m.deep = HIDDEN + 6; }

// --- What it looks like and does to the sand ----------------------------------------------------------
const spot = { x: 0, z: 0 }, spot2 = { x: 0, z: 0 };
/** The sand as it has just been stirred: the last leap, and how long ago it broke out (s). (It falls in and heals long after the whale is gone.) */
export interface Scar { leap: Burst; t: number }
/** Lays its body and its wave as they are `back` seconds before now. */
export function lay(m: Mind, back: number, b: Body, s: Swell, land: Land, scar: Scar | null): void {
  const { leap } = m, t = m.been - back; if (!scar) calmed(s); else { for (const d of s.dents) d.deep = d.rim = d.goes = d.sinks = d.grows = 0; heaved(s, scar.leap, scar.t - back, land); }
  const asleep = m.mood === "sleeps" || m.mood === "wakes";
  wayBack(m.trail, NOSE + m.speed * back, spot); wayBack(m.trail, NOSE + 6 + m.speed * back, spot2);
  s.x = spot.x; s.z = spot.z; s.way = asleep ? m.way : atan2(spot.x - spot2.x, spot2.z - spot.z); s.bend = clamp(m.bend, -0.01, 0.01); s.speed = m.high > 0 ? m.speed : 0; s.rises = 0; s.high = m.mood === "bursts" ? 0 : m.high;
  if (m.mood === "bursts" && leap) { b.lies = false; burst(b, leap, t - leap.swells, m.shut, land); if (m.high > 0) { s.high = m.high; s.speed = 0; } return; }
  b.sheds = max(0, smooth(6.5, 3, m.deep)) * 0.6; b.there = m.deep < 8.4 || asleep; b.lies = m.deep < 8.4; b.eye = m.mood === "wakes" ? smooth(0.3, 1.8, t) : asleep ? 0 : 1; b.looks.x = m.mood === "wakes" ? 0.5 * sin(t * 0.9) : 0; b.looks.y = m.mood === "wakes" ? smooth(2, 4, t) : 0;
  if (!b.there) return;
  const heave = m.mood === "wakes" ? 0.55 * smooth(0.8, 3.4, t) * (1 - smooth(4.4, 7.5, t)) + 0.05 * sin(t * 17) * smooth(0, 0.5, t) * (1 - smooth(1.2, 2.2, t)) : 0;
  swim(b, back ? shifted(m.trail, m.speed * back) : m.trail, { deep: m.deep - heave, high: m.high, t: m.t - back, beats: asleep ? 0 : smooth(LIES, 3, m.deep), breathes: asleep ? 1 : smooth(4, LIES, m.deep) }, land);
  // Sand has blown up against its flanks.
  const lies = smooth(3.5, LIES, m.deep); if (lies > 0 && !scar) { const d = s.dents[0], sn = sin(m.way), cs = cos(m.way); wayBack(m.trail, 62, spot); d.x = spot.x; d.z = spot.z; d.way = m.way; d.long = 33; d.wide = 15; d.deep = -2.3 * lies; d.rim = 0; void sn; void cs; }
  if (m.mood === "wakes") { b.fluke = 0.5 * smooth(3, 4.4, t) * (1 - smooth(4.8, 5.3, t)) + 0.4 * smooth(7, 8.2, t) * (1 - smooth(8.6, 9.1, t)); }
}
/** The same way, seen from a little farther back. */
function shifted(t: Trail, back: number): Trail { late.x = [...t.x]; late.z = [...t.z]; late.on = t.on; const n = late.x.length - 1; wayBack(t, back, spot2); late.x[n] = spot2.x; late.z[n] = spot2.z; if (back > t.on) { late.x.pop(); late.z.pop(); const k = late.x.length - 1; late.x[k] = spot2.x; late.z[k] = spot2.z; late.on = hypot(spot2.x - late.x[k - 1], spot2.z - late.z[k - 1]); } else late.on = t.on - back; return late; }
const late: Trail = { x: [], z: [], on: 0 };
/** Somebody is between its jaws, `t` seconds after it has broken out. Nobody is caught whom the swelling sand has not warned: that takes its time before every leap, see `SWELLS`. */
export const bites = (m: Mind, b: Body, h: { x: number; y: number; z: number }, room: number): boolean => { const { leap } = m; if (m.mood !== "bursts" || !leap || m.shut < 90) return false; const t = m.been - leap.swells; return t > 0.1 && t < 2.3 && inMouth(b, h.x, h.y, h.z, room); };
/** The place above its blowhole, from which somebody would be thrown out again. */
const f = newFrame();
export function blowhole(b: Body, o: { x: number; y: number; z: number }): void { frameAt(b, 24.5, f); o.x = f.x + f.ux * 7; o.y = f.y + f.uy * 7; o.z = f.z + f.uz * 7; }
export const OVER = HEALS;
export { newBody, newSwell, APART, SWELLS, GONE };
