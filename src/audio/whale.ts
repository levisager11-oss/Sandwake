// The whale's sounds, made of noise and a few tones like everything else that is heard here: a hum in the sand that one feels before one sees anything, the rush of its wave, its voice, the dune that bursts, the weight of its body
// as it falls, and the sand that rains down long after.
import type { Way } from "./haul";

/** What is heard of it all the time (see WhaleHeard in src/whales.ts). */
export interface Deep { far: number; side: number; restless: number; wave: number; roars: number; asleep: number; breath: number; pelts: number }
export type WhaleCry = "hears" | "forgets" | "below" | "swells" | "breaks" | "strikes" | "gone" | "leads" | "home" | "lies" | "wakes" | "dives" | "shuts" | "blows" | "peeks";
export interface WhaleSound { step(w: Way, d: Deep | null, dt: number): void; cry(w: Way, what: WhaleCry, far: number, side: number): void }

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v, some = (a: number, b: number): number => a + Math.random() * (b - a);
interface Bed { ctx: BaseAudioContext; hum: GainNode; tones: { o: OscillatorNode; g: GainNode; base: number }[]; beats: GainNode; rush: GainNode; rushTone: BiquadFilterNode; roar: GainNode; roarTone: BiquadFilterNode; pan: StereoPannerNode }

