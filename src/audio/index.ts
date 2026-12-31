// All sound is made here while you fly, from noise and a few tones, so that every gust and every
// wingbeat is exactly the one you see.
import type { FindKind } from "../world/places";
import type { Flight, Happening } from "../flight/flight";
import type { FreightEvent } from "../run/freight";
import type { RaidEvent } from "../run/raiders";
import { createShipSound, type ShipHeard } from "./ship";
import { createFootsteps, drops, type Foot } from "./foot";
import { createHaulSound, toll, type Way } from "./haul";
import { createInside, type Mood, type Once, type Room } from "./inside";
import type { Floor, Land } from "../world/lands";
import { createMusic, type Music } from "./music";
import { createSamples, type Loop, type Samples, type SoundName } from "./samples";
import { createWhaleSound, type Deep, type WhaleCry } from "./whale";

export type { Mood, Once, Room, Source, SourceKind } from "./inside";

/** What is around the aircraft, for the ear. Sides go from -1 (left) to 1 (right). */
export interface Around {
  /** Metres before the storm's wall, how deep inside it (0 to 1), and on which side it stands. */
  ahead: number; inside: number; stormSide: number;
  /** Which land one is in, if not the dunes. */
  land?: Land | null;
  /** The sun is down. */
  night?: boolean;
  /** Metres to the landing table, and its side. */
  table: number; tableSide: number;
  /** What kind of haven lies there, if any: each sounds different. */
  haven: "warm" | "cold" | "left" | null;
  flying: boolean; landed: boolean; /** One stands on the table of a haven into which one may go. */ hosted?: boolean;
  /** One sits in the cabin: the air is outside, and every joint creaks close by. */
  cabin: boolean;
  /** The pilot is out on foot. */
  foot: Foot | null;
  /** The storm has rolled over one and moved on: it is still, and golden. */
  golden: boolean;
  /** The nearest vent of the black land: how far (m), on which side, how much it swells and how hard it blows (0 to 1). */
  vent?: { far: number; side: number; swells: number; blows: number } | null;
  /** A waterfall: how far (m), on which side, and how far one is in behind the water, 0 to 1. */
  falls?: { far: number; side: number; behind: number } | null;
  /** A bay with a village in it that the tide covers: how far its middle and its bell are (m), on which side; how the water moves (1 it comes, -1 it goes), how full the bay is (0 to 1), and how deep one stands in it (m). */
  tide?: { far: number; tower: number; side: number; comes: number; full: number; deep: number } | null;
  /** The whale of the sand, if one is near. */
  whale?: Deep | null;
  /** The ribs of the great whales, through which the wind goes: how near one is to them, 0 to 1, and on which side. */
  ribs?: { near: number; side: number } | null;
  /** The room one is in, inside a haven, and what is to be heard in it. While it is set the desert is outside: hardly heard, and without its music. Of `ahead` and `inside` one then only hears a storm that passes over the roof. */
  room?: Room | null;
  /** One has sat down in there to rest: its music comes in slowly, and goes when one gets up. */
  rest?: boolean | "sea";
  /** Metres to the nearest rock, and its side. */
  rock: number; rockSide: number;
  /** A flash in the storm just now, 0 to 1. */
  flash: number;
  /** The nearest raider that is after one: how far (m), on which side, how hard its wings beat and where in a beat, how near a shot is. */
  hunted: boolean; hunter: number; hunterSide: number; hunterPower: number; hunterPhase: number; hunterReady: number;
}

