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
  /** What the hands are busy with, while they are. */
  works: DeedKind | null;
  /** 1 where one walks on wood or hard salt, 0 on sand. */
  hard?: number;
  /** How far inside of a hull or a cave one is, 0 to 1: every step comes back from the walls, and the wind stays outside. */
  indoors: number;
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
        // Water a finger deep; or crust that crunches like old snow.
        if (floor === "water") { puff(0.20 + 0.03 * f.pace, 1100 + 500 * Math.random(), 3600, 800, 0.17, 0.6, 0, side * 0.14); puff(0.09, 2600, 5200, 3000, 0.10, 0.8, 0.07, side * 0.14); }
        else if (floor === "salt") for (let k = 0; k < 3; k++) puff((0.15 - 0.035 * k) * (0.8 + 0.4 * Math.random()), 2300 + 1500 * Math.random(), 1500, 900, 0.045 + 0.03 * Math.random(), 1.5, k * 0.032, side * 0.12);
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
