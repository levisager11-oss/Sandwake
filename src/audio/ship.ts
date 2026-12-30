// What one hears of the trader's ship: four great wings that take the air slowly, one pair after the other, timber that gives and ropes that take the load, the wind in cloth and lines, pots that knock; and those who live there. All of it is made while it plays, but for the voices.
import { straight, voiceOf } from "./inside";
import type { InsideName, Samples } from "./samples";
import type { Mood } from "./tongue";
import { TONGUE } from "./tongue";
import { BEAT } from "../world/ship-way";
import { WING } from "../world/trader-form";

/** `far`: metres to it, `up`: how high over its deck one is, `beat`: its own clock (s), `on`: one stands or walks on it. */
export interface ShipHeard { far: number; up: number; beat: number; on: number; at: { x: number; y: number; z: number } }
type Puff = (vol: number, from: number, over: number, to: number, len: number, q: number, delay?: number, side?: number) => void;
type Thump = (vol: number, from: number, to: number, len: number, delay?: number) => void;
type Knock = (vol: number, base: number, len: number, delay?: number) => void;
/** From so far off it is heard at all (m); up to where it is hardly lower than close by. */
const HEARD = 900, NEAR = 70;

export function createShipSound() {
  let last = [0, 0], creaks = 1, flaps = 2, pots = 4; const some = (a: number, b: number): number => a + Math.random() * (b - a);
  return {
    /** Once a picture. */
    step(s: ShipHeard | null, dt: number, puff: Puff, thump: Thump, knock: Knock): void {
      if (!s || s.far > HEARD) return; const near = straight(s.far, NEAR) * (1 - s.far / HEARD), close = s.on ? 1 : straight(s.far, 26);
      for (const pair of [0, 1]) {
        // Down: a long deep breath; at its lowest the whole ship takes the load; up again, lighter.
        const q = s.beat / BEAT - (pair ? WING.after : 0), n = Math.floor(q * 2), late = pair ? 0.05 : 0; if (n === last[pair]) continue; const jump = Math.abs(n - last[pair]) > 1; last[pair] = n; if (jump) continue;
        if (n % 2 === 0) { puff(1.55 * near, 46, 150, 52, 2.7, 0.7, late, pair ? 0.12 : -0.12); puff(0.75 * near, 190, 430, 150, 2.3, 0.6, late + 0.2, pair ? 0.2 : -0.2); puff(0.16 * near, 900, 1700, 700, 1.9, 0.5, late + 0.35); thump(0.34 * near, 58, 31, 1.3, late + 1.5); if (close > 0.2) { knock(0.022 * close, some(74, 92), 0.5, late + 1.62); knock(0.014 * close, some(140, 190), 0.3, late + 1.75); } }
        else puff(0.62 * near, 60, 118, 55, 2.4, 0.6, late, pair ? 0.12 : -0.12);
      }
      if (close < 0.12) return;
      // Rope and timber: a groan now and then, never the same; cloth that claps; something that knocks in the kitchen.
      if ((creaks -= dt) < 0) { creaks = some(0.7, 2.8); const f = some(170, 420), v = some(0.02, 0.055) * close; for (let k = 0; k < 5; k++) puff(v * (1 - 0.13 * k), f * (1 + 0.05 * k), f * (1.07 + 0.05 * k), f * (1.02 + 0.05 * k), 0.07, 14, 0.055 * k, some(-0.6, 0.6)); }
      if ((flaps -= dt) < 0) { flaps = some(1.2, 4.5); for (let k = 0; k < 1 + 3 * Math.random(); k++) puff(some(0.05, 0.13) * close, 260, 620, 240, 0.10, 0.8, k * some(0.09, 0.15), some(-0.8, 0.8)); }
      if ((pots -= dt) < 0) { pots = some(3, 9); knock(0.012 * close, some(520, 980), 0.14, 0); if (Math.random() < 0.5) knock(0.008 * close, some(520, 980), 0.12, some(0.12, 0.3)); }
    },
    /** Somebody on deck says something: how many seconds it lasts, 0 if nobody hears it. */
    says(m: { ctx: BaseAudioContext; out: AudioNode; samples: Samples }, voice: number, mood: Mood, far: number, side: number): number {
      const { file, high } = voiceOf(voice), b = m.samples.raw(`in-voice-${file + 1}` as InsideName), all = TONGUE[file][mood], arrives = 1.15 * straight(far, 3.2); if (!b || arrives < 0.05) return 0;
      const [from, long] = all[Math.floor(Math.random() * all.length)], rate = high * some(0.985, 1.015), s = m.ctx.createBufferSource(), g = m.ctx.createGain(), tone = m.ctx.createBiquadFilter(), pan = m.ctx.createStereoPanner();
      // (Outside nothing comes back from any wall, and the wind takes the high tones first.)
      s.buffer = b; s.playbackRate.value = rate; tone.type = "lowpass"; tone.frequency.value = 1400 + 11000 / (1 + (far / 5) ** 1.4); g.gain.value = arrives * (mood === "calls" ? 1.6 : 1); pan.pan.value = Math.max(-1, Math.min(1, side)) * 0.8 * Math.min(1, far / 0.8); s.connect(tone).connect(g).connect(pan).connect(m.out); s.onended = () => pan.disconnect(); s.start(m.ctx.currentTime + 0.005, Math.max(0, from - 0.02), long + 0.1); return long / rate;
    },
  };
}
