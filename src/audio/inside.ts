// What one hears inside a haven: a fire, water far down in a well, the wheel that raises it, a draught behind a wall, a pot, somebody asleep; what hands do; one's own steps on stone; and people who speak their
// language. All of it comes from where it is, and comes back from the walls: long in the great hall, hardly at all between hanging cloths. What does not have to be recorded is made live, so it never repeats itself.
import type { Foot } from "./foot";
import type { InsideName, Samples, SoundName } from "./samples";
import { SMALL, TONGUE, type Mood, type Piece } from "./tongue";

export type { Mood } from "./tongue";
export type SourceKind = "fire" | "well" | "wheel" | "draught" | "bubbling" | "sleeper" | "drip" | "falls" | "sea" | "lens" | "loom" | "wind" | "winch" | "melt" | "sand";
/** `far`: metres to it, `side`: -1 left to 1 right, `much`: 0 to 1, how high the fire burns, how fast the wheel turns, how hard it boils. */
export interface Source { kind: SourceKind; far: number; side: number; much: number }
/** `size`: 0 a small room full of cloth, 1 the great hall of stone. */
export interface Room { size: number; sources: readonly Source[] }
/** `stone`: one is set down on the board; `lift`: some are taken out of a hollow; `catch`: a handful is won; `cloth`: pushed aside; `pour`: water from a jug; `sit`, `rise`: somebody does; `tile`: glazed clay is touched; `wood`: a knock; `dust`: it trickles from the ceiling; `breath`: a great bellows sighs, and the fire roars; `clank`: a chain runs, and a slab of iron comes to rest; `anvil`: a blow on it; `bell`: large, old and a little cracked; and at the last sea `oar`: a blade goes in, `drop`: one falls from high up, `step`: into shallow water, `shove`: a boat leaves the sand, `deep`: something very large, far below; and in the belly of the whale `heart`: it beats; `creak`: ribs, or a rope under its load; `song`: another of its kind, far off, through all the sand; `blow`: it breathes; `crunch`: salt breaks; `snap`: a spar comes loose. */
export type Once = "stone" | "lift" | "catch" | "cloth" | "pour" | "sit" | "rise" | "tile" | "wood" | "dust" | "breath" | "clank" | "anvil" | "oar" | "drop" | "step" | "shove" | "deep" | "bell" | "heart" | "creak" | "song" | "blow" | "crunch" | "snap";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** How much of a sound arrives straight from where it is made; `near`: up to where it is hardly lower. */
export const straight = (far: number, near: number): number => 1 / (1 + (Math.max(0, far) / near) ** 1.35);
/** How much of it arrives by way of the walls: nearly the same everywhere in a hall, and next to nothing among cloths. */
export const echoed = (far: number, size: number): number => (0.06 + 0.42 * clamp(size, 0, 1)) / (1 + (Math.max(0, far) / 26) ** 1.5);

// --- Who speaks when ---------------------------------------------------------------------------
const VOICES = TONGUE.length;
/** How loud people are in each mood. (The files are even: a whisper is as loud in there as a call is, but for a few decibels.) */
const LOUD: Record<Mood, number> = { greets: 1.25, mutters: 0.85, calls: 1.6, laughs: 1.0, hums: 0.66, hushes: 1.3, thinks: 0.85, agrees: 0.95 };
/** One laughs, hums and nods along while somebody else is speaking. */
const ALONG: ReadonlySet<Mood> = new Set<Mood>(["laughs", "hums", "agrees"]);
/** Somebody may begin while the other says the last bit (s); and else one waits for a breath. */
const CUTS_IN = 0.25, BREATH = 0.12;
/** Which of six voices somebody has, and how much higher or lower than it theirs is: so there can be more people than voices. */
export function voiceOf(voice: number): { file: number; high: number } { const v = Math.abs(Math.round(voice)); return { file: v % VOICES, high: [1, 0.955, 1.045][Math.floor(v / VOICES) % 3] }; }

/** Decides whether somebody may speak now, and which piece it is. No sound in here, so that it can be tried out. */
export function createTalk(dice: () => number = Math.random) {
  const last = new Map<string, number>();
  let talking: { file: number; mood: Mood; loud: number; until: number }[] = [];
  return {
    /** How many are speaking just now. */
    many(now: number): number { return talking.filter((x) => x.until > now).length; },
    /** `now`: the time (s), `loud`: how loud it would arrive, `rate`: how much faster than recorded. Null: not now. */
    says(voice: number, mood: Mood, loud: number, now: number, rate = 1): Piece | null {
      const { file } = voiceOf(voice); talking = talking.filter((x) => x.until + BREATH > now);
      // Nobody has two mouths, and never do more than two speak at once.
      if (talking.length > 1 || talking.some((x) => x.file === file)) return null;
      const other = talking[0];
      if (other && !ALONG.has(mood) && !ALONG.has(other.mood) && other.until - now > CUTS_IN && other.loud * 3 > loud) return null;
      const all = TONGUE[file][mood], key = file + mood, before = last.get(key);
      const which = before === undefined ? Math.floor(dice() * all.length) : (before + 1 + Math.floor(dice() * (all.length - 1))) % all.length, piece = all[Math.min(which, all.length - 1)];
      last.set(key, which); talking.push({ file, mood, loud, until: now + piece[1] / rate });
      return piece;
    },
  };
}

// --- How it sounds -----------------------------------------------------------------------------
/** What it takes to make a sound: `out` is where everything goes, `hiss` soft noise to cut from. */
export interface Means { ctx: BaseAudioContext; out: AudioNode; hiss: AudioBuffer; samples: Samples }
/** From where something is heard: it goes in at `to`, gets duller and lower with distance, and out to the ear and to the walls. */
interface Spot { to: BiquadFilterNode; pan: StereoPannerNode; dry: GainNode; wet: GainNode }
interface Lane extends Spot { much: number; heard: number; wait: number; parts: { gain: GainNode; tone?: BiquadFilterNode; source: AudioBufferSourceNode }[]; real: boolean }
interface House { all: GainNode; send: GainNode; stone: GainNode; cloth: GainNode; lanes: Map<SourceKind | "storm", Lane>; mine: Spot; size: number; gone: number }

