// Standing, walking, running, sliding: where the feet are and how the body goes over them, from what the walker says of itself
// (src/walk/walker.ts). A foot that has come down stays where it is until it is lifted, and it comes down where the walker
// leaves its print. Whoever stands shifts the weight from one leg to the other now and then, breathes, and looks round.
import { noise } from "../../world/noise";
import { ANKLE, ARM, BALL, bell, clamp, ease, FOREARM, LEG, mix, REST, SHANK, THIGH } from "./form";
import { ARMS, BEND, bendBack, BREAST, FACE, FOOT_TURN, GRIP, HIPS, HIPS_TURN, KNEE_POINTS, LEGS, LIMB, POINTS, shoulder, SHRUG, TOE, TWIST, type Bones, type Pose } from "./bones";

const PI = Math.PI;
export type Ground = (x: number, z: number) => number;
/** What of a pilot the legs have to know. (All of it in the world.) */
export interface Going { x: number; y: number; z: number; yaw: number; pitch: number; pace: number; gait: number; slide: number; wind: { x: number; z: number }; breath?: number; /** How long a step is (m), for whoever does not walk like the walker. */ step?: number }

interface Foot {
  /** Where it stands or last stood: its middle, on the sand, which way it points and how the sand rises along it. */
  x: number; y: number; z: number; yaw: number; tilt: number;
  /** Whether it is in the air on the way to its next place, and, for whoever stands about, how far on that way (0 to 1; 2: it stands). */
  up: boolean; step: number; toX: number; toZ: number; toYaw: number;
}
export interface Gait {
  t: number; dice: number; fresh: boolean;
  /** Which way the body faces, and which way it goes (a unit), from one picture to the next. */
  yaw: number; goX: number; goZ: number; lastX: number; lastZ: number;
  going: number; run: number; breath: number; blown: number; rise: number; pace: number;
  /** Standing, it turns round to where it looks. */
  turns: boolean;
  feet: [Foot, Foot];
}
const foot = (): Foot => ({ x: 0, y: 0, z: 0, yaw: 0, tilt: 0, up: false, step: 2, toX: 0, toZ: 0, toYaw: 0 });
export const newGait = (dice: number): Gait => ({ t: dice * 97, dice, fresh: true, yaw: 0, goX: 0, goZ: -1, lastX: 0, lastZ: 0, going: 0, run: 0, breath: 0, blown: 0, rise: 0, pace: 0, turns: false, feet: [foot(), foot()] });

export const near = (a: number): number => a - 2 * PI * Math.round(a / (2 * PI));
/** Its middle lies so far before the ankle (m). */
const MIDDLE = 0.077;
/** How far apart the feet of somebody are who stands, and where: to the side, ahead, turned out; the left one a little back. */
const HOME = [[0.125, 0.045, 0.26], [-0.140, -0.055, -0.34]] as const;
/** The walker's prints lie this far before it (see walker.ts and tracks.ts). */
const AHEAD = 0.36;
const S = [0, 0, 0];

function set(f: Foot, x: number, z: number, yaw: number, ground: Ground): void {
  // (It sinks in by the thickness of half a sole.)
  f.x = x; f.z = z; f.yaw = yaw; f.y = ground(x, z) - 0.012; f.up = false; f.step = 2;
  const s = Math.sin(yaw) * 0.12, c = Math.cos(yaw) * 0.12; f.tilt = clamp(Math.atan2(ground(x + s, z - c) - ground(x - s, z + c), 0.24), -0.7, 0.7);
}

