// Finds out, all by itself and in real flight, what the other lands cost a device: whether building their shaders holds up
// the picture, and how long a picture takes on their borders and inside. Only in builds for testing.
import { havensNear, type Haven } from "../world/havens";
import { BEGINNINGS, LANDS, type Land } from "../world/lands";
import { kindBehind, type Behind } from "../inside/kinds";
import type { Object3D } from "three";
import type { LandscapeStage, Quality } from "./stage";

export const nextFrame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));

/** Some seconds of flight: every picture, how long it took from the one before (ms) and how long the processor worked. `held`: what was going on where one was held up. */
export interface Flown { ms: number[]; work: number[]; held?: string[] }
/** What a graphics card has been given so far, and a picture's work: what changes while the picture stands still is the likely cause. */
export interface Given { programs: number; geometries: number; textures: number; strips: number; work: number }
/** Longer than this (ms) one sees the picture stand still. */
export const STILL = 45;
/** One long picture: when in the flight, how long, the processor's part, and what was new in it. */
export const heldBy = (at: number, ms: number, was: Given, is: Given): string => at.toFixed(1) + "s " + ms.toFixed(0) + "ms (work " + is.work.toFixed(0)
  + (["programs", "geometries", "textures"] as const).map((k) => is[k] !== was[k] ? ", " + k + " " + (is[k] > was[k] ? "+" : "") + (is[k] - was[k]) : "").join("") + (is.strips ? ", strips " + is.strips : "") + ")";

export interface Subject {
  stage: LandscapeStage;
  /** Takes the aircraft to a place over the ground, from where it flies on by itself. */
  put(x: number, z: number, heading: number, up: number): void;
  /** Lets it fly by itself, drawn the way the game does it. `until`: ends early once this is so. */
  fly(seconds: number, until?: () => boolean): Promise<Flown>;
  /** Another hour of the day; null: the one it was. Tells which that was. (At night other things are drawn than by day, and dearer ones.) */
  hour(h: number | null): number;
  /** One haven of every kind that has an inside. */
  insides(): Behind[];
  /** Into a haven and once through its hall: after how long (ms) the way in was open, the pictures while it was made ready, walking about, and looking up. null: it stays shut. */
  visit(b: Behind, fly: Subject["fly"], /** Only the hall, and only walking about. */ short?: boolean): Promise<{ ready: number; making: Flown; walks: Flown; up: Flown; /** The rooms round the hall, one after the other, and a storm over the roof. */ rooms: [string, Flown][] } | null>;
  /** Towards the graveyard of whales, over it and low between the bones, some 25 seconds: its row. */
  yard?(fly: Subject["fly"]): Promise<string>;
  /** Onto the ship that flies, about on it and off again, some 35 seconds: its row. */
  ship?(fly: Subject["fly"]): Promise<string>;
  /** Past the whale, some 25 seconds: its row. */
  whale?(fly: Subject["fly"]): Promise<string>;
  /** Into its belly, about in it and out again, some 20 seconds, never more than 38: its row. */
  belly?(fly: Subject["fly"]): Promise<string>;
}