/** The answer of a room: `long` until it is still (s), `dull` how quickly the high tones die, and when the nearest walls answer (s). */
function answer(ctx: BaseAudioContext, long: number, dull: number, walls: readonly number[]): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * long), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const d = b.getChannelData(side); let soft = 0;
    for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; soft += (Math.random() * 2 - 1 - soft) * (0.05 + 0.6 * Math.exp(-dull * t)); d[i] = soft * Math.exp(-6.2 * t / long) * Math.min(1, t / 0.03); }
    walls.forEach((at, k) => { const i = Math.floor((at + 0.0017 * side * (k % 2 ? 1 : -1)) * ctx.sampleRate); if (i < n) d[i] += (k % 2 ? -0.7 : 0.7) / (1 + 0.6 * k); });
  }
  return b;
}
/** Up to where each is hardly lower than close by (m), and how loud it is there. */
const LANES: Record<SourceKind | "storm", readonly [near: number, loud: number]> = { fire: [2.4, 0.95], well: [2.6, 0.8], wheel: [3.4, 1.05], draught: [2.2, 0.8], bubbling: [1.4, 1.3], sleeper: [1.1, 1.3], drip: [1.8, 0.9], falls: [3.0, 1.0], sea: [3.2, 1.0], lens: [3.0, 0.9], loom: [2.4, 0.9], wind: [3.4, 0.8], winch: [3.0, 1.0], melt: [2.8, 1.0], sand: [2.2, 2.2], storm: [1e9, 1] };

export interface Inside {
  /** Once a picture. `room` null: one is outside. `storm`: how much of one passes over the roof, 0 to 1. `on`: whether anybody hears it. */
  step(m: Means, room: Room | null, storm: number, dt: number, on: boolean): void;
  /** One's own foot comes down. */
  tread(m: Means, f: Foot, side: number): void;
  /** How many seconds it lasts, 0 if it is not heard. */
  says(m: Means, voice: number, mood: Mood, far: number, side: number): number;
  once(m: Means, what: Once, far: number, side: number, hard?: number): void;
}

