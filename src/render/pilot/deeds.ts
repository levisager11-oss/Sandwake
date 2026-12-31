// What a pilot does beside walking. With the arms alone, whatever the legs do: mend something, hold a burning flare up, wave.
// With all of the body: sit, climb into an aircraft, lie on the back after a crash, get up again. The long ones go from one
// attitude to the next, and the numbers of all of them are in the pilot's own space (x to the right, y up, z behind).
import { noise } from "../../world/noise";
import { ANKLE, bell, clamp, ease, mix } from "./form";
import { ARMS, BEND, bendBack, BREAST, FACE, FOOT_TURN, GRIP, HIPS, HIPS_TURN, KNEE_POINTS, LEGS, LIMB, NUMBERS, POINTS, shoulder, SHRUG, TOE, TWIST, type Bones, type Pose } from "./bones";
import { near, settle, type Gait } from "./gait";

const PI = Math.PI;
/** "turn": stands at a wheel or a winch and turns it. "hold": holds something the size of a tile before the breast and looks at it. "embrace": puts the arms round whoever stands at `at`. "bears": the right hand is at `at`, the left one at `also`, under or round whatever they bear, whether they stand or walk; a hand over the head is open, as if it waved (`done`: how far the hands are there, 0 to 1; and from there to 2, how far what they bear lies on themselves: then they stand straight under it). "sit" may have something for the right hand to go to (`at`; `done`: how far it has got there, 0 to 1). */
export type Deed = "none" | "mend" | "flare" | "wave" | "board" | "sit" | "lie" | "rise" | "turn" | "hold" | "embrace" | "bears";
/** Those in which the feet do not walk. */
export const WHOLE: ReadonlySet<Deed> = new Set(["board", "sit", "lie", "rise"]);

/** An attitude: hips and how they are turned, breast, face; right and left arm; right and left leg, as in bones.ts. */
type Three = readonly [number, number, number];
type Arm = readonly [number, number, number, number, number, number, number, number, number, number];
interface Key { hips: Three; turn: Three; breast: Three; face: Three; arms: readonly [Arm, Arm]; legs: readonly [Arm, Arm] }
const put = (o: Pose, k: Key): void => { o.set(k.hips, HIPS); o.set(k.turn, HIPS_TURN); o.set(k.breast, BREAST); o.set(k.face, FACE); for (const i of [0, 1]) { o.set(k.arms[i], ARMS + i * LIMB); o.set(k.legs[i], LEGS + i * LIMB); } };

