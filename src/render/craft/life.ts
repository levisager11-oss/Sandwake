// Everything on an aircraft that gives way, swings and settles again: ribs, skin, neck, tail, legs,
// the pilot in the seat and the load below.
//
// The pose says where the drive holds things; here each soft part follows it on its own spring, a
// little late and a little too far. The springs run in small fixed-size steps between the last pose
// and the new one, so they behave the same at 30 and at 120 pictures a second.
import type { Pose, WingSide } from "../../core/types";
import type { WingPlan } from "./rig";

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Longest step of a spring (s). */
const STEP = 1 / 240;

export interface Soft {
  /** How far each rib is bent beyond its built shape, root to tip (radians, up is positive). */
  ribs: Float64Array;
  /** The hand against the arm, as in the pose but with its weight. */
  hand: number;
  /** How full each panel stands, and how slack its cloth is (0 taut, 1 loose). */
  air: Float64Array; slack: Float64Array;
  /** Swing of the leg: to the back at hip and knee, and to the side (radians). */
  thigh: number; shank: number; sway: number;
}

/** What an aircraft says about its own softness. */
export interface Softness {
  wing: WingPlan; vanes: number;
  /** Springs of the hand, of a panel of skin, of the tail's tip and of its vanes (rad/s): the larger the aircraft, the slower. */
  hand: number; panel(p: number): number; tail: number; vane: number;
  /** How restless the tail is, 1 for the Heron. */
  care: number;
}

export interface Life {
  /** Right and left. */
  sides: [Soft, Soft];
  neck: { yaw: number; pitch: number; roll: number; rise: number };
  /** The beak against the neck. */
  beak: { yaw: number; pitch: number };
  tail: { tip: number; roll: number; spread: number; lag: Float64Array };
  /** How far the waves have run over the skin (radians): long ones, short ones, the hem's. */
  waves: Float64Array;
  /** Height of the waves in slack cloth, and of the hem's flutter (m). */
  ripple: number; flutter: number;
  /** The pilot against the seat: to the right, forwards; and the head against the shoulders. */
  pilot: { lean: number; bow: number; yaw: number; nod: number };
  /** What hangs below, against the body: to the right, to the back (radians), and up (m). */
  load: { side: number; back: number; up: number };
  /** Moving air along the aircraft, 0 to 1, and how far ribbons are blown aside by turning. */
  wind: number; aside: number;
  /** All the wind there has been so far: what beats faster in more of it counts by this, or it would jump whenever the wind changes. */
  blown: number;
  update(pose: Pose, speed: number, dt: number): void;
}

export const softSide = (ribs: number): Soft => ({ ribs: new Float64Array(ribs), hand: 0, air: new Float64Array(ribs), slack: new Float64Array(ribs), thigh: 0, shank: 0, sway: 0 });

/** The same surprise every time for the same number, -1 to 1. */
const chance = (n: number, k: number): number => { const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return 2 * (s - Math.floor(s)) - 1; };

/** Wavelengths on the skin (m): long, short, and at the hem. */
export const LONG = 1.25, SHORT = 0.66, HEM = 0.5;

