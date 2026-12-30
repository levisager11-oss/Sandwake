// What can be known without ears of what one hears inside a haven.
import { afterEach, describe, expect, it } from "vitest";
import { createInside, createTalk, echoed, straight, voiceOf, type Means, type Room } from "../src/audio/inside";
import { createConductor, type Piece as Tune } from "../src/audio/music";
import { createSamples, INSIDE, seamless, SOUNDS } from "../src/audio/samples";
import { SMALL, TONGUE, type Mood } from "../src/audio/tongue";

// (The game knows no types of Node, and should not.)
const node = (name: string): any => (globalThis as any).process.getBuiltinModule(name), { existsSync, readFileSync, statSync } = node("fs"), { spawnSync } = node("child_process");
const file = (name: string): string => new URL(`../public/audio/${name}.mp3`, import.meta.url).pathname;
const MOODS: Mood[] = ["greets", "mutters", "calls", "laughs", "hums", "hushes", "thinks", "agrees"];
/** How long an mp3 is (s), counted frame by frame. */
function lengthOf(name: string): number {
  const b = readFileSync(file(name)), RATES = [44100, 48000, 32000], V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  let i = b.toString("latin1", 0, 3) === "ID3" ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0, s = 0;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
    const v1 = (b[i + 1] >> 3 & 3) === 3, kbps = (v1 ? V1 : V2)[b[i + 2] >> 4], rate = RATES[b[i + 2] >> 2 & 3] / (v1 ? 1 : 2), n = v1 ? 1152 : 576;
    if (!kbps || !rate) { i++; continue; } s += n / rate; i += Math.floor(n / 8 * kbps * 1000 / rate) + (b[i + 2] >> 1 & 1);
  }
  return s;
}

// --- A context that makes no sound and remembers what it was told ---------------------------------
interface Node { kind: string; to: Node[]; [k: string]: any }
function silent(): { ctx: AudioContext; made: Node[] } {
  const made: Node[] = [], param = (value = 0): any => ({ value, setTargetAtTime(v: number) { this.value = v; }, setValueAtTime(v: number) { this.value = v; }, linearRampToValueAtTime(v: number) { this.value = v; }, exponentialRampToValueAtTime(v: number) { this.top = Math.max(this.top ?? 0, v); }, cancelScheduledValues() {} });
  const node = (kind: string, more = {}): Node => { const n: Node = { kind, to: [], connect(x: Node) { this.to.push(x); return x; }, disconnect() { this.to = []; }, ...more }; made.push(n); return n; };
  const buffer = (ch: number, length: number, sampleRate: number): any => { const d = Array.from({ length: ch }, () => new Float32Array(length)); return { numberOfChannels: ch, length, sampleRate, duration: length / sampleRate, getChannelData: (k: number) => d[k] }; };
  const ctx = { currentTime: 0, sampleRate: 8000, createBuffer: buffer, createGain: () => node("gain", { gain: param(1) }), createBiquadFilter: () => node("filter", { frequency: param(350), Q: param(1) }), createStereoPanner: () => node("pan", { pan: param() }), createConvolver: () => node("walls"),
    createBufferSource: () => node("source", { playbackRate: param(1), start() {}, stop(this: Node) { this.stopped = true; } }), createOscillator: () => node("tone", { frequency: param(440), start() {}, stop() {} }), decodeAudioData: async () => buffer(1, 8000 * 3, 8000) };
  return { ctx: ctx as unknown as AudioContext, made };
}
const means = (ctx: AudioContext, there: boolean): Means => ({ ctx, out: ctx.createGain(), hiss: ctx.createBuffer(1, 48000, 8000), samples: { has: () => there, play() {}, loop: () => null, within() {}, raw: () => there ? ctx.createBuffer(1, 8000 * 45, 8000) : undefined } });

