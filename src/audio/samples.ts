// Recorded sounds. They join the live ones as soon as they are loaded; without them the game still
// sounds, only plainer.

export const SOUNDS = ["wing-1", "wing-2", "wing-3", "wing-4", "wall", "inside", "creak", "table", "thunder-1", "thunder-2", "land-1", "land-2", "crash", "haven-warm", "haven-cold", "haven-left", "horn", "dart", "step-1", "step-2", "step-3", "step-4", "step-5", "sew", "hammer", "winch"] as const;
export type SoundName = typeof SOUNDS[number];
/** What is only heard inside a haven. Nobody waits for it: it is fetched once somebody climbs out onto a haven's table, the small things first, and let go of again far away from there. */
export const INSIDE = ["in-small", "in-fire", "in-wheel", "in-voice-1", "in-voice-2", "in-voice-3", "in-voice-4", "in-voice-5", "in-voice-6"] as const;
export type InsideName = typeof INSIDE[number];
const LOOPS = new Set<SoundName>(["wall", "inside", "creak", "table", "haven-warm", "haven-cold", "haven-left", "sew", "hammer", "winch"]);

/** The bytes of a file in `audio/`, or from the page itself where everything is packed into one. */
export const bytes = (name: string): Promise<ArrayBuffer> => fetchBytes("audio", name);
/** The same for any folder; outside of `audio` the name has its end. */
export async function fetchBytes(folder: "audio" | "inside", name: string): Promise<ArrayBuffer> {
  const all = globalThis as { sandwakeAudio?: Record<string, string>; sandwakeInside?: Record<string, string> }, packed = (folder === "audio" ? all.sandwakeAudio : all.sandwakeInside)?.[name];
  if (packed) {
    const text = atob(packed), out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
    return out.buffer;
  }
  const got = await fetch(new URL(folder + "/" + name + (folder === "audio" ? ".mp3" : ""), document.baseURI));
  if (!got.ok) throw new Error(name + ": " + got.status);
  return got.arrayBuffer();
}

/**
 * Unpacked at half the usual rate, for whatever has nothing up there: half the memory. It takes the same way as all other sounds, because phones silence audio elements for many reasons.
 */
export async function unpack(ctx: AudioContext, name: string): Promise<AudioBuffer> {
  const b = await bytes(name);
  try { return await new OfflineAudioContext(2, 1, 24000).decodeAudioData(b.slice(0)); } catch { return ctx.decodeAudioData(b); }
}

/** Joins the end of a sound to its beginning, so that nobody hears where it starts again. */
export function seamless(ctx: BaseAudioContext, from: AudioBuffer, over = 0.9): AudioBuffer {
  // Packing adds a little silence at both ends.
  const cut = Math.floor(from.sampleRate * 0.06), n = Math.floor(from.sampleRate * over), len = from.length - 2 * cut - n;
  const to = ctx.createBuffer(1, len, from.sampleRate), a = from.getChannelData(0), b = to.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const k = i / n;
    b[i] = k < 1 ? a[cut + i] * Math.sqrt(k) + a[cut + len + i] * Math.sqrt(1 - k) : a[cut + i];
  }
  return to;
}

export interface Loop { gain: GainNode; pan: StereoPannerNode; source: AudioBufferSourceNode }
export interface Samples {
  /** True once a sound can be played. */
  has(name: SoundName): boolean;
  play(name: SoundName, volume: number, rate?: number, pan?: number, delay?: number): void;
  /** A sound that runs all the time, silent at first; null until it is loaded. */
  loop(name: SoundName): Loop | null;
  /** One is by a haven's gate or behind it (true): what is heard in there is fetched, once. Or far away again: it is let go of. */
  within(on: boolean): void;
  /** A sound as it is, for whoever sends it a way of its own; undefined until it is loaded. */
  raw(name: SoundName | InsideName): AudioBuffer | undefined;
}

export function createSamples(ctx: AudioContext, out: AudioNode): Samples {
  const ready = new Map<SoundName, AudioBuffer>(), loops = new Map<SoundName, Loop>();
  void (async () => {
    // One after the other: the first flight needs the computer for other things.
    for (const name of SOUNDS) {
      try { const b = await ctx.decodeAudioData(await bytes(name)); ready.set(name, LOOPS.has(name) ? seamless(ctx, b) : b); } catch { /* the live sound has to do */ }
    }
  })();
  const inside = new Map<InsideName, AudioBuffer>(), missing = new Set<InsideName>();
  let wanted = false, busy = false;
  async function fetchInside(): Promise<void> {
    if (busy) return;
    busy = true;
    // (Asked anew each time: it may have been let go of meanwhile, and be wanted again.)
    for (let name: InsideName | undefined; wanted && (name = INSIDE.find((n) => !inside.has(n) && !missing.has(n)));) {
      try { const b = await unpack(ctx, name); if (wanted) inside.set(name, name === "in-fire" || name === "in-wheel" ? seamless(ctx, b) : b); } catch { missing.add(name); }
    }
    busy = false;
  }
  const chain = (volume: number, pan: number): [GainNode, StereoPannerNode] => {
    const g = ctx.createGain(), p = ctx.createStereoPanner();
    g.gain.value = volume; p.pan.value = pan;
    g.connect(p).connect(out);
    return [g, p];
  };
  return {
    has: (name) => ready.has(name),
    within(on) { if (on === wanted) return; wanted = on; if (on) { missing.clear(); void fetchInside(); } else inside.clear(); },
    raw: (name) => ready.get(name as SoundName) ?? inside.get(name as InsideName),
    play(name, volume, rate = 1, pan = 0, delay = 0) {
      const b = ready.get(name);
      if (!b || volume < 0.004) return;
      const s = ctx.createBufferSource(), [g, p] = chain(volume, pan);
      s.buffer = b; s.playbackRate.value = rate; s.connect(g);
      s.onended = () => { g.disconnect(); p.disconnect(); };
      s.start(ctx.currentTime + delay);
    },
    loop(name) {
      const old = loops.get(name), b = ready.get(name);
      if (old || !b) return old ?? null;
      const source = ctx.createBufferSource(), [gain, pan] = chain(0, 0);
      source.buffer = b; source.loop = true; source.connect(gain); source.start(0, Math.random() * b.duration);
      const l = { gain, pan, source };
      loops.set(name, l);
      return l;
    },
  };
}
