// The animal one brings home, as one sees it: a kid in a basket on the back of the aircraft, looking to the rear, that shows how it is with the sound off (render/calf; how it is stands in run/freight.ts); and
// whoever waits for it at the haven (run/welcome.ts), who takes it out of its basket and carries it home across their shoulders. The kids of the others in a group are seen as well: all of them bring one then.
import type { IUniform } from "three";
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import type { Craft } from "./flight/spec";
import { gateOf, tableSolid } from "./inside/table";
import { createCalf, type Calf, type Place } from "./render/calf";
import { carry, newCarried } from "./render/calf/carry";
import { clamp, FLARE, HIGH, LONG, mix, smooth, WIDE } from "./render/calf/form";
import { melt, spotOn, type P3 } from "./render/calf/pose";
import { footprint, type Craft as Model } from "./render/craft";
import { back, frame, into, outOf, place, type Frame } from "./render/craft/frame";
import type { Scene, Spot } from "./render/onlooker";
import { createPilots, type Pilots } from "./render/pilot";
import type { LandscapeStage } from "./render/stage";
import { UNEASY, LASTS, WAKES, type Freight } from "./run/freight";
import type { Hull } from "./run/stranded";
import { basketBy, BIDS, FEARS, letDown, lifted, STROKES, welcomeAt, welcomeStep, type Welcome } from "./run/welcome";
import type { Other } from "./stranger";
import { T } from "./ui/texts";
import type { Haven } from "./world/havens";

/** From so near one sees them stand there (m), from so near they wave, and from so near one sees the kid of a friend. */
const THERE = 1400, WAVES = 420, FRIENDS = 160;
/** Of mantle and hood: dyes that the sun has had for years. */
const DYE = 0x9a5a3c;
/** Hung beside the hull the rim of the basket is so high over the table (m). */
const RIM = 1.06;
/** On the back of a large aircraft all of it is larger, so that one sees it from behind; beside somebody it is not larger than this. */
const LOW = 1.25;
/** So long one still looks after them as they go (s). */
const GOES = 2.6;