describe("the recordings", () => {
  it("are there, all of them together under 920 KB, the music for resting under 1.5 MB", () => {
    for (const n of [...SOUNDS, ...INSIDE]) expect(existsSync(file(n)), n).toBe(true);
    expect(INSIDE.reduce((s, n) => s + statSync(file(n)).size, 0)).toBeLessThan(920_000); expect(statSync(file("in-rest")).size).toBeLessThan(1_500_000);
    const s = lengthOf("in-rest"); expect(s).toBeGreaterThan(90); expect(s).toBeLessThan(130);
  });
  it("the tables fit the files: no piece over the end, none into the next, a breath of silence between them", () => {
    const check = (name: string, all: (readonly [number, number, ...unknown[]])[]): void => { const s = lengthOf(name); let end = 0; for (const [from, long] of all) { expect(from, `${name} ${from}`).toBeGreaterThan(end + (end ? 0.15 : 0.05)); expect(long).toBeGreaterThan(0.1); end = from + long; } expect(end).toBeLessThan(s); expect(s - end).toBeLessThan(0.6); };
    TONGUE.forEach((v, k) => check(`in-voice-${k + 1}`, MOODS.flatMap((m) => [...v[m]]))); check("in-small", [...SMALL.pour, ...SMALL.cloth, ...SMALL.stone]); expect(INSIDE.filter((n) => n.startsWith("in-voice")).length).toBe(TONGUE.length);
  });
  it("every voice has at least two pieces for every mood, most of them for muttering, none longer than four seconds", () => {
    expect(TONGUE.length).toBe(6);
    for (const v of TONGUE) { for (const m of MOODS) { expect(v[m].length).toBeGreaterThan(1); for (const [, long] of v[m]) expect(long).toBeLessThan(4); } expect(v.mutters.length).toBeGreaterThan(3); }
  });
  it("the language keeps to its own sounds: nothing bursts from the lips, and there are enough different things to say", () => {
    const said = new Set(TONGUE.flatMap((v) => MOODS.flatMap((m) => v[m].map((p) => p[2])))); expect(said.size).toBeGreaterThan(48);
    for (const s of said) expect(s, s).toMatch(/^[aeoøumnlvwyfsh ,!…-]+$/); // (of s and h only sh, h and what is breathed)
    for (const s of said) expect(s.replaceAll("sh", ""), s).not.toContain("s");
  });
  // Only where ffmpeg is at hand: how loud each piece is, and that it is still before and after.
  it.skipIf(spawnSync("ffmpeg", ["-version"]).status !== 0)("no voice is louder than the others, no piece is cut into, and nothing is as loud as can be", () => {
    const rate = 24000, loudness: number[] = [];
    TONGUE.forEach((v, k) => {
      const x = new Float32Array(new Uint8Array(spawnSync("ffmpeg", ["-v", "error", "-i", file(`in-voice-${k + 1}`), "-ac", "1", "-ar", String(rate), "-f", "f32le", "-"], { maxBuffer: 1 << 26 }).stdout).buffer), rms = (a: number, b: number): number => { let s = 0; const i = Math.floor(a * rate), j = Math.floor(b * rate); for (let q = i; q < j; q++) s += x[q] ** 2; return 10 * Math.log10(s / (j - i) + 1e-12); };
      const own: number[] = []; for (const m of MOODS) for (const [from, long, says] of v[m]) { expect(rms(from - 0.08, from - 0.02), `before ${k + 1} ${says}`).toBeLessThan(-50); expect(rms(from + long + 0.03, from + long + 0.1), `after ${k + 1} ${says}`).toBeLessThan(-50); own.push(rms(from, from + long)); }
      loudness.push(own.reduce((a, b) => a + b) / own.length); let top = 0; for (const q of x) top = Math.max(top, Math.abs(q)); expect(top).toBeLessThan(1);
    });
    expect(Math.max(...loudness) - Math.min(...loudness)).toBeLessThan(4);
  });
});