export function createWhaleSound(): WhaleSound {
  let bed: Bed | null = null, t0 = 0, quiet = 0, owed = 0;
  /** One handful of sand against the glass: so short that one hears a tick, and many of them rattle. */
  function tick({ ctx, out, hiss }: Way, much: number): void { const t = ctx.currentTime + some(0, 0.05), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), long = some(0.012, 0.045); s.buffer = hiss; s.playbackRate.value = some(1.8, 3.2); f.type = "bandpass"; f.frequency.value = some(1900, 6800); f.Q.value = some(1.5, 5); p.pan.value = some(-0.8, 0.8); g.gain.setValueAtTime(some(3, 11) * much, t); g.gain.exponentialRampToValueAtTime(0.0005, t + long); s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random() * 4); s.stop(t + long + 0.01); }
  function lay({ ctx, out, hiss }: Way): Bed {
    const pan = ctx.createStereoPanner(), hum = ctx.createGain(), beats = ctx.createGain(); pan.connect(out); hum.gain.value = 0; beats.gain.value = 1; hum.connect(beats).connect(pan);
    // The hum: tones that lie so close together that they beat against each other, slowly, like something huge that breathes; and their octaves, for loudspeakers that know nothing of the deep ones.
    const tones = ([[46.2, 1], [47.1, 0.9], [69.6, 0.55], [92.6, 0.42], [93.9, 0.34], [139.4, 0.16], [185.5, 0.07]] as const).map(([base, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = base < 80 ? "sine" : "triangle"; o.frequency.value = base; g.gain.value = v; o.connect(g).connect(hum); o.start(); return { o, g, base }; });
    const layer = (type: BiquadFilterType, freq: number, q: number, rate: number): [GainNode, BiquadFilterNode] => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; s.playbackRate.value = rate; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(pan); s.start(0, Math.random() * 4); return [g, f]; };
    const [rush, rushTone] = layer("bandpass", 480, 0.4, 1.5), [roar, roarTone] = layer("lowpass", 150, 0.7, 0.5); return { ctx, hum, tones, beats, rush, rushTone, roar, roarTone, pan };
  }
  /** A burst of noise that goes through three tones. */
  function puff({ ctx, hiss, hall }: Way, to: AudioNode, vol: number, from: number, over: number, end: number, long: number, q: number, late = 0, rises = 0.12, rate = 0.8): void {
    const t = ctx.currentTime + late, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; s.playbackRate.value = rate * some(0.92, 1.08); f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(over, t + long * 0.25); f.frequency.exponentialRampToValueAtTime(end, t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + long * rises); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(f).connect(g); g.connect(to); if (hall) g.connect(hall); s.start(t, Math.random() * 4); s.stop(t + long + 0.05);
  }
  function thump({ ctx }: Way, to: AudioNode, vol: number, from: number, end: number, long: number, late = 0): void {
    // (The octave above goes along: a telephone moves no air at forty.)
    for (const [m, v] of [[1, 1], [2, 0.5], [3, 0.22]] as const) { const t = ctx.currentTime + late, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(from * m, t); o.frequency.exponentialRampToValueAtTime(end * m, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + long / Math.sqrt(m)); o.connect(g).connect(to); o.start(t); o.stop(t + long + 0.05); }
  }
  /** Its voice: rough tones through a throat as long as a street, that slide from one to the next. `line`: when, how high (Hz). */
  function voice({ ctx }: Way, to: AudioNode, vol: number, line: readonly (readonly [number, number])[], rough: number, open: number, late = 0): void {
    const t = ctx.currentTime + late, end = line[line.length - 1][0], throat = ctx.createBiquadFilter(), chest = ctx.createBiquadFilter(), g = ctx.createGain(); throat.type = "bandpass"; throat.Q.value = 1.1; throat.frequency.setValueAtTime(open * 0.55, t); throat.frequency.linearRampToValueAtTime(open, t + end * 0.4); throat.frequency.linearRampToValueAtTime(open * 0.45, t + end); chest.type = "lowpass"; chest.frequency.value = 240; chest.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.5, end * 0.18)); g.gain.setValueAtTime(vol * 0.9, t + end * 0.62); g.gain.exponentialRampToValueAtTime(0.0001, t + end); throat.connect(g); chest.connect(g); g.connect(to);
    const shake = ctx.createOscillator(), depth = ctx.createGain(); shake.type = "triangle"; shake.frequency.value = some(9, 13); depth.gain.value = rough; shake.connect(depth); shake.start(t); shake.stop(t + end + 0.05);
    for (const [m, v, kind] of [[1, 1, "sawtooth"], [1.006, 0.8, "sawtooth"], [0.5, 0.9, "sine"], [2.01, 0.3, "sawtooth"], [3.02, 0.12, "triangle"]] as const) { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = kind; a.gain.value = v * 0.4; line.forEach(([at, hz], k) => k ? o.frequency.exponentialRampToValueAtTime(hz * m, t + at) : o.frequency.setValueAtTime(hz * m, t)); depth.connect(o.frequency); o.connect(a); a.connect(throat); a.connect(chest); o.start(t); o.stop(t + end + 0.05); }
  }
  return {
    step(w, d, dt) {
      if (!d) { if (bed) { quiet += dt; for (const g of [bed.hum, bed.rush, bed.roar]) g.gain.setTargetAtTime(0, w.ctx.currentTime, 0.4); if (quiet > 4) { for (const { o } of bed.tones) o.stop(); bed.pan.disconnect(); bed = null; } } return; }
      quiet = 0; if (d.pelts > 0.04) { owed = Math.min(6, owed + dt * 75 * d.pelts); while (owed >= 1) { owed--; tick(w, d.pelts); } }
      if (bed && bed.ctx !== w.ctx) bed = null; bed ??= lay(w); t0 += dt; const t = w.ctx.currentTime, to = (p: AudioParam, v: number, time = 0.25): void => { p.setTargetAtTime(v, t, time); }, near = 1 / (1 + (d.far / 260) ** 1.5), felt = 1 / (1 + (d.far / 700) ** 2);
      // It holds its breath, right before it breaks out: for a fifth of a second nothing is heard of it at all.
      if (d.roars < 0) { for (const g of [bed.hum, bed.rush, bed.roar]) g.gain.setTargetAtTime(0, t, 0.025); return; }
      // The hum carries far through the sand, the rush of the wave only as far as one sees it. (All that is soft: what it does has to stand out from it. Measured on dev/whale.html, `hear`.)
      to(bed.hum.gain, (0.012 * felt * d.wave + 0.052 * near * (0.25 * d.wave + 0.75 * d.restless) + 0.055 * near * d.roars) * (1 - d.asleep) + 0.018 * near * d.asleep, d.roars > 0.5 ? 0.12 : 0.5); to(bed.beats.gain, 0.72 + 0.28 * Math.sin(t0 * (1.1 + 1.6 * d.restless)), 0.12);
      for (const { o, base } of bed.tones) to(o.frequency, base * (0.94 + 0.10 * d.restless + 0.05 * d.roars) * (1 + 0.006 * Math.sin(t0 * 0.7 + base)), 0.6);
      to(bed.rush.gain, 0.20 * near * d.wave + 0.34 * near * d.roars, 0.3); to(bed.rushTone.frequency, 520 + 1100 * near, 0.4); to(bed.roar.gain, (0.12 * d.wave * near + 0.42 * d.roars * near), 0.16); to(bed.roarTone.frequency, 90 + 130 * d.roars + 40 * near, 0.2); to(bed.pan.pan, clamp(d.side, -1, 1) * 0.6 * (1 - 0.6 * near), 0.25);
    },
    cry(w, what, far, side) {
      const { ctx, out } = w, near = 1 / (1 + (far / 230) ** 1.4), late = Math.min(4, far / 340), pan = ctx.createStereoPanner(), dull = ctx.createBiquadFilter(); pan.pan.value = clamp(side, -1, 1) * 0.6; dull.type = "lowpass"; dull.frequency.value = 500 + 9000 * near; dull.connect(pan).connect(out);
      if (what === "hears") { voice(w, dull, 0.30 * (0.35 + near), [[0, 62], [0.9, 78], [2.2, 71], [3.8, 48]], 2, 210, late); }
      else if (what === "leads") { for (const [k, m] of [1, 0.4].entries()) voice(w, dull, 0.24 * (0.4 + near) * m, [[0, 92], [1.6, 138], [3.2, 124], [5.0, 82]], 1.5, 330, late + k * 0.9); }
      else if (what === "home") { voice(w, dull, 0.32 * (0.4 + near), [[0, 110], [2.2, 98], [4.6, 146], [7.0, 73]], 1.2, 360, late); puff(w, dull, 1.0 * near, 300, 1500, 260, 2.6, 0.5, late + 0.4); }
      else if (what === "below") { voice(w, dull, 0.22 * (0.3 + near), [[0, 44], [1.4, 52], [3.0, 40]], 3, 150, late); }
      else if (what === "swells") {
        // The breath it takes: everything goes up, the hiss of a million tons of sand that begin to move.
        puff(w, dull, 1.1 * near, 110, 420, 1700, 1.55, 0.5, 0, 0.9); puff(w, dull, 1.6 * near, 900, 2400, 5600, 1.6, 0.6, 0, 0.93, 1.8); voice(w, dull, 0.24 * near, [[0, 36], [0.8, 47], [1.42, 74]], 6, 230, 0);
      } else if (what === "breaks") {
        // First the crack, and the blow; then the sand, bright as it flies up, and darker as it comes down again.
        puff(w, dull, 14 * near, 5200, 3000, 900, 0.5, 0.3, late, 0.02, 2.6); thump(w, dull, 1.5 * near + 0.15, 74, 27, 1.5, late); thump(w, dull, 1.0 * near, 120, 34, 0.7, late + 0.10); puff(w, dull, 2.4 * near + 0.1, 220, 1900, 150, 2.8, 0.35, late, 0.05, 1.4); puff(w, dull, 5.5 * near, 2600, 5200, 1500, 3.6, 0.45, late + 0.04, 0.10, 2.2); puff(w, dull, 1.6 * near, 90, 240, 60, 4.2, 0.6, late, 0.1, 0.5);
        // And its cry, from a throat in which a house would stand.
        voice(w, dull, 0.42 * near + 0.05, [[0, 58], [0.5, 96], [1.5, 118], [2.7, 88], [4.3, 41]], 14, 560, late + 0.32); voice(w, dull, 0.34 * near, [[0, 118], [0.7, 205], [1.8, 172], [3.2, 92]], 20, 1150, late + 0.4);
      } else if (what === "strikes") {
        thump(w, dull, 1.9 * near + 0.2, 62, 22, 2.4, late); thump(w, dull, 1.2 * near, 96, 30, 1.1, late + 0.16); thump(w, dull, 0.8 * near, 80, 28, 1.3, late + 0.5); puff(w, dull, 3.0 * near + 0.15, 160, 1300, 90, 4.4, 0.3, late, 0.04, 0.7); puff(w, dull, 9 * near, 3600, 2400, 700, 0.6, 0.3, late, 0.02, 2.4); puff(w, dull, 4.5 * near, 1900, 3800, 900, 5.5, 0.45, late + 0.06, 0.06, 2.0);
        // Then it rains sand, for a long time.
        puff(w, dull, 1.4 * near, 3800, 5200, 2600, 13, 0.4, late + 1.2, 0.12, 2.0); puff(w, dull, 0.8 * near, 210, 170, 70, 9, 0.5, late + 1.0, 0.1, 0.5);
      } else if (what === "gone") { puff(w, dull, 1.1 * near, 520, 760, 120, 5.0, 0.4, late, 0.2, 0.7); thump(w, dull, 0.6 * near, 58, 26, 1.8, late + 0.3); }
      else if (what === "forgets") voice(w, dull, 0.16 * (0.4 + near), [[0, 70], [1.8, 52], [3.4, 44]], 1, 170, late);
      else if (what === "wakes") { voice(w, dull, 0.24 * near + 0.03, [[0, 34], [1.6, 46], [3.6, 58], [5.4, 38]], 5, 240, 0.2); puff(w, dull, 0.7 * near, 1500, 2600, 800, 3.2, 0.5, 0.3, 0.3); puff(w, dull, 0.9 * near, 200, 420, 120, 2.8, 0.5, 6.4, 0.3, 0.6); }
      else if (what === "dives") { puff(w, dull, 1.5 * near, 240, 900, 120, 5.5, 0.35, 0, 0.18, 0.7); thump(w, dull, 0.9 * near, 54, 24, 2.2, 0.4); voice(w, dull, 0.35 * near, [[0, 52], [2.0, 44], [4.4, 30]], 3, 160, 0.3); }
      else if (what === "shuts") { thump(w, dull, 1.7, 88, 26, 0.9); puff(w, dull, 1.6, 700, 420, 90, 1.3, 0.5, 0, 0.05, 0.6); puff(w, dull, 0.5, 2600, 1800, 600, 0.5, 0.8, 0.02, 0.1); }
      else if (what === "blows") { puff(w, dull, 1.1 * near + 0.02, 420, 1250, 300, 2.7, 0.55, late, 0.10, 0.9); puff(w, dull, 0.5 * near, 2100, 3000, 1100, 2.2, 0.6, late, 0.08, 1.1); voice(w, dull, 0.10 * near, [[0, 58], [1.2, 50], [2.2, 40]], 2, 260, late); puff(w, dull, 0.35 * near, 240, 520, 700, 1.5, 0.7, late + 3.3, 0.7); }
      else if (what === "peeks") { puff(w, dull, 0.9 * near, 300, 900, 220, 3.4, 0.4, late, 0.25, 0.8); puff(w, dull, 0.6 * near, 500, 1500, 380, 2.0, 0.6, late + 0.9, 0.1); }
    },
  };
}
