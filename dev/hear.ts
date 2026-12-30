// A page for hearing what is inside a haven, without a haven: the size of the room, what is in it, who speaks and in what mood, what hands do, resting, a storm over the roof.
// From outside through `window.hear`: render(what, seconds) plays a scene for nobody, as fast as it can be worked out, and gives back how loud it is, where its tones lie, and how it lies between left and right.
import { createSound, type Around, type Mood, type Once, type Source, type SourceKind } from "../src/audio";
import type { Foot } from "../src/audio/foot";
import { createInside, type Room } from "../src/audio/inside";
import { createSamples } from "../src/audio/samples";
import { TONGUE } from "../src/audio/tongue";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";

const KINDS: SourceKind[] = ["fire", "well", "wheel", "draught", "bubbling", "sleeper"], MOODS: Mood[] = ["greets", "mutters", "calls", "laughs", "hums", "hushes", "thinks", "agrees"];
const ONCE: Once[] = ["stone", "lift", "catch", "cloth", "pour", "sit", "rise", "tile", "wood", "dust"], WHO = ["old man", "old woman", "deep man", "warm woman", "young man", "young woman"];
const sound = createSound(), flight = createFlight(HERON, { x: 0, z: 0, y: 0, heading: 0, speed: 0 }), page = document.getElementById("page")!;
const foot: Foot = { pace: 0, breath: 0, slide: 0, steps: 0, deep: 0, works: null, indoors: 1, floor: "sand", hard: 1 }, room: Room & { sources: Source[] } = { size: 1, sources: [] };
const around: Around = { ahead: 1e9, inside: 0, stormSide: 0, table: 1e9, tableSide: 0, haven: null, flying: true, landed: true, cabin: false, foot, golden: false, flash: 0, rock: 999, rockSide: 0, hunted: false, hunter: 9e9, hunterSide: 0, hunterPower: 0, hunterPhase: 0, hunterReady: 0, room, rest: false };
let voice = 0, far = 2.5, side = 0, walks = 0, stride = 0, storm = 0, company = false, next = 0;

const row = (title: string): HTMLElement => { const h = document.createElement("h2"), d = document.createElement("div"); h.textContent = title; page.append(h, d); return d; };
function button(at: HTMLElement, text: string, does: (b: HTMLButtonElement) => void): HTMLButtonElement { const b = document.createElement("button"); b.textContent = text; b.onclick = () => { sound.wake(); does(b); }; at.append(b); return b; }
function choice(at: HTMLElement, texts: string[], first: number, does: (k: number) => void): void { const all = texts.map((t, k) => button(at, t, () => { all.forEach((b, j) => b.classList.toggle("on", j === k)); does(k); })); all[first].classList.add("on"); }
function slider(at: HTMLElement, text: string, min: number, max: number, value: number, does: (v: number) => void): void { const l = document.createElement("label"), i = document.createElement("input"), n = document.createElement("span"); i.type = "range"; i.min = String(min); i.max = String(max); i.step = "0.01"; i.value = String(value); n.textContent = value.toFixed(1); i.oninput = () => { does(+i.value); n.textContent = (+i.value).toFixed(1); }; l.append(text, i, n); at.append(l); }

choice(row("Room"), ["great hall", "hearth", "small room full of cloth", "outside"], 0, (k) => { around.room = k === 3 ? null : room; room.size = [1, 0.5, 0, 1][k]; foot.indoors = k === 3 ? 0 : 1; });
const where = row("Where: whoever speaks, what hands do, and whatever is switched on next"); slider(where, "far (m)", 0, 25, far, (v) => { far = v; }); slider(where, "side", -1, 1, side, (v) => { side = v; });
const things = row("What is in it"); for (const kind of KINDS) button(things, kind, (b) => { const at = room.sources.findIndex((s) => s.kind === kind); if (at >= 0) room.sources.splice(at, 1); else room.sources.push({ kind, far, side, much: 0.8 }); b.classList.toggle("on", at < 0); });
choice(row("Who"), WHO, 0, (k) => { voice = k; });
const moods = row("Says"), said = document.createElement("div"); said.id = "said";
for (const mood of MOODS) button(moods, mood, () => { const s = sound.says(voice, mood, far, side); said.textContent = s ? `${WHO[voice]} ${mood}: ${s.toFixed(2)} s` : "(not now, not heard, or not loaded yet)"; }); page.append(said);
button(moods, "a room full of people", (b) => { company = !company; b.classList.toggle("on", company); });
const hands = row("Once"); for (const what of ONCE) button(hands, what, () => sound.once(what, far, side, 0.6));
const own = row("Oneself"); choice(own, ["stands", "walks", "runs"], 0, (k) => { walks = [0, 1.7, 4.6][k]; }); button(own, "rests", (b) => { around.rest = !around.rest; b.classList.toggle("on", around.rest); }); button(own, "a storm passes over", () => { storm = 24; });

