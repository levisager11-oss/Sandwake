// From the state of a flight to how its wings, tail and legs are held.
import type { Controls, Pose, WingSide } from "../core/types";
import type { Flight } from "./flight";
import { sizeOf } from "./spec";

const side = (): WingSide => ({ flap: 0.1, sweep: 0, twist: 0, fold: 0, hand: 0, billow: 0.4 });
export const newPose = (): Pose => ({
  left: side(), right: side(), tailSpread: 0.3, tailPitch: 0, tailRoll: 0, legs: 0, phase: 0, power: 0, shiver: 0, strain: 0,
  headYaw: 0, headPitch: 0, headRoll: 0, stand: 0,
});

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const near = (v: number, to: number, rate: number, dt: number): number => v + (to - v) * (1 - Math.exp(-rate * dt));

/**
 * Where the arm stands in a wingbeat, 1 at the top and -1 at the bottom. The stroke down is
 * quick at its start and presses on to the end; the lift takes its time.
 */
export function beatAt(phase: number): number {
  const p = phase < 0.5 ? Math.pow(phase * 2, 0.88) * 0.5 : 0.5 + Math.pow((phase - 0.5) * 2, 1.08) * 0.5;
  return Math.cos(p * 2 * Math.PI);
}

/** Moves `pose` on to fit the flight. Called once a picture; `hands` moves tail and wingtips at once. */
export function poseWings(f: Flight, hands: Controls, pose: Pose, dt: number): Pose {
  const S = f.settle, w = Math.max(f.power, 0.7 * S), F = f.fold, up = f.phase >= 0.5;
  const lift = up ? Math.sin((f.phase - 0.5) * 2 * Math.PI) : 0;      // 0 to 1 to 0 on the way up
  const press = up ? 0 : Math.sin(f.phase * 2 * Math.PI);             // the same on the way down
  const load = clamp(f.load, -1.5, 6), { beatTop: TOP, beatLow: BOTTOM, held } = f.spec, size = sizeOf(f.spec);
  /** Small quick wings are followed more closely, or the beat would drown. */
  const quick = Math.max(1, f.spec.nimble);

  // Resting on the sand the wings come in after a moment, like those of a sitting bird.
  const rest = f.onSand ? smooth(0.6, 2.2, f.rest) * (1 - w) * 0.86 : 0;
  const closed = Math.max(F, rest);

  // Setting down: the wings stand up and forward and catch the air like two hands.
  const glide = held + 0.035 * load + 0.05 * f.stalled + 0.24 * S;
  const beat = (TOP + BOTTOM) / 2 + (TOP - BOTTOM) / 2 * beatAt(f.phase);
  const reach = 0.35 + 0.65 * w;
  const flap = glide + (beat - glide) * w * reach;

  const lean = clamp(hands.x, -1, 1) * (1 - closed), turn = clamp(f.rollRate, -2, 2);
  /** Hanging in the air: no strokes any more but a quick shallow eight that lies aslant, forward and down, back and up, the tips always a little behind. (The others know nothing of it: there it is 0.) */
  const H = f.hang, eight = f.phase * 2 * Math.PI, swing = Math.cos(eight), across = Math.sin(eight), cross = Math.sin(2 * eight), much = 0.55 + 0.45 * w, soon = 1 + 2 * H;
  const one = (s: WingSide, sign: number): void => {
    // sign: +1 for the wing that has to rise when leaning this way.
    const give = sign * (0.09 * lean + 0.03 * turn);
    if (H > 0) {
      const on = (k: "flap" | "sweep" | "twist" | "fold" | "hand" | "billow", usual: number, hung: number, rate: number): void => { s[k] = near(s[k], (usual + (hung * (1 - closed) - usual) * H), rate * quick * soon, dt); };
      on("flap", (flap + give) * (1 - closed) - 0.06 * closed, 0.15 + (0.19 * swing + 0.06 * cross) * much + 0.6 * give, 40);
      on("sweep", (-0.07 - 0.17 * S) * (1 - closed), -0.05 + 0.19 * swing * much, 18);
      on("twist", (0.03 * load + sign * 0.16 * lean + 0.3 * S) * (1 - closed), 0.13 + 0.22 * across * much + sign * 0.1 * lean, 24);
      on("fold", closed, 0.03 * Math.max(0, -across), 30);
      on("hand", 0.05 + 0.05 * load, 0.06 + 0.2 * across * much, 26);
      on("billow", 0.28 + 0.16 * load, 0.35 + 0.5 * across * much, 22);
      return;
    }
    s.flap = near(s.flap, (flap + give) * (1 - closed) - 0.06 * closed, 40 * quick, dt);
    s.sweep = near(s.sweep, (-0.07 + 0.13 * lift * w - 0.12 * press * w + 0.0022 * clamp(f.speed - 40, 0, 60) - 0.1 * f.stalled - 0.17 * S) * (1 - closed), 18 * quick, dt);
    s.twist = near(s.twist, (0.03 * load - 0.24 * press * w + 0.26 * lift * w + sign * 0.16 * lean + 0.22 * f.stalled + 0.30 * S) * (1 - closed), 24 * quick, dt);
    s.fold = near(s.fold, clamp(closed + (0.36 * lift * w + 0.1 * smooth(50, 105, f.speed) + sign * -0.07 * Math.max(0, -sign * lean)) * (1 - closed), 0, 1), 30 * quick, dt);
    s.hand = near(s.hand, (0.05 + 0.05 * load + 0.24 * press * w - 0.42 * lift * w + 0.1 * smooth(12 * size, 0, f.above) * (f.onSand ? 0 : 1)) * (1 - closed), 26 * quick, dt);
    s.billow = near(s.billow, (clamp(0.28 + 0.16 * load, -0.5, 1) * (1 - w) + (0.95 * press - 0.45 * lift + 0.1) * w) * (1 - closed), 22, dt);
  };
  one(pose.left, 1);
  one(pose.right, -1);

  const slow = 1 - smooth(16, 34, f.speed);
  pose.tailSpread = near(pose.tailSpread, clamp(0.28 + 0.6 * slow + 0.3 * Math.max(0, hands.y) + 0.25 * Math.abs(lean) - 0.3 * F + 0.5 * S, 0, 1) * (1 - 0.8 * rest), 7, dt);
  pose.tailPitch = near(pose.tailPitch, clamp(0.36 * hands.y - 0.05 * press * w + 0.2 * slow * (f.onSand ? 0 : 1) - 0.22 * S, -0.6, 0.6), 9, dt);
  // It leans into the turn at once, then levels itself against the bank, so that it stays a fan and no blade.
  pose.tailRoll = near(pose.tailRoll, 0.4 * lean - 0.75 * clamp(f.roll, -1.1, 1.1) * (1 - F), 8, dt);
  // The legs come out for the sand, and stay in when it is only a low pass at speed.
  const land = f.onSand ? 1 : Math.max(smooth(0.05, 0.45, S), smooth(12 * size, 5 * size, f.above) * (1 - smooth(27, 36, f.speed)) * (1 - F));
  pose.legs = near(pose.legs, land, land > pose.legs ? 6 : 3.5, dt);
  // The head goes first: it looks where the hands want to go, long before the heavy body follows,
  // and stays level as far as the neck allows. On the sand it looks about, in quick turns like a bird.
  const calm = 1 - 0.7 * F;
  let yaw = 0.24 * clamp(hands.x, -1, 1) + 0.12 * clamp(f.headingRate, -1, 1), nod = 0.13 * clamp(hands.y, -1, 1) - 0.16 * clamp(f.pitch, -0.8, 0.8);
  if (f.onSand && f.rest > 1.4 && w < 0.1) {
    const n = Math.floor(f.t / 1.9), look = Math.sin(n * 12.9898) * 43758.5453, up = Math.sin(n * 78.233) * 43758.5453;
    yaw += 0.34 * (2 * (look - Math.floor(look)) - 1); nod += 0.14 * (up - Math.floor(up)) - 0.05;
  }
  pose.headYaw = near(pose.headYaw, yaw * calm, 13, dt);
  pose.headPitch = near(pose.headPitch, nod * calm, 11, dt);
  pose.headRoll = near(pose.headRoll, -0.3 * clamp(f.roll, -0.9, 0.9) * calm, 9, dt);
  pose.stand = near(pose.stand, f.onSand ? 1 : 0, f.onSand ? 25 : 8, dt);
  if (H > 0) {
    // The tail wide open and pressed down, and the head stands still in space whatever the body does.
    pose.tailSpread = near(pose.tailSpread, 0.3 + 0.7 * H, 7, dt); pose.tailPitch = near(pose.tailPitch, -0.3 * H - 0.12 * clamp(hands.y, -1, 1), 9, dt); pose.tailRoll = near(pose.tailRoll, H * (0.35 * clamp(f.headingRate, -1.6, 1.6) - 0.5 * f.roll), 8, dt);
    pose.headPitch = near(pose.headPitch, -0.85 * clamp(f.pitch, -0.35, 0.4) * H, 13, dt); pose.headRoll = near(pose.headRoll, -0.85 * clamp(f.roll, -0.4, 0.4) * H, 13, dt);
  }
  if (f.spec.hangs) pose.hang = H;
  pose.phase = f.phase;
  pose.power = w * (1 - 0.88 * H);
  pose.strain = f.strain;
  pose.shiver = near(pose.shiver, clamp(0.75 * f.stalled + (f.seized ? 0.5 : 0) + 0.4 * smooth(0.75, 1, f.strain) + 0.7 * smooth(80, 125, f.speed) + 0.35 * smooth(3.5, 6, load), 0, 1), 10, dt);
  return pose;
}