export function createInside(): Inside {
  let house: House | null = null, time = 0;
  const talk = createTalk(), lastOf = new Map<string, number>(), some = (a: number, b: number): number => a + Math.random() * (b - a);
  const to = (m: Means, p: AudioParam, v: number, time = 0.12): void => { p.setTargetAtTime(v, m.ctx.currentTime, time); };

  /** A burst of noise that passes through three tones. */
  function air(m: Means, at: AudioNode, vol: number, from: number, over: number, end: number, len: number, q: number, late = 0, rises = 0.25): void {
    const t = m.ctx.currentTime + 0.01 + late, s = m.ctx.createBufferSource(), f = m.ctx.createBiquadFilter(), g = m.ctx.createGain();
    s.buffer = m.hiss; s.playbackRate.value = some(0.9, 1.15); f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(over, t + len * 0.4); f.frequency.exponentialRampToValueAtTime(end, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + len * rises); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(at); s.start(t, some(0, 4), len + 0.05);
  }
  /** A tone that dies away, sliding from one height to another. */
  function ping(m: Means, at: AudioNode, vol: number, from: number, end: number, len: number, late = 0, type: OscillatorType = "sine"): void {
    const t = m.ctx.currentTime + 0.01 + late, o = m.ctx.createOscillator(), g = m.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(end, t + len * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(at); o.start(t); o.stop(t + len + 0.02);
  }
  /** A tone that comes softly, bends on its way as told (tones at even distances, Hz), and goes: a voice from far off. */
  function calls(m: Means, at: AudioNode, vol: number, tones: readonly number[], len: number, late = 0, type: OscillatorType = "sine"): void {
    const t = m.ctx.currentTime + 0.01 + late, o = m.ctx.createOscillator(), g = m.ctx.createGain(), step = len / (tones.length - 1); o.type = type; o.frequency.setValueAtTime(tones[0], t); for (let k = 1; k < tones.length; k++) o.frequency.linearRampToValueAtTime(tones[k], t + k * step);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.3); g.gain.setValueAtTime(vol, t + len * 0.55); g.gain.linearRampToValueAtTime(0.0001, t + len); o.connect(g).connect(at); o.start(t); o.stop(t + len + 0.03);
  }
  /** Something hard is struck: a few tones that do not belong together. */
  function struck(m: Means, at: AudioNode, vol: number, base: number, tones: readonly (readonly [number, number])[], len: number, late = 0): void { for (const [k, v] of tones) ping(m, at, vol * v, base * k * some(0.99, 1.01), base * k * 0.995, len / Math.sqrt(k), late, k > 2 ? "sine" : "triangle"); }
  /** A piece out of a file. (Some browsers put a silence of up to 0.07 s before what they unpack: it is let run a little longer, into the silence that follows.) */
  function piece(m: Means, name: SoundName | InsideName, from: number, long: number, at: AudioNode, vol: number, rate: number, late = 0): boolean {
    const b = m.samples.raw(name); if (!b) return false;
    const s = m.ctx.createBufferSource(), g = m.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(at);
    s.onended = () => g.disconnect(); s.start(m.ctx.currentTime + 0.005 + late, Math.max(0, from - 0.02), long + 0.1); return true;
  }
  /** One of several, never the same twice in a row. */
  function oneOf<T>(name: string, all: readonly T[]): T { const b = lastOf.get(name), k = b === undefined ? Math.floor(Math.random() * all.length) : (b + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length; lastOf.set(name, k); return all[k]; }

  function spot(m: Means, h: House): Spot {
    const { ctx } = m, tone = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(), dry = ctx.createGain(), wet = ctx.createGain();
    tone.type = "lowpass"; tone.Q.value = 0.3; dry.gain.value = wet.gain.value = 0; tone.connect(pan); pan.connect(dry).connect(h.all); pan.connect(wet).connect(h.send);
    return { to: tone, pan, dry, wet };
  }
  const dull = (far: number): number => 1500 + 14500 / (1 + (Math.max(0, far) / 5) ** 1.3);
  /** For something that happens once, there. */
  function there(m: Means, h: House, far: number, side: number, near: number, loud: number): Spot {
    const s = spot(m, h); s.to.frequency.value = dull(far); s.pan.pan.value = clamp(side, -1, 1) * 0.85 * clamp(far / 0.8, 0, 1); s.dry.gain.value = loud * straight(far, near); s.wet.gain.value = loud * echoed(far, h.size); return s;
  }

  function build(m: Means): House {
    const { ctx } = m, all = ctx.createGain(), send = ctx.createGain(), stone = ctx.createGain(), cloth = ctx.createGain(); all.gain.value = 0; all.connect(m.out);
    // (The walls answer from everywhere, whichever side a sound comes from.)
    send.channelCount = 1; send.channelCountMode = "explicit";
    for (const [g, long, d, walls] of [[stone, 2.7, 3.2, [0.019, 0.027, 0.034, 0.047, 0.061]], [cloth, 0.42, 14, [0.007, 0.011, 0.016]]] as const) { const c = ctx.createConvolver(); c.buffer = answer(ctx, long, d, walls); g.gain.value = 0; send.connect(g).connect(c).connect(all); }
    const h = { all, send, stone, cloth, lanes: new Map(), size: -1, gone: 0 } as unknown as House; h.mine = spot(m, h); h.mine.to.frequency.value = 15000; h.mine.dry.gain.value = 1; return h;
  }
  /** Noise that runs all the time, for one lane. */
  function layer(m: Means, at: AudioNode, type: BiquadFilterType, freq: number, q: number, rate: number, buffer = m.hiss): Lane["parts"][number] {
    const s = m.ctx.createBufferSource(), tone = m.ctx.createBiquadFilter(), gain = m.ctx.createGain(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; tone.type = type; tone.frequency.value = freq; tone.Q.value = q; gain.gain.value = 0;
    s.connect(tone).connect(gain).connect(at); s.start(0, Math.random() * Math.max(0, buffer.duration - 1)); return { gain, tone, source: s };
  }
  function lane(m: Means, h: House, kind: SourceKind | "storm"): Lane {
    const old = h.lanes.get(kind); if (old) return old;
    const s = spot(m, h), l: Lane = { ...s, much: 0, heard: 0, wait: some(0.2, 1.2), parts: [], real: false }, add = (...a: [BiquadFilterType, number, number, number]): void => { l.parts.push(layer(m, s.to, ...a)); };
    if (kind === "fire") { add("lowpass", 190, 0.6, 0.5); add("bandpass", 1300, 0.5, 1.2); }
    else if (kind === "well") { add("bandpass", 235, 6, 0.6); add("bandpass", 540, 9, 0.8); add("bandpass", 1050, 0.9, 0.7); }
    else if (kind === "wheel") add("bandpass", 620, 0.8, 0.8);
    else if (kind === "draught") { add("bandpass", 510, 11, 0.9); add("bandpass", 770, 15, 1.1); add("lowpass", 300, 0.5, 0.7); }
    else if (kind === "bubbling") add("bandpass", 430, 1.1, 0.8);
    else if (kind === "sea") { add("lowpass", 260, 0.5, 0.45); add("bandpass", 620, 0.5, 0.7); add("bandpass", 2400, 0.5, 0.9); }
    else if (kind === "wind") { add("lowpass", 240, 0.5, 0.5); add("bandpass", 430, 1.6, 0.7); add("bandpass", 880, 2.4, 0.9); }
    else if (kind === "melt") { add("lowpass", 95, 0.6, 0.6); add("bandpass", 310, 0.7, 0.7); add("highpass", 2600, 0.4, 1); }
    else if (kind === "winch") { add("bandpass", 330, 2.2, 0.5); add("bandpass", 1250, 0.7, 0.8); }
    else if (kind === "sand") { add("highpass", 4200, 0.4, 1); add("bandpass", 1700, 0.6, 0.8); }
    else if (kind === "loom") add("lowpass", 200, 0.5, 0.4);
    else if (kind === "lens") { add("bandpass", 210, 1.4, 0.5); add("bandpass", 3100, 22, 0.8); add("bandpass", 4650, 30, 0.8); }
    else if (kind === "drip") add("bandpass", 900, 0.8, 0.6);
    else if (kind === "falls") { add("bandpass", 480, 0.45, 0.8); add("bandpass", 1500, 0.5, 1.0); add("highpass", 3800, 0.4, 1.1); }
    else if (kind === "storm") { add("lowpass", 130, 0.9, 0.42); add("lowpass", 420, 0.6, 0.55); }
    h.lanes.set(kind, l); return l;
  }
  /** The recorded loop of a lane, as soon as it is there. */
  function real(m: Means, l: Lane, name: InsideName | "wall", top: number): Lane["parts"][number] | null {
    if (!l.real) { const b = m.samples.raw(name); if (!b) return null; l.parts.unshift(layer(m, l.to, "lowpass", top, 0.3, 1, b)); l.real = true; }
    return l.parts[0];
  }

  /** What goes on in a lane: `v` how much, 0 to 1. The volumes in here are those right beside it. */
  function goesOn(m: Means, kind: SourceKind | "storm", l: Lane, v: number, dt: number): void {
    const t = time, vol = (k: number, x: number, slow = 0.15): void => { const p = l.parts[k + (l.real ? 1 : 0)]; if (p) to(m, p.gain.gain, x, slow); }, tone = (k: number, f: number): void => { const p = l.parts[k + (l.real ? 1 : 0)]; if (p?.tone) to(m, p.tone.frequency, f, 0.4); };
    l.wait -= dt; const now = l.wait < 0 && dt > 0 && v > 0.01;
    if (kind === "fire") {
      // The recording gives the bed; what springs out of it is made here, or one would soon know it by heart.
      const r = real(m, l, "in-fire", 11000), licks = 0.75 + 0.25 * Math.sin(t * 2.3 + 1.7 * Math.sin(t * 0.9)) * Math.sin(t * 0.61); if (r) to(m, r.gain.gain, 1.8 * v ** 0.7 * licks, 0.1);
      vol(0, 0.12 * v * licks, 0.1); vol(1, (r ? 0.012 : 0.05) * v * (1.6 - licks), 0.1);
      if (now) {
        const big = Math.random() ** 3; l.wait = (r ? 0.32 : 0.09) * some(0.2, 2) / (0.3 + 0.7 * v);
        air(m, l.to, (0.10 + 0.75 * big) * (0.5 + 0.5 * v), some(1700, 4200), some(2300, 5200), some(900, 1900), 0.012 + 0.03 * big, 1.6, 0, 0.08);
        if (big > 0.4) { ping(m, l.to, 0.16 * big, some(320, 520), 150, 0.05); for (let k = 0; k < 3; k++) air(m, l.to, 0.10 * big, some(2500, 5000), 4000, 2200, 0.012, 2, 0.03 + 0.05 * k * Math.random()); }
      }
    } else if (kind === "well") {
      // The shaft hums with the air above it; far down water laps, and now and then a drop falls, and its sound comes up the shaft three times.
      const breath = 0.5 + 0.5 * Math.sin(t * 0.43 + 1.3 * Math.sin(t * 0.17)); vol(0, 0.62 * v * (0.5 + 0.5 * breath), 0.5); vol(1, 0.55 * v * (1 - 0.6 * breath), 0.5); vol(2, 0.11 * v * (0.6 + 0.4 * Math.sin(t * 1.7) * Math.sin(t * 0.6)), 0.3);
      if (now) { l.wait = some(1.4, 6.5); const f = some(780, 1350), loud = some(0.16, 0.36) * v; for (const [late, much, low] of [[0, 1, 1], [0.13, 0.42, 0.98], [0.29, 0.2, 0.96]] as const) { ping(m, l.to, loud * much, f * low, f * low * 1.42, 0.11, late); ping(m, l.to, loud * much * 0.35, f * low * 2.3, f * low * 2.9, 0.05, late + 0.02); } if (Math.random() < 0.3) l.wait = some(0.25, 0.6); }
    } else if (kind === "wheel") {
      const r = real(m, l, "in-wheel", 6500); if (r) { to(m, r.gain.gain, 1.15 * Math.min(1, 1.6 * v), 0.35); to(m, r.source.playbackRate, 0.72 + 0.36 * v, 0.5); }
      vol(0, (r ? 0.02 : 0.10) * v, 0.4);
      if (now) { l.wait = r ? some(2.2, 4) / (0.4 + 0.6 * v) : some(0.7, 0.95) / (0.4 + 0.6 * v); struck(m, l.to, r ? 0.05 : 0.2, some(120, 190), [[1, 1], [2.7, 0.5], [4.9, 0.2]], 0.16); if (!r) air(m, l.to, 0.10, 900, 2200, 700, 0.35, 0.7, 0.12); }
    } else if (kind === "draught") {
      const pulls = clamp(0.5 + 0.5 * Math.sin(t * 0.71 + 2 * Math.sin(t * 0.23)) + 0.2 * Math.sin(t * 2.9), 0, 1); vol(0, 1.1 * v * pulls ** 1.5, 0.3); vol(1, 0.85 * v * pulls ** 3, 0.3); vol(2, 0.05 * v * (0.4 + 0.6 * pulls), 0.4); tone(0, 460 + 130 * pulls); tone(1, 700 + 210 * pulls);
      // (It moves the cloth that hangs before it.)
      if (now) { l.wait = some(2.5, 7); if (pulls > 0.35) air(m, l.to, 0.14 * v, 500, 900, 380, some(0.25, 0.5), 0.8); }
    } else if (kind === "bubbling") {
      vol(0, 0.20 * v, 0.3); if (now) { l.wait = some(0.03, 0.26) / (0.25 + 0.75 * v); const f = some(210, 560); ping(m, l.to, some(0.10, 0.42) * (0.4 + 0.6 * v), f, f * some(1.4, 1.9), some(0.04, 0.08)); }
    } else if (kind === "sea") {
      // It comes and goes in long breaths between the piles, no two alike; under the boards it gurgles and slaps.
      const breath = 0.5 + 0.5 * Math.sin(t * 0.86 + 1.4 * Math.sin(t * 0.23)), runs = clamp(0.5 + 0.5 * Math.sin(t * 0.86 - 0.9 + 1.4 * Math.sin(t * 0.23)), 0, 1); vol(0, 0.75 * v * (0.45 + 0.55 * breath), 0.5); vol(1, 0.34 * v * breath ** 2, 0.4); vol(2, 0.11 * v * runs ** 3, 0.4);
      if (now) { l.wait = some(0.5, 3.8); const f = some(170, 380); if (Math.random() < 0.6) for (let k = 0; k < 1 + Math.random() * 4; k++) ping(m, l.to, some(0.10, 0.30) * v, f * some(0.8, 1.3), f * some(1.2, 2.0), some(0.05, 0.09), k * some(0.07, 0.15)); else air(m, l.to, 0.30 * v, some(420, 900), 700, 260, some(0.12, 0.25), 0.8); }
    } else if (kind === "wind") {
      // The whole canyon breathes at the arches: wide and low, and now and then it finds an edge to sing on.
      const g = clamp(0.5 + 0.5 * Math.sin(t * 0.47 + 1.8 * Math.sin(t * 0.13)) + 0.15 * Math.sin(t * 1.7), 0, 1); vol(0, 0.80 * v * (0.4 + 0.6 * g), 0.6); vol(1, 0.30 * v * g ** 2, 0.5); vol(2, 0.16 * v * g ** 4, 0.5); tone(1, 380 + 170 * g); tone(2, 800 + 260 * g);
      if (now) { l.wait = some(3, 8); if (g > 0.5) air(m, l.to, 0.16 * v, 420, 760, 300, some(0.3, 0.6), 0.8); }
    } else if (kind === "melt") {
      // Iron that runs: heavy and slow below, a fine hiss over it, and now and then a drop that bursts.
      const g = 0.5 + 0.5 * Math.sin(t * 0.61 + 2.1 * Math.sin(t * 0.23)); vol(0, 0.62 * v * (0.75 + 0.25 * g), 0.5); vol(1, 0.15 * v * (0.6 + 0.4 * g), 0.4); vol(2, 0.022 * v * (0.6 + 0.4 * Math.sin(t * 3.1) ** 2), 0.2);
      if (now) { l.wait = some(0.12, 0.9); const h = Math.random() ** 3; air(m, l.to, (0.05 + 0.22 * h) * v, some(1900, 5200), some(1200, 2600), 900, some(0.015, 0.05), 1.4); if (h > 0.5) ping(m, l.to, 0.12 * v, some(110, 170), 70, 0.10); }
    } else if (kind === "sand") {
      // It runs somewhere all the time: thin as a thread, then it stops, and begins again.
      const g = clamp(0.55 + 0.45 * Math.sin(t * 0.37 + 2.2 * Math.sin(t * 0.11)), 0, 1); vol(0, 0.050 * v * g, 0.5); vol(1, 0.060 * v * g ** 2, 0.5); if (now) { l.wait = some(1.2, 5); air(m, l.to, 0.10 * v * g, some(2600, 3400), some(3400, 4600), 2200, some(0.5, 1.2), 0.6, 0, 0.3); }
    } else if (kind === "loom") {
      // The comb beats twice, the shuttle runs through, and after a while once more.
      vol(0, 0.03 * v, 0.4); if (now) { l.wait = some(1.7, 3.4); for (const late of [0, some(0.27, 0.34)]) { struck(m, l.to, 0.22 * v, some(118, 132), [[1, 1], [2.4, 0.5], [4.7, 0.22]], 0.11, late); air(m, l.to, 0.10 * v, 1500, 900, 500, 0.05, 0.9, late); } air(m, l.to, 0.12 * v, 700, 1900, 900, 0.32, 0.8, some(0.75, 0.95)); }
    } else if (kind === "winch") {
      // Ropes that creak under their load, and the pawl that falls into the next tooth.
      vol(0, 0.42 * v * (0.6 + 0.4 * Math.sin(t * 2.7)), 0.2); vol(1, 0.06 * v, 0.3); if (now) { l.wait = some(0.40, 0.46) / (0.3 + 0.7 * v); struck(m, l.to, 0.20 * v, some(420, 470), [[1, 1], [2.7, 0.55], [5.1, 0.3]], 0.05); if (Math.random() < 0.3) air(m, l.to, 0.22 * v, some(300, 420), some(420, 620), 340, some(0.18, 0.4), 6); }
    } else if (kind === "lens") {
      // Heavy brass that turns: a low hum, one tooth after the other, and a breath of ringing glass.
      vol(0, 0.55 * v, 0.4); vol(1, 0.55 * v * (0.5 + 0.5 * Math.sin(t * 1.3)), 0.5); vol(2, 0.40 * v * (0.5 + 0.5 * Math.sin(t * 0.9 + 2)), 0.5); if (now) { l.wait = some(0.34, 0.37) / (0.35 + 0.65 * v); struck(m, l.to, 0.10 * v, some(690, 720), [[1, 1], [2.31, 0.5], [3.9, 0.28]], 0.09); struck(m, l.to, 0.06 * v, 142, [[1, 1], [2.6, 0.4]], 0.14); }
    } else if (kind === "drip") {
      // Drops into still brine, each with a tone of its own; now and then two in a hurry.
      vol(0, 0.012 * v, 0.5); if (now) { l.wait = Math.random() < 0.22 ? some(0.12, 0.3) : some(0.7, 3.4); const f = some(640, 1500), loud = some(0.10, 0.34) * v; ping(m, l.to, loud, f, f * some(1.35, 1.6), 0.09); ping(m, l.to, loud * 0.4, f * 2.2, f * 2.8, 0.04, 0.018); }
    } else if (kind === "falls") {
      // Water that falls into water: a broad rush that is never quite even, and gulps in it.
      const swells = 0.86 + 0.14 * Math.sin(t * 1.9 + 1.3 * Math.sin(t * 0.7)); vol(0, 0.85 * v * swells, 0.2); vol(1, 0.42 * v ** 1.3 * (1.72 - swells), 0.2); vol(2, 0.12 * v ** 1.6 * swells, 0.2); if (now) { l.wait = some(0.05, 0.3); const f = some(260, 620); ping(m, l.to, some(0.04, 0.16) * v, f, f * some(1.2, 1.7), some(0.03, 0.07)); }
    } else if (kind === "sleeper") {
      if (now) { l.wait = some(4.1, 5.0); air(m, l.to, 0.85 * v, 820, 1250, 980, 1.5, 1.3, 0, 0.6); air(m, l.to, v, 760, 540, 330, some(1.8, 2.1), 1.0, 1.75, 0.18); if (Math.random() < 0.12) air(m, l.to, 0.5 * v, 420, 700, 300, 0.7, 0.7, 3.5); }
    } else {
      const r = real(m, l, "wall", 460), rolls = 0.78 + 0.22 * Math.sin(t * 0.83) * Math.sin(t * 0.31 + 1); if (r) to(m, r.gain.gain, 0.55 * v * rolls, 0.6); vol(0, 0.20 * v * rolls, 0.6); vol(1, 0.10 * v * (1.7 - rolls), 0.6); to(m, l.pan.pan, 0.45 * Math.sin(t * 0.21), 0.6);
    }
  }

  function leave(h: House): void { for (const l of h.lanes.values()) { for (const p of l.parts) try { p.source.stop(); } catch { /* it has ended */ } l.dry.disconnect(); l.wet.disconnect(); } h.lanes.clear(); h.all.disconnect(); }
  return {
    step(m, room, storm, dt, on) {
      time += dt;
      if (!room) { if (house && !house.gone) { house.gone = m.ctx.currentTime + 1.2; to(m, house.all.gain, 0, 0.09); } if (house && m.ctx.currentTime > house.gone) { leave(house); house = null; } return; }
      if (house?.gone) { leave(house); house = null; }
      const h = house ??= build(m), size = clamp(room.size, 0, 1), first = h.size < 0;
      if (Math.abs(size - h.size) > 0.004) { h.size = size; const slow = first ? 0.01 : 0.35; to(m, h.stone.gain, size ** 0.8, slow); to(m, h.cloth.gain, (1 - size) ** 0.8, slow); to(m, h.mine.wet.gain, 0.15 + 0.5 * size, slow); }
      if (first) to(m, h.all.gain, 1, 0.25);
      // Several of a kind are heard as one, from where most of it comes.
      for (const s of room.sources) lane(m, h, s.kind); if (storm > 0.01) lane(m, h, "storm");
      for (const [kind, l] of h.lanes) {
        const [near, loud] = LANES[kind]; let dry = 0, wet = 0, side = 0, much = 0, far = 1e9;
        if (kind === "storm") { dry = 0.8 * storm; wet = 0.35 * storm * size; much = storm; far = 0; }
        else { for (const s of room.sources) if (s.kind === kind && s.much > 0.005) { const d = straight(s.far, near), e = echoed(s.far, size); dry += d * d; wet += e * e; side += d * d * clamp(s.side, -1, 1) * clamp(s.far / 0.8, 0, 1); much = Math.max(much, clamp(s.much, 0, 1)); far = Math.min(far, s.far); } side /= dry || 1; dry = Math.sqrt(dry); wet = Math.sqrt(wet); }
        l.heard += (((much > 0 ? 1 : 0) - l.heard)) * Math.min(1, dt * 4);
        if (much > 0) { l.much = much; to(m, l.dry.gain, loud * dry); to(m, l.wet.gain, loud * wet); if (kind !== "storm") { to(m, l.pan.pan, side * 0.85, 0.08); to(m, l.to.frequency, dull(far)); } } else { to(m, l.dry.gain, 0, 0.3); to(m, l.wet.gain, 0, 0.3); }
        if (on && (much > 0 || l.heard > 0.02)) goesOn(m, kind, l, much > 0 ? much : 0, dt);
      }
    },
    tread(m, f, side) {
      const h = house; if (!h) return;
      // On stone the heel clicks and the sole grinds a little sand; between carpets there is only a soft thud.
      const at = h.mine.to, bare = 0.25 + 0.75 * h.size, loud = 1.0 + 0.15 * f.pace; h.mine.pan.pan.value = side * 0.1;
      ping(m, at, 0.15 * loud, some(150, 175), 82, 0.09); air(m, at, 0.24 * loud, some(300, 380), 240, 130, 0.11, 1.0, 0, 0.12);
      air(m, at, 0.20 * loud * bare, some(1500, 2300), 1500, 800, 0.022, 1.3, 0, 0.1); air(m, at, 0.055 * loud * bare, some(2600, 3800), 3000, 1700, 0.10, 0.7, 0.03, 0.4);
      // (The toes follow.)
      if (f.pace < 3.5) air(m, at, 0.085 * loud * bare, some(1100, 1600), 1000, 600, 0.03, 1.1, 0.12 - 0.02 * f.pace, 0.15);
    },
    says(m, voice, mood, far, side) {
      const h = house; if (!h || h.gone) return 0;
      const { file, high } = voiceOf(voice), name = `in-voice-${file + 1}` as InsideName, loud = LOUD[mood], arrives = loud * (straight(far, 2.6) + echoed(far, h.size)); if (arrives < 0.05 || !m.samples.raw(name)) return 0;
      const rate = high * some(0.985, 1.015), said = talk.says(voice, mood, arrives, m.ctx.currentTime, rate); if (!said) return 0;
      piece(m, name, said[0], said[1], there(m, h, far, side, 2.6, loud).to, 1, rate); return said[1] / rate;
    },
    once(m, what, far, side, hard = 0.5) {
      const h = house; if (!h || h.gone) return;
      const v = clamp(hard, 0, 1), at = there(m, h, far, side, 2.0, 1).to;
      const stone = (vol: number, late: number, rate = some(0.88, 1.14)): void => { const [from, long] = oneOf<readonly [number, number]>("stone", SMALL.stone); if (!piece(m, "in-small", from, long, at, vol, rate, late)) { struck(m, at, vol * 0.35, some(780, 1050), [[1, 1], [2.3, 0.4], [3.9, 0.2]], 0.05, late); ping(m, at, vol * 0.2, 230, 170, 0.05, late); } };
      if (what === "stone") stone(0.30 + 0.60 * v, 0);
      else if (what === "lift") { air(m, at, 0.05 + 0.05 * v, 1500, 2300, 1300, 0.12, 0.9); for (let k = 0; k < 2 + Math.round(2 * v); k++) stone(some(0.14, 0.24), 0.03 + 0.055 * k + 0.02 * Math.random(), some(1.1, 1.3)); }
      else if (what === "catch") { const n = 3 + Math.round(5 * v); for (let k = 0; k < n; k++) stone(0.44 * some(0.5, 1), 0.06 * k ** 0.9 + 0.025 * Math.random(), some(0.95, 1.25)); air(m, at, 0.07, 1300, 2100, 1100, 0.35, 0.8, 0.05); }
      else if (what === "cloth") { const [from, long] = oneOf<readonly [number, number]>("cloth", SMALL.cloth); if (!piece(m, "in-small", from, long, at, 0.45 + 0.6 * v, some(0.9, 1.08))) { air(m, at, 0.28 * (0.5 + v), 600, 1500, 480, 0.55, 0.6); air(m, at, 0.16 * (0.5 + v), 1900, 2600, 1200, 0.4, 0.6, 0.1); } }
      else if (what === "pour") { const [from, long] = SMALL.pour[0]; if (!piece(m, "in-small", from, long, at, 0.4 + 0.5 * v, some(0.95, 1.06))) for (let k = 0; k < 26; k++) ping(m, at, some(0.03, 0.08), some(420, 900) + 16 * k, some(900, 1500) + 16 * k, 0.05, 0.1 * k + 0.05 * Math.random()); }
      else if (what === "sit") { air(m, at, 0.24, 700, 1300, 420, 0.45, 0.6); ping(m, at, 0.16 + 0.12 * v, 135, 62, 0.16, 0.30); air(m, at, 0.18, 420, 300, 180, 0.22, 0.8, 0.30); }
      else if (what === "rise") { air(m, at, 0.30, 380, 900, 1400, 0.4, 0.6); air(m, at, 0.17, 1700, 2600, 1500, 0.3, 0.7, 0.15); }
      else if (what === "tile") { const f = some(1850, 2050); struck(m, at, 0.05 + 0.13 * v, f, [[1, 1], [1.52, 0.6], [2.41, 0.45], [3.37, 0.2]], 0.34); air(m, at, 0.05 + 0.10 * v, 3200, 4200, 2600, 0.014, 1.2, 0, 0.1); air(m, at, 0.045, 2300, 3000, 2000, 0.4, 1.4, 0.1); }
      else if (what === "breath") { air(m, at, 0.42 * (0.4 + 0.6 * v), 170, 430, 150, 1.9, 0.6); air(m, at, 0.10 * v, 900, 1700, 700, 1.5, 0.7, 0.15); for (let k = 0; k < 3; k++) struck(m, at, 0.05 * v, some(140, 210), [[1, 1], [1.7, 0.5]], 0.12, 0.1 + 0.35 * k + 0.2 * Math.random()); air(m, at, 0.50 * v, 120, 260, 90, 2.4, 0.5, 0.75); air(m, at, 0.13 * v, 500, 1100, 420, 1.9, 0.6, 0.85); }
      else if (what === "clank") { for (let k = 0; k < 7; k++) struck(m, at, 0.16 * v * some(0.6, 1), some(520, 760), [[1, 1], [2.3, 0.6], [4.1, 0.35]], 0.09, 0.11 * k + 0.03 * Math.random()); struck(m, at, 0.42 * v, some(92, 104), [[1, 1], [2.1, 0.7], [3.7, 0.5], [6.2, 0.25]], 0.9, 0.86); ping(m, at, 0.5 * v, 74, 41, 0.45, 0.86); }
      else if (what === "anvil") { const f = some(1010, 1035) * (v < 0.6 ? 1.02 : 1), long = v < 0.6 ? 0.9 : 0.34; struck(m, at, 0.10 + 0.24 * v, f, [[1, 1], [2.32, 0.7], [3.86, 0.42], [5.9, 0.2]], long); ping(m, at, 0.34 * v, 210, 95, 0.05); air(m, at, 0.10 * v, 3800, 2600, 1500, 0.012, 1.0, 0, 0.1); }
      else if (what === "bell") {
        // (Its tones are not quite in tune with each other, and the crack beats against the lowest one: slowly, as if it breathed.)
        const f = 98; for (const [k, vol, len] of [[0.5, 0.20, 3.6], [1, 0.34, 3.0], [1.012, 0.20, 2.7], [1.19, 0.20, 2.0], [1.498, 0.11, 1.5], [2.0, 0.16, 1.2], [2.53, 0.08, 0.7], [3.02, 0.06, 0.5], [4.17, 0.05, 0.3], [5.43, 0.035, 0.18]] as const) ping(m, at, vol * (0.35 + 0.65 * v), f * k, f * k * 0.9985, len);
        air(m, at, 0.16 * v, 1900, 1200, 600, 0.05, 0.8, 0, 0.1); struck(m, at, 0.10 * v, 760, [[1, 1], [1.31, 0.7], [1.73, 0.5]], 0.07); air(m, at, 0.035 * v, 1450, 1380, 1200, 0.9, 9, 0.02);
      } else if (what === "oar") { air(m, at, 0.20 + 0.20 * v, 420, 900, 300, 0.42, 0.7); air(m, at, 0.09 + 0.12 * v, 1700, 2600, 900, 0.34, 0.8, 0.04); air(m, at, 0.16 * v, 260, 420, 180, 0.95, 0.6, 0.12); for (let k = 0; k < 5; k++) ping(m, at, some(0.02, 0.06) * (0.5 + v), some(420, 800), some(850, 1500), 0.045, 0.10 + 0.12 * k * Math.random()); struck(m, at, 0.030, some(150, 190), [[1, 1], [1.8, 0.6]], 0.10, 0.02); }
      else if (what === "drop") { const f = some(700, 1250); ping(m, at, 0.10 + 0.13 * v, f, f * 1.9, 0.045); ping(m, at, 0.05 + 0.06 * v, f * 1.6, f * 2.5, 0.07, 0.055); }
      else if (what === "step") { air(m, at, 0.10 + 0.16 * v, 600, 1500, 500, 0.22, 0.7); air(m, at, 0.07 + 0.08 * v, 1900, 2700, 1300, 0.18, 0.8, 0.05); for (let k = 0; k < 3; k++) ping(m, at, some(0.02, 0.05), some(500, 900), some(900, 1600), 0.04, 0.05 + 0.09 * k); }
      else if (what === "shove") { air(m, at, 0.50 * v, 520, 760, 260, 1.0, 0.7); air(m, at, 0.20 * v, 1900, 1500, 700, 0.8, 0.6, 0.05); struck(m, at, 0.10 * v, 128, [[1, 1], [1.7, 0.6], [2.9, 0.3]], 0.22, 0.12); air(m, at, 0.30 * v, 300, 620, 220, 1.5, 0.6, 0.75); for (let k = 0; k < 8; k++) ping(m, at, some(0.03, 0.07), some(380, 760), some(800, 1500), 0.05, 0.8 + 0.12 * k); }
      else if (what === "deep") {
        // Hardly a sound: a long breath under the water, and in it a tone that slides down and up again.
        for (const [k, vol, late] of [[1, 0.26, 0.4], [1.004, 0.18, 0.4], [1.51, 0.09, 1.1], [0.5, 0.22, 0]] as const) { ping(m, at, vol * v, 62 * k, 47 * k, 2.6, late); ping(m, at, vol * 0.8 * v, 44 * k, 71 * k, 3.4, late + 4.2); } air(m, at, 0.20 * v, 90, 150, 70, 5.5, 0.7, 0.2);
      } else if (what === "heart") {
        // Twice, deep down: felt rather than heard. (Small loudspeakers have nothing so low: for them there is a little an octave higher, and the skin that gives way.)
        const a = there(m, h, far, side, 15, 1).to; for (const [late, vol] of [[0.10, 1], [0.44, 0.62]] as const) { ping(m, a, 0.85 * vol * v, 58, 34, 0.42, late); ping(m, a, 0.26 * vol * v, 112, 70, 0.26, late); air(m, a, 0.22 * vol * v, 150, 105, 60, 0.34, 0.8, late, 0.15); }
      } else if (what === "song") {
        // One or two long calls, each after its own fashion, and under them the ground of the desert.
        const a = there(m, h, 6, side, 9, 1).to; a.frequency.value = 520; const low = some(118, 150), way = oneOf<readonly number[]>("song", [[1, 1.22, 1.5, 1.42], [1.5, 1.38, 1.05, 1], [1, 1.02, 1.78, 1.6, 1.2], [1.33, 1.5, 1.33, 0.9]]), long = some(3.2, 4.6);
        for (const [k, vol] of [[1, 0.062], [1.004, 0.038], [2, 0.014], [0.5, 0.050]] as const) calls(m, a, vol * v, way.map((q) => q * low * k), long, 0, k === 2 ? "triangle" : "sine"); if (Math.random() < 0.6) for (const [k, vol] of [[1, 0.036], [1.006, 0.024]] as const) calls(m, a, vol * v, [...way].reverse().map((q) => q * low * 1.12 * k), long * 0.8, long + some(0.8, 1.8));
      } else if (what === "blow") {
        const a = there(m, h, far, side, 14, 1).to; air(m, a, 0.95 * v, 95, 330, 120, 5.6, 0.5, 0.1, 0.35); air(m, a, 0.34 * v, 420, 1500, 480, 5.2, 0.55, 0.3, 0.4); air(m, a, 0.10 * v, 2200, 4200, 1800, 4.6, 0.5, 0.6, 0.4); for (let k = 0; k < 4; k++) calls(m, a, 0.10 * v, [46, 62, 55, 40].map((q) => q * (1 + 0.5 * k)), 4.8, 0.2); air(m, a, 0.40 * v, 260, 140, 80, 1.4, 0.7, 5.0, 0.1);
      } else if (what === "creak") {
        // It gives way in small jerks, quicker and quicker, and rests.
        const f = some(150, 290), many = 7 + Math.round(9 * v); let late = 0; for (let k = 0; k < many; k++) { late += some(0.035, 0.12) * (1.4 - k / many); air(m, at, (0.42 + 0.92 * v) * some(0.5, 1), f * (1 + 0.03 * k), f * (1.5 + 0.05 * k), f, 0.05, 7, late, 0.1); ping(m, at, 0.10 * v, f * 1.9, f * 1.7, 0.05, late); } air(m, at, 0.66 * v, f * 1.2, f * 1.9, f * 0.9, late + 0.3, 9, 0, 0.5);
      } else if (what === "crunch") {
        for (let k = 0; k < 5 + 14 * v; k++) { const late = some(0, 0.25 + 0.5 * v); air(m, at, some(0.15, 0.62) * (0.4 + 0.6 * v), some(1500, 3800), some(2200, 5200), some(900, 2000), some(0.012, 0.045), 1.3, late, 0.1); if (k % 3 === 0) struck(m, at, 0.11 * v, some(900, 1700), [[1, 1], [2.4, 0.4]], 0.05, late); } air(m, at, 0.40 * v, 3000, 4200, 2200, 0.9, 0.5, 0.2, 0.2);
      } else if (what === "snap") {
        air(m, at, 0.65 * v, 2600, 1700, 700, 0.045, 0.7, 0, 0.05); struck(m, at, 0.42 * v, some(205, 245), [[1, 1], [2.7, 0.6], [5.2, 0.3]], 0.20); ping(m, at, 0.40 * v, 120, 60, 0.2); for (let k = 0; k < 6; k++) air(m, at, 0.22 * v, some(700, 1500), some(900, 1900), 600, 0.03, 2.5, 0.05 + 0.06 * k + 0.03 * Math.random(), 0.1);
      } else if (what === "wood") { struck(m, at, 0.14 + 0.32 * v, some(165, 230), [[1, 1], [2.76, 0.5], [5.4, 0.22]], 0.15); air(m, at, 0.10 + 0.2 * v, 900, 700, 400, 0.03, 1.1, 0, 0.1); }
      else { for (let k = 0; k < 3; k++) air(m, at, (0.16 + 0.30 * v) / (1 + 0.5 * k), some(2800, 3600), some(3600, 5200), 2400, some(0.7, 1.3), 0.5, 0.35 * k); for (let k = 0; k < 4 + 8 * v; k++) ping(m, at, some(0.015, 0.06), some(1800, 4200), 1500, 0.02, some(0.1, 1.6)); }
    },
  };
}