export interface Animal {
  /** Every picture, once the aircraft is where one sees it. */ show(dt: number): void;
  /** What the camera that looks on (witness.ts) may show of it, if anything. `at`: where that stands, if it looks on. */ films(at: Spot | null): { q: Scene; h: Haven } | null;
  readonly now: Welcome | null;
  /** For checks: the kid is sewn and painted, and whoever waits for it is dressed. */ readonly ready: boolean;
}
export function createAnimal(o: {
  stage: LandscapeStage; sand: Record<string, IUniform>; course: Course; seen(): Flight; body(): Model; kind(): Craft; /** Somebody flies. */ on(): boolean; wind(x: number, z: number): { x: number; z: number };
  /** Says something for some seconds. */ tell(text: string, seconds: number): void; /** The others of a group. */ others(): readonly Other[];
}): Animal {
  const { stage, course } = o, saddle = frame(), basket = frame(), hung = frame(), root = frame(), breast = frame(), leans = frame(), carried = newCarried(), hands = [[0, 0, 0], [0, 0, 0]], to = [0, 0, 0], from: [number[], number[]] = [[0, 0, 0], [0, 0, 0]];
  let on: Freight | null = null, told = false, mood = 0, slept = true, asked = false, figures: Pilots | null = null, kid: Calf | null = null, wears: Model | null = null, met: { c: Welcome; h: Haven } | null = null, size = 1, low = 1, now = 1, looksOn: Spot | null = null, hull: Hull | null = null, holds = false;
  /** The kids of the others, one for each aircraft, and how frightened they are as far as one sees that from here. */
  const theirs = new Map<Model, { kid: Calf | null; fear: number }>(), spare: Calf[] = [], own = frame();
  /** Where the basket stands on somebody's back, and how large it is. False: it is out of sight. */
  function standsOn(body: Model, out: Frame): number { const seen = body.saddle?.(out) ?? false, k = Math.hypot(out[0], out[1], out[2]) || 1; for (let i = 0; i < 9; i++) out[i] /= k; return seen ? k : -k; }
  const fetch = async (): Promise<Calf> => { const k = await createCalf(); stage.scene.add(k.mesh); await stage.early(k.mesh); return k; };

  function friends(brings: boolean, dt: number): void {
    const eye = stage.camera.position, all = brings ? o.others().filter((q) => q.body?.saddle && !q.f.crashed && !q.eaten && Math.hypot(q.f.x - o.seen().x, q.f.y - o.seen().y, q.f.z - o.seen().z) < FRIENDS) : [];
    for (const [body, it] of theirs) if (!all.some((q) => q.body === body)) { body.saddle?.(null); if (it.kid) { it.kid.hide(); spare.push(it.kid); } theirs.delete(body); }
    for (const { body, f } of all) {
      let it = theirs.get(body!); if (!it) { theirs.set(body!, it = { kid: spare.pop() ?? null, fear: 0 }); const mine = it; if (!it.kid) void fetch().then((k) => { if (theirs.get(body!) === mine) mine.kid = k; else spare.push(k); }); }
      const k = Math.abs(standsOn(body!, own)); it.fear = clamp(it.fear + (f.vy < -13 || Math.abs(f.roll) > 0.75 ? 0.22 : -0.05) * dt, 0, 0.7); it.kid?.show({ mood: it.fear, warns: false, kicks: 0, side: 1, peeks: !f.onSand }, { basket: own, size: k, hangs: null, sees: null, held: null, wind: f.onSand ? 3 : f.speed, gone: false }, eye, f.t, dt);
    }
  }
  /** Down from the back over the shoulder of the aircraft: first aside, then down, on two straps. */
  function hangs(c: Welcome, h: Hull, top: number, down: number): void {
    const { origin } = stage, b = basketBy(h, c.side, WIDE * FLARE * low), aside = smooth(0, 0.62, down), falls = smooth(0.30, 1, down); back(place(hung, b.x - origin.x, top + RIM - HIGH * low, b.z - origin.z), h.heading); melt(basket, saddle, hung, smooth(0.1, 0.8, down));
    basket[9] = mix(saddle[9], hung[9], aside); basket[11] = mix(saddle[11], hung[11], aside); basket[10] = mix(saddle[10], hung[10], falls) + 0.30 * Math.sin(Math.PI * Math.min(1, down * 1.7));
    for (const k of [0, 1]) spotOn(saddle, 0, 0.03, (k ? -1 : 1) * LONG * 0.8, size, from[k]);
  }
  /** What both hands of theirs do; and where the kid is then. */
  function bears(c: Welcome, t: number, dt: number): Place["held"] {
    const { w, been } = c, { origin } = stage, h = c.side > 0 ? -1 : 1, u = lifted(c), late = STROKES + (c.fears ? FEARS : 0), first = c.fears ? 0.7 : 0.25, strokes = c.mood === "strokes" ? smooth(first, first + 0.45, been) * (1 - smooth(late - 0.45, late, been)) : 0, waves = c.mood === "bids" ? smooth(0.1, 0.6, been) * (1 - smooth(BIDS - 0.5, BIDS, been)) : 0;
    back(place(root, w.x - origin.x, w.y, w.z - origin.z), w.yaw); outOf(root, leans, breast); const rim = WIDE * FLARE * now - 0.02;
    if (c.has) {
      const way = 0.55 * Math.sin(t * 0.63) * smooth(-0.3, 0.5, Math.sin(t * 0.29 + 1)) + 0.12 * Math.sin(t * 1.9);
      carry(carried, { u, side: h, from: kid!.lies, size: now, sleeps: slept ? 1 : 0, looks: [way, 0.10 * Math.sin(t * 0.8)], strokes, on: (been - first) / (late - first - 0.3), waves, neck: kid!.neck, t }, root, breast);
      // Whoever has been afraid tries once to get away, and lets itself be calmed.
      const rough = c.fears ? c.mood === "lifts" ? smooth(0.72, 0.9, u) : c.mood === "strokes" ? 1 - smooth(0.7, 2.0, been) : 0 : 0; if (rough > 0) { const { neck, head } = carried.by; for (const f of [neck, head]) { back(f, 0.22 * rough * Math.sin(t * 8.3)); } } reach(0, carried.hands[0], dt); reach(1, carried.hands[1], dt); return { ...carried, struggles: rough };
    }
    for (const k of [0, 1]) {
      // On the rim, where the basket is; and one of them is held out to its nose, or laid on its neck if it sleeps.
      const way = k ? -1 : 1; spotOn(basket, c.side * rim, HIGH + 0.015, -c.side * way * 0.20, 1, to); to[1] += HIGH * (now - 1) * basket[4]; if (way === h && c.mood === "greets") { const near = smooth(0.1, 0.7, been), p = slept ? kid!.neck : kid!.brow, x = root[9] - p[0], z = root[11] - p[2], l = Math.hypot(x, z) || 1, off = slept ? 0.07 : 0.20; for (let i = 0; i < 3; i++) to[i] = mix(to[i], p[i] + (i ? i > 1 ? z / l * off : slept ? 0.05 : -0.07 : x / l * off), near); } reach(k, to, dt);
    }
    return null;
  }
  /** (A hand goes there and is not there at once; told in their own space, so that it does not stay behind while they walk.) */
  function reach(k: number, at: readonly number[], dt: number): void { const x = at[0] - root[9], y = at[1] - root[10], z = at[2] - root[11], a = hands[k], q = holds ? 1 - Math.exp(-18 * dt) : 1; for (let i = 0; i < 3; i++) a[i] += (root[i * 3] * x + root[i * 3 + 1] * y + root[i * 3 + 2] * z - a[i]) * q; }

  return {
    get now() { return met?.c ?? null; }, get ready() { return !!kid && !!figures; },
    films(at) {
      looksOn = at; const c = met?.c; if (!c || !hull || !kid || !figures || c.mood === "waits" || c.mood === "gone" || c.mood === "home" && (!c.has || c.been > GOES)) return null; const { h } = met!, y = h.table.top, b = basketBy(hull, c.side, WIDE * FLARE * low);
      return { h, q: { of: c, act: c.mood === "runs" ? "comes" : "climbs", craft: { x: hull.x, y, z: hull.z, heading: hull.heading, long: hull.long, wide: hull.wide, back: hull.back, high: 2 }, side: c.side, pivot: { x: b.atX, y, z: b.atZ }, seat: { x: b.x, y: y + 1.4 + (c.mood === "draws" ? 1.2 * (1 - letDown(c)) : 0), z: b.z }, who: c.w, from: { x: c.from.x, y, z: c.from.z }, also: null } };
    },
    show(dt) {
      const { run, freight, way } = course, f = o.seen(), body = o.body(), { origin } = stage, q = o.on() && freight?.task.type === "animal" && (!run.end || run.end === "landed" || f.crashed) ? freight : null; if (q !== on) { on = q; told = false; mood = q?.mood ?? 0; if (q) met = null; }
      if (wears && wears !== body) wears.saddle?.(null); wears = body; friends(!!q, dt);
      // Somebody stands at the haven and waits for it.
      const h = way?.to ?? null, far = h ? Math.hypot(h.x - f.x, h.z - f.z) : Infinity;
      if (q && !asked) { asked = true; void fetch().then((k) => { kid = k; }); const p = createPilots(o.sand, true); void p.ready.then(() => { stage.scene.add(p.group); return stage.early(p.group); }).then(() => { figures = p; }); }
      if (q && h && far < THERE && !met) { const g = gateOf(h); met = { c: welcomeAt({ x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, h, { ground: () => h.table.top }), h }; }
      let seen = false; if (q) { const k = standsOn(body, saddle); seen = k > 0; size = Math.abs(k); low = Math.min(size, LOW); hull = { x: f.x, z: f.z, heading: f.heading, ...footprint(o.kind()), hip: { x: saddle[9] + origin.x, z: saddle[11] + origin.z }, vx: f.vx, vz: f.vz, above: f.above, stands: run.end === "landed" && f.onSand && f.rest > 0.5 }; } else { body.saddle?.(null); hull = null; }
      if (met) {
        const { c, h: at } = met; if (c.mood === "runs") { slept = !on || on.worst <= WAKES; c.fears = !!on && (on.mood > UNEASY || on.worst > 0.6); }
        if (dt > 0) welcomeStep(c, hull, looksOn ?? f, WIDE * FLARE * low, { ground: () => at.table.top, firm: () => 1 }, [tableSolid(at)], Math.min(dt, 0.1)); c.w.steps.length = 0; if (c.mood === "gone" && !q || Math.hypot(at.x - f.x, at.z - f.z) > THERE * 1.2) met = null;
      }
      const c = met?.c ?? null, down = letDown(c), out = !!c?.has; now = mix(size, low, smooth(0.1, 0.9, down)); if (q) { basket.set(saddle); if (down > 0 && hull) hangs(c!, hull, met!.h.table.top, down); }
      // At home it calms down by itself.
      if (q) { mood += ((run.end !== "landed" ? q.mood : slept && c && c.mood !== "waits" ? 0 : 0.15) - mood) * (run.end ? 1 - Math.exp(-0.9 * dt) : 1); if (!told && !run.end && mood > UNEASY) { told = true; o.tell(T.animalFears, 5); } }
      const there = !!c && c.mood !== "gone" && !!figures && far < THERE, busy = there && !!kid && (out || !!q && (c!.mood === "draws" || c!.mood === "greets")); let held = busy ? bears(c!, f.t, dt) : null; holds = busy;
      if (figures) figures.group.visible = there; if (there) {
        const { w } = c!, waves = c!.mood === "waits" && far < WAVES && c!.been % 7 < 5, hand = (k: number): Spot => { spotOn(root, hands[k][0], hands[k][1], hands[k][2], 1, to); return { x: to[0] + origin.x, y: to[1], z: to[2] + origin.z }; };
        figures!.show([{ colour: DYE, bare: true, pose: { x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: w.pitch, pace: w.pace, gait: w.gait, slide: w.slide, breath: w.breath, wind: o.wind(w.x, w.z), deed: busy ? "bears" : waves ? "wave" : "none", done: c!.mood === "draws" ? Math.min(1, c!.been / 0.4) : busy ? 1 + smooth(0.72, 0.95, lifted(c)) : waves ? 1 : 0, ...(busy ? { at: hand(0), also: hand(1) } : {}) } }], origin, stage.light, stage.camera as never, () => met!.h.table.top, f.t, dt);
        // (Only now it is known how their breast has bent: the kid lies on it.)
        figures!.breastOf(0, breast); breast[9] -= origin.x; breast[11] -= origin.z; back(place(root, w.x - origin.x, w.y, w.z - origin.z), w.yaw); into(root, breast, leans); if (held) held = bears(c!, f.t, 0);
      }
      if (!kid) return; const rests = !!q && (seen || down > 0); if (!rests && !held) { kid.hide(); return; }
      const offers = c?.mood === "greets" && busy, k = c && c.side > 0 ? 1 : 0; if (offers) spotOn(root, hands[k][0], hands[k][1], hands[k][2], 1, to);
      kid.show(q ? { mood, warns: q.warns > 0 && !run.end, kicks: q.kicks > 0 && !run.end ? Math.sin(Math.PI * Math.min(1, 1.15 - q.kicks / LASTS)) : 0, side: q.side, peeks: !run.end } : { mood: slept ? 0 : 0.15, warns: false, kicks: 0, side: 1 }, { basket: rests ? basket : null, size: now, hangs: down > 0.03 ? from as unknown as [P3, P3] : null, sees: offers ? [to[0], to[1], to[2]] : null, held, wind: f.onSand ? 3 : f.speed, gone: !!c && c.has && !held }, stage.camera.position, f.t, dt);
    },
  };
}