export interface Sound {
  on: boolean;
  /** Whether there is music in it. */
  music: boolean;
  /** How large the aircraft is, 1 is the Heron: small wings sound high and light, great ones deep and heavy. */
  size: number;
  /** What the ground under the aircraft is made of. */
  floor: Floor;
  /** Browsers only allow sound after a touch: call this from one. */
  wake(): void;
  happen(e: Happening): void;
  /** `far`: metres to it, `side`: -1 left to 1 right. */
  raid(e: RaidEvent, far: number, side: number): void;
  /** A friend gives a signal (0 follow me, 1 danger, 2 I need help, 3 thanks), `far` away (m), or one does it oneself (0 m). */
  signal(which: number, far: number, side: number): void;
  /** Somebody shoots up a flare, `far` away (m): a thud, its rush upwards, and the hiss with which it hangs there. */
  flare(far: number, side: number): void;
  /** The whale: what it has just done, `far` away (m). */
  whale(what: WhaleCry, far: number, side: number): void;
  /** Something is picked up (what), or set down (null). */
  take(what: FindKind | null): void;
  /** A rope tears. */
  crack(): void;
  /** The clapper of the bell that friends carry has struck: how hard (0 to 1), how far away (m), on which side. */
  strike(hard: number, far: number, side: number): void;
  /** Every picture while one carries a great load: how much one's own rope is strained, and the worst of the others (0 to 1). */
  ropes(own: number, other: number, dt: number): void;
  /** One of those ropes tears; `far` 0: one's own. */
  tears(far: number, side: number): void;
  /** What is on board stirs: glass clinks or breaks, an animal breathes, snorts, kicks. */
  freight(e: FreightEvent): void;
  /** The sea closes over one's head. */
  wash(): void;
  /** Somebody in the room says something: `voice` 0 to 5 (more people than that get one of the same, a little higher or lower), `far` away (m), -1 left to 1 right. Gives back how many seconds it lasts; 0 if it is not heard, or somebody else is speaking just now. */
  says(voice: number, mood: Mood, far: number, side: number): number;
  /** Every picture while the trader's ship is about (null: it is not), and what somebody on it says in the open: seconds, 0 if nobody hears it. */
  ship(s: ShipHeard | null, dt: number): void; outside(voice: number, mood: Mood, far: number, side: number): number;
  /** Something happens in the room, there. `hard`: 0 to 1. */
  once(what: Once, far: number, side: number, hard?: number): void;
  /** Outside, there: a slab of stone as heavy as a house comes to rest, and sand runs after it. */
  rests(far: number, side: number): void;
  /** The lamp is lit, or put out. */
  lamp(on: boolean): void;
  update(f: Flight, dt: number, around: Around): void;
  /** The shutter of the photo mode: heard although the desert is quiet then. */
  shutter(): void;
  /** Quiet while the game is paused or hidden, or on the title. `tune`: but the music goes on. */
  pause(quiet: boolean, tune?: boolean): void;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

interface Rig {
  ctx: AudioContext; out: GainNode; hiss: AudioBuffer;
  /** All air and sand goes through this: the shell of a cabin, and the walls of a haven. */
  shell: BiquadFilterNode; walls: GainNode;
  air: GainNode; airTone: BiquadFilterNode; rush: GainNode; rushTone: BiquadFilterNode;
  howl: GainNode; howlTone: BiquadFilterNode; sand: GainNode; frame: GainNode;
  wall: GainNode; wallTone: BiquadFilterNode; grit: GainNode; gritTone: BiquadFilterNode;
  fuse: GainNode; fuseTone: BiquadFilterNode;
  /** The breath of a vent, and what is heard of it in the ground before. */
  steam: GainNode; steamTone: BiquadFilterNode; rumble: GainNode;
  /** Falling water: its thunder, its rush, the fine hiss of the spray, and the drops from the rock. */
  thunder: GainNode; pour: GainNode; pourTone: BiquadFilterNode; spray: GainNode; pourSide: StereoPannerNode;
  /** The surf outside of a bay, and the water that runs in its lanes. */
  /** Two hollow tones of the wind in ribs as high as a house. */
  ribs: GainNode; ribsTone: BiquadFilterNode; flute: GainNode; fluteTone: BiquadFilterNode;
  surf: GainNode; surfTone: BiquadFilterNode; runs: GainNode; runsTone: BiquadFilterNode;
  samples: Samples; music: Music;
  /** The music's own way out: it is also heard where the desert is quiet. */
  tune: GainNode;
  /** All of it again as it comes back from the walls of a large dark room; only joined on while one is in one. */
  hall: { send: GainNode; joined: boolean };
}

/** What the shell lets through (Hz): all there is, or what comes through wood, leather and glass. */
const OPEN = 19000, SHUT = 950;

function build(): Rig {
  const ctx = new AudioContext({ latencyHint: "interactive" });
  const out = ctx.createGain(); out.gain.value = 0;
  const press = ctx.createDynamicsCompressor();
  press.threshold.value = -16; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.22;
  // Nothing below what a small speaker can move, and never louder than full.
  const low = ctx.createBiquadFilter(); low.type = "highpass"; low.frequency.value = 42; low.Q.value = 0.6;
  const brim = ctx.createDynamicsCompressor();
  brim.threshold.value = -7; brim.knee.value = 0; brim.ratio.value = 20; brim.attack.value = 0.001; brim.release.value = 0.09;
  const end = ctx.createGain(); end.gain.value = 0.72;
  const tune = ctx.createGain(); tune.gain.value = 0; tune.connect(low);
  out.connect(low).connect(press).connect(brim).connect(end).connect(ctx.destination);

  // Six seconds of soft noise (more low than high), joined so that the loop cannot be heard.
  const len = ctx.sampleRate * 6, join = Math.floor(ctx.sampleRate * 0.4), hiss = ctx.createBuffer(1, len, ctx.sampleRate), d = hiss.getChannelData(0);
  const raw = new Float32Array(len + join);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < raw.length; i++) {
    const w = Math.random() * 2 - 1;
    a = 0.997 * a + 0.029 * w; b = 0.985 * b + 0.032 * w; c = 0.95 * c + 0.048 * w;
    raw[i] = (a + b + c + w * 0.05) * 1.6;
  }
  for (let i = 0; i < len; i++) { const k = i < join ? i / join : 1; d[i] = k < 1 ? raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k) : raw[i]; }

  const shell = ctx.createBiquadFilter(); shell.type = "lowpass"; shell.frequency.value = OPEN; shell.Q.value = 0.4; const walls = ctx.createGain(); shell.connect(walls).connect(out);
  const layer = (type: BiquadFilterType, freq: number, q: number, rate = 1): [GainNode, BiquadFilterNode] => {
    const s = ctx.createBufferSource(); s.buffer = hiss; s.loop = true; s.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(shell); s.start(0, Math.random() * 5);
    return [g, f];
  };
  const [air, airTone] = layer("lowpass", 240, 0.4);
  const [rush, rushTone] = layer("bandpass", 900, 0.55, 1.13);
  const [howl, howlTone] = layer("bandpass", 420, 7, 0.91);
  const [sand] = layer("highpass", 3600, 0.3, 1.31);
  const [frame] = layer("bandpass", 74, 3.2, 0.6);
  // The storm: a deep roar one feels before one sees it, and hissing grit once inside.
  const [wall, wallTone] = layer("lowpass", 90, 0.9, 0.42);
  const [grit, gritTone] = layer("bandpass", 2100, 0.8, 1.21);
  // A raider's lamp before it shoots: a fuse that burns.
  const [fuse, fuseTone] = layer("bandpass", 2600, 1.6, 1.4);
  const [steam, steamTone] = layer("bandpass", 520, 0.5, 0.8), [rumble] = layer("lowpass", 62, 2.2, 0.35);
  const [thunder] = layer("lowpass", 130, 0.7, 0.55), [pour, pourTone] = layer("bandpass", 640, 0.35, 0.93), [spray] = layer("highpass", 2700, 0.4, 1.27), pourSide = ctx.createStereoPanner();
  for (const g of [thunder, pour, spray]) { g.disconnect(); g.connect(pourSide); } pourSide.connect(shell);
  const [surf, surfTone] = layer("lowpass", 420, 0.5, 0.7), [runs, runsTone] = layer("bandpass", 1700, 0.9, 1.17);
  const [ribs, ribsTone] = layer("bandpass", 88, 22, 0.63), [flute, fluteTone] = layer("bandpass", 262, 30, 0.83);
  const send = ctx.createGain(), room = ctx.createConvolver(), long = Math.floor(ctx.sampleRate * 1.7), echo = ctx.createBuffer(2, long, ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const d = echo.getChannelData(side); let soft = 0;
    // (Stone and iron give back the low tones longest: the noise gets duller as it dies.)
    for (let i = 0; i < long; i++) { const t = i / ctx.sampleRate; soft += (Math.random() * 2 - 1 - soft) * (0.08 + 0.5 * Math.exp(-6 * t)); d[i] = soft * Math.exp(-3.6 * t) * Math.min(1, t / 0.012); }
  }
  room.buffer = echo; send.gain.value = 0; send.connect(room).connect(press);
  return { hall: { send, joined: false }, ctx, out, hiss, shell, walls, fuse, fuseTone, steam, steamTone, rumble, thunder, pour, pourTone, spray, pourSide, surf, surfTone, ribs, ribsTone, flute, fluteTone, runs, runsTone, air, airTone, rush, rushTone, howl, howlTone, sand, frame, wall, wallTone, grit, gritTone, samples: createSamples(ctx, out), music: createMusic(ctx, tune), tune };
}