export const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const share = (l: number[], k: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))] ?? 0;
/** The mean, what 99 of 100 stay under, the longest, how many came late; and the processor's part. */
export const told = (f: Flown): string => mean(f.ms).toFixed(1) + "/" + share(f.ms, 0.99).toFixed(0) + "/" + Math.max(0, ...f.ms).toFixed(0) + " " + Math.round(100 * f.ms.filter((ms) => ms > 24).length / Math.max(1, f.ms.length)) + "% w" + mean(f.work).toFixed(1) + (f.held?.length ? " [held " + f.held.join("; ") + "]" : "");
/** A picture that takes longer than this on the average (ms) does not come 60 times a second. */
export const SMOOTH = 17.6, /** By day, and at night: both always the same, or two measurements cannot be compared. */ DAY = 13, NIGHT = 21.2;
/** Something of a picture that can be left out for a while; `off` gives back what puts it in again. */
export interface Less { name: string; off(): () => void }
/** Things that are not drawn meanwhile, whatever is set for them with every picture. */
export const without = (name: string, things: () => readonly (Object3D | null | undefined)[]): Less => ({ name, off() { const was = new Map<Object3D, number>(); for (const t of things()) t?.traverse((o) => { if (!was.has(o)) { was.set(o, o.layers.mask); o.layers.mask = 0; } }); return () => { for (const [o, mask] of was) o.layers.mask = mask; }; } });
/** What every picture out there is made of. */
export const usual = (stage: LandscapeStage): Less[] => [without("sand", () => [stage.parts.sand]), without("sky", () => [stage.parts.sky]), without("stones", () => [stage.parts.stones]), without("far things", () => stage.still), without("aircraft", () => [stage.caster]),
  ...(["shadow", "glow", "rays"] as const).map((k): Less => ({ name: k, off() { stage.probe[k] = false; return () => { stage.probe[k] = true; }; } })), { name: "three quarters of the pixels", off() { const level = stage.numbers.quality; stage.force(level > 2 ? 120 : level > 1 ? 104 : 88, 4, 0.5); return () => stage.setQuality(level); } }];
/**
 * What a place costs that is not smooth, asked of the device itself: one and the same picture, held still, without one part of it after the other, and whole again in between (a phone grows warm meanwhile). Says nothing more where it is smooth.
 * (No computer without that graphics card can tell: drawn by a processor every branch of a shader is worked out, also those a card leaves out, and what saves a phone half its work looked dearer there than before.)
 */
export async function blames(hold: (seconds: number) => Promise<Flown>, parts: readonly Less[]): Promise<string> {
  await hold(0.3); const first = mean((await hold(0.9)).ms); if (first <= SMOOTH) return "held still " + first.toFixed(1); const whole = [first], out: string[] = [];
  for (const p of parts) { const on = p.off(); let less = 0; try { await hold(0.25); less = mean((await hold(0.8)).ms); } finally { on(); } await hold(0.25); whole.push(mean((await hold(0.6)).ms)); out.push(p.name + " " + less.toFixed(1)); }
  return "held still " + first.toFixed(1) + ", between " + Math.min(...whole).toFixed(1) + " and " + Math.max(...whole).toFixed(1) + "; without " + out.join(", ");
}
/** How long a land waits between being built and being drawn for the first time (s), to learn whether that makes a difference. */
const WAITS: Record<Land, number> = { salt: 0, black: 3, canyon: 0, coast: 8 };
/** Over the dunes between 24 and 40 km away from every other land. */
const HOME = { x: 3000, z: -8000 };

/** The nearest haven of a land (null: of the dunes) people live in. */
function nearestWarm(land: Land | null, x: number, z: number): Haven | null {
  const far = (h: Haven): number => Math.hypot(h.x - x, h.z - z);
  for (const r of [14000, 26000]) { const all = havensNear(x, z, r).filter((h) => h.land === land && h.temper === "warm").sort((a, b) => far(a) - far(b)); if (all.length) return all[0]; }
  return null;
}

