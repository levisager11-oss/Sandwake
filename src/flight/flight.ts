// How an ornithopter flies. No screen, no sound: a state, the pilot's hands, the world, and time.
//
// The pilot turns the nose. The wings then bend the flight path towards the nose, as hard as the
// speed and the spread of the wings allow. Everything that feels like flying comes out of that one
// rule: slow means mushy, fast means strong, a pull costs speed, folded wings are a falling stone.
import type { Controls, Vec3, World } from "../core/types";
import { GRAVITY as G, NEUTRAL, sizeOf, type Hangs, type Spec, type Tuning } from "./spec";

export type Happening =
  /** `still`: how far the wings that beat have gone over into the small quick beats of one that stands still in the air (0 to 1). */
  | { type: "beat"; power: number; still?: number }
  | { type: "seize" } | { type: "free" }
  | { type: "touch"; hard: number }
  | { type: "scrape"; hard: number }
  | { type: "liftoff" } | { type: "breaks" }
  | { type: "crash"; hard: number };

export interface Flight {
  spec: Spec;
  tuning: Tuning;
  t: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  heading: number; pitch: number; roll: number;
  /** How fast they change (rad/s). */
  headingRate: number; pitchRate: number; rollRate: number;
  /** How the wings are held: how hard they beat, how far they are folded (0 to 1). */
  power: number; fold: number;
  /** Where in a wingbeat: down from 0 to 0.5, up from 0.5 to 1. */
  phase: number;
  strain: number; seized: boolean;
  /** Setting down like a bird, 0 to 1: legs forward, wings up, braking beats. The helping hand asks for it. */
  settle: number; settling: number;
  /** How firmly the helping hand holds it at the moment, 0 to 1. */
  held: number;
  /** How surely the pilot means to set down on the open sand here, 0 to 1. */
  alights: number;
  /** It has set off from a place and wants to get away from it; and how long its wings have rested since (s). */
  departs: boolean; idle: number;
  /** How far its wings have gone over into the small quick beats that hold it on the spot, 0 to 1: only where the spec knows of that. And it has just left the ground, to fly off and not to hang there. */
  hang: number; leaps: boolean;
  /** Standing still in the air: how far it has been carried away from the spot where it stands (m). It goes back there. */
  strayX: number; strayY: number; strayZ: number;
  /** How far one hears it, 0 to 1: beating low over the ground is loud, gliding is not, and hanging hardly is. */
  loud: number;
  /** When rock last did it harm (s): one touch counts once, however long it scrapes along. */
  sore: number;
  /** Speed through the air, how fast it climbs, height above the sand, pull in times its weight. */
  speed: number; climb: number; above: number; load: number;
  /** 0 is flying, 1 is falling because the wings do not carry. */
  stalled: number;
  /** The side to which a stall has thrown it (-1, 0, 1). */
  dropped: number;
  /** Rising or sinking of the air it is in (m/s). */
  lift: number;
  /** What weighs on the wings besides itself: 1 is nothing. */
  burden: number;
  /** How much farther up than over sand the air under the wings still carries it (1: no farther). */
  cushion: number;
  onSand: boolean;
  /** How long it has stood still on the sand (s). */
  rest: number;
  crashed: boolean;
  /** What happened since the list was last emptied. */
  events: Happening[];
}

export interface Start { x: number; y: number; z: number; heading: number; speed: number; pitch?: number; tuning?: Tuning }