export function createSound(): Sound {
  const homes: Partial<Record<"warm" | "cold" | "left", Loop | null>> = {};
  let rig: Rig | null = null, quiet = false, creak = 0, lastWing = 0, thunder = 0, onTable = false, lastRock = 999, passed = 0, rushes = 0, lastPhase = 0, gust = 0.5, drip = 0, away = 0, near = 1e9, hung = false;
  const trader = createShipSound(), footsteps = createFootsteps(), haul = createHaulSound(), whale = createWhaleSound(), rooms = createInside(), wayOf = (r: Rig): Way => ({ ctx: r.ctx, out: r.out, hiss: r.hiss, hall: r.hall.joined ? r.hall.send : null }), heard = (): Rig | null => rig && s.on && !quiet && rig.ctx.state === "running" ? rig : null;
  const between = (a: number, b: number): number => a + Math.random() * (b - a);

  /** A burst of filtered noise: from, over, to are the tones it passes through. */
  const puff = (r: Rig, vol: number, from: number, over: number, to: number, len: number, q: number, delay = 0, side = 0): void => {
    const t = r.ctx.currentTime + delay, s = r.ctx.createBufferSource(), f = r.ctx.createBiquadFilter(), g = r.ctx.createGain();
    s.buffer = r.hiss; s.playbackRate.value = 0.9 + Math.random() * 0.25;
    f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(over, t + len * 0.38); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (side) { const p = r.ctx.createStereoPanner(); p.pan.value = clamp(side, -1, 1); s.connect(f).connect(g).connect(p).connect(r.out); } else s.connect(f).connect(g).connect(r.out);
    s.start(t, Math.random() * 4, len + 0.05);
  };
  const thump = (r: Rig, vol: number, from: number, to: number, len: number, delay = 0): void => {
    const t = r.ctx.currentTime + delay, o = r.ctx.createOscillator(), g = r.ctx.createGain();
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(r.out); o.start(t); o.stop(t + len + 0.02);
  };
  /** A knock on metal or wood: a few tones that do not belong together and die at once. */
  const knock = (r: Rig, vol: number, base: number, len: number, delay = 0): void => {
    const t = r.ctx.currentTime + delay;
    for (const [m, v] of [[1, 1], [2.76, 0.5], [5.4, 0.22]] as const) {
      const o = r.ctx.createOscillator(), g = r.ctx.createGain();
      o.type = "triangle"; o.frequency.value = base * m * (0.98 + Math.random() * 0.04);
      g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len / Math.sqrt(m));
      o.connect(g).connect(r.out); o.start(t); o.stop(t + len);
    }
  };

  /** A horn over the sand: a rough fifth that swells, sinks a little and comes back from the rocks. */
  const horn = (r: Rig, vol: number, side: number, near: number): void => {
    // The recorded one if it is there, slower than it was blown: deeper, and from something larger.
    if (r.samples.has("horn")) { r.samples.play("horn", vol * 4.4, 0.56 + 0.08 * near, clamp(side, -1, 1) * 0.7); return; }
    const pan = r.ctx.createStereoPanner(), tone = r.ctx.createBiquadFilter(); pan.pan.value = clamp(side, -1, 1) * 0.7;
    // (Far away only its deep voice arrives.)
    tone.type = "lowpass"; tone.frequency.value = 260 + 900 * near; tone.Q.value = 0.8; tone.connect(pan).connect(r.out);
    for (const [delay, much] of [[0, 1], [0.62, 0.34], [1.35, 0.16]] as const) for (const [base, v] of [[73.4, 1], [73.9, 0.8], [110.4, 0.5], [146.2, 0.24]] as const) {
      const t = r.ctx.currentTime + delay, o = r.ctx.createOscillator(), g = r.ctx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(base * 0.94, t); o.frequency.exponentialRampToValueAtTime(base, t + 0.45); o.frequency.setValueAtTime(base, t + 1.7); o.frequency.exponentialRampToValueAtTime(base * 0.89, t + 2.7);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * much * v, t + 0.55); g.gain.setValueAtTime(vol * much * v, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      o.connect(g).connect(tone); o.start(t); o.stop(t + 2.9);
    }
  };

  /** The little brass horns of the couriers: a few notes, from far away only their fundamental. `notes`: when, how long, how high (1 is an A). */
  const CALLS = [
    [[0, 0.26, 1], [0.24, 0.62, 1.5]], [[0, 0.13, 1.5], [0.19, 0.13, 1.5], [0.38, 0.24, 1.5]], [[0, 0.85, 1.335], [0.95, 1.1, 1]], [[0, 0.17, 1.5], [0.17, 0.17, 1.335], [0.34, 0.5, 1]],
  ] as const;
  const call = (r: Rig, vol: number, side: number, near: number, late: number, notes: readonly (readonly [number, number, number])[]): void => {
    const pan = r.ctx.createStereoPanner(), tone = r.ctx.createBiquadFilter(); pan.pan.value = side * 0.75; tone.type = "lowpass"; tone.frequency.value = 520 + 1900 * near; tone.Q.value = 0.9; tone.connect(pan).connect(r.out);
    // (Once more, softly, from the dunes.)
    for (const [echo, much] of [[0, 1], [0.46, 0.2]] as const) for (const [at, long, high] of notes) for (const [m, v] of [[1, 1], [1.004, 0.55], [2, 0.42], [3, 0.2]] as const) {
      const t = r.ctx.currentTime + 0.02 + late + echo + at, o = r.ctx.createOscillator(), g = r.ctx.createGain(), base = 220 * high * m;
      o.type = "sawtooth"; o.frequency.setValueAtTime(base * 0.965, t); o.frequency.exponentialRampToValueAtTime(base, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v * much, t + 0.045); g.gain.setValueAtTime(vol * v * much * 0.8, t + Math.max(0.06, long * 0.7)); g.gain.exponentialRampToValueAtTime(0.0001, t + long + 0.12);
      o.connect(g).connect(tone); o.start(t); o.stop(t + long + 0.16);
    }
  };
  /** The bell of the sunken village (see haul.ts). */
  const bell = (r: Rig, vol: number, side: number, near: number): void => { toll(wayOf(r), vol, side, near); if (near > 0.2) puff(r, vol * 0.9 * near, 1800, 3200, 900, 0.05, 1.2, 0.02, side); };
  /** A gull far up: a call that rises, breaks and falls, two to five times, each a little lower. */
  const cry = (r: Rig, vol: number, side: number): void => {
    const pan = r.ctx.createStereoPanner(), tone = r.ctx.createBiquadFilter(), many = 2 + Math.floor(Math.random() * 4), base = 1150 + 420 * Math.random(); pan.pan.value = clamp(side, -1, 1); tone.type = "bandpass"; tone.frequency.value = 2100; tone.Q.value = 0.7; tone.connect(pan).connect(r.out);
    for (let k = 0; k < many; k++) for (const [m, v] of [[1, 1], [2.01, 0.45], [3.02, 0.18]] as const) {
      const t = r.ctx.currentTime + 0.02 + k * (0.30 + 0.05 * Math.random()), o = r.ctx.createOscillator(), g = r.ctx.createGain(), f = base * m * (1 - 0.05 * k), l = 0.26;
      o.type = "sawtooth"; o.frequency.setValueAtTime(f * 0.82, t); o.frequency.exponentialRampToValueAtTime(f * 1.22, t + 0.07); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + l); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v * (1 - 0.13 * k), t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + l);
      o.connect(g).connect(tone); o.start(t); o.stop(t + l + 0.02);
    }
  };
  let tolls = 0, cries = 6; // seconds until it is struck again, and until the next gull calls

  let clicked = -1e9; // when the shutter was last heard (ms)
  const s: Sound = {
    on: true, music: true, size: 1, floor: "sand",
    signal(which, far, side) {
      const r = rig, notes = CALLS[which];
      if (!r || !s.on || !notes || r.ctx.state !== "running") return;
      const near = 1 / (1 + (far / 420) ** 1.2), late = Math.min(2.5, far / 340); call(r, 0.045 + 0.085 * near, clamp(side, -1, 1), near, late, notes);
    },
    flare(far, side) {
      const r = heard(); if (!r) return; const near = 1 / (1 + (far / 520) ** 1.2), late = Math.min(2.5, far / 340);
      thump(r, 0.6 * near, 130, 46, 0.3, late); puff(r, 1.0 * near, 800, 3600, 1500, 1.7, 0.9, late + 0.04, side); for (let i = 0; i < 7; i++) puff(r, 0.22 * near * (1 - i * 0.11), 3000, 4300, 2700, 1.2, 1.3, late + 1.4 + i * 0.85, side);
    },
    raid(e, far, side) {
      const r = rig;
      if (!r || !s.on || quiet || r.ctx.state !== "running") return;
      const near = 1 / (1 + (far / 260) ** 1.3), late = Math.min(3, far / 340);
      if (e.type === "horn") horn(r, 0.05 + 0.10 * near, side, near);
      else if (e.type === "seen") { horn(r, 0.11 + 0.10 * near, side, 0.35 + 0.65 * near); }
      else if (e.type === "fires") { puff(r, 1.5 * near + 0.1, 500, 3400, 900, 0.7, 0.7, late, side); thump(r, 0.7 * near, 150, 48, 0.25, late); }
      else if (e.type === "passes") { r.samples.play("dart", 1.1, 1.05, side); puff(r, r.samples.has("dart") ? 0.6 : 1.5, 700, 3300, 380, 0.42, 1.8, 0, side); }
      else if (e.type === "hits") { r.samples.play("crash", 0.62, 1.22); thump(r, 1, 170, 34, 0.5); puff(r, 1.1, 2600, 900, 160, 0.7, 0.5); for (let i = 0; i < 5; i++) knock(r, 0.15 - i * 0.02, 110 + Math.random() * 320, 0.3, 0.02 + i * 0.06); }
      else if (e.type === "releases") { knock(r, 0.16, 420, 0.12); r.samples.play("dart", 0.9, 0.86); puff(r, r.samples.has("dart") ? 0.6 : 1.3, 700, 4200, 1000, 0.6, 0.7); thump(r, 0.6, 170, 60, 0.18); }
      else if (e.type === "strikes" || e.type === "struck") { thump(r, 0.95 * near + 0.12, 140, 30, 0.7, late); puff(r, 1.2 * near + 0.1, 1700, 600, 110, 1.1, 0.4, late, side); }
      else if (e.type === "down") { r.samples.play("crash", 0.75 * near + 0.05, 0.84, side, late); thump(r, 0.9 * near, 90, 24, 1.1, late); }
      else if (e.type === "ends") puff(r, 0.7 * near, 900, 500, 200, 0.3, 0.8, late, side);
      // It sweeps past overhead: a great worn wing, chains, and the air it pushes before it.
      else if (e.type === "sweeps") { r.samples.play("wing-3", 1.5 * e.hard, 0.6, side * 0.5); puff(r, 1.9 * e.hard, 110, 900, 130, 0.9, 0.6, 0, side); puff(r, 0.8 * e.hard, 1200, 2600, 700, 0.5, 0.8, 0.08, side); for (let i = 0; i < 5; i++) knock(r, 0.05 * e.hard, 700 + Math.random() * 900, 0.08, 0.05 + i * 0.07); }
      else if (e.type === "leaves") horn(r, 0.04 + 0.05 * near, side, near * 0.6);
    },
    wake() {
      try { rig ??= build(); if (rig.ctx.state !== "running") void rig.ctx.resume(); } catch { /* no sound on this device */ }
    },
    happen(e) {
      const r = rig;
      if (!r || !s.on || quiet || r.ctx.state !== "running") return;
      if (e.type === "beat" && e.still && e.still > 0.5) {
        // Standing still in the air: no strokes any more but a soft flutter close by, down and up, dry and even like the pages of a book, over a purr of the frame. One hears that it hangs, and as soon as it does not.
        const p = e.power / (1 - 0.8 * e.still), high = between(0.93, 1.07) * s.size ** -0.55;
        puff(r, 0.42 * p, 560 * high, 1650 * high, 700 * high, 0.06, 1.0); puff(r, 0.25 * p, 950 * high, 2300 * high, 1300 * high, 0.045, 1.1, 0.075); puff(r, 0.55 * p, 95 * high, 170 * high, 80 * high, 0.11, 1.0);
      } else if (e.type === "beat") {
        const p = e.power;
        // The arm loads up, the skin catches the air, and the whole frame takes the blow.
        lastWing = (lastWing + 1 + Math.floor(Math.random() * 3)) % 4;
        const real = r.samples.has("wing-1");
        // Pitch, length and weight by size: a beat of the great one is one long, deep breath.
        const high = s.size ** -0.55, long = s.size ** 0.8, weight = s.size ** 0.45;
        r.samples.play(("wing-" + (lastWing + 1)) as SoundName, 1.15 * p * Math.min(1.2, weight), between(0.9, 1.06) * high);
        knock(r, 0.028 * p * weight, (148 + Math.random() * 10) * high, 0.09 * long);
        puff(r, (real ? 0.6 : 1.25) * p * Math.min(1.25, weight), 120 * high, 460 * high, 100 * high, 0.36 * long, 0.9);
        thump(r, (real ? 0.34 : 0.55) * p * weight * weight, 96 * high, 46 * high, 0.24 * long, 0.025);
        puff(r, 0.3 * p / weight, 700 * high, 1900 * high, 800 * high, 0.09 * long, 1.4, 0.2 * long);
        puff(r, 0.26 * p, 160 * high, 260 * high, 140 * high, 0.24 * long, 1.1, 0.24 * long);
      } else if (e.type === "seize") { knock(r, 0.2, 92, 0.5); knock(r, 0.13, 61, 0.7, 0.09); puff(r, 0.5, 420, 180, 70, 0.8, 2.2); }
      else if (e.type === "free") { knock(r, 0.09, 210, 0.16); knock(r, 0.07, 280, 0.14, 0.09); }
      else if (e.type === "touch") {
        const v = clamp(e.hard / 8, 0.1, 1);
        if (s.floor === "water" && !onTable) {
          // (A clap, for the ground lies right below; then the water that has been thrown up comes down, near by and farther off.)
          puff(r, 0.8 * v, 1500, 1100, 380, 0.09, 0.5); puff(r, 0.95 * v, 700, 3600, 420, 0.75, 0.35); puff(r, 0.5 * v, 2200, 5200, 1400, 0.9, 0.5, 0.12); puff(r, 0.24 * v, 3400, 4800, 2400, 1.1, 0.4, 0.4); thump(r, 0.6 * v, 84, 34, 0.24);
          drops((...p) => puff(r, ...p), 6 + Math.round(8 * v), 0.05 + 0.08 * v, 1.0, 0, 0.35); return;
        }
        if (onTable) r.samples.play(e.hard > 3 ? "land-1" : "land-2", 0.35 + 0.6 * v, between(0.94, 1.04));
        thump(r, 0.8 * v, 88, 30, 0.3); puff(r, 0.7 * v, 1500, 700, 300, 0.5, 0.4); knock(r, 0.07 * v, 120, 0.2, 0.02); }
      else if (e.type === "scrape") { const v = clamp(e.hard / 12, 0.25, 1); puff(r, 0.9 * v, 900, 2600, 700, 0.34, 1.6); thump(r, 0.7 * v, 130, 42, 0.22); for (let i = 0; i < 4; i++) knock(r, 0.12 * v, 160 + Math.random() * 420, 0.22, i * 0.045 + Math.random() * 0.02); }
      else if (e.type === "breaks") { thump(r, 0.9, 110, 28, 0.5); puff(r, 0.8, 1800, 700, 260, 0.6, 0.5); puff(r, 0.5, 600, 2600, 500, 0.8, 0.5, 0.16); for (let i = 0; i < 9; i++) knock(r, 0.17 - i * 0.012, 380 + Math.random() * 900, 0.07 + 0.05 * Math.random(), i * 0.045 + Math.random() * 0.03); }
      else if (e.type === "liftoff") puff(r, 0.35, 300, 900, 260, 0.5, 0.5);
      else if (s.floor === "sea" && !onTable) { thump(r, 1, 80, 22, 0.9); puff(r, 1.3, 600, 3200, 260, 1.5, 0.3); puff(r, 0.9, 2400, 5600, 900, 2.2, 0.4, 0.2); puff(r, 0.6, 300, 160, 90, 2.4, 0.8, 0.5); }
      else { r.samples.play("crash", 0.95); thump(r, 1, 120, 24, 0.9); puff(r, 1, 1800, 500, 120, 1.4, 0.3); for (let i = 0; i < 7; i++) knock(r, 0.16 - i * 0.015, 90 + Math.random() * 260, 0.3, 0.03 + i * 0.07 + Math.random() * 0.05); }
    },
    whale(what, far, side) { const r = heard(); if (r && far < 3200) whale.cry(wayOf(r), what, far, side); },
    take(what) { const r = rig; if (!r || !s.on || quiet) return; const heavy = what !== "part"; puff(r, heavy ? 0.34 : 0.2, 420, what ? 900 : 240, 200, 0.16, 0.9); thump(r, what ? 0.12 : heavy ? 0.4 : 0.2, what ? 190 : 120, 60, 0.12); },
    lamp(on) { const r = rig; if (!r || !s.on || quiet) return; knock(r, 0.05, on ? 1250 : 980, 0.05); if (on) puff(r, 0.13, 1800, 900, 380, 0.34, 0.8, 0.09); else puff(r, 0.07, 700, 1500, 500, 0.2, 0.9, 0.04); },
    rests(far, side) {
      const r = rig; if (!r || !s.on || quiet) return; const near = 1 / (1 + far / 9), to0 = clamp(side, -1, 1) * 0.8;
      // It grinds the last hand's breadth, and lies: that comes through the ground more than through the air. Then only sand.
      puff(r, 0.85 * near, 95, 190, 70, 1.7, 0.8, 0, to0); puff(r, 0.30 * near, 420, 700, 260, 1.5, 0.9, 0.05, to0); for (let k = 0; k < 7; k++) knock(r, between(0.012, 0.035) * near, between(120, 190), 0.10, 0.12 + 0.19 * k + between(0, 0.09));
      thump(r, 1.1 * near, 62, 27, 1.5, 1.42); thump(r, 0.5 * near, 39, 24, 2.6, 1.46); knock(r, 0.09 * near, 88, 0.5, 1.42);
      for (let k = 0; k < 6; k++) puff(r, 0.075 * near / (1 + 0.35 * k), between(2600, 3400), between(4200, 5600), 2300, between(0.8, 1.5), 0.6, 1.6 + 0.62 * k, to0);
    },
    freight({ type, hard }) {
      const r = heard(); if (!r) return;
      // Thin glass in straw: a few high tones, never the same. What breaks falls apart after the blow.
      if (type === "clinks") { for (let i = 0; i < 2 + Math.round(3 * hard); i++) knock(r, (0.012 + 0.045 * hard) / (1 + 0.4 * i), between(1900, 3700), between(0.10, 0.24), i * between(0.03, 0.07)); knock(r, 0.02 + 0.03 * hard, between(240, 330), 0.05); }
      else if (type === "breaks") { puff(r, 0.35 + 0.5 * hard, 5200, 7800, 2600, 0.16, 0.8); for (let i = 0; i < 6 + Math.round(5 * hard); i++) knock(r, (0.05 + 0.05 * hard) / (1 + 0.25 * i), between(2100, 5200), between(0.08, 0.2), 0.02 + i * between(0.025, 0.06)); }
      // Air through a large nose, in and out, quicker and higher the more it is frightened.
      else if (type === "breathes") { const v = 0.05 + 0.20 * hard, len = 0.75 - 0.35 * hard; puff(r, v * 0.7, 420 + 260 * hard, 700 + 380 * hard, 360, len * 0.8, 1.1); puff(r, v, 330 + 160 * hard, 250, 150, len, 0.9, len * 0.9); }
      else if (type === "stirs") { for (let i = 0; i < 2; i++) puff(r, 0.5 + 0.3 * hard, 900, 1500, 260, 0.22, 0.8, i * 0.27); for (let i = 0; i < 4; i++) { knock(r, 0.08, between(150, 230), 0.09, 0.1 + i * 0.14); puff(r, 0.16, 700, 1200, 500, 0.08, 1.2, 0.1 + i * 0.14); } }
      else { thump(r, 0.55 + 0.4 * hard, 130, 44, 0.24); for (let i = 0; i < 4; i++) knock(r, 0.15 - 0.025 * i, between(170, 330), 0.14, i * 0.035); }
    },
    wash() { const r = rig; if (!r || !s.on || quiet) return; puff(r, 1.1, 300, 2200, 240, 1.3, 0.35); puff(r, 0.8, 1800, 4200, 500, 1.6, 0.5, 0.15); thump(r, 0.7, 70, 26, 0.9); puff(r, 0.5, 240, 150, 90, 2.0, 0.8, 0.5); },
    crack() { const r = rig; if (!r || !s.on || quiet) return; puff(r, 0.95, 2600, 5200, 900, 0.07, 0.8); puff(r, 0.4, 700, 300, 160, 0.5, 1.2, 0.03); thump(r, 0.5, 170, 52, 0.16); },
    strike(hard, far, side) { const r = heard(); if (r) haul.strike(wayOf(r), hard, far, side); }, ropes(own, other, dt) { const r = heard(); if (r) haul.ropes(wayOf(r), own, other, dt); }, tears(far, side) { const r = heard(); if (r) haul.tears(wayOf(r), far, side); },
    ship(q, dt) { near = q ? q.far : 1e9; const r = heard(); if (r && dt > 0) trader.step(q, dt, (...p) => puff(r, ...p), (...p) => thump(r, ...p), (...p) => knock(r, ...p)); }, outside(voice, mood, far, side) { const r = heard(); return r ? trader.says(r, voice, mood, far, side) : 0; },
    says(voice, mood, far, side) { const r = heard(); return r ? rooms.says(r, voice, mood, far, side) : 0; }, once(what, far, side, hard) { const r = heard(); if (r) rooms.once(r, what, far, side, hard); },
    update(f, dt, around) {
      const r = rig;
      if (!r || r.ctx.state !== "running") return;
      // Inside a haven one hears the room, and next to nothing of what is out there. What it takes is fetched as soon as one climbs out onto the table, and let go of a minute after one has left.
      const room = around.room ?? null, ahead = room ? 1e9 : around.ahead, inside = room ? 0 : around.inside;
      if (room || near < 160 || around.foot && (around.hosted || around.landed && around.table < 90)) { away = 0; r.samples.within(true); } else if ((away += dt) > 60) r.samples.within(false);
      rooms.step(r, room, room ? clamp(around.inside + 0.45 * smooth(1100, 60, around.ahead), 0, 1) : 0, dt, s.on && !quiet);
      const t = r.ctx.currentTime, to = (p: AudioParam, v: number, time = 0.06): void => { p.setTargetAtTime(v, t, time); };
      to(r.out.gain, s.on && !quiet ? 0.85 : 0, 0.08);
      // The wind sings higher round small wings and rumbles in great ones.
      const tone = s.size ** -0.4, body = s.size ** 0.35;
      footsteps.step(quiet || !s.on ? null : around.foot, r.samples, (...p) => puff(r, ...p), to, dt, room ? (f, side) => rooms.tread(r, f, side) : null);
      whale.step(wayOf(r), room ? null : around.whale ?? null, dt);
      // On foot one hears the desert itself: wind that comes and goes at the ear.
      gust += (0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1) - gust) * Math.min(1, dt);
      // It comes to a stop in the air: the wings catch it, and what rushed past falls silent. It sets off again: the air takes hold of it.
      const hangs = !room && (f.hang > 0.75 || hung && f.hang > 0.3); if (hangs !== hung) { hung = hangs; if (s.on && !quiet && !f.onSand && !f.crashed) { if (hung) { puff(r, 0.75, 620, 260, 95, 0.55, 0.7); thump(r, 0.3, 92, 48, 0.3, 0.05); } else puff(r, 0.65, 130, 680, 240, 0.7, 0.6); } }
      const v = f.crashed ? 0 : around.foot ? 13 + 12 * gust + 3 * around.foot.pace : f.speed, k = v / 60, dive = f.fold * smooth(45, 105, v), pull = smooth(2.4, 6, Math.abs(f.load));
      const deep = room ? 0 : around.foot?.indoors ?? 0;
      // (Through the walls now and then a gust.)
      to(r.walls.gain, room ? 0.05 + 0.22 * gust ** 3 : 1, room ? 0.2 : 0.1);
      to(r.shell.frequency, room ? 330 : around.cabin ? SHUT + 900 * k : OPEN * (1 - deep) ** 2 + 420 * deep, 0.09);
      if (deep > 0.02 !== r.hall.joined) { r.hall.joined = !r.hall.joined; if (r.hall.joined) r.out.connect(r.hall.send); else r.out.disconnect(r.hall.send); }
      if (r.hall.joined) to(r.hall.send.gain, 0.42 * deep, 0.2);
      to(r.air.gain, (0.03 + 0.13 * Math.min(2.4, k * k) + 0.09 * pull) * body);
      to(r.airTone.frequency, (260 + 420 * k + 300 * pull) * tone);
      to(r.rush.gain, (0.055 * k + 0.17 * Math.min(3, k * k) * (0.6 + 0.4 * f.fold) + 0.06 * pull) / Math.sqrt(body));
      to(r.rushTone.frequency, (420 + 760 * k) * tone);
      to(r.howl.gain, 0.24 * dive + 0.05 * pull * smooth(50, 90, v));
      to(r.howlTone.frequency, (260 + 5.2 * v) * tone);
      to(r.sand.gain, (0.34 * Math.exp(-f.above / 5) * Math.min(1, v / 45) + (f.onSand ? 0.3 * Math.min(1, v / 12) : 0)) * (f.crashed ? 0 : 1));
      // Through shallow water its feet cut with a rush that comes in gusts, higher the faster it goes.
      const runs = Math.hypot(f.vx, f.vz);
      if (runs > 1 && f.onSand && s.floor === "water" && !f.crashed && !onTable && s.on && !quiet && (rushes -= dt) < 0) { const q = Math.min(1, runs / 14); rushes = 0.10 + 0.05 * Math.random(); puff(r, (0.12 + 0.42 * q) * between(0.8, 1.1), 700 + 700 * q, 1700 + 2200 * q, 800, 0.32, 0.5, 0, between(-0.3, 0.3)); }
      const vent = around.vent, by = vent ? 1 / (1 + (vent.far / 260) ** 1.6) : 0;
      to(r.steam.gain, vent ? 1.5 * vent.blows * by : 0, 0.12); to(r.steamTone.frequency, 300 + 900 * (vent ? vent.blows * by : 0), 0.2);
      to(r.rumble.gain, vent ? (2.4 * vent.swells + 1.1 * vent.blows) * by : 0, 0.16);
      // A waterfall: from far down the gorge only its thunder, near by the rush, and at the pool the hiss over all of it. Behind the water it is louder, from all sides, and duller.
      { const w = around.falls, by = w ? (1 - 0.6 * w.behind * smooth(12, 34, w.far)) / (1 + (w.far / 95) ** 1.7) : 0, near = w ? 1 / (1 + (w.far / 34) ** 2) : 0, in_ = w?.behind ?? 0, waves = 0.90 + 0.10 * Math.sin(t * 1.9) * Math.sin(t * 0.7);
        to(r.thunder.gain, by * (0.72 + 1.5 * in_) * waves, 0.2); to(r.pour.gain, by * (0.95 + 1.1 * in_) * (2 - waves), 0.2); to(r.pourTone.frequency, 420 + 900 * near * (1 - 0.6 * in_), 0.3); to(r.spray.gain, near * 0.62 * (1 - in_), 0.2); to(r.pourSide.pan, w ? clamp(w.side, -1, 1) * 0.65 * (1 - in_) : 0, 0.2);
        // Drops into the pool, close by.
        if (near > 0.35 && around.foot && (drip -= dt) < 0) { drip = 0.12 + 0.5 * Math.random(); puff(r, 0.05 + 0.06 * Math.random(), 1300 + 1500 * Math.random(), 3600, 1500, 0.05, 6, 0, Math.random() * 1.6 - 0.8); } }
      // By a bay one hears the surf behind its bar; and when the water turns, how it runs into the lanes, and the bell, which the sea itself strikes.
      const { tide } = around, bay = tide ? 1 / (1 + (tide.far / 240) ** 2) : 0, swell = 0.62 + 0.38 * Math.sin(t * 0.52 + 0.9 * Math.sin(t * 0.17)), foot = around.foot ? 1 : 0.35;
      to(r.surf.gain, 0.30 * bay * swell * foot, 0.4); to(r.surfTone.frequency, 300 + 260 * swell, 0.4);
      const running = tide ? bay * foot * (0.10 * smooth(0, 0.35, tide.comes) * (1 - 0.5 * tide.full) + 0.06 * smooth(0, -0.4, tide.comes) + 0.10 * smooth(0.05, 0.9, tide.deep)) : 0;
      to(r.runs.gain, running * (0.7 + 0.3 * Math.sin(t * 1.9 + Math.sin(t * 0.7))), 0.25); to(r.runsTone.frequency, 1300 + 700 * Math.sin(t * 0.9) * Math.sin(t * 0.37), 0.3);
      tolls -= dt;
      if (tide && tide.comes > 0.05 && tide.full < 0.62 && tolls < 0 && s.on && !quiet) { tolls = 7.5 - 3.5 * tide.full + Math.random() * 0.8; const near = 1 / (1 + (tide.tower / 26) ** 1.5), loud = 1 / (1 + (tide.tower / 130) ** 1.4); if (loud > 0.04) bell(r, 0.20 * loud, tide.side, near); }
      cries -= dt;
      if (tide && cries < 0 && tide.far < 420 && s.on && !quiet) { cries = tide.comes > 0.05 || tide.full > 0.5 ? 1.2 + 3 * Math.random() : 7 + 14 * Math.random(); if (!around.night) cry(r, 0.030 * (around.foot ? 1 : 0.5) * smooth(420, 60, tide.far) * (0.4 + 0.6 * Math.random()), Math.random() * 1.6 - 0.8); }
      // Among the bones of the whales the wind blows on every rib as on a pipe: a low tone that comes and goes, and with a gust one over it, not quite in tune.
      { const b = around.ribs, by = b ? b.near * (around.foot ? 1 : 0.55) : 0, blows = 0.5 + 0.5 * Math.sin(t * 0.23 + 1.4 * Math.sin(t * 0.071)); to(r.ribs.gain, by * 1.8 * (0.30 + 0.70 * gust), 0.7); to(r.ribsTone.frequency, 84 + 16 * gust + 5 * blows, 0.9); to(r.flute.gain, by * 1.6 * blows * blows * (0.2 + 0.8 * gust), 0.9); to(r.fluteTone.frequency, 251 + 34 * gust - 9 * blows, 1.1); }
      const close = smooth(2600, 60, ahead), wall = r.samples.loop("wall"), gale = r.samples.loop("inside"), groan = r.samples.loop("creak"), place = r.samples.loop("table");
      to(r.wall.gain, (wall ? 0.022 : 0.95) * close * close + (gale ? 0.012 : 0.35) * inside, 0.25);
      if (wall) { to(wall.gain.gain, 2.6 * close * close * (1 - 0.55 * inside), 0.3); to(wall.pan.pan, around.stormSide * 0.8 * (1 - inside), 0.3); }
      if (gale) to(gale.gain.gain, 3.8 * inside, 0.2);
      if (place) { to(place.gain.gain, room ? 0 : 0.5 * smooth(210, 30, around.table), 0.3); to(place.pan.pan, around.tableSide * 0.7, 0.3); }
      for (const kind of ["warm", "cold", "left"] as const) {
        // One hears it on the last part of the approach, and all the more once the wings are still.
        const much = around.haven === kind && !room ? smooth(330, 60, around.table) * (around.landed ? 1 : 0.45) : 0;
        if (much > 0.01) homes[kind] ??= r.samples.loop(`haven-${kind}`);
        const home = homes[kind];
        if (home) { to(home.gain.gain, 0.42 * much, 0.8); to(home.pan.pan, around.tableSide * 0.4, 0.5); }
      }
      // Rock that goes by close: the air between is squeezed, just when it is nearest.
      passed -= dt;
      if (around.rock > lastRock + 0.02 && lastRock < 26 && v > 26 && passed < 0 && around.table > 120) {
        passed = 0.55;
        const near = smooth(28, 5, lastRock) * smooth(24, 60, v), len = clamp(24 / v, 0.22, 0.6);
        puff(r, 1.5 * near, 260, 1500, 340, len, 0.7, 0, around.rockSide * 0.9);
        puff(r, 0.8 * near, 1500, 3600, 900, len * 0.7, 0.8, 0, around.rockSide * 0.9);
      }
      lastRock = around.rock;
      onTable = around.table < 45;
      // Whoever hunts one is heard before it is seen: great worn wings behind one's back.
      const { hunted, hunter, hunterSide, hunterPower, hunterPhase, hunterReady } = around, close2 = hunted ? smooth(230, 25, hunter) : 0;
      if (hunted && close2 > 0.02 && hunterPower > 0.25 && hunterPhase < lastPhase - 0.4) {
        r.samples.play("wing-3", 1.1 * close2 * hunterPower, 0.72, hunterSide * 0.8);
        puff(r, 0.8 * close2 * hunterPower, 90, 300, 80, 0.5, 0.9, 0, hunterSide * 0.8); knock(r, 0.05 * close2, 96, 0.14);
      }
      lastPhase = hunterPhase;
      to(r.fuse.gain, hunted ? hunterReady * (0.10 + 0.75 / (1 + hunter / 130)) : 0, 0.05);
      to(r.fuseTone.frequency, 1500 + 3300 * hunterReady, 0.05);
      // Thunder follows the flash as late as it is far away.
      thunder -= dt;
      if (around.flash > 0.45 && thunder < 0 && ahead < 3000) {
        thunder = 4;
        r.samples.play(Math.random() < 0.5 ? "thunder-1" : "thunder-2", (0.16 + 0.4 * close) * (0.6 + 0.4 * around.flash), between(0.86, 1.05), around.stormSide * 0.6, clamp(ahead / 340, 0.1, 5));
      }
      r.music.step(around, dt);
      to(r.wallTone.frequency, 62 + 70 * close + 150 * inside, 0.25);
      to(r.grit.gain, inside * (0.3 + 0.12 * Math.sin(t * 3.1) + 0.1 * Math.sin(t * 7.7)), 0.1);
      to(r.gritTone.frequency, 1500 + 900 * Math.sin(t * 0.9) * inside + 500, 0.15);
      to(r.frame.gain, 0.4 * f.stalled + 0.12 * f.power);

      // Wood, leather and cable under load: small dry cracks, denser the harder the pull.
      const stress = clamp(0.75 * pull + 0.85 * smooth(0.6, 1, f.strain) + (f.seized ? 0.4 : 0) + 0.3 * smooth(95, 125, v), 0, 1.4);
      if (groan) to(groan.gain.gain, 0.5 * stress * stress, 0.12);
      creak -= dt * stress * (groan ? 8 : 17) * (around.cabin ? 2 : 1);
      if (creak < 0 && stress > 0.05 && s.on && !quiet) {
        creak = 0.35 + Math.random() * 1.4;
        const crack = (170 + Math.random() * 420) * tone;
        puff(r, 0.2 * stress, crack, crack * 1.25, crack * 0.8, 0.05 + Math.random() * 0.06, 14);
        if (Math.random() < 0.35) knock(r, 0.018 * stress, crack * 0.7, 0.06);
      }
    },
    shutter() { const r = rig; if (!r || !s.on) return; clicked = performance.now(); r.tune.gain.setTargetAtTime(0.85, r.ctx.currentTime, 0.004); const loud = { ...r, out: r.tune }; knock(loud, 0.16, 1500, 0.03); puff(loud, 0.25, 3200, 2400, 1500, 0.05, 1.2); knock(loud, 0.12, 1050, 0.05, 0.085); puff(loud, 0.18, 2200, 1500, 900, 0.07, 1.2, 0.085); },
    pause(q, tune = !q) {
      quiet = q; const plays = tune && s.on && s.music;
      rig?.music.hush(!plays);
      if (!rig) return;
      rig.out.gain.setTargetAtTime(q || !s.on ? 0 : 0.85, rig.ctx.currentTime, 0.06); rig.tune.gain.setTargetAtTime(plays || tune && s.on && performance.now() - clicked < 400 ? 0.85 : 0, rig.ctx.currentTime, 0.06);
    },
  };
  return s;
}
