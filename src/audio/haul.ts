// What one hears of the great load: the bell, whenever its clapper strikes; ropes that groan under too much; and one that tears. Made from tones and noise as
// everything in this folder is, for whoever has a context and something to play into.

export interface Way { ctx: BaseAudioContext; out: AudioNode; /** Soft noise to cut from. */ hiss: AudioBuffer; /** Where all that comes back from the walls of a large room goes, while one is in one. */ hall?: AudioNode | null }
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

/** Tones of the bell, compared with the one it is called by; how loud, and how long each hums on (s). */
const TONES = [[0.5, 0.55, 9], [0.502, 0.35, 8], [1, 0.75, 6.5], [1.183, 0.60, 4.8], [1.189, 0.35, 4.2], [1.506, 0.30, 3.4], [2, 0.70, 3.0], [2.011, 0.4, 2.7], [2.514, 0.22, 1.9], [2.662, 0.18, 1.6], [3.011, 0.20, 1.3], [4.166, 0.14, 0.8], [5.433, 0.10, 0.5], [6.796, 0.07, 0.3]] as const;
/**
 * A bell of bronze as high as a man: the tones of one do not belong together, each dies in its own time, and the lowest hums on for long. `hard`: struck softly
 * it only hums, hard it is bright. Gives back what one can turn down to damp it.
 */
export function toll({ ctx, out, hall }: Way, vol: number, side: number, near: number, hard = 1, late = 0, base = 174): GainNode {
  const pan = ctx.createStereoPanner(), tone = ctx.createBiquadFilter(), held = ctx.createGain(), t = ctx.currentTime + 0.02 + late; pan.pan.value = clamp(side, -1, 1) * 0.6 * (1 - near); tone.type = "lowpass"; tone.frequency.value = 900 + 5200 * near; tone.connect(held).connect(pan).connect(out);
  if (hall) pan.connect(hall);
  for (const [m, v, len] of TONES) {
    const o = ctx.createOscillator(), g = ctx.createGain(), loud = Math.max(0.0002, vol * v * hard ** (0.35 * Math.max(0, m - 1)));
    o.frequency.value = base * m; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.006 + 0.012 / m); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(held); o.start(t); o.stop(t + len + 0.05);
  }
  return held;
}
/** A fibre rope that slips by a hair in its knot, again and again: rough, low, never quite the same. */
function groan({ ctx, out }: Way, vol: number, high: number, len: number, side: number): void {
  const t = ctx.currentTime + 0.01, saw = ctx.createOscillator(), rough = ctx.createOscillator(), much = ctx.createGain(), g = ctx.createGain(), pan = ctx.createStereoPanner(), sum = ctx.createGain(); pan.pan.value = side;
  saw.type = "sawtooth"; saw.frequency.setValueAtTime(high * 0.86, t); saw.frequency.exponentialRampToValueAtTime(high * 1.12, t + len * 0.45); saw.frequency.exponentialRampToValueAtTime(high * 0.78, t + len);
  rough.type = "square"; rough.frequency.setValueAtTime(17 + high * 0.09, t); rough.frequency.linearRampToValueAtTime(31, t + len); much.gain.value = 0.42; sum.gain.value = 0.58; rough.connect(much).connect(sum.gain);
  for (const [f, q, v] of [[high * 4.3, 3.2, 1.6], [high * 9.7, 4.5, 1.7], [high * 17, 6, 0.9], [high * 1.4, 1.2, 0.35]] as const) { const b = ctx.createBiquadFilter(), w = ctx.createGain(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; w.gain.value = v; saw.connect(b).connect(w).connect(sum); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + len); sum.connect(g).connect(pan).connect(out);
  saw.start(t); rough.start(t); saw.stop(t + len + 0.02); rough.stop(t + len + 0.02);
}
function burst({ ctx, out, hiss }: Way, vol: number, from: number, over: number, to: number, len: number, q: number, late: number, side: number): void {
  const t = ctx.currentTime + late, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = hiss; s.playbackRate.value = 0.9 + Math.random() * 0.25; p.pan.value = clamp(side, -1, 1);
  f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(over, t + len * 0.38); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random() * Math.max(0, hiss.duration - len - 0.1), len + 0.05);
}

/** Sound travels so far in a second (m). */
const QUICK = 340;
export interface HaulSound {
  /** The clapper has struck: `hard` 0 to 1, `far` away (m), -1 left to 1 right. */
  strike(w: Way, hard: number, far: number, side: number): void;
  /** Every picture: how much one's own rope is strained, and the worst of the others (0 to 1). */
  ropes(w: Way, own: number, other: number, dt: number): void;
  /** One tears, so far away: 0 is one's own. */
  tears(w: Way, far: number, side: number): void;
}
export function createHaulSound(): HaulSound {
  let last: GainNode | null = null, struck = -9, wait = 0;
  return {
    strike(w, hard, far, side) {
      const now = w.ctx.currentTime, late = Math.min(2, far / QUICK); if (now + late - struck < 0.09 || hard <= 0) return;
      // The clapper lies against the bronze for a moment: what still hums is taken back before it sounds anew.
      last?.gain.setTargetAtTime(0.28, now + late + 0.01, 0.035); struck = now + late;
      const near = 1 / (1 + (far / 70) ** 1.4), loud = 1 / (1 + (far / 260) ** 1.3); if (loud < 0.03) return;
      last = toll(w, (0.035 + 0.20 * hard) * loud, side, near, 0.25 + 0.75 * hard, late, 152);
      if (near > 0.15) burst(w, 0.5 * hard * near, 1500, 2600, 700, 0.045, 1.2, late + 0.015, side * 0.5);
    },
    ropes(w, own, other, dt) {
      const much = Math.max(own, 0.45 * other); wait -= dt * (0.25 + 2.6 * much); if (much < 0.06) { wait = Math.max(wait, 0.15); return; }
      if (wait > 0) return;
      wait = 0.34 + 0.5 * Math.random(); const mine = own >= 0.45 * other;
      groan(w, 0.16 + 0.62 * much * much, (mine ? 74 : 58) * (0.85 + 0.35 * Math.random() + 0.25 * much), (0.55 - 0.25 * much) * (0.75 + 0.6 * Math.random()), mine ? (Math.random() - 0.5) * 0.3 : Math.random() < 0.5 ? -0.6 : 0.6);
      if (much > 0.75) burst(w, 0.16 * much, 2200, 3400, 1500, 0.03, 2, 0.05 + 0.2 * Math.random(), 0);
    },
    tears(w, far, side) {
      const near = 1 / (1 + (far / 90) ** 1.3), late = far / QUICK, t = w.ctx.currentTime + late, o = w.ctx.createOscillator(), g = w.ctx.createGain();
      burst(w, 1.5 * near + 0.05, 1900, 4600, 800, 0.085, 0.7, late, side); burst(w, 0.7 * near, 900, 340, 150, 0.6, 1, late + 0.03, side);
      // And the end that flies back.
      burst(w, 0.55 * near, 500, 2600, 420, 0.42, 1.8, late + 0.10, side);
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.3); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * near + 0.0002, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); o.connect(g).connect(w.out); o.start(t); o.stop(t + 0.36);
    },
  };
}