const LYING: Key = {
  hips: [0, 0.118, 0.16], turn: [0, 1.50, 0.03], breast: [0.02, 1.44, 0.05], face: [0.22, 1.12, 0.10],
  arms: [[0.075, 0.315, 0.34, 1, -0.25, 0.25, 0.1, 0.25, 0.35, 0.02], [-0.56, 0.070, 0.42, -0.3, -0.4, 1, -1.2, 0.1, 0.42, 0.05]],
  legs: [[0.135, ANKLE, -0.31, 0.18, 0, 0, 0.22, 1, -0.1, 0], [-0.15, 0.082, -0.655, -0.45, 1.22, 0, -0.35, 1, 0, 0]],
};
const PROPPED: Key = {
  hips: [0, 0.122, 0.15], turn: [0, 0.80, 0], breast: [0, 0.52, 0], face: [0.05, 0.10, 0],
  arms: [[0.29, 0.062, 0.60, 0.6, 0.2, 1, 0.9, -1.15, 0.02, 0.22], [-0.31, 0.062, 0.56, -0.6, 0.2, 1, 0.9, -1.15, 0.02, 0.22]],
  legs: [[0.14, ANKLE, -0.30, 0.16, 0, 0, 0.2, 1, -0.1, 0], [-0.14, ANKLE, -0.40, -0.2, 0.05, 0, -0.2, 1, -0.1, 0]],
};
const ASIDE: Key = {
  hips: [0.05, 0.225, 0.13], turn: [0.30, 0.12, 0.22], breast: [0.22, -0.32, 0.16], face: [0.05, -0.30, 0.05],
  arms: [[0.40, 0.070, 0.02, 0.7, 0.3, 0.8, 0.5, -1.15, 0.02, 0.16], [-0.15, 0.50, -0.26, -1, -0.2, 0.3, 0.3, 0.45, 0.30, 0.02]],
  legs: [[0.21, 0.160, 0.36, 0.45, -1.02, 0, 0.9, 0.1, -0.7, 0.8], [-0.13, ANKLE, -0.24, -0.12, 0, 0, -0.15, 1, -0.6, 0]],
};
const KNEELING: Key = {
  hips: [0.02, 0.50, 0.09], turn: [0.06, -0.16, 0.02], breast: [0.02, -0.40, 0], face: [0, -0.22, 0],
  arms: [[0.25, 0.545, -0.12, 0.8, 0.1, 0.8, 0.2, 0.25, 0.30, 0.02], [-0.15, 0.590, -0.30, -1, 0.1, 0.4, 0.4, 0.50, 0.30, 0.04]],
  legs: [[0.12, 0.165, 0.43, 0.10, -1.06, 0, 0.15, -0.2, -1, 1.0], [-0.13, ANKLE, -0.25, -0.12, 0, 0, -0.12, 0.6, -1, 0]],
};
const RISING: Key = {
  hips: [-0.03, 0.755, 0.05], turn: [0, -0.34, 0], breast: [0, -0.66, 0], face: [0, -0.30, 0],
  arms: [[0.30, 0.68, -0.20, 0.8, 0.2, 0.8, 0.2, 0.15, 0.25, 0.02], [-0.16, 0.640, -0.27, -1, 0.3, 0.5, 0.4, 0.45, 0.30, 0.04]],
  legs: [[0.115, 0.185, 0.20, 0.15, -0.70, 0, 0.12, 0.3, -1, 0.35], [-0.125, ANKLE, -0.10, -0.2, 0, 0, -0.12, 0.3, -1, 0]],
};
const sat = (high: number): Key => {
  // On the sand the knees are drawn up; on a seat the thighs lie level.
  const low = 1 - ease(0.10, 0.34, high), ahead = mix(0.42, 0.50, low), y = -high + ANKLE;
  return {
    hips: [0, 0.112, 0.03], turn: [0, mix(0.10, 0.22, low), 0], breast: [0, mix(-0.02, -0.12, low), 0], face: [0, 0, 0],
    arms: [[mix(0.155, 0.135, low), mix(0.262, 0.490, low), mix(-0.27, -0.33, low), 1, -0.2, 0.55, mix(0.9, 0.55, low), mix(0.15, 0.45, low), 0.26, 0.02], [mix(-0.155, -0.165, low), mix(0.262, 0.460, low), mix(-0.30, -0.27, low), -1, -0.2, 0.55, mix(0.9, 0.55, low), mix(0.15, 0.55, low), 0.30, 0.02]],
    legs: [[0.135, y, -ahead, 0.14, 0, 0, 0.12, 1, -0.7, 0], [-0.145, y, -ahead + 0.06, -0.18, 0, 0, -0.14, 1, -0.7, 0]],
  };
};