let before = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - before) / 1000); before = now; storm = Math.max(0, storm - dt); around.inside = Math.sin(Math.min(1, storm / 24) * Math.PI) ** 2;
  stride += walks * dt; foot.pace = walks; foot.steps = stride > (walks > 3 ? 1.3 : 0.75) ? 1 : 0; if (foot.steps) stride = 0;
  // People as they are: somebody says something every few seconds, and sometimes somebody answers.
  if (company && (next -= dt) < 0) { const who = Math.floor(Math.random() * 9), mood = (["mutters", "mutters", "greets", "thinks", "hums", "laughs", "agrees", "calls"] as Mood[])[Math.floor(Math.random() ** 1.6 * 8)]; const s = sound.says(who, mood, 1.5 + who * 1.4, Math.sin(who * 2.4)); next = s ? s * 0.5 + Math.random() * 3.5 : 0.4; }
  sound.update(flight, dt, around); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- Without ears --------------------------------------------------------------------------------
interface Scene { size?: number; sources?: Source[]; storm?: number; walks?: number; says?: { at: number; voice: number; mood: Mood; far: number; side: number }[]; once?: { at: number; what: Once; far: number; side: number; hard?: number }[] }
/** Decibels of a stretch, and how much of it lies below 200 Hz, between, and above 4 kHz. */
function numbers(b: AudioBuffer, from = 0, to = b.duration): Record<string, number> {
  const l = b.getChannelData(0), r = b.getChannelData(b.numberOfChannels - 1), i0 = Math.floor(from * b.sampleRate), i1 = Math.min(l.length, Math.floor(to * b.sampleRate)), k = [200, 4000].map((f) => 1 - Math.exp(-2 * Math.PI * f / b.sampleRate));
  let peak = 0, sl = 0, sr = 0, low = 0, mid = 0, a = 0, a2 = 0, c = 0, c2 = 0, jump = 0;
  for (let i = i0; i < i1; i++) { const m = 0.5 * (l[i] + r[i]); peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); sl += l[i] ** 2; sr += r[i] ** 2; a += (m - a) * k[0]; a2 += (a - a2) * k[0]; c += (m - c) * k[1]; c2 += (c - c2) * k[1]; low += a2 * a2; mid += (c2 - a2) ** 2; if (i > i0) jump = Math.max(jump, Math.abs(l[i] - l[i - 1])); }
  const n = Math.max(1, i1 - i0), db = (v: number): number => +(10 * Math.log10(v + 1e-12)).toFixed(1), all = (sl + sr) / 2 / n; return { rms: db(all), peak: db(peak * peak), left: db(sl / n), right: db(sr / n), low: +(100 * low / n / (all + 1e-12)).toFixed(0), mid: +(100 * mid / n / (all + 1e-12)).toFixed(0), jump: +jump.toFixed(3) };
}
async function render(scene: Scene, seconds: number, cuts: [number, number][] = []): Promise<unknown> {
  const rate = 48000, ctx = new OfflineAudioContext(2, rate * seconds, rate), out = ctx.createGain(); out.gain.value = 0.85; out.connect(ctx.destination);
  const n = rate * 6, hiss = ctx.createBuffer(1, n, rate), d = hiss.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + 0.029 * w; b = 0.985 * b + 0.032 * w; c = 0.95 * c + 0.048 * w; d[i] = (a + b + c + w * 0.05) * 1.6; }
  const samples = createSamples(ctx as unknown as AudioContext, ctx.createGain()); samples.within(true); for (let i = 0; i < 400 && !(samples.raw("in-voice-6") && samples.raw("wall")); i++) await new Promise((r) => setTimeout(r, 25));
  const inside = createInside(), means = { ctx, out, hiss, samples }, world: Room = { size: scene.size ?? 1, sources: scene.sources ?? [] }, dt = 1 / 30, told: number[] = [], feet: Foot = { ...foot, pace: scene.walks ?? 0 }; let gone = 0, left = 1;
  const says = [...scene.says ?? []], once = [...scene.once ?? []], tick = (t: number): void => {
    inside.step(means, world, scene.storm ?? 0, dt, true); gone += feet.pace * dt; if (gone > 0.75 && feet.pace) { gone = 0; left = -left; inside.tread(means, feet, left); }
    while (says[0]?.at <= t) { const s = says.shift()!; told.push(+inside.says(means, s.voice, s.mood, s.far, s.side).toFixed(2)); } while (once[0]?.at <= t) { const o = once.shift()!; inside.once(means, o.what, o.far, o.side, o.hard); }
  };
  tick(0); for (let t = dt; t < seconds - 0.05; t += dt) { const at = t; void ctx.suspend(at).then(() => { tick(at); void ctx.resume(); }); }
  const got = await ctx.startRendering(); return { all: numbers(got), cuts: cuts.map(([p, q]) => numbers(got, p, q)), told };
}
async function rawOf(names: string[]): Promise<Record<string, unknown>> { const o: Record<string, unknown> = {}; for (const n of names) { const b = await new OfflineAudioContext(2, 1, 24000).decodeAudioData(await (await fetch(`/audio/${n}.mp3`)).arrayBuffer()); const x = b.getChannelData(0); let first = 0; while (first < x.length && Math.abs(x[first]) < 0.004) first++; o[n] = { seconds: +b.duration.toFixed(3), begins: +(first / b.sampleRate).toFixed(3), ...numbers(b) }; } return o; }
(window as unknown as { hear: unknown }).hear = { render, rawOf, sound, around, tongue: TONGUE };