describe("loading", () => {
  const g = globalThis as any, had = { fetch: g.fetch, document: g.document };
  afterEach(() => { g.fetch = had.fetch; g.document = had.document; });
  it("nothing from inside is fetched with the game; it is once one stands there, one file after the other, and it is let go of again", async () => {
    const asked: string[] = []; g.document = { baseURI: "http://x/" }; g.fetch = async (u: URL) => { asked.push(u.pathname.split("/").pop()!.replace(".mp3", "")); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
    const { ctx } = silent(), s = createSamples(ctx, ctx.createGain()), later = (): Promise<void> => new Promise((r) => setTimeout(r, 30)); await later();
    expect(asked).toEqual([...SOUNDS]); expect(asked.some((n) => n.startsWith("in-"))).toBe(false); expect(s.raw("in-fire")).toBeUndefined();
    s.within(true); s.within(true); await later(); expect(asked.slice(SOUNDS.length)).toEqual([...INSIDE]); for (const n of INSIDE) expect(s.raw(n), n).toBeDefined();
    s.within(false); expect(s.raw("in-voice-1")).toBeUndefined(); s.within(true); await later(); expect(s.raw("in-voice-1")).toBeDefined();
  });
  it("a loop has no edge where it begins again", () => {
    const { ctx } = silent(), b = ctx.createBuffer(1, 32000, 8000), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.sin(i * 0.05);
    const y = seamless(ctx, b).getChannelData(0); expect(Math.abs(y[0] - y[y.length - 1])).toBeLessThan(0.06);
  });
});

describe("who speaks when", () => {
  it("nobody says the same twice in a row, whatever the dice do", () => {
    for (const dice of [Math.random, () => 0, () => 0.999]) for (let v = 0; v < TONGUE.length; v++) for (const m of MOODS) { const t = createTalk(dice); let last: unknown = null; for (let k = 0; k < 40; k++) { const p = t.says(v, m, 0.5, k * 10); expect(p).not.toBeNull(); expect(p).not.toBe(last); last = p; } }
  });
  it("two sentences are never said over each other, but one may laugh, hum or nod along; and never do more than two speak", () => {
    const t = createTalk(() => 0), long = t.says(0, "mutters", 0.5, 0)![1]; expect(t.says(1, "greets", 0.5, 0.5)).toBeNull(); expect(t.says(0, "laughs", 0.5, 0.5)).toBeNull(); // (nobody has two mouths)
    expect(t.says(1, "agrees", 0.5, 0.5)).not.toBeNull(); expect(t.many(0.6)).toBe(2); expect(t.says(2, "laughs", 0.5, 0.6)).toBeNull(); expect(t.says(3, "greets", 0.5, long - 0.2)).not.toBeNull();
    const u = createTalk(() => 0); u.says(0, "mutters", 0.05, 0); expect(u.says(1, "greets", 0.9, 0.2)).not.toBeNull(); // somebody far away does not keep anybody from greeting
  });
  it("in a room full of people that all want to speak there is as much silence and overlap as among people", () => {
    const t = createTalk(); let two = 0, one = 0, n = 0; for (let s = 0; s < 600; s += 0.1, n++) { if (Math.random() < 0.05) t.says(Math.floor(Math.random() * 10), MOODS[Math.floor(Math.random() * 8)], 0.3 + 0.5 * Math.random(), s); const k = t.many(s); expect(k).toBeLessThan(3); if (k === 2) two++; else if (k) one++; }
    expect(two / n).toBeLessThan(0.3); expect(one / n).toBeGreaterThan(0.2);
  });
  it("there can be more people than voices, each a little different", () => { expect(voiceOf(2)).toEqual({ file: 2, high: 1 }); expect(voiceOf(8).file).toBe(2); expect(voiceOf(8).high).not.toBe(1); expect(voiceOf(14).high).not.toBe(voiceOf(8).high); });
});

describe("from where it comes", () => {
  it("everything gets lower with distance; the echo hardly in a hall, and there is next to none between cloths", () => {
    for (let far = 1; far < 30; far++) { expect(straight(far + 1, 2.5)).toBeLessThan(straight(far, 2.5)); expect(echoed(far + 1, 1)).toBeLessThan(echoed(far, 1)); }
    expect(echoed(1, 1)).toBeLessThan(straight(1, 2.5)); expect(echoed(15, 1)).toBeGreaterThan(straight(15, 2.5)); expect(echoed(3, 0)).toBeLessThan(echoed(3, 1) / 5);
  });
  const room = (sources: Room["sources"], size = 1): Room => ({ size, sources });
  /** What the one piece that was played last goes through on its way. */
  function wayOf(made: Node[]): { side: number; dry: number; dull: number } { const s = made.filter((n) => n.kind === "source" && !n.loop).at(-1)!, tone = s.to[0].to[0], pan = tone.to[0], dry = pan.to[0]; return { side: pan.pan.value, dry: dry.gain.value, dull: tone.frequency.value }; }
  it("a voice comes from the side of whoever speaks, lower and duller from far away; far enough, not at all", () => {
    const at = (far: number, side: number): { side: number; dry: number; dull: number } | null => { const { ctx, made } = silent(), m = means(ctx, true), i = createInside(); i.step(m, room([], 0), 0, 0.016, true); return i.says(m, 0, "mutters", far, side) > 0 ? wayOf(made) : null; };
    const near = at(1.5, -0.8)!, off = at(9, 0.8)!; expect(near.side).toBeLessThan(-0.5); expect(off.side).toBeGreaterThan(0.5); expect(off.dry).toBeLessThan(near.dry / 3); expect(off.dull).toBeLessThan(near.dull); expect(at(80, 0)).toBeNull();
  });
  it("whoever is not in a room hears nobody, and neither does whoever has no voices yet", () => {
    const { ctx } = silent(), i = createInside(), m = means(ctx, true); expect(i.says(m, 0, "greets", 1, 0)).toBe(0); i.step(m, room([]), 0, 0.016, true); expect(i.says(m, 0, "greets", 1, 0)).toBeGreaterThan(0.4); expect(i.says(means(ctx, false), 1, "laughs", 1, 0)).toBe(0);
  });
  it("two fires sound as one, between them; what is switched off gets still; and all of it ends when one goes out", () => {
    const { ctx, made } = silent(), i = createInside(), m = means(ctx, true), c = ctx as unknown as { currentTime: number }, all = ["fire", "well", "wheel", "draught", "bubbling", "sleeper"] as const;
    i.step(m, room([{ kind: "fire", far: 3, side: -0.8, much: 1 }, { kind: "fire", far: 3, side: 0.8, much: 1 }]), 0, 0.016, true); const pans = made.filter((n) => n.kind === "pan"); expect(Math.abs(pans.at(-1)!.pan.value)).toBeLessThan(0.01);
    for (let k = 0; k < 900; k++) { c.currentTime += 0.016; i.step(m, room(all.map((kind, j) => ({ kind, far: 2 + j, side: 0.1 * j, much: 0.8 }))), k > 400 ? 1 : 0, 0.016, true); } const loops = made.filter((n) => n.loop); expect(loops.length).toBeGreaterThan(10); expect(loops.length).toBeLessThan(24);
    for (let k = 0; k < 120; k++) { c.currentTime += 0.016; i.step(m, null, 0, 0.016, true); } expect(loops.every((n) => n.stopped)).toBe(true);
  });
  it("without the recordings everything but the voices is still heard", () => {
    const { ctx, made } = silent(), i = createInside(), m = means(ctx, false); i.step(m, room([{ kind: "fire", far: 1, side: 0, much: 1 }, { kind: "wheel", far: 1, side: 0, much: 1 }]), 0, 0.016, true);
    for (const w of ["stone", "lift", "catch", "cloth", "pour", "sit", "rise", "tile", "wood", "dust"] as const) { const n = made.length; i.once(m, w, 1, 0.2); expect(made.slice(n).filter((x) => x.kind === "source" || x.kind === "tone").length, w).toBeGreaterThan(0); }
  });
});

describe("the music for resting", () => {
  /** What is heard when. */
  function play(seconds: number, resting: (t: number) => boolean | "sea", inside: (t: number) => boolean = () => true): { t: number; piece: Tune }[] {
    const c = createConductor(), heard: { t: number; piece: Tune }[] = []; let last: Tune = null, since = 0;
    for (let t = 0; t < seconds; t += 0.1) { const over = last !== null && since > 115, p = c.step({ flying: true, landed: true, ahead: 1e9, room: inside(t) ? {} : null, rest: resting(t) }, 0.1, over); if (p !== last || over) { heard.push({ t: Math.round(t), piece: p }); since = 0; last = p; } since += 0.1; }
    return heard;
  }
  it("inside the desert's music goes, and there is none until one rests", () => { const h = play(200, () => false, (t) => t > 60); expect(h.filter((x) => x.t > 60 && x.piece)).toEqual([]); });
  it("comes two breaths after one has sat down, goes when one gets up, and comes again a while after it has ended", () => {
    const h = play(300, (t) => t > 20 && t < 240); expect(h[0]).toMatchObject({ t: 22, piece: "rest" }); expect(h[1]).toMatchObject({ piece: null }); expect(h[2].piece).toBe("rest"); expect(h[2].t - h[1].t).toBeGreaterThan(14); expect(h.at(-1)).toMatchObject({ t: 240, piece: null });
  });
  it("on the last sea first only the oars are heard, then its own piece, once, and long nothing again; ashore it goes", () => { const h = play(420, (t) => t > 10 && t < 360 ? "sea" : false); expect(h[0]).toMatchObject({ t: 24, piece: "sea" }); expect(h[1]).toMatchObject({ piece: null }); expect(h[2].piece).toBe("sea"); expect(h[2].t - h[1].t).toBeGreaterThan(70); expect(h.at(-1)!.piece).toBe(null); expect(h.at(-1)!.t).toBeLessThanOrEqual(361); });
  it("outside again it is quiet for a while", () => { const h = play(160, (t) => t > 20, (t) => t < 60); expect(h.find((x) => x.t >= 60)).toMatchObject({ t: 60, piece: null }); expect(h.find((x) => x.t > 60 && x.piece)!.t).toBeGreaterThan(80); });
});