export function createFlight(spec: Spec, at: Start): Flight {
  const p = at.pitch ?? -0.05, c = Math.cos(p) * at.speed;
  return {
    spec, tuning: at.tuning ?? NEUTRAL, t: 0,
    x: at.x, y: at.y, z: at.z,
    vx: Math.sin(at.heading) * c, vy: at.speed ? Math.sin(p) * at.speed : 0, vz: -Math.cos(at.heading) * c,
    heading: at.heading, pitch: at.speed ? p : 0, roll: 0, headingRate: 0, pitchRate: 0, rollRate: 0,
    power: 0, fold: 0, phase: 0, strain: 0, seized: false, settle: 0, settling: 0, held: 0, alights: 0, departs: false, idle: 0, hang: 0, leaps: false, strayX: 0, strayY: 0, strayZ: 0, loud: 0, sore: -9,
    speed: at.speed, climb: 0, above: 100, load: 1, stalled: 0, dropped: 0, lift: 0,
    onSand: false, rest: 0, cushion: 1, burden: 1, crashed: false, events: [],
  };
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Moves `v` towards `to` by the share that `rate` a second covers in `dt`, the same for any step. */
const ease = (v: number, to: number, rate: number, dt: number): number => v + (to - v) * (1 - Math.exp(-rate * dt));

/** How the push of a beat is spread over it: strong while the wings press down. The mean is 1. */
export const stroke = (phase: number): number => phase < 0.5 ? 0.35 + 2.6 * Math.sin(phase * 2 * Math.PI) ** 2 : 0.35;

const wind: Vec3 = { x: 0, y: 0, z: 0 };

export function step(f: Flight, hands: Controls, world: World, dt: number): void {
  if (f.crashed) return;
  const s = f.spec, tune = f.tuning, told = f.events.length;
  f.t += dt;
  // (Out of standing still it sets off level, however far down the stick is: that has only said that it shall go.)
  const x = clamp(hands.x, -1, 1), y = clamp(hands.y, s.hangs && f.leaps && !f.onSand ? 0 : -1, 1);
  world.wind(f.x, f.y, f.z, f.t, wind);
  // Long wings catch rising air from far and wide. (Only so much of it: the storm would throw them out of the picture.)
  if (wind.y > 0) wind.y += (s.soar - 1) * Math.min(wind.y, 11);
  // A light one is tugged at by every change in the air.
  f.rollRate += s.restless * clamp(wind.y - f.lift, -0.12, 0.12);
  f.lift = wind.y;

  // --- The wings ---------------------------------------------------------------------------
  const wantFold = s.hangs && f.hang > 0.4 && f.above < s.hangs.room ? 0 : clamp(hands.fold, 0, 1); // (low down one that stands still would fall like a stone: folding, it only comes down faster)
  // They close in a third of a second and open a little slower: the air has to catch them.
  f.fold = ease(f.fold, wantFold, (wantFold > f.fold ? 9 : 6) * s.nimble, dt);
  const wantPower = f.seized ? 0 : clamp(hands.beat, 0, 1) * (1 - wantFold);
  if (wantPower > 0 && f.power < 0.03) f.phase = 0.96; // a new beat starts with a stroke down, at once
  f.power = ease(f.power, wantPower, (wantPower > f.power ? 11 : 6) * s.nimble, dt);
  if (f.power < 0.002) f.power = 0;
  f.settle = ease(f.settle, f.onSand ? 0 : f.settling, f.settling > f.settle ? 4 : 5, dt); f.settling = 0;
  if (f.settle < 0.002) f.settle = 0;
  const { hangs } = s, stood = f.held;
  // Braking beats hold it up and take speed away: they show and sound, and push nowhere.
  const work = Math.max(f.power, 0.7 * f.settle);
  if (work > 0) {
    const before = f.phase;
    f.phase += dt * (hangs ? mix(s.rate + (s.rateFull - s.rate) * work, hangs.rate, f.hang) : s.rate + (s.rateFull - s.rate) * work);
    if (f.phase >= 1) { f.phase -= 1; if (work > 0.1) f.events.push(f.hang > 0 ? { type: "beat", power: work * (1 - 0.8 * f.hang), still: f.hang } : { type: "beat", power: work }); }
    else if (before < 0.5 && f.phase >= 0.5 && f.power < 0.1) f.power = 0;
  }
  const spread = 1 - f.fold;
  const area = s.foldLift + (1 - s.foldLift) * spread * spread * (3 - 2 * spread);

  // --- The air over them -------------------------------------------------------------------
  const ax = f.vx - wind.x, ay = f.vy - wind.y, az = f.vz - wind.z;
  const V = Math.max(0.01, Math.hypot(ax, ay, az));
  f.speed = V;
  const dx = ax / V, dy = ay / V, dz = az / V;
  const ground = world.ground(f.x, f.z);
  f.above = Math.max(0, f.y - ground - s.stand);
  const near = Math.exp(-f.above / (s.span * 0.35 * f.cushion)), bears = Math.min(1, f.cushion - 1);
  if (hangs) hover(f, hangs, hands, stood, dt); else if (f.hang) f.hang = 0; // (a friend has changed over to another aircraft)

  // --- Turning the aircraft ----------------------------------------------------------------
  // Little air over the wings means little to turn it with.
  const grip = clamp(V / 30, 0.3, 1.2);
  const heavy = 1 / (tune.weight * f.burden);
  let bank = f.onSand ? 0 : x * Math.min(1.35, s.maxBank * (0.85 + 0.15 * tune.turning)) * (1 - 0.35 * f.fold);
  // (Not where the helping hand holds it, nor on the cushion of air over the sand.)
  const snap = s.snap * (1 - near) * (1 - f.held); f.held = 0;
  if (snap > 0) {
    // One wing lets go first, the one that hangs already. The stick against it, or the nose down, catches it.
    if (f.stalled < 0.12) f.dropped = 0; else if (!f.dropped && f.stalled > 0.3) f.dropped = f.roll < 0 || f.roll === 0 && x < 0 ? -1 : 1;
    bank += f.dropped * snap * f.stalled;
  }
  if (s.skims) { const room = Math.asin(clamp(2 * (f.above + 0.7 * Math.min(0, f.vy) + s.stand) / s.span, 0, 1)); bank = clamp(bank, -room, room); }
  if (hangs) bank = mix(bank, still.roll, f.hang);
  const rq = s.rollQuick * heavy * (0.55 + 0.45 * grip);
  f.rollRate += (rq * rq * (bank - f.roll) - 1.8 * rq * f.rollRate) * dt;
  f.roll += f.rollRate * dt;

  // Hands off, the nose looks for the speed at which the aircraft glides best: too slow and it
  // drops a little, too fast and it rises. That is why opening the wings after a dive swoops up.
  const path = Math.asin(clamp(dy, -1, 1));
  let trim = s.calmNose - clamp((s.calmFrom - V) * 0.012, 0, 0.3) + clamp((V - s.calmTo) * 0.0135, 0, 0.45);
  trim += (0.24 - trim * 0.6) * f.power;
  // Folded, it throws itself down like a falcon.
  trim += (clamp(path - 0.2, -1.08 * s.plunge, -0.92 * s.plunge) - trim) * f.fold;
  let nose = trim + (y > 0 ? y * s.maxUp : y * s.maxDown) * (1 - 0.35 * f.fold);
  if (f.fold > 0) nose = Math.min(nose, 1.2 - 1.5 * f.fold);
  // Too slow for the nose to stay up there.
  const carry = V * V * area / (s.stall * s.stall) + f.power * s.hover * (1 - smooth(12, 30, V));
  f.stalled = ease(f.stalled, f.onSand ? 0 : (1 - smooth(0.75, 1.25, carry)) * (1 - f.fold) * (1 - f.hang), 6, dt);
  nose = Math.min(nose, 0.9 - (1.5 + 0.4 * snap) * f.stalled);
  if (hangs) { if (f.leaps && f.power > 0.3) nose = Math.max(nose, 0); nose = mix(nose, still.pitch, f.hang); }

  // Close to the sand a light hand helps over the next slope, unless the pilot means to go down.
  const size = sizeOf(s);
  if (tune.assist > 0 && !f.onSand && f.above < 45 * size) {
    const look = 0.9, gx = f.x + f.vx * look, gz = f.z + f.vz * look;
    const rise = (world.ground(gx, gz) - ground) / Math.max(12, Math.hypot(f.vx, f.vz) * look);
    const room = f.y + f.vy * look - world.ground(gx, gz) - s.stand;
    const want = Math.atan(rise) + clamp((7 * size - room) * 0.03, 0, 0.35);
    const help = tune.assist * smooth(14 * size, 2 * size, room) * (1 - f.fold) * (1 - smooth(0.25, 0.8, -y)) * smooth(18, 32, V);
    if (want > nose) nose += (want - nose) * 0.8 * help;
  }
  const pq = s.pitchQuick * heavy * (0.6 + 0.4 * grip) * (1 + 0.5 * f.fold);
  f.pitchRate += (pq * pq * (nose - f.pitch) - 2 * pq * f.pitchRate) * dt;
  f.pitch = clamp(f.pitch + f.pitchRate * dt, -1.45, 1.3);

  // Leaning turns it; hardly moving, the tail and the wings turn it on the spot.
  const slow = 1 - smooth(14, 32, V);
  const pull = Math.min(1, V * V * area / (s.stall * s.stall) / Math.max(1, 1 / Math.cos(clamp(f.roll, -1.3, 1.3))));
  const turn = G * Math.tan(clamp(f.roll, -1.3, 1.3)) / Math.max(V, 20) * s.turn * tune.turning * pull + x * s.pivot * slow * (f.onSand && f.power < 0.1 ? 0 : 1);
  f.headingRate = ease(f.headingRate, hangs ? mix(turn, still.turn, f.hang) : turn, 9, dt);
  f.heading += f.headingRate * dt;

  const cp = Math.cos(f.pitch), fx = Math.sin(f.heading) * cp, fy = Math.sin(f.pitch), fz = -Math.cos(f.heading) * cp;

  // --- Forces ------------------------------------------------------------------------------
  // What the wings must do: bend the path towards the nose and carry the weight.
  const along = fx * dx + fy * dy + fz * dz;
  const k = V / (s.follow * Math.sqrt(tune.weight * f.burden));
  const carryUp = G * (1 - f.fold);
  let lx = (fx - along * dx) * k - carryUp * dy * dx, ly = (fy - along * dy) * k + carryUp * (1 - dy * dy), lz = (fz - along * dz) * k - carryUp * dy * dz;
  const need = Math.hypot(lx, ly, lz);
  const can = Math.min(s.maxLoad * G * (f.seized ? 0.75 : 1) * (1 - 0.55 * f.fold), G * V * V * area / (s.stall * s.stall)) * (1 + 0.15 * near) / f.burden;
  const share = need > can ? can / need : 1;
  lx *= share; ly *= share; lz *= share;
  const L = need * share;
  f.load = ease(f.load, L / G * (ly >= -0.5 * L ? 1 : -1), 25, dt);

  const body = (s.drag * V * V + s.dragFast * V * V * V) * (1 - (1 - s.foldDrag) * f.fold) * (1 - (0.2 + 0.42 * bears) * near);
  const drag = body + s.dragLift * f.burden ** 3 * L * L / Math.max(V * V, 150) * (1 - (0.55 + 0.2 * bears) * near) + f.stalled * 1.5;
  let fxs = lx - dx * drag, fys = ly - dy * drag - G * (1 + 0.5 * (f.burden - 1)), fzs = lz - dz * drag;

  if (f.power > 0) {
    const beat = f.power * stroke(f.phase) * Math.sqrt(tune.power);
    const push = Math.min(s.push, s.power * tune.power / Math.max(V, 8)) * f.power * stroke(f.phase);
    fxs += fx * push; fys += fy * push; fzs += fz * push;
    // Hardly moving, the wings hold the aircraft up by themselves.
    const hold = s.hover * G * slow * beat * (1 + 0.25 * near);
    const sr = Math.sin(f.roll), lean = 0.22;
    fxs += (Math.cos(f.heading) * sr * 0.5 + Math.sin(f.heading) * lean) * hold;
    fzs += (Math.sin(f.heading) * sr * 0.5 - Math.cos(f.heading) * lean) * hold;
    fys += hold * Math.min(1, Math.cos(f.roll) + 0.1) - Math.min(L, G) * slow * f.power * 0.5;
  }

  if (hangs) {
    // The more it hangs the less of all that is left: the wings hold it where the pilot wants it.
    fxs = mix(fxs, still.x, f.hang); fys = mix(fys, still.y, f.hang); fzs = mix(fzs, still.z, f.hang);
    f.load = mix(f.load, 1, f.hang);
  }
  f.vx += fxs * dt; f.vy += fys * dt; f.vz += fzs * dt;
  f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
  f.climb = f.vy;

  touchSand(f, world, dt);

  // --- Strain ------------------------------------------------------------------------------
  let strain = 0;
  if (f.power > 0.05) strain += s.strainBeat * f.power * (1 + 0.6 * slow);
  else strain -= f.onSand ? 0.25 : s.coolGlide + (s.coolFold - s.coolGlide) * f.fold;
  if (hangs) strain = mix(strain, f.power > 0.05 ? f.power * f.burden * tune.weight / hangs.lasts : -0.5 * s.coolGlide, f.hang);
  const over = Math.abs(f.load) - s.strainLoad;
  if (over > 0) strain += 0.045 * over * over + 0.04 * over;
  if (strain > 0) strain *= s.tire * tune.strain;
  f.strain = clamp(f.strain + strain * dt, 0, 1);
  if (!f.seized && f.strain >= 1) { f.seized = true; f.events.push({ type: "seize" }); }
  if (f.seized && f.strain < 0.5) { f.seized = false; f.events.push({ type: "free" }); }

  // --- What one hears of it ------------------------------------------------------------------
  const heard = Math.max(f.power, 0.3 * f.settle) * (1 - 0.9 * f.hang) * (1 - smooth(18, 70, f.above));
  f.loud = ease(f.loud, heard, heard > f.loud ? 6 : 1.6, dt); if (f.loud < 0.001) f.loud = 0;
  for (let i = told; i < f.events.length; i++) { const e = f.events[i]; if (e.type === "touch" || e.type === "scrape" || e.type === "crash") f.loud = Math.max(f.loud, clamp(e.hard / 9, 0, 1)); }
}

/** A thumb that rests on the stick trembles, and means nothing by it. */
const leans = (v: number): number => Math.abs(v) < 0.06 ? 0 : clamp(v, -1, 1);
/** What the wings of one that hangs in the air make of the stick: the push on it (m/s²), how it is held (radians), and how it turns (rad/s). */
const still = { x: 0, y: 0, z: 0, roll: 0, pitch: 0, turn: 0 };
/**
 * Standing still in the air, as a falcon does in the wind. There is no button for it: whoever is slow and beats comes to hang, and whoever holds the nose well up while the wings beat
 * rears up against the air until they are slow; begun in earnest, it goes on to its end by itself. Then the stick no longer flies but leans: aside it drifts, farther over it turns; nose
 * down it goes ahead, nose up it rises, and with nothing but the beat it stands where it is, on the very spot. Only two things take it off into flight: the nose all the way down, and
 * folded wings where there is room to fall. Wings that rest let it down like a feather, from wherever it hangs. `helped`: how firmly the helping hand of a landing place has it.
 */
function hover(f: Flight, h: Hangs, hands: Controls, helped: number, dt: number): void {
  const x = leans(hands.x), y = leans(hands.y), pull = hands.pulls ?? y, spins = hands.pulls === undefined ? 0 : hands.spins ?? 0, hung = f.hang > 0.4, folds = hands.fold >= 0.3, open = !folds || hung && f.above < h.room, beats = hands.beat > 0.15 && !folds && !f.seized;
  // The wind it can hold out against is as good as none; it goes along with the rest.
  const blows = Math.hypot(wind.x, wind.z), rest = blows > h.wind ? 1 - h.wind / blows : 0, up = Math.max(0, Math.abs(wind.y) - 0.5 * h.wind) * Math.sign(wind.y);
  const vx = f.vx - wind.x * rest, vy = f.vy - up, vz = f.vz - wind.z * rest, v = Math.hypot(vx, vz), fast = Math.hypot(v, 0.7 * vy);
  // It is on its way off: from the ground by beating alone, or out of the air with the nose all the way down. (Without a beat only where there is some air below it, or it would not get far.)
  if (f.onSand) { if (f.hang < 0.2) f.leaps = true; }
  else if (hung) { if (y < -0.6 && (beats || f.above > h.off)) f.leaps = true; else if (y > -0.3 && (fast < 9 || beats && pull > 0.4)) f.leaps = false; } // (once it has gathered way only the nose up holds it back)
  else if (beats && pull > 0.55 || f.speed > 24 && y > -0.3 || f.speed > 36) f.leaps = false;
  // (The faster it still is the more of its way it shoots up first, as the others do.)
  const rears = beats && (pull > (hung ? 0.4 : 0.62) || f.hang > 0.9) && Math.abs(f.roll) < 0.7 ? 1 - smooth(48, 68, f.speed) : 0;
  const on = !f.onSand && open && (f.leaps ? hung && fast < (beats ? h.to : 22) : beats ? (rears > 0 || fast < (hung ? h.to : h.from)) && (hung || helped < 0.3) : f.hang > 0.15 && fast < h.to + 4);
  f.hang = ease(f.hang, !on ? 0 : beats && !f.leaps && fast > h.to ? rears : 1, !on ? 4.5 : fast < h.to ? 5 : 1.8, dt); if (f.hang < 0.002) f.hang = 0;
  if (!f.hang) { f.strayX = f.strayY = f.strayZ = 0; return; }

  const s = Math.sin(f.heading), c = Math.cos(f.heading), down = Math.max(0, -y), much = Math.abs(x);
  // (Let down, it goes nowhere fast any more on the last metres: its feet shall not strike a slope.)
  const slowly = beats ? 1 : 0.3 + 0.7 * smooth(0.5, 5, f.above), ahead = f.leaps ? 24 : h.ahead * Math.min(1, down / 0.6) * (beats ? 1 : 0.6) * slowly, aside = Math.sign(x) * h.aside * slowly * (much < 0.55 ? much / 0.55 : 1 - 0.75 * (much - 0.55) / 0.45);
  // Nobody holds the stick: here it stands. Whatever carries it off it goes back from. (While it is still coming to a stop, or is thrown aside by a blow, there is no such place yet; and none in a storm.)
  const stands = hung && !f.leaps && !rest, stays = stands && aside === 0 && ahead === 0 && v < 1.6, lazy = 1 - Math.max(f.power, clamp(hands.beat, 0, 1)), level = stands && beats && lazy < 0.03 && y >= 0 && y < 0.02 && Math.abs(vy) < 1.6;
  if (stays) { f.strayX += f.vx * dt; f.strayZ += f.vz * dt; } else f.strayX = f.strayZ = 0;
  if (level) f.strayY += f.vy * dt; else f.strayY = 0;
  // (Low over the ground it keeps a little air below its feet as long as it beats.)
  if (!beats && !f.leaps) f.settling = Math.max(f.settling, f.hang);
  let rise = beats ? h.climbs / f.burden * Math.max(0, y) - 2.4 * lazy + 1.6 * Math.max(0, 1.6 - f.above) - 1.4 * f.strayY
    : f.leaps ? -Math.min(5, 0.2 * Math.max(0, f.above - 12)) : -Math.min(6.5, (h.sinks + h.sinksMore * f.above) * (f.seized ? 1.7 : folds ? 1.5 : 1) * (1 - 0.35 * Math.max(0, y) + (hands.pulls === undefined ? 0.4 * down : -3 * down))); // (whom the mouse leads to a place comes down more slowly meanwhile, to be there when its feet are)
  // It is never quite still.
  const sway = 0.07 * Math.sin(f.t * 1.3), wx = s * ahead + c * (aside + sway) - 1.4 * f.strayX, wz = -c * ahead + s * (aside + sway) - 1.4 * f.strayZ; if (beats) rise += 0.08 * Math.sin(f.t * 1.9 + 1);
  // (To a landing place the helping hand leads it, and the wings only bear it: until its feet are nearly there.)
  const own = beats ? 1 : 1 - helped * smooth(2, 6, f.above), most = 11 + 0.25 * Math.max(0, v - 10);
  let px = (wx - vx) * 2.6, pz = (wz - vz) * 2.6; const p = Math.hypot(px, pz); if (p > most) { px *= most / p; pz *= most / p; }
  still.x = px * own; still.z = pz * own; still.y = clamp((rise - vy) * 3.2, -9, 11) * own;
  // It leans where it is pushed, and into the wind; the body hangs a little below the wings.
  const fore = still.x * s - still.z * c, over = still.x * c + still.z * s, wf = wind.x * s - wind.z * c, wo = wind.x * c + wind.z * s;
  still.pitch = 0.27 - 0.05 * clamp(fore, -13, 13) + 0.012 * clamp(wf, -h.wind, h.wind); still.roll = 0.045 * over + 0.14 * (x + spins) - 0.012 * clamp(wo, -h.wind, h.wind);
  still.turn = h.turns * (Math.sign(x) * Math.max(0, (much - 0.35) / 0.65) ** 1.3 + spins);
}

/** Skids, stops, or breaks on the sand. */
function touchSand(f: Flight, world: World, dt: number): void {
  const s = f.spec;
  const ground = world.ground(f.x, f.z);
  const deep = ground + s.stand - f.y;
  if (deep < 0) {
    if (f.onSand && deep < -0.25) { f.onSand = false; f.rest = 0; f.events.push({ type: "liftoff" }); }
    return;
  }
  // The sand's direction here.
  const e = 0.6;
  let nx = world.ground(f.x - e, f.z) - world.ground(f.x + e, f.z), nz = world.ground(f.x, f.z - e) - world.ground(f.x, f.z + e), ny = 2 * e;
  // Sand is never steeper than this: it is the rim of a rock, and up here the rock is flat.
  if (Math.abs(nx) > 3) nx = 0;
  if (Math.abs(nz) > 3) nz = 0;
  const n = Math.hypot(nx, ny, nz);
  nx /= n; ny /= n; nz /= n;
  f.y = ground + s.stand;
  // (Where the ground itself rises or sinks, everything is felt against that.)
  const lifts = world.lifts?.(f.x, f.z) ?? 0; f.vy -= lifts;
  const into = -(f.vx * nx + f.vy * ny + f.vz * nz);
  if (into > 0) {
    // Folded wings and a wingtip in the sand forgive less.
    const allowed = s.crash * (1 - 0.35 * f.fold) * (Math.abs(f.roll) > 0.9 ? 0.5 : 1);
    if (into > allowed) {
      f.crashed = true;
      f.vx = f.vy = f.vz = 0;
      f.events.push({ type: "crash", hard: into });
      return;
    }
    if (!f.onSand || into > 1.5) f.events.push({ type: "touch", hard: into });
    const back = into * (into > 2 ? 1.12 : 1);
    f.vx += nx * back; f.vy += ny * back; f.vz += nz * back;
  }
  f.onSand = true;

  // Sand brakes hard, and lets go when the wings pull.
  const v = Math.hypot(f.vx, f.vy, f.vz);
  const weight = clamp(1.1 - f.power * 1.1, 0.05, 1);
  const slow = Math.min(v, ((s.hangs?.claws ?? 4.5) + 0.0035 * v * v) * weight * dt);
  if (v > 1e-6) { const q = 1 - slow / v; f.vx *= q; f.vy *= q; f.vz *= q; }
  // It lies along the slope and rests level across it.
  const sh = Math.sin(f.heading), ch = Math.cos(f.heading);
  const slopeAlong = Math.atan2(-(nx * sh - nz * ch), ny), slopeAcross = Math.atan2(-(nx * ch + nz * sh), ny);
  if (f.power < 0.1) {
    f.pitch = ease(f.pitch, slopeAlong, 5, dt); f.pitchRate = 0;
    f.roll = ease(f.roll, -slopeAcross, 5, dt); f.rollRate = 0;
  }
  if (v < 0.6 && f.power < 0.1) { f.vx = f.vy = f.vz = 0; f.rest += dt; } else f.rest = 0;
  f.vy += lifts;
}