/** Moves on by `dt` and writes the pose of the whole body. `still`: it does something with its whole body where its feet do not matter. */
export function go(g: Gait, w: Going, v: Pose, b: Bones, ground: Ground, dt: number, still: boolean): void {
  g.t += dt;
  if (g.fresh || Math.hypot(w.x - g.lastX, w.z - g.lastZ) > 2.5 + 12 * dt) {
    g.fresh = false; g.yaw = w.yaw; g.goX = Math.sin(w.yaw); g.goZ = -Math.cos(w.yaw); g.lastX = w.x; g.lastZ = w.z; g.pace = w.pace;
    g.going = w.pace > 0.3 ? 1 : 0; g.run = ease(2.5, 3.9, w.pace); g.blown = Math.hypot(w.wind.x, w.wind.z);
    for (let k = 0; k < 2; k++) home(g, w, k, ground);
  }
  const soon = 1 - Math.exp(-9 * dt), dx = w.x - g.lastX, dz = w.z - g.lastZ, far = Math.hypot(dx, dz);
  // (Whoever turns right about does so at once: between two opposite ways there is none.)
  if (far > 1e-4 && w.pace > 0.2) { const k = (dx * g.goX + dz * g.goZ) / far < -0.2 ? 1 : Math.min(1, soon * 1.6); g.goX += (dx / far - g.goX) * k; g.goZ += (dz / far - g.goZ) * k; const l = Math.hypot(g.goX, g.goZ) || 1; g.goX /= l; g.goZ /= l; }
  g.lastX = w.x; g.lastZ = w.z;
  g.pace += (w.pace - g.pace) * soon; g.going += (ease(0.15, 0.7, w.pace) - g.going) * (1 - Math.exp(-7 * dt)); g.run += (ease(2.5, 3.9, w.pace) - g.run) * soon * 0.7;
  g.breath += ((w.breath ?? 0) - g.breath) * soon * 0.2; g.blown += (Math.min(32, Math.hypot(w.wind.x, w.wind.z)) - g.blown) * soon * 0.4;
  const { going, run } = g, slide = clamp(w.slide, 0, 1), step = w.step ?? 0.74 + 0.0935 * g.pace;

  // Which way it faces. Whoever walks aside or back turns the hips half that way; whoever stands turns the head first.
  const way = near(Math.atan2(g.goX, -g.goZ) - w.yaw), back = Math.abs(way) > 1.75, off = back ? near(way + PI) : way;
  // (Then the feet follow, if it is far.)
  const aside = Math.abs(near(w.yaw - g.yaw)); g.turns = going < 0.35 && aside > (g.turns ? 0.08 : 0.75);
  const want = going > 0.35 ? w.yaw + off * 0.6 * going : g.turns ? w.yaw : g.yaw;
  g.yaw += near(want - g.yaw) * (1 - Math.exp(-(going > 0.35 ? 9 : 3.2) * dt));
  const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), goA = g.goX * sy - g.goZ * cy, goR = g.goX * cy + g.goZ * sy;

  // The sand rises along the way: uphill one leans into it with short pushes, downhill one sinks back.
  const e = 0.35, gx = (ground(w.x + g.goX * e, w.z + g.goZ * e) - ground(w.x - g.goX * e, w.z - g.goZ * e)) / (2 * e); g.rise += (clamp(gx, -0.8, 0.8) - g.rise) * soon * 0.6;
  const rise = g.rise * going;

  const c = Math.cos(PI * w.gait), s = Math.sin(PI * w.gait), swing = going * (1 - slide);
  // --- Hips, breast, head ---
  const breath = Math.sin(g.t * (1.7 + 2.3 * g.breath)), deep = 0.5 + 1.6 * g.breath;
  // Standing: on which leg the weight is, 1 the right one.
  const idle = (1 - going) * (1 - slide), shift = idle * clamp(2.6 * noise(g.t * 0.085, 7.3 + g.dice * 31, 591), -1, 1), sway = idle * 0.010 * noise(g.t * 0.33, 1.1 + g.dice * 17, 592);
  const wx = w.wind.x, wz = w.wind.z, wl = Math.hypot(wx, wz) || 1, blow = 0.36 * ease(6, 30, g.blown), windA = (wx * sy - wz * cy) / wl * blow, windR = (wx * cy + wz * sy) / wl * blow;
  const lean = goA * going * (0.045 + 0.028 * Math.min(g.pace, 2.2)) + goA * 0.13 * run + rise * 0.45 - windA * 0.85 - 0.20 * slide, side = goR * going * 0.07 - windR * 0.8;
  const bob = swing * (1 - run) * -0.019 * Math.cos(2 * PI * w.gait) - swing * run * 0.034 * Math.cos(2 * PI * (w.gait - 0.36));
  const high = 0.953 - 0.022 * going - 0.035 * run - 0.07 * Math.max(0, -rise) - 0.05 * Math.max(0, rise) - 0.13 * slide - 0.02 * blow - 0.008 * Math.abs(shift);
  v[HIPS] = 0.062 * shift + sway - 0.020 * s * swing * (1 - 0.4 * run) + side * 0.55; v[HIPS + 1] = high + bob; v[HIPS + 2] = -(lean * 0.35) + 0.055 * going * goA + 0.08 * slide + windA * 0.25;
  v[HIPS_TURN] = (0.10 + 0.07 * run) * c * swing + 0.05 * shift; v[HIPS_TURN + 1] = -lean * 0.55 - 0.03 - 0.03 * run; v[HIPS_TURN + 2] = (0.065 * s * swing) - 0.10 * shift + side * 0.4;
  v[BREAST] = -(0.13 + 0.10 * run) * c * swing - 0.04 * shift + clamp(near(w.yaw - g.yaw), -0.9, 0.9) * 0.30; v[BREAST + 1] = -lean - 0.02 + 0.012 * breath * deep - 0.10 * g.breath * (1 - going); v[BREAST + 2] = -0.02 * s * swing + 0.070 * shift + side + goR * going * 0.03;
  // Now and then whoever stands about looks round.
  const about = idle * (1 - ease(0.05, 0.5, Math.abs(near(w.yaw - g.yaw)))) * ease(0.12, 0.45, noise(g.t * 0.13, 3.7 + g.dice * 23, 593)) * clamp(3 * noise(g.t * 0.21, 9.1 + g.dice * 13, 594), -1, 1);
  v[FACE] = clamp(near(w.yaw - g.yaw), -1.15, 1.15) + 0.75 * about - 0.3 * v[BREAST] * swing; v[FACE + 1] = clamp(w.pitch, -0.9, 0.9) * 0.85 - 0.02 - 0.05 * Math.abs(about) - 0.5 * Math.abs(windA) * ease(0, 0.3, blow) + 0.018 * s * s * swing; v[FACE + 2] = 0.3 * v[BREAST + 2] + 0.05 * about;

  // --- Feet ---
  const stay = goA < -0.3 ? 0.44 : mix(0.50, 0.36, run);
  for (let k = 0; k < 2; k++) {
    const f = g.feet[k], o = LEGS + k * LIMB, sgn = k ? -1 : 1, on = w.gait / 2 - (k ? 0 : 0.5), phase = on - Math.floor(on);
    let ax: number, ay: number, az: number, yaw: number, up: number, bend = 0;
    if (going > 0.12 && w.pace > 0.2) {
      const left = (1 - phase) * 2 * step, wide = (run > 0.5 ? 0.065 : 0.095) * sgn, toYaw = g.yaw + 0.10 * sgn, px = w.x + g.goX * (left + AHEAD) - g.goZ * wide, pz = w.z + g.goZ * (left + AHEAD) + g.goX * wide;
      if (phase < stay) {
        // Down. It stays there, and rolls over its ball at the end.
        if (f.up || f.step < 2) { const early = phase * 2 * step; set(f, w.x + g.goX * (AHEAD - early) - g.goZ * wide, w.z + g.goZ * (AHEAD - early) + g.goX * wide, toYaw, ground); }
        // (Whoever goes back comes down on the toes, and rolls over the heel.)
        const t = phase / stay, least = goA < -0.3 ? lifted(f, w, v, k, 0.35, cy, sy) * (1 - ease(0, 0.25, t)) : ease(0.45, 1.0, t) * mix(0.85, 1.05, run), heel = t > 0.35 && goA > -0.3 ? lifted(f, w, v, k, least, cy, sy) : least, land = goA < -0.3 ? 0.16 * ease(0.7, 1, t) : (1 - ease(0, 0.13, t)) * mix(0.24, 0.05, run) * Math.max(0, goA);
        [ax, ay, az] = roll(f, -heel + land); up = -heel + land + f.tilt; yaw = f.yaw; bend = heel;
      } else {
        // Through the air to where it will come down.
        f.up = true; f.toX = px; f.toZ = pz; f.toYaw = toYaw;
        const t = (phase - stay) / (1 - stay), even = mix(0.55, 0.35, run), q = t * t * (3 - 2 * t) * (1 - even) + t * even, back_ = goA < -0.3, high0 = back_ ? -0.16 : lifted(f, w, v, k, mix(0.85, 1.05, run), cy, sy), from = roll(f, -high0), land = back_ ? -0.60 : mix(0.24, 0.05, run) * Math.max(0, goA), gy = f.y + (ground(px, pz) - f.y) * q;
        const sx = Math.sin(toYaw), cz = Math.cos(toYaw), tx = px - sx * MIDDLE, tz = pz + cz * MIDDLE;
        ax = from[0] + (tx - from[0]) * q; az = from[2] + (tz - from[2]) * q;
        const lift = mix(0.055, 0.30, run) * Math.sin(PI * Math.min(1, t * 1.02) ** mix(0.8, 0.72, run)) + 0.02 * bell(t * 2 - 1) + 0.03 * Math.abs(rise);
        ay = gy + ANKLE + (from[1] - f.y - ANKLE) * (1 - ease(0, 0.85, t)) + lift; yaw = f.yaw + near(toYaw - f.yaw) * q;
        up = -high0 * (1 - ease(0.05, 0.70, t)) + land * ease(0.55, 1, t) + f.tilt * (1 - t) - 0.35 * run * bell((t - 0.3) / 0.35); bend = Math.max(0, high0) * (1 - ease(0, 0.30, t));
      }
    } else {
      // Standing. If a foot is not where it should be, it takes a step there; one after the other.
      if (f.up && f.step >= 2) { f.step = 0; const [hx, hz, hy] = homeOf(g, w, k); f.toX = hx; f.toZ = hz; f.toYaw = hy; f.up = false; }
      const other = g.feet[1 - k], [hx, hz, hy] = homeOf(g, w, k);
      if (f.step >= 2 && other.step >= 2 && !still && (Math.hypot(hx - f.x, hz - f.z) > 0.19 || Math.abs(near(hy - f.yaw)) > 0.6)) { f.step = 0; f.toX = hx; f.toZ = hz; f.toYaw = hy; }
      if (f.step < 2) {
        f.step += dt / 0.36;
        if (f.step >= 1) set(f, f.toX, f.toZ, f.toYaw, ground);
      }
      if (f.step < 2) {
        const t = f.step, q = t * t * (3 - 2 * t), from = roll(f, -0.5 * bell((t - 0.1) / 0.5)), ex = f.toX - Math.sin(f.toYaw) * MIDDLE, ez = f.toZ + Math.cos(f.toYaw) * MIDDLE;
        ax = from[0] + (ex - from[0]) * q; az = from[2] + (ez - from[2]) * q; ay = from[1] + (ground(f.toX, f.toZ) - f.y) * q + 0.07 * Math.sin(PI * t); yaw = f.yaw + near(f.toYaw - f.yaw) * q; up = -0.5 * bell((t - 0.1) / 0.5) + 0.1 * bell((t - 0.85) / 0.3); bend = 0.4 * bell((t - 0.1) / 0.4);
      } else {
        // (The leg that carries nothing stands on its ball.)
        const loose = 0.13 * Math.max(0, -shift * sgn); [ax, ay, az] = roll(f, -loose); yaw = f.yaw; up = f.tilt - loose; bend = loose;
      }
    }
    // Into the space of the body.
    let x = (ax - w.x) * cy + (az - w.z) * sy, z = -(ax - w.x) * sy + (az - w.z) * cy, y = ay - w.y, turn = near(yaw - g.yaw);
    if (slide > 0.01) {
      // Sliding: one leg stretched out ahead, the other one bent under it, both heels in the sand.
      const ahead = k ? 0.25 : -0.20, r = 0.15 * sgn, fx = w.x + (goA * sy) * ahead + cy * r, fz = w.z - (goA * cy) * ahead + sy * r, h = ground(fx, fz) - w.y;
      x = mix(x, r, slide); z = mix(z, -ahead + 0.02, slide); y = mix(y, clamp(h, -0.6, 0.4) + ANKLE + 0.02 * noise(g.t * 9, k * 3, 595), slide); up = mix(up, k ? 0.10 : -0.25, slide) + g.rise * 0.5 * slide; bend = mix(bend, k ? 0 : 0.2, slide);
    }
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + FOOT_TURN] = turn; v[o + FOOT_TURN + 1] = up; v[o + FOOT_TURN + 2] = 0; v[o + TOE] = bend;
    const out = turn * 0.7 + 0.10 * sgn * (1 - going); v[o + KNEE_POINTS] = Math.sin(out); v[o + KNEE_POINTS + 1] = 0.12; v[o + KNEE_POINTS + 2] = -Math.cos(out);
  }
  settle(v);

  // --- Arms ---
  bendBack(b, v);
  for (let k = 0; k < 2; k++) {
    const sgn = k ? -1 : 1, beat = c * sgn * swing * goA;
    let fore = (0.46 + 0.30 * run) * beat + 0.03 - 0.10 * run * swing + 0.35 * Math.max(0, rise) - lean * 0.12, wide = 0.155 + 0.05 * run + 0.02 * Math.max(0, -shift * sgn) + 0.07 * blow, bent = 0.26 + 0.16 * going * (1 - run) + 0.22 * Math.max(0, beat) * (1 - run) + 1.18 * run + 0.18 * run * beat;
    // Down a slope the arms are out for balance.
    const wobble = noise(g.t * 1.7, k * 5 + 2, 596), loose = Math.max(slide, 0.55 * ease(0.18, 0.45, -rise)); fore = mix(fore, (k ? 0.55 : -0.25) + 0.2 * wobble, loose * 0.8); wide = mix(wide, 0.95 + 0.25 * wobble, loose); bent = mix(bent, 0.55, loose);
    hang(v, b, k, fore, wide, bent, 0.35 + 0.35 * run); v[ARMS + k * LIMB + TWIST] = 0.15 - 0.25 * run; v[ARMS + k * LIMB + BEND] = 0.10; v[ARMS + k * LIMB + GRIP] = 0.24 + 0.42 * run; v[ARMS + k * LIMB + SHRUG] = 0.02 + 0.012 * breath * deep + 0.12 * blow + 0.05 * run;
  }
}
/** An arm that hangs or swings: how far ahead, how far out, how far bent, and how far the bend goes inwards. */
export function hang(v: Pose, b: Bones, k: number, fore: number, wide: number, bent: number, inward: number): void {
  const o = ARMS + k * LIMB, sgn = k ? -1 : 1; shoulder(b, k, v[o + SHRUG], 0, S);
  const turn = v[BREAST] * 0.8, cy = Math.cos(turn), sy = Math.sin(turn), cw = Math.cos(wide), sw = Math.sin(wide), cf = Math.cos(fore), sf = Math.sin(fore);
  const ux = sgn * sw, uy = -cw * cf, uz = -cw * sf; let fx = -sgn * inward * cw, fy = sf, fz = -cf; const t = fx * ux + fy * uy + fz * uz; fx -= t * ux; fy -= t * uy; fz -= t * uz; const l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
  const p = ARM + FOREARM * Math.cos(bent), q = FOREARM * Math.sin(bent), x = ux * p + fx * q, y = uy * p + fy * q, z = uz * p + fz * q;
  v[o] = S[0] + x * cy - z * sy; v[o + 1] = S[1] + y; v[o + 2] = S[2] + x * sy + z * cy; v[o + POINTS] = -(fx * cy - fz * sy); v[o + POINTS + 1] = -fy; v[o + POINTS + 2] = -(fx * sy + fz * cy);
}
const at = [0, 0, 0];
/** Where the ankle is over a foot that stands, with its heel (`up` less than 0) or its toes lifted: in the world. */
function roll(f: Foot, up: number): number[] {
  const sx = Math.sin(f.yaw), cz = Math.cos(f.yaw), a = up + f.tilt, c = Math.cos(a), s = Math.sin(a);
  // About the ball of the foot, or about the heel.
  const fore = up < 0 ? BALL - MIDDLE : -0.055 - MIDDLE, bk = up < 0 ? BALL : -0.055, h = ANKLE - 0.02, y0 = f.y + Math.sin(f.tilt) * fore + 0.02;
  const behind = bk * c + h * s, high = h * c - bk * s;
  at[0] = f.x + sx * (fore - behind); at[1] = y0 + high; at[2] = f.z - cz * (fore - behind);
  return at;
}
/** How far the heel comes off the sand (radians): as far as \`least\`, and as far as it takes for the leg to reach from the hip. */
function lifted(f: Foot, w: Going, v: Pose, k: number, least: number, cy: number, sy: number): number {
  const side = (k ? -1 : 1) * REST[THIGH * 3], hx = v[HIPS] + side, hz = v[HIPS + 2], x = w.x + hx * cy - hz * sy, z = w.z + hx * sy + hz * cy, y = w.y + v[HIPS + 1] + REST[THIGH * 3 + 1] - REST[1];
  const short = (up: number): boolean => { const a = roll(f, -up); return (a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2 > LONGEST * LONGEST; };
  if (!short(least)) return least;
  let a = least, b = 1.25; if (short(b)) return b;
  for (let i = 0; i < 6; i++) { const mid = (a + b) / 2; if (short(mid)) a = mid; else b = mid; }
  return b;
}
function homeOf(g: Gait, w: Going, k: number): [number, number, number] {
  const [r, a, out] = HOME[k], s = Math.sin(g.yaw), c = Math.cos(g.yaw);
  return [w.x + c * r + s * (a + 0.04), w.z + s * r - c * (a + 0.04), g.yaw + out];
}
function home(g: Gait, w: Going, k: number, ground: Ground): void { const [x, z, yaw] = homeOf(g, w, k); set(g.feet[k], x, z, yaw, ground); }

const LONGEST = (LEG + SHANK) * 0.992;
/** Nobody's legs are longer than they are: the hips come down as far as the feet ask for. */
export function settle(v: Pose): void {
  let y = v[HIPS + 1];
  for (let k = 0; k < 2; k++) {
    const o = LEGS + k * LIMB, i = (THIGH) * 3, hx = v[HIPS] + (k ? -1 : 1) * REST[i] * Math.cos(v[HIPS_TURN]), hz = v[HIPS + 2] + (k ? -1 : 1) * REST[i] * Math.sin(v[HIPS_TURN]), drop = REST[1] - REST[i + 1] + (k ? -1 : 1) * REST[i] * Math.sin(v[HIPS_TURN + 2]), d2 = (v[o] - hx) ** 2 + (v[o + 2] - hz) ** 2;
    const most = v[o + 1] + drop + Math.sqrt(Math.max(0.04, LONGEST * LONGEST - d2));
    // (Softly, or the hips would stop short in every step.)
    const over = y - most, soft = 0.012; if (over > -soft) y -= over > soft ? over : (over + soft) ** 2 / (4 * soft);
  }
  v[HIPS + 1] = y;
}