const keys: Pose[] = Array.from({ length: 10 }, () => new Float64Array(NUMBERS)), times = new Float64Array(10), spare = new Float64Array(NUMBERS);
/** From attitude to attitude without a stop: `n` of them, at their times. */
function through(n: number, t: number, o: Pose): void {
  let i = 0; while (i < n - 2 && t > times[i + 1]) i++;
  const a = keys[i], b = keys[i + 1], p = keys[Math.max(0, i - 1)], q = keys[Math.min(n - 1, i + 2)], h = times[i + 1] - times[i], u = clamp((t - times[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  const before = i ? times[i + 1] - times[i - 1] : 1e9, after = i < n - 2 ? times[i + 2] - times[i] : 1e9, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
  // (It begins and ends at rest.)
  for (let k = 0; k < NUMBERS; k++) o[k] = a[k] * h0 + (b[k] - p[k]) / before * h * h1 + b[k] * h2 + (q[k] - a[k]) / after * h * h3;
}

/** Turns an attitude about the upright axis and moves it. */
function shift(o: Pose, yaw: number, x: number, y: number, z: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (i: number, move: boolean): void => { const a = o[i], b = o[i + 2]; o[i] = a * c - b * s + (move ? x : 0); o[i + 2] = a * s + b * c + (move ? z : 0); if (move) o[i + 1] += y; };
  at(HIPS, true); o[HIPS_TURN] += yaw; o[BREAST] += yaw; o[FACE] += yaw;
  for (let k = 0; k < 2; k++) { const a = ARMS + k * LIMB, l = LEGS + k * LIMB; at(a, true); at(a + POINTS, false); at(l, true); o[l + FOOT_TURN] += yaw; at(l + KNEE_POINTS, false); }
}

/** What a deed has to know: where the hands are at or the seat is, in the pilot's own space; the seat's direction against the body's; how high it is over its footrest; where the eyes look. */
export interface Task { x: number; y: number; z: number; given: boolean; /** Where the left hand goes, if both hold on. */ lx: number; ly: number; lz: number; both: boolean; faces: number; seat: number; yaw: number; pitch: number }

/** Where the middle of what "hold" holds is, in the pilot's own space. */
export const HELD = { y: 1.23, z: -0.36 } as const;
const S = [0, 0, 0];
const arm = (v: Pose, k: number, x: number, y: number, z: number, ex: number, ey: number, ez: number, twist: number, bend: number, grip: number): void => { const o = ARMS + k * LIMB; v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + POINTS] = ex; v[o + POINTS + 1] = ey; v[o + POINTS + 2] = ez; v[o + TWIST] = twist; v[o + BEND] = bend; v[o + GRIP] = grip; };

/** Changes the pose of somebody who stands or walks (`v`) into one who does this. */
export function act(deed: Deed, done: number, g: Gait, w: Task, v: Pose, b: Bones): void {
  const t = g.t, look = (): void => { v[FACE] = clamp(near(w.yaw), -1.3, 1.3) + 0.12 * noise(t * 0.25, 4 + g.dice * 9, 601); v[FACE + 1] = clamp(w.pitch, -1, 1) * 0.85 + 0.04 * noise(t * 0.4, 6, 602); };
  if (deed === "mend") {
    // It stoops or reaches up to what it mends, holds it with the left hand and works on it with the right one.
    const x = w.given ? clamp(w.x, -0.5, 0.5) : 0.03, y = w.given ? clamp(w.y, 0.30, 2.05) : 1.18, z = w.given ? -clamp(-w.z, 0.28, 0.62) : -0.40, low = clamp((1.10 - y) / 0.8, 0, 1), high = ease(1.35, 1.95, y);
    v[HIPS + 1] -= 0.33 * low * low + 0.03 * low; v[HIPS + 2] += 0.13 * low; v[HIPS_TURN + 1] -= 0.42 * low; v[BREAST + 1] -= 0.10 + 0.62 * low - 0.16 * high; v[BREAST] += 0.04 * Math.sin(t * 0.7);
    settle(v);
    v[FACE] = Math.atan2(x, -z) * 0.8; v[FACE + 1] = Math.atan2(y - (1.62 - 0.5 * low), 0.5) * 0.75;
    // A stitch: in, round, and the thread drawn out to the side, never quite in the same time.
    const beat = t * 0.72 + 0.13 * Math.sin(t * 0.9), q = beat - Math.floor(beat), draw = ease(0.30, 0.62, q) * (1 - ease(0.70, 0.98, q)), poke = bell((q - 0.14) / 0.14), small = 0.006 * Math.sin(t * 9) * bell((q - 0.2) / 0.2);
    const far = 0.135;
    arm(v, 0, x + 0.085 + 0.15 * draw, y - 0.035 + 0.09 * draw + small + 0.02 * high, z + far - 0.035 * poke + 0.07 * draw, 0.9, -0.55 + 0.2 * high, 0.45, 0.75, 0.30, 0.62);
    arm(v, 1, x - 0.115 + 0.006 * Math.sin(t * 1.3), y - 0.045 + 0.008 * Math.sin(t * 0.8) + 0.02 * high, z + far + 0.01, -0.9, -0.65 + 0.2 * high, 0.4, 0.85, 0.35, 0.50);
    return;
  }
  if (deed === "turn") {
    // Hand over hand, with the weight of the whole body behind it: while the one draws down the other one goes up.
    const w_ = 2.1, a = 0.62 * Math.sin(t * w_), pull = Math.cos(t * w_), r = 0.25, y = 1.14, z = -0.43; v[HIPS] += 0.022 * a; v[HIPS + 1] -= 0.035; v[HIPS + 2] += 0.03; v[HIPS_TURN + 1] -= 0.06; v[BREAST + 1] -= 0.17 + 0.03 * pull; v[BREAST + 2] += 0.10 * a; v[BREAST] += 0.05 * a; settle(v); v[FACE + 1] = -0.30 + 0.05 * pull;
    arm(v, 0, Math.cos(a) * r, y - Math.sin(a) * r, z, 0.9, -0.55, 0.45, 0.35, 0.28, 0.92); arm(v, 1, -Math.cos(a) * r, y + Math.sin(a) * r, z, -0.9, -0.55, 0.45, 0.35, 0.28, 0.92); return;
  }
  if (deed === "embrace") {
    // The right arm over the other's shoulder, the left one round their back; cheek beside cheek, a little to and fro, and now and then a pat on the back. (`done`: how far on with it, 0 to 1: the arms open first.)
    const k = ease(0, 1, done), d = w.given ? clamp(Math.hypot(w.x, w.z), 0.30, 0.9) : 0.45, sway = 0.018 * Math.sin(t * 1.35 + g.dice), pat = 0.030 * bell(((t * 1.6 + g.dice) % 3 - 0.35) / 0.22);
    v[HIPS] += 0.03 * k + sway * 0.5; v[HIPS + 2] -= 0.02 * k; v[BREAST + 1] -= 0.15 * k; v[BREAST + 2] += 0.09 * k + sway; settle(v); v[FACE] = -0.34 * k; v[FACE + 1] = -0.20 * k; v[FACE + 2] = 0.20 * k + sway;
    const open = 1 - k; arm(v, 0, 0.115 + 0.30 * open, 1.440 - 0.05 * open - pat * 0.3, -d - 0.085 + 0.12 * open + pat, 0.95, 0.10, 0.10, 0.55, 0.45, 0.10); arm(v, 1, -0.095 - 0.32 * open, 1.190, -d - 0.105 + 0.14 * open, -1, -0.35, 0.10, 0.85, 0.30, 0.10); v[ARMS + SHRUG] = 0.10 * k; return;
  }
  if (deed === "bears") {
    // It stoops for what lies low, more from the knees than from the back, and stretches for what is high.
    const k = ease(0, 1, done), free = 1 - ease(1, 2, done), y = Math.min(w.y, w.ly), high = Math.max(w.y, w.ly), low = clamp((1.10 - y) / 0.75, 0, 1) * k * free, both = ease(1.45, 1.95, y) * k * free, far = clamp(-(w.z + w.lz) / 2 - 0.36, 0, 0.35) * k * free;
    v[HIPS + 1] -= 0.34 * low * low + 0.05 * low; v[HIPS + 2] += 0.12 * low - 0.10 * far; v[HIPS_TURN + 1] -= 0.40 * low + 0.30 * far; v[BREAST + 1] -= 0.55 * low + 0.70 * far - 0.13 * both; v[BREAST] += 0.05 * Math.sin(t * 0.6) * (1 - g.going) + 1.1 * k * (Math.max(0, w.lx - 0.12) - Math.max(0, -w.x - 0.12)); settle(v); // (a hand that has to go across takes the shoulder along)
    look(); v[FACE] *= 1 - low; v[FACE + 1] = mix(v[FACE + 1], -0.55 - 0.25 * low, Math.max(low, ease(0.30, 0.42, -(w.z + w.lz) / 2) * (1 - ease(1.2, 1.5, high)) * k)) + 0.45 * both;
    bendBack(b, v); const kept = v.slice(ARMS, ARMS + 2 * LIMB);
    for (const n of [0, 1] as const) {
      // (Told is where the hand closes; the wrist is a hand's breadth nearer.)
      const way = n ? -1 : 1, x = n ? w.lx : w.x, up = n ? w.ly : w.y, z = n ? w.lz : w.z; shoulder(b, n, 0, 0, S); const dx = x - S[0], dy = up - S[1], dz = z - S[2], l = Math.hypot(dx, dy, dz) || 1, q = 1 - 0.085 / l, over = ease(1.62, 1.80, up) * (1 - both), above = ease(1.30, 1.60, up);
      arm(v, n, S[0] + dx * q, S[1] + dy * q, S[2] + dz * q, way * 0.9, mix(-0.75, -0.35, above), mix(0.40, -0.10, above), mix(mix(0.70, 0.30, above), -1.1, over), mix(0.30, 0.02, over), mix(0.62, 0.04, over)); v[ARMS + n * LIMB + SHRUG] = 0.10 * above;
    }
    for (let i = 0; i < 2 * LIMB; i++) v[ARMS + i] = kept[i] + (v[ARMS + i] - kept[i]) * k; return;
  }
  if (deed === "hold") {
    const breath = 0.005 * Math.sin(t * 1.6), tilt = 0.02 * Math.sin(t * 0.7); v[BREAST + 1] -= 0.05; v[FACE] = 0.06 * Math.sin(t * 0.5); v[FACE + 1] = -0.42; arm(v, 0, 0.168, HELD.y - 0.03 + breath + tilt, HELD.z + 0.06, 0.9, -0.8, 0.35, 0.62, 0.32, 0.55); arm(v, 1, -0.168, HELD.y - 0.03 + breath - tilt, HELD.z + 0.06, -0.9, -0.8, 0.35, 0.62, 0.32, 0.55); return;
  }
  if (deed === "flare" || deed === "wave") {
    bendBack(b, v); shoulder(b, 0, 0.3, 0, S);
    const walks = g.going;
    if (deed === "flare") {
      // High over the head and away from the face; now and then it is swung slowly from side to side.
      const swing = (1 - 0.6 * walks) * (0.10 * Math.sin(t * 1.9) * ease(-0.15, 0.35, noise(t * 0.16, 5 + g.dice * 7, 603)) + 0.05 * noise(t * 0.5, 8, 604)), jog = 0.02 * walks * Math.cos(2 * PI * t);
      arm(v, 0, S[0] + 0.13 + swing * 1.6, S[1] + 0.488 - Math.abs(swing) * 0.3 + jog, S[2] - 0.09 + 0.03 * Math.sin(t * 1.3), 0.9, -0.3, -0.75, -0.55, -0.05, 1);
      v[BREAST + 2] -= 0.05; v[FACE + 2] -= 0.04; v[ARMS + SHRUG] = 0.10;
      if (walks < 0.5) { const o = ARMS + LIMB; v[o] -= 0.03; v[o + 2] -= 0.02; }
    } else {
      // Large and slow, so that it is seen from afar; the whole body goes along a little.
      const a = 0.42 + 0.50 * Math.sin(t * 2 * PI * 0.92), r = 0.485;
      arm(v, 0, S[0] + Math.sin(a) * r, S[1] + Math.cos(a) * r * 0.96, S[2] - 0.13, 0.9, -0.6, -0.1, -1.1, 0.12 * Math.cos(t * 2 * PI * 0.92), 0.05);
      v[HIPS] -= 0.012 * Math.sin(t * 2 * PI * 0.92 - 0.6); v[BREAST + 2] += -0.05 + 0.035 * Math.sin(t * 2 * PI * 0.92 - 0.4); v[ARMS + SHRUG] = 0.12;
    }
    return;
  }
  if (deed === "sit") {
    put(v, sat(w.seat)); look(); if (w.both) {
      // Both hands at something that goes to and fro before them: the back goes with it, and helps.
      const k = clamp(done, 0, 1), far = clamp(-0.2 * (w.z + w.lz) - 0.6 * Math.min(w.z, w.lz), 0.2, 1.1), lean = k * clamp((far - 0.32) / 0.50, 0, 1), kept = v.slice(ARMS, ARMS + 2 * LIMB); v[BREAST + 1] -= 0.95 * lean; v[HIPS_TURN + 1] -= 0.76 * lean - 0.05 * k; v[BREAST] += k * 1.1 * clamp(w.z - w.lz, -0.5, 0.5);
      arm(v, 0, w.x, w.y + 0.012, w.z + 0.020, 0.85, -0.50, 0.40, 0.10, 0.25, 0.92); arm(v, 1, w.lx, w.ly + 0.012, w.lz + 0.020, -0.85, -0.50, 0.40, 0.10, 0.25, 0.92); for (let i = 0; i < 2 * LIMB; i++) v[ARMS + i] = kept[i] + (v[ARMS + i] - kept[i]) * k;
    } else if (w.given) {
      // The right hand goes out over what lies before the knees, and the back goes with it as far as it has to; the left one stays where it is.
      const k = clamp(done, 0, 1), far = clamp(Math.hypot(w.x - 0.16, w.z), 0.2, 1.1), lean = k * ease(0.42, 1.0, far); v[BREAST + 1] -= 0.10 * k + 0.90 * lean; v[HIPS_TURN + 1] -= 0.50 * lean; v[BREAST] += k * (0.70 * clamp(w.x, -0.5, 0.5) - 0.30); const s0 = [v[ARMS], v[ARMS + 1], v[ARMS + 2]], kept = v.slice(ARMS, ARMS + LIMB); arm(v, 0, w.x, w.y + 0.05, w.z + 0.05, 0.9, -0.25, 0.45, 0.55, 0.42, 0.5);
      for (let i = 0; i < LIMB; i++) v[ARMS + i] = kept[i] + (v[ARMS + i] - kept[i]) * k; v[ARMS + 1] = Math.max(v[ARMS + 1], s0[1] + (w.y + 0.02 - s0[1]) * k) + 0.10 * k * (1 - k);
    }
    v[BREAST] += 0.22 * v[FACE]; const breath = 0.010 * Math.sin(t * 1.7); v[BREAST + 1] += breath; for (const o of [ARMS, ARMS + LIMB]) v[o + 1] += breath * 0.3;
    return;
  }
  if (deed === "lie") {
    put(v, LYING); const breath = Math.sin(t * 1.9); v[BREAST + 1] += 0.012 * breath; v[ARMS + 1] += 0.007 * breath; v[FACE] += 0.35 * noise(t * 0.22, 2 + g.dice * 5, 605); v[ARMS + LIMB + GRIP] += 0.18 * noise(t * 0.5, 3, 606);
    return;
  }
  if (deed === "rise") {
    [LYING, PROPPED, ASIDE, KNEELING, RISING].forEach((k, i) => put(keys[i], k)); keys[5].set(v); times.set([0, 0.20, 0.42, 0.63, 0.82, 1]);
    through(6, clamp(done, 0, 1), v);
    return;
  }
  if (deed === "board") {
    // Hands on the rim, one foot on the step, up, one leg over and then the other, and down onto the seat. If that is high up, there is
    // more than one step, hand over hand. (All it needs to know is where the seat is: the rim is a forearm higher and nearer.)
    const sx = w.given ? w.x : 0, sy = w.given ? w.y : 1.22, sz = w.given ? w.z : -0.62, rim = sy + 0.30, zr = sz + 0.29, last = Math.max(0.05, rim - 1.03), rungs = clamp(Math.round(last / 0.47), 1, 5), each = last / rungs, wall = zr + 0.13;
    const hold = (x: number, y: number, z: number, side: 1 | -1): Arm => [x, Math.min(y, rim) + 0.045, z, side, -0.1, 0.7, 0.95, 0.75, 0.62, 0.05];
    let n = 0; const key = (after: number, k: Key): void => { put(keys[n], k); times[n] = times[n - 1] + after; n++; };
    keys[0].set(v); times[0] = 0; n = 1;
    for (let i = 1; i < rungs; i++) {
      // The left foot takes the odd steps, the right one the even ones; the other hand goes up with it.
      const odd = i % 2 === 1, up = i * each + ANKLE, low = Math.max(0, i - 1) * each + ANKLE, hips = (i - 1) * each + 0.93, reach = hips + 0.78, near_ = i > 1 ? wall + 0.20 : -0.06;
      const free: Arm = [odd ? -0.12 + sx : 0.12 + sx, up, wall, odd ? -0.12 : 0.12, 0, 0, odd ? -0.35 : 0.35, 0.35, -1, 0], stands: Arm = [odd ? 0.12 + (i > 1 ? sx : 0) : -0.12 + sx, low, i > 1 ? wall : 0, odd ? 0.15 : -0.15, i > 1 ? -0.1 : 0, 0, odd ? 0.15 : -0.15, 0.2, -1, 0];
      key(0.17, { hips: [i > 1 ? sx + (odd ? 0.03 : -0.03) : 0, hips, near_], turn: [0, -0.12, odd ? 0.05 : -0.05], breast: [0, -0.10, odd ? -0.05 : 0.05], face: [0, 0.32, 0], arms: [hold(0.20 + sx, reach + (odd ? 0.22 : 0), wall - 0.02, 1), hold(-0.20 + sx, reach + (odd ? 0 : 0.22), wall - 0.02, -1)], legs: odd ? [stands, free] : [free, stands] });
    }
    const high = last - each, from = rungs > 1;
    key(0.17, { hips: [from ? sx : 0, high + 0.93, from ? wall + 0.19 : -0.06], turn: [0, -0.10, 0], breast: [0, -0.16, 0], face: [0, -0.05, 0], arms: [hold(0.19 + sx, rim, zr + 0.05, 1), hold(-0.19 + sx, rim, zr + 0.05, -1)], legs: [[0.115 + (from ? sx : 0), high + ANKLE, from ? wall : 0, 0.2, 0, 0, 0.1, 0.1, -1, 0], [-0.11 + sx, last + ANKLE, wall, -0.1, 0, 0, -0.3, 0.3, -1, 0]] });
    key(0.20, { hips: [sx, last + 0.83, zr + 0.17], turn: [0, -0.45, 0], breast: [0, -0.62, 0.04], face: [0, -0.35, 0], arms: [hold(0.20 + sx, rim, zr + 0.02, 1), hold(-0.20 + sx, rim, zr + 0.02, -1)], legs: [[0.17 + sx, last + 0.36, zr + 0.34, 0.2, -0.75, 0, 0.5, 0.2, -1, 0.2], [-0.10 + sx, last + ANKLE, wall, -0.1, -0.1, 0, -0.2, 0.2, -1, 0]] });
    key(0.20, { hips: [sx - 0.05, rim + 0.13, zr + 0.06], turn: [0.10, -0.40, -0.14], breast: [0.06, -0.62, -0.10], face: [0, -0.45, 0], arms: [hold(0.24 + sx, rim, zr - 0.06, 1), hold(-0.24 + sx, rim, zr - 0.02, -1)], legs: [[0.27 + sx, rim + 0.10, zr - 0.20, 0.5, 0.05, 0, 0.9, 0.6, -0.8, 0], [-0.10 + sx, last + ANKLE + 0.05, wall, -0.1, -0.45, 0, -0.2, 0.2, -1, 0.3]] });
    // (From here on it turns the way the seat looks.)
    const turn = near(w.faces), half = turn * 0.45, c = Math.cos(half), s = Math.sin(half), about = (x: number, z: number): [number, number] => [sx + x * c - z * s, sz + x * s + z * c], foot = about(0.13, -0.22), other = about(-0.24, -0.16);
    key(0.22, { hips: [sx, sy + 0.40, sz + 0.03], turn: [half, -0.20, 0.08], breast: [half, -0.42, 0.05], face: [half, -0.40, 0], arms: [hold(0.27 + sx, rim, zr - 0.10, 1), hold(-0.27 + sx, rim, zr - 0.10, -1)], legs: [[foot[0], sy - w.seat + ANKLE, foot[1], half + 0.1, 0, 0, Math.sin(half) + 0.1, 0.3, -Math.cos(half), 0], [other[0], rim + 0.08, other[1] + 0.12, half - 0.3, -0.15, 0, Math.sin(half) - 0.5, 0.7, -Math.cos(half), 0]] });
    put(spare, sat(w.seat)); shift(spare, turn, sx, sy, sz); keys[n].set(spare); times[n] = times[n - 1] + 0.21; n++;
    through(n, clamp(done, 0, 1) * times[n - 1], v);
  }
}
