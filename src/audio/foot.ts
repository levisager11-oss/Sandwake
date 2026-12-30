// What one hears of oneself on foot: steps, breath, and hands at work.
import type { Samples } from "./samples";
import type { DeedKind } from "../run/afoot";
import type { Floor } from "../world/lands";

export interface Foot {
  pace: number; breath: number; slide: number;
  /** How many steps came down since the last picture, and how deep the last went in. */
  steps: number; deep: number;
  /** What one walks on. */
  floor: Floor;
  /** How wet the soles still are on dry ground, 0 to 1. */
  wet?: number;
  /** What the hands are busy with, while they are. */
  works: DeedKind | null;
  /** 1 where one walks on wood or hard salt, 0 on sand. */
  hard?: number;
  /** How far inside of a hull or a cave one is, 0 to 1: every step comes back from the walls, and the wind stays outside. */
  indoors: number;
}
/** Drops that fall back into water a finger deep: each a short clear tone that slides up, as small bubbles sing, never two alike, and strewn over `long` seconds. */
export function drops(puff: Puff, many: number, vol: number, long: number, side: number, delay = 0): void {
  for (let k = 0; k < many; k++) { const tone = 1500 + 2900 * Math.random() ** 1.6; puff(vol * (0.35 + 0.65 * Math.random()), tone, tone * 1.22, tone * 1.4, 0.022 + 0.028 * Math.random(), 13, delay + long * Math.random() ** 1.4, side + 0.5 * (Math.random() - 0.5)); }
}
/** A burst of noise, as createSound makes them: volume, three tones it passes through, length, sharpness, delay, side. */
export type Puff = (vol: number, from: number, over: number, to: number, len: number, q: number, delay?: number, side?: number) => void;

const TOOLS = { cloth: "sew", rib: "hammer", cable: "winch" } as const;

export function createFootsteps() {
  let last = 0, side = 1, air = 0, inhale = false, hiss = 0;
  return {
    /** `gain`: moves a volume softly. `tread`: somebody else knows how a step sounds here. */
    step(f: Foot | null, samples: Samples, puff: Puff, gain: (p: AudioParam, v: number, time?: number) => void, dt: number, tread?: ((f: Foot, side: number) => void) | null): void {
      for (const kind of ["cloth", "rib", "cable"] as const) { const l = samples.loop(TOOLS[kind]), on = f?.works === kind || kind === "rib" && (f?.works === "tie" || f?.works === "dig"); if (l) gain(l.gain.gain, on ? 0.5 : 0, on ? 0.05 : 0.09); }
      if (!f) return;
      if (f.steps > 0) {
        side = -side;
        if (tread) tread(f, side); else {
        // Never the same one twice in a row.
        last = (last + 1 + Math.floor(Math.random() * 4)) % 5;
        const hard = f.hard ?? 0, floor = hard > 0.5 ? "sand" : f.floor, vol = (0.16 + 0.2 * f.deep) * (1 - 0.55 * hard), name = `step-${last + 1}` as "step-1";
        // Water a finger deep: the sole claps onto it, pushes it aside with a short bright rush, stands on the firm ground below, and then the drops fall back. Or crust that crunches like old snow.
        if (floor === "water") {
          const quick = Math.min(1, f.pace / 5), pan = side * 0.14, late = 0.012 + 0.01 * Math.random();
          puff(0.13 + 0.16 * quick, 1700 + 700 * Math.random(), 1250, 620, 0.05, 0.7, 0, pan);
          puff(0.13 + 0.17 * quick, 850 + 300 * Math.random(), 3000 + 900 * Math.random(), 1300, 0.17 + 0.07 * quick, 0.55, late, pan);
          puff(0.045 + 0.075 * quick, 2900, 5400, 3300, 0.15 + 0.12 * quick, 0.7, late + 0.06, pan);
          puff(0.07 + 0.07 * quick, 210 + 50 * Math.random(), 160, 100, 0.06, 1.1, 0.02, pan);
          drops(puff, 2 + Math.round(2 * Math.random() + 3 * quick), 0.05 + 0.03 * quick, 0.30 + 0.16 * quick, pan, 0.10);
        }
        else if (floor === "salt") { if ((f.wet ?? 0) > 0.1) puff(0.13 * f.wet!, 520, 1500 + 500 * Math.random(), 640, 0.075, 1.6, 0.03, side * 0.12); for (let k = 0; k < 3; k++) puff((0.15 - 0.035 * k) * (0.8 + 0.4 * Math.random()), 2300 + 1500 * Math.random(), 1500, 900, 0.045 + 0.03 * Math.random(), 1.5, k * 0.032, side * 0.12); }
        else if (samples.has(name)) samples.play(name, vol, 0.88 + 0.2 * Math.random() + 0.02 * f.pace + 0.22 * hard, side * 0.12);
        else puff(vol * 0.8, 900, 420, 260, 0.16, 0.7, 0, side * 0.12);
        // Under it a dull knock, never quite the same.
        if (hard > 0.5) puff(0.20 + 0.05 * f.pace, 240 + 60 * Math.random(), 170, 95, 0.11, 1.3, 0, side * 0.10);
        }
      }
      if (f.slide > 0.25 && (hiss -= dt) < 0) { hiss = 0.16 + 0.12 * Math.random(); puff(0.12 * f.slide, 2600, 3400, 1500, 0.4, 0.5, 0, Math.random() - 0.5); }
      // One only hears oneself breathe after running or climbing.
      if (f.breath > 0.22 && (air -= dt) < 0) {
        inhale = !inhale;
        air = (inhale ? 1.25 : 1.5) - 0.75 * f.breath;
        puff(0.05 * f.breath * (inhale ? 0.7 : 1), inhale ? 1500 : 900, inhale ? 2100 : 640, inhale ? 1700 : 420, air * 0.8, 1.1);
      }
    },
  };
}
