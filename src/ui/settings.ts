// What a player has set, kept in the browser. A broken or missing store never stops the game.
import { CRAFTS, NEUTRAL, type Craft, type Tuning } from "../flight/spec";
import { hasSail, type SailId } from "../render/craft/sails";
import type { Deeds } from "../run/deeds";
import { FEATS, type Kept } from "../run/feats";
import type { Tries } from "../run/day";
import { STARTS } from "../world/day";
import { LANDS, type Land } from "../world/lands";

export interface Settings { tuning: Tuning; distance: number; hour: number; invert: boolean; calm: boolean; sound: boolean; music: boolean; /** The stick on glass follows the thumb. */ trails: boolean; /** One flies where the mouse points, or it is a stick. */ mouse: "aim" | "stick"; learned: boolean; landed: boolean; record: number;
  /** The hours of the last flights, so that the next one begins at another. */
  begun: number[];
  /** The aircraft flown last, and what has been done for the others (see run/deeds.ts). */
  craft: Craft; deeds: Deeds;
  /** The level of quality the player has chosen, 0 to 4 (on a phone 3), or -1 to leave it to the game. */
  quality: number;
  /** Flown from the pilot's place. */
  inside: boolean;
  /** Has walked before: nobody has to say how. */
  walked: boolean;
  /** Has stood on the trader's ship: nobody has to say that one can. */
  aboard: boolean;
  /** What they know of the game with stones: 1, somebody has shown it; 2, they have played one to its end. */
  stones: number;
  /** The tiles of blue glaze one has found (inside/tiles.ts). */
  tiles: number[];
  /** Has stood before the open stair beside Varrak: from then on it lies still. */
  stood: boolean;
  /** The graveyard of whales: 1, one has been there; 2, one has found what lies in the oldest skull. */
  bones: number;
  /** The lessons of the flying school that are done, and whether one has been asked if one wants to learn. */
  lessons: string[]; asked: boolean;
  /** What one has done in the daily run of the day one flew it last. */
  day: Tries | null;
  /** The last free flight: at which of the starting hours, whether with a storm, and in which land (none: the dunes). */
  free: { hour: number; storm: boolean; land: Land | null };
  /** With friends: a free flight and not a journey. */
  roams: boolean;
  /** What one has done that is worth remembering, and the sail each aircraft wears (none: the cloth it was built with). */
  feats: Kept; sails: Partial<Record<Craft, SailId>>;
  /** For testing: a raider on every leg. */
  raiders: boolean;
  /** The most a journey together has brought. */
  together: number }
const KEY = "sandwake.settings.2";

export const fresh = (): Settings => ({
  tuning: { ...NEUTRAL }, distance: 1, hour: STARTS[0], begun: [], invert: false,
  calm: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, sound: true, music: true, trails: false, mouse: "aim", learned: false, landed: false, record: 0, quality: -1,
  craft: "heron", deeds: { farthest: 0, loads: 0, shaken: 0, sea: 0, saved: 0 }, inside: false, walked: false, aboard: false, stones: 0, tiles: [], stood: false, bones: 0, lessons: [], asked: false, day: null, free: { hour: 16.6, storm: false, land: null }, roams: false, feats: { done: [], havens: 0 }, sails: {}, raiders: false, together: 0,
});

/** The highest level of quality there is here: the fifth is for computers. */
export const highest = (): number => globalThis.matchMedia?.("(pointer: coarse)").matches ? 3 : 4;

const num = (v: unknown, lo: number, hi: number, or: number): number => typeof v === "number" && v >= lo && v <= hi ? v : or;

export function load(text: string | null = read()): Settings {
  const s = fresh();
  try {
    const o = JSON.parse(text ?? "{}") as Partial<Settings>;
    for (const k of Object.keys(s.tuning) as (keyof Tuning)[]) s.tuning[k] = num(o.tuning?.[k], 0.25, 2, s.tuning[k]); // (nothing flies without weight or power)
    s.distance = num(o.distance, 0.6, 1.8, s.distance); s.record = num(o.record, 0, 1e7, 0); s.together = num(o.together, 0, 1e7, 0); s.quality = Math.min(highest(), Math.round(num(o.quality, -1, 4, -1))); if (Array.isArray(o.begun)) s.begun = o.begun.filter((h) => typeof h === "number").slice(-4); // The hour itself is not kept.
    if (CRAFTS.includes(o.craft as Craft)) s.craft = o.craft!;
    s.deeds.farthest = Math.floor(num(o.deeds?.farthest, 0, 1e6, 0)); s.deeds.loads = Math.floor(num(o.deeds?.loads, 0, 1e6, 0)); s.deeds.shaken = Math.floor(num(o.deeds?.shaken, 0, 1e6, 0)); s.deeds.sea = Math.floor(num(o.deeds?.sea, 0, 1e6, 0)); s.deeds.saved = Math.floor(num(o.deeds?.saved, 0, 1e6, 0));
    if (Array.isArray(o.lessons)) s.lessons = o.lessons.filter((l) => typeof l === "string" && l.length < 20).slice(0, 20);
    if (typeof o.day?.id === "string" && o.day.id.length === 10) s.day = { id: o.day.id, used: Math.floor(num(o.day.used, 0, 99, 0)), best: num(o.day.best, 0, 1e7, 0) };
    s.roams = o.roams === true;
    if (STARTS.includes(o.free?.hour as 16.6)) s.free = { hour: o.free!.hour, storm: o.free!.storm === true, land: LANDS.includes(o.free!.land as Land) ? o.free!.land as Land : null };
    s.stones = Math.round(num(o.stones, 0, 2, 0)); s.bones = Math.round(num(o.bones, 0, 2, 0)); if (Array.isArray(o.tiles)) s.tiles = [...new Set(o.tiles.filter((k) => Number.isInteger(k) && k >= 0 && k < 6))];
    if (Array.isArray(o.feats?.done)) s.feats.done = FEATS.filter((id) => o.feats!.done.includes(id));
    s.feats.havens = Math.floor(num(o.feats?.havens, 0, 1e6, 0));
    for (const c of CRAFTS) { const id = o.sails?.[c]; if (hasSail(c, id)) s.sails[c] = id; }
    if (o.mouse === "aim" || o.mouse === "stick") s.mouse = o.mouse;
    for (const k of ["asked", "invert", "calm", "sound", "music", "trails", "learned", "landed", "inside", "walked", "aboard", "stood", "raiders"] as const) if (typeof o[k] === "boolean") s[k] = o[k];
  } catch { /* start fresh */ }
  return s;
}
/** False where the browser keeps nothing (some frames, private windows). */
export function keeps(): boolean { try { localStorage.setItem(KEY + ".try", "1"); localStorage.removeItem(KEY + ".try"); return true; } catch { return false; } }
function read(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
export function save(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not kept then */ } }