export function createLife(own: Softness): Life {
  const { ribs } = own.wing, RIBS = ribs.length, VANES = own.vanes, half = (VANES - 1) / 2;
  // The springs, by place. Per side: ribs, the hand, the panels of skin, thigh, shank.
  const HAND = RIBS, PANEL = HAND + 1, THIGH = PANEL + RIBS, SHANK = THIGH + 1, SWAY = SHANK + 1, SIDE = SWAY + 1;
  const NECK_YAW = 2 * SIDE, NECK_PITCH = NECK_YAW + 1, NECK_ROLL = NECK_YAW + 2, BEAK_YAW = NECK_YAW + 3, BEAK_PITCH = NECK_YAW + 4;
  const LEAN = NECK_YAW + 5, BOW = LEAN + 1, LOOK = LEAN + 2, NOD = LEAN + 3, SIDEWAYS = LEAN + 4, BACKWARDS = LEAN + 5, UP = LEAN + 6, ASIDE = LEAN + 7;
  const TIP = LEAN + 8, ROLL = TIP + 1, SPREAD = TIP + 2, VANE = TIP + 3, COUNT = VANE + VANES;
  const x = new Float64Array(COUNT), v = new Float64Array(COUNT), to = new Float64Array(COUNT), was = new Float64Array(COUNT);
  /** Speed of a spring (rad/s), its damping, and how much of the damping moves along with the target. */
  const quick = new Float64Array(COUNT), damp = new Float64Array(COUNT), along = new Float64Array(COUNT);
  const set = (i: number, w: number, z: number, k = 0): void => { quick[i] = w; damp[i] = z; along[i] = k; };
  for (let s = 0; s < 2; s++) {
    const o = s * SIDE;
    // Ribs hang on the moving arm: what is thin and long lags most. No two are tuned alike, and all
    // are well above the 16 rad/s of the fastest wingbeat, or they would swing up to it.
    ribs.forEach((rib, r) => set(o + r, rib.quick * (1 + 0.03 * s), 0.2, 1));
    set(o + HAND, own.hand, 0.3, 1);
    for (let p = 0; p < RIBS; p++) set(o + PANEL + p, own.panel(p), 0.24);
    set(o + THIGH, 7.4 + 0.7 * s, 0.2); set(o + SHANK, 9.3 - 0.8 * s, 0.17); set(o + SWAY, 6.4 + 0.6 * s, 0.18, 1);
  }
  set(NECK_YAW, 11, 0.55); set(NECK_PITCH, 11, 0.5); set(NECK_ROLL, 9, 0.6);
  set(BEAK_YAW, 25, 0.5); set(BEAK_PITCH, 23, 0.5);
  set(LEAN, 7, 0.55); set(BOW, 9, 0.35); set(LOOK, 10, 0.75); set(NOD, 9, 0.6);
  set(SIDEWAYS, 4.4, 0.14); set(BACKWARDS, 3.9, 0.16); set(UP, 15, 0.22); set(ASIDE, 5, 0.5);
  set(TIP, own.tail, 0.38); set(ROLL, own.tail * 0.84, 0.4); set(SPREAD, own.tail * 0.48, 0.5);
  for (let k = 0; k < VANES; k++) set(VANE + k, own.vane - 2 * Math.abs(k - half), 0.2, 1);

  let first = true, before = 0, push = 0, clock = 0;

  const life: Life = {
    sides: [softSide(RIBS), softSide(RIBS)], neck: { yaw: 0, pitch: 0, roll: 0, rise: 0 }, beak: { yaw: 0, pitch: 0 },
    tail: { tip: 0, roll: 0, spread: 0, lag: new Float64Array(VANES) }, waves: new Float64Array(3), ripple: 0, flutter: 0,
    pilot: { lean: 0, bow: 0, yaw: 0, nod: 0 }, load: { side: 0, back: 0, up: 0 }, wind: 0, aside: 0, blown: 0,

    update(pose, speed, dt) {
      if (dt <= 0 && !first) return;
      dt = Math.min(dt, 0.1);
      if (first) before = speed;
      // Gaining or losing speed, for legs that swing and a tail that brakes (m/s2).
      if (dt > 0) push += (clamp((speed - before) / dt, -30, 30) - push) * (1 - Math.exp(-7 * dt));
      before = speed; clock += dt;
      const beat = Math.sin(pose.phase * TAU) * pose.power, wind = smooth(6, 34, speed), lean = pose.headRoll / -0.3, free = 1 - pose.stand;

      for (let s = 0; s < 2; s++) {
        const p: WingSide = s ? pose.left : pose.right, o = s * SIDE, e = 1 - clamp(p.fold, 0, 1), load = clamp(p.billow, -1.3, 1.6) * (0.35 + 0.65 * e);
        for (let r = 0; r < RIBS; r++) { to[o + r] = p.flap + load * ribs[r].give; to[o + PANEL + r] = p.billow; }
        to[o + HAND] = p.flap + p.hand;
        const drag = Math.min(1, (speed / 34) ** 2);
        to[o + THIGH] = (0.5 * drag + clamp(push * 0.03, -0.35, 0.35) + 0.1 * beat) * free;
        to[o + SHANK] = (0.35 * drag + clamp(push * 0.045, -0.5, 0.5) - 0.16 * beat) * free;
        to[o + SWAY] = lean;
      }
      to[NECK_YAW] = to[BEAK_YAW] = pose.headYaw;
      to[NECK_PITCH] = to[BEAK_PITCH] = pose.headPitch;
      to[NECK_ROLL] = pose.headRoll;

      // The tail is never quite content: every third of a second it tries another small correction.
      const care = own.care * wind * (0.55 + 0.45 * pose.shiver + 0.5 * pose.power), n = Math.floor(clock / 0.33), m = Math.floor(clock / 0.41 + 0.5);
      to[TIP] = pose.tailPitch + care * 0.055 * chance(n, 1) - 0.05 * beat;
      to[ROLL] = pose.tailRoll + care * 0.085 * chance(m, 2);
      to[SPREAD] = clamp(pose.tailSpread + care * 0.05 * chance(m, 3) + 0.55 * smooth(2.5, 9, -push) * wind, 0, 1);
      for (let k = 0; k < VANES; k++) { const q = (k - half) / half; to[VANE + k] = to[TIP] - q * to[ROLL] * 0.6 + care * 0.02 * chance(n, 5 + k); }

      // The pilot leans into the turn before the body has followed, is thrown about by beats and brakes, and
      // looks where it goes; now and then over one shoulder, back to what comes after.
      const glance = Math.floor(clock / 2.7), turned = free * (1 - 0.8 * pose.power) * (chance(glance, 21) > 0.45 ? (chance(glance, 22) > 0 ? 1.15 : -1.15) : 0.22 * chance(glance, 23));
      to[LEAN] = 0.5 * pose.headYaw + 0.2 * lean; to[BOW] = clamp(-0.014 * push, -0.22, 0.22) + 0.07 * beat;
      to[LOOK] = clamp(2.1 * pose.headYaw + turned * (1 - Math.min(1, 5 * Math.abs(pose.headYaw))), -1.25, 1.25); to[NOD] = 1.2 * pose.headPitch - 0.1 * beat;
      // A load wants to hang straight down while the body turns about it.
      to[SIDEWAYS] = clamp(0.35 * pose.headYaw, -0.2, 0.2); to[BACKWARDS] = 0.1 * wind + clamp(push * 0.035, -0.4, 0.4); to[UP] = 0.05 * beat;
      to[ASIDE] = 1.6 * pose.headYaw + 0.35 * lean;

      if (first) { x.set(to); was.set(to); first = false; }
      const steps = Math.max(1, Math.ceil(dt / STEP)), h = dt / steps;
      if (dt > 0) for (let i = 0; i < COUNT; i++) {
        const w = quick[i], a = was[i], move = (to[i] - a) / dt, drag = 2 * damp[i] * w, ride = move * along[i];
        let y = x[i], u = v[i];
        for (let k = 1; k <= steps; k++) {
          u += (w * w * (a + move * h * k - y) + drag * (ride - u)) * h;
          y += u * h;
        }
        x[i] = y; v[i] = u;
      }
      was.set(to);

      const loose = 0.35 * pose.shiver;
      for (let s = 0; s < 2; s++) {
        const p = s ? pose.left : pose.right, o = s * SIDE, out = life.sides[s];
        for (let r = 0; r < RIBS; r++) {
          out.ribs[r] = clamp(x[o + r] - p.flap, -0.62, 0.72);
          const air = out.air[r] = clamp(x[o + PANEL + r], -1.4, 1.55);
          out.slack[r] = clamp(1 - smooth(0.12, 0.72, Math.abs(air)) + loose, 0, 1);
        }
        out.hand = x[o + HAND] - p.flap;
        out.thigh = x[o + THIGH]; out.shank = x[o + SHANK]; out.sway = clamp((x[o + SWAY] - lean) * 0.7, -0.5, 0.5) * free;
      }
      const { neck, beak, tail } = life;
      neck.yaw = x[NECK_YAW]; neck.pitch = x[NECK_PITCH]; neck.roll = x[NECK_ROLL];
      // The body rides up and down on its beats (app.ts moves it by 0.14 m); the head hardly does.
      neck.rise = 0.115 * beat; neck.pitch -= 0.02 * beat;
      beak.yaw = 0.3 * x[BEAK_YAW] + 0.7 * (x[BEAK_YAW] - x[NECK_YAW]); beak.pitch = 0.25 * x[BEAK_PITCH] + 0.6 * (x[BEAK_PITCH] - x[NECK_PITCH]);
      tail.tip = x[TIP]; tail.roll = x[ROLL]; tail.spread = clamp(x[SPREAD], 0, 1);
      for (let k = 0; k < VANES; k++) { const q = (k - half) / half; tail.lag[k] = clamp(x[VANE + k] - (x[TIP] - q * x[ROLL] * 0.6), -0.2, 0.2); }
      const { pilot, load } = life;
      pilot.lean = x[LEAN]; pilot.bow = x[BOW]; pilot.yaw = x[LOOK]; pilot.nod = x[NOD];
      load.side = clamp(x[SIDEWAYS], -0.5, 0.5); load.back = clamp(x[BACKWARDS], -0.5, 0.6); load.up = x[UP];
      life.wind = wind; life.aside = x[ASIDE]; life.blown += wind * dt;

      // Waves travel with the air, slower than it: faster ones would only flicker between two pictures.
      const run = 2.5 + 15 * speed / (speed + 75);
      life.waves[0] = (life.waves[0] + TAU * run / LONG * dt) % TAU;
      life.waves[1] = (life.waves[1] + TAU * run * 0.86 / SHORT * dt) % TAU;
      life.waves[2] = (life.waves[2] + TAU * run * 0.8 / HEM * dt) % TAU;
      life.ripple = 0.004 + 0.055 * (0.1 + 0.9 * smooth(3, 26, speed));
      life.flutter = 0.045 * smooth(48, 112, speed) + 0.04 * pose.shiver * wind;
    },
  };
  return life;
}