/** `brief`: only the dunes and what is new, which takes some three minutes instead of ten. */
export async function measure({ stage, put, fly, visit, insides, hour, yard, ship, whale, belly }: Subject, say: (text: string) => void, brief = false): Promise<string> {
  const lines: string[] = [], paced = stage.probe.pace, once: [string, () => Promise<string>][] = [];
  let at = 0;
  const step = (name: string, more = false): void => say((more ? at : ++at) + " / " + ((brief ? 2 : 4 + LANDS.length * 4) + (yard ? 1 : 0) + (ship ? 1 : 0) + (whale ? 1 : 0) + (belly ? 1 : 0)) + "  " + name);
  const state = (l: Land): string => stage.numbers.lands[l];
  try {
    stage.probe.pace = false; lines.push("at " + DAY + " and " + NIGHT + " o'clock (it was " + hour(DAY).toFixed(1) + ")");
    // (At full sharpness: what a small picture takes says nothing about how sharp a land can be.)
    // (And not on the lowest level, on which a phone may just have ended: what it could do is the question.)
    const from = stage.numbers.scale, was0 = stage.numbers.quality; stage.setQuality(Math.max(1, was0) as Quality);
    put(HOME.x, HOME.z, 0.6, 150);
    step("dunes"); await fly(4);
    lines.push("L" + stage.numbers.quality + " " + stage.numbers.width + "×" + stage.numbers.height + " (it was L" + was0 + "×" + from.toFixed(2) + "), dunes " + told(await fly(8)));
    for (const land of brief ? [] : LANDS) {
      const b = BEGINNINGS[land], was = state(land), out: string[] = [];
      put(HOME.x, HOME.z, 0.6 + LANDS.indexOf(land), 150); await fly(2.5);
      step(land + ", building");
      const before = await fly(4), from = performance.now();
      let ready = 0;
      void stage.near(b.x, b.z).then(() => { ready = performance.now(); });
      const during = await fly(12, () => ready > 0 && performance.now() - ready > 300);
      // Then a triangle of it is drawn for the first time, with each of its shaders. Does it help to leave the graphics card some time before that?
      const wait = was === "ready" ? 0 : WAITS[land], told0 = stage.numbers.firsts.length;
      if (wait) await fly(wait);
      stage.rest = true; const drawn = await fly(6, () => state(land) === "ready" && stage.numbers.firsts.length > told0 + 1 || was === "ready"); stage.rest = false;
      out.push(was + ">" + state(land) + " in " + (ready ? (ready - from).toFixed(0) : "more than 12000") + " ms", "before " + told(before), "building " + told(during) + " late: " + (during.ms.map((ms, i) => ms > 24 ? i + ":" + ms.toFixed(0) : "").filter(Boolean).slice(0, 12).join(" ") || "none"));
      if (was !== "ready") out.push("first drawn after " + wait + " s: " + (stage.numbers.firsts.slice(told0).join(", ") || "not yet") + ", longest picture " + Math.max(0, ...drawn.ms).toFixed(0));
      put(b.x, b.z, b.heading, Math.max(b.up, 120)); step(land + ", border"); await fly(2.5);
      out.push("begins " + told(await fly(5)));
      const s = Math.sin(b.heading), c = -Math.cos(b.heading);
      put(b.x + s * 9000, b.z + c * 9000, b.heading, 120); step(land + ", inside"); await fly(2.5);
      const whole = await fly(5); out.push("inside " + told(whole));
      if (mean(whole.ms) > SMOOTH) once.push([land + ", inside", async () => { put(b.x + s * 9000, b.z + c * 9000, b.heading, 120); await fly(2.5); return told(await fly(5)); }]);
      // Where that is not smooth the device says itself what it is: the same flight again, each time without one part of the picture.
      if (mean(whole.ms) > SMOOTH) for (const [name, part] of [["steam", [stage.over]], ["ground", [stage.parts.sand]], ["things", stage.still]] as [string, readonly Object3D[]][]) {
        step(land + ", without " + name, true); put(b.x + s * 9000, b.z + c * 9000, b.heading, 120);
        const hidden = part.filter((o) => o.visible); for (const o of hidden) o.visible = false;
        try { await fly(0.7); out.push("without " + name + " " + told(await fly(2))); } finally { for (const o of hidden) o.visible = true; }
      }
      lines.push(land + ": " + out.join(", "));
    }
    // Past a haven of each kind, the nearest one people live in.
    for (const land of brief ? [] : [null, ...LANDS]) {
      const c = land ? BEGINNINGS[land] : HOME, h = nearestWarm(land, c.x, c.z); if (!h) continue;
      // (Along the gorge where it hangs over one, and else straight on to the houses.)
      const heading = h.wall + (land === "canyon" ? Math.PI / 2 : 0), come = (): void => put(h.x - Math.sin(heading) * 700, h.z + Math.cos(heading) * 700, heading, land === "canyon" ? 110 : 90);
      step("haven, " + (land ?? "dunes")); come(); await fly(4); come(); await fly(1);
      const whole = await fly(5), out = [(land ?? "dunes") + " haven " + told(whole)];
      hour(NIGHT); come(); await fly(0.7); const dark = await fly(2.5); out.push("by night " + told(dark)); hour(DAY);
      if (mean(whole.ms) > SMOOTH || mean(dark.ms) > SMOOTH) once.push([(land ?? "dunes") + " haven", async () => { const at = mean(whole.ms) > SMOOTH ? DAY : NIGHT; hour(at); come(); await fly(3); come(); await fly(1); const f = await fly(4); hour(DAY); return told(f); }]);
      if (mean(whole.ms) > SMOOTH) {
        const hidden = stage.still.filter((o) => o.visible); for (const o of hidden) o.visible = false;
        try { come(); await fly(0.7); out.push("without things " + told(await fly(3))); } finally { for (const o of hidden) o.visible = true; }
        const level = stage.numbers.quality; stage.force(level > 2 ? 120 : level > 1 ? 104 : 88, 4, 0.5);
        try { come(); await fly(0.7); out.push("a quarter of the pixels " + told(await fly(3))); } finally { stage.setQuality(level); }
      }
      lines.push(out.join(", "));
    }
    for (const b of brief ? [] : insides()) {
      const kind = kindBehind(b); step("inside: " + kind); const v = await visit(b, fly), slow = (f: Flown): boolean => mean(f.ms) > SMOOTH, hall = !!v && [v.walks, v.up, ...v.rooms.filter(([n]) => n === "by night").map(([, f]) => f)].some(slow);
      // (Of the rooms round it only those that were slow are told of again.)
      const late = v ? v.rooms.filter(([n, f]) => !n.includes(" ") && slow(f)).map(([n]) => n) : []; if (!hall && late.length) once.push([kind + " rooms", async () => { const w = await visit(b, fly); return w ? w.rooms.filter(([n]) => late.includes(n)).map(([n, f]) => n + " " + told(f)).join(", ") : "stayed shut"; }]);
      if (hall) once.push([kind + " hall", async () => { const w = await visit(b, fly, true); return w ? told(w.walks) + w.rooms.map(([n, f]) => ", " + n + " " + told(f)).join("") : "stayed shut"; }]);
      lines.push(v ? kind + " hall: open after " + v.ready.toFixed(0) + " ms, making " + told(v.making) + ", walking " + told(v.walks) + ", looking up " + told(v.up) + v.rooms.map(([n, f]) => "\n" + n + ": " + told(f)).join("") : kind + " hall: stayed shut");
    }
    put(HOME.x, HOME.z, 0.6, 150); step("dunes again"); await fly(2.5); lines.push("dunes at the end " + told(await fly(6)));
    // Whatever was not smooth is done once more: a phone that was busy with something else for a while is not a haven that costs too much.
    for (const [name, f] of once) { step("once more: " + name); lines.push("once more: " + name + " " + await f()); }
    // (At the very end: whatever it leaves on the graphics card can change none of the others.)
    if (yard) { step("bones"); lines.push(await yard(fly).catch((e) => "bones: " + String(e).slice(0, 80))); }
    if (ship) { step("ship"); lines.push(await ship(fly).catch((e) => "ship: " + String(e).slice(0, 80))); }
    if (whale) { step("whale"); lines.push(await whale(fly).catch((e) => "whale: " + String(e).slice(0, 80))); }
    if (belly) { put(HOME.x, HOME.z, 0.6, 150); step("belly"); await fly(1); lines.push(await belly(fly).catch((e) => "belly: " + String(e).slice(0, 80))); }
  } finally { stage.probe.pace = paced; hour(null); }
  if (stage.numbers.firsts.length) lines.push("first pictures: " + stage.numbers.firsts.join(", "));
  return lines.join("\n");
}
