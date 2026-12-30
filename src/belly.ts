// The belly of the whale in the game: who is swallowed and when, what time it is in there, who else is in there, what one takes along, and how it ends. What it is stands in src/inside/whale (visit.ts: how a visit goes), how one gets in and out in src/stay.ts, one's own aircraft in it in src/render/inside/guests.ts.
// Whoever makes the whale outside needs three things of this: `ready(true)` while it is near (its belly is made ready, a little with each picture, and that takes some seconds), `swallow()` in the moment its mouth shuts, and `onOut`, called when it has thrown somebody out.
import type { Swallowed } from "./inside/kinds";
import type { Flight } from "./flight/flight";
import { LASTS } from "./inside/whale/clock";
import { free, heldBy, breathing, newVisit, PART, type Grip, type Mate, type Thing, type Visit, type Whaled } from "./inside/whale/visit";
import type { Within } from "./net/within";
import { type Flown, told } from "./render/measure";
import type { StrongId } from "./run/journey";
import type { Stay } from "./stay";

/** One has been thrown out: from where (m; `high`: over the sand), which way (radians, a heading) and how steeply up; `late`: it has spat one out, for one had been in there too long. */
export interface Out { x: number; y: number; z: number; high: number; heading: number; pitch: number; late: boolean }
/** Somebody else who is in there, as their game says it; `prints`: how much room their aircraft takes. */
export interface Fellow { seat: number; prints: Mate["prints"]; told: NonNullable<Within["whale"]> }
export interface Belly {
  /** What has to be made ready, or what one is in; null: nothing. */ readonly wanted: Swallowed | null;
  /** The whale is near (or not any more): its belly is made ready while one flies on. */ ready(on: boolean): void;
  /** One is swallowed now, where one flies. False: not now (`may`). Nothing else has to be asked or told: where one is, what one flies, whether it is a journey and who is with one is known here. */ swallow(): boolean;
  /** One may be swallowed just now: one flies oneself, no lesson, no daily run, nobody on one's second seat. */ readonly may: boolean;
  /** Called when it has thrown one out, high over the place where it swallowed one; not when one has stayed in there for good. For whoever draws the whale: there the sand bursts up. */ onOut: (out: Out) => void;
  /** One is in there, or on the way in. */ readonly on: boolean;
  /** What is to be said just now (a key of the texts, and what stands in it for the star); null: nothing. */ readonly line: Line | null;
  /** What the others hear of it; undefined: one is not in there. */ readonly told: Within["whale"];
  /** Once a picture while one is in there or it is to be made ready, before that is worked on (s). */ frame(dt: number): void;
  /** One's eyes are open. */ wakes(): void;
  /** It is over, and nothing can be seen just now. How: "thrown", "spat" (too late, but nothing is at stake), "lost". Everything of it is put away. */ out(): { how: "thrown" | "spat" | "lost"; has: Thing | null };
  /** For whoever tries it out: swallowed without a whale; and out again. */ call(): boolean; leave(): void;
  /** Swallowed, once round on one's heel, and out again: its row. */ measured(fly: (seconds: number, until?: () => boolean) => Promise<Flown>, put: (f: Flight) => void): Promise<string>;
}
export interface Line { says: "whaleHeld3" | "whaleHeld2" | "whaleHeld1" | "whaleFree" | "whaleWaits" | "whaleBeats" | "whaleDeep" | "whaleTook" | "whaleSpat"; what?: string }
/** So long a line stays (s). */
const STAYS = 6;
export interface BellyOptions {
  stay(): Stay; flight(): Flight; hour(): number; /** One flies by oneself, and may be swallowed. */ may(): boolean;
  /** Nothing is at stake: a free flight. */ free(): boolean;
  /** How hard one's hands beat (0 to 1). */ beat(): number;
  /** The clock of the group (s), one's own seat in it, and who else is in there; null: one flies alone. */ group(): { time: number; seat: number; fellows: readonly Fellow[]; /** How loud those are who fly over its back, 0 to 1. */ loud: number } | null;
  /** The strong part that lies in there for one, or null: one has them all; and what the old load would bring, 0: nobody pays for it here. */ finds(): { strong: StrongId | null; load: number; /** What they are called. */ names: Record<Thing, string> };
}
export function createBelly(o: BellyOptions): Belly {
  let whale: Swallowed | null = null, visit: Visit = newVisit(), near = false, gulped = false, awake = false, came = 0, began = 0, loud = 0, fellows: readonly Fellow[] = [], said: Line | null = null, says = 0, held = 3, took: Thing | null = null, lies = { strong: null as StrongId | null, load: 0, names: { part: "", load: "" } as Record<Thing, string> }, tried = false, beats = false, deep = false, called = false; const mates: Mate[] = [];
  const say = (says0: Line["says"], what?: string, stays = STAYS): void => { said = { says: says0, what }; says = stays; };
  /** What somebody holds on to, as a number, and back (see `Swam`). */
  const number = (g: Grip | null): number => g && "hold" in g ? g.seat * 3 + g.hold : -1, gripOf = (n: number): Grip | null => n < 0 ? null : { seat: Math.floor(n / 3), hold: n % 3 };
  /** Another belly, for the next time: nothing of the last visit is in it. */
  function anew(): Swallowed {
    visit = newVisit(); mates.length = 0; awake = false; began = came = 0; said = null; says = 0; held = 3; took = null; beats = deep = false; const group = o.group(), mine = visit; lies = o.finds();
    const w: Whaled = { seat: Math.max(0, group?.seat ?? 0), visit: mine, mates, me: null, grip: null, may: (thing) => thing === PART ? lies.strong !== null : lies.load > 0, beat: o.beat, loud: () => loud,
      // (With friends it is the clock of the group that counts, and whoever was swallowed last begins it anew for all: to swallow somebody the whale has to come up.)
      time(dt) { const g = o.group(); return g && began ? Math.max(0, g.time - began) : mine.t + dt; } };
    return whale = { whale: true, i: 0, j: 0, wall: 0, visit: w };
  }
  const belly: Belly = {
    get wanted() { return whale; }, get may() { return o.may() && !o.stay().on && !o.stay().comes; }, get on() { return gulped; }, onOut: () => {},
    ready(on) { near = on; if (on && !whale && o.may()) anew(); else if (!on && whale && !gulped) whale = null; },
    swallow() { if (gulped || !belly.may) return false; const group = o.group(); /* (Made ready for another seat, or for one alone: then it has to be made once more, in the dark.) */ if (!whale || whale.visit.seat !== Math.max(0, group?.seat ?? 0)) anew(); lies = o.finds(); /* (It may have been made ready long ago, on another journey.) */ gulped = true; o.stay().enter(whale!); return true; },
    call() { if (gulped || called || !belly.may) return false; called = tried = true; belly.ready(true); return true; }, leave() { const stay = o.stay(); called = false; if (stay.on) { visit.over ??= "thrown"; stay.leave(); } else if (!stay.comes) { near = false; if (!gulped) whale = null; } },
    wakes() { awake = true; const g = o.group(); if (g) { came = began = g.time; } say("whaleHeld3", undefined, 7); },
    get line() { return says > 0 ? said : null; },
    get told() { return gulped && awake ? [came, visit.breathed === null ? 0 : began + visit.breathed, ...visit.much, o.stay().holds ? number(whale!.visit.grip) : -1, visit.seated ? 1 : 0] as NonNullable<Within["whale"]> : undefined; },
    frame(dt) {
      const stay = o.stay(), g = o.group(); /* (Somebody has gone back to the title out of there, or set out for somewhere else: then nobody is in there any more.) */ if (gulped && !stay.on && !stay.comes) { whale = null; gulped = awake = called = false; }
      if (called && whale && !gulped) { if (!o.may()) { called = false; belly.ready(false); } else if (stay.open(whale)) { called = false; belly.swallow(); } } if (near && !whale && o.may()) anew(); if (!gulped || !awake) return;
      fellows = g?.fellows ?? []; loud = g?.loud ?? 0; if (g) { const last = Math.max(came, ...fellows.map((f) => f.told[0])); if (last > began + 0.5) { /* (It has swallowed somebody else: it is at the surface again.) */ began = last; visit.breathed = null; visit.sooner = visit.beats = 0; deep = false; } }
      mates.length = 0; for (const { seat, prints, told: [, b, x, y, z, grip, seated] } of fellows) mates.push({ seat, prints, much: [x, y, z], grip: gripOf(grip), breathed: b > began ? b - began : null, seated: seated === 1 });
      // What there is to say: how many things still hold it, that it is free, when to beat.
      says = Math.max(0, says - dt); const left = heldBy(visit), breathes = breathing(visit) >= 0; if (left < held) { held = left; say(left > 1 ? "whaleHeld2" : left ? "whaleHeld1" : "whaleFree", undefined, left ? STAYS : 9); } if (visit.has !== took) { took = visit.has; if (took) say("whaleTook", lies.names[took]); } if (visit.seated && !left) { if (breathes && visit.in >= 1) { if (!beats || says < 0.5) say("whaleBeats", undefined, 2); beats = true; } else { if (beats || says <= 0) say("whaleWaits", undefined, 4); beats = false; } } else beats = false;
      if (!deep && visit.t > LASTS - 26 && !(visit.seated && breathes)) { deep = true; say("whaleDeep"); }
    },
    out() { const late = visit.over === "late", how = !late ? "thrown" : o.free() ? "spat" : "lost", has = how === "thrown" && visit.over === "thrown" && free(visit) ? visit.has : null; whale = null; gulped = awake = called = false; if (tried) near = tried = false; if (near) anew(); return { how, has }; },
    async measured(fly, put) {
      const stay = o.stay(), f = o.flight(), began0 = performance.now(), w = anew(); let most = 0; const go = (): void => { const from = performance.now(); stay.near(w, o.hour()); most = Math.max(most, performance.now() - from); };
      try {
        // (While one flies on: what of it took longest is the longest piece of the work, or four milliseconds if all of them are shorter.)
        const making = await fly(18, () => { go(); return stay.open(w); }), ready = performance.now() - began0, piece = most; if (!stay.open(w)) return "belly: not ready in time, " + told(making);
        gulped = true; stay.enter(w); const from = performance.now(), dark = await fly(11, () => { go(); return !!stay.walker && !stay.dark; }), blind = performance.now() - from, at = performance.now();
        const turns = await fly(10, () => { go(); const me = stay.walker; if (me) Object.assign(me, { yaw: (performance.now() - at) / 1000 * 0.63, pitch: 0.05, vx: 0, vz: 0 }); return false; });
        // (And once more while it breathes, when there is most to draw.)
        visit.t = 44; const breath = await fly(5, () => { go(); return false; }); belly.leave(); const out = await fly(1.6);
        return "belly: ready after " + ready.toFixed(0) + " ms, longest piece " + piece.toFixed(1) + " ms, making " + told(making) + ", dark for " + blind.toFixed(0) + " ms " + told(dark) + ", turning round " + told(turns) + ", while it breathes " + told(breath) + ", coming out " + told(out);
      } finally { stay.drop(); whale = null; gulped = awake = false; stay.near(null, o.hour()); put(f); }
    },
  };
  return belly;
}
