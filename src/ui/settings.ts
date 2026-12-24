// What a player has set, kept in the browser. A broken or missing store never stops the game.
import { NEUTRAL, type Tuning } from "../flight/spec";
import { STARTS } from "../world/day";

export interface Settings { tuning: Tuning; distance: number; hour: number; invert: boolean; calm: boolean; sound: boolean; learned: boolean; landed: boolean; record: number;
  /** The hours of the last flights, so that the next one begins at another. */
  begun: number[];
  /** The level of quality the player has chosen, 0 to 3, or -1 to leave it to the game. */
  quality: number }
const KEY = "sandwake.settings.2";

export const fresh = (): Settings => ({
  tuning: { ...NEUTRAL }, distance: 1, hour: STARTS[0], begun: [], invert: false,
  calm: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, sound: true, learned: false, landed: false, record: 0, quality: -1,
});

const num = (v: unknown, lo: number, hi: number, or: number): number => typeof v === "number" && v >= lo && v <= hi ? v : or;

export function load(text: string | null = read()): Settings {
  const s = fresh();
  try {
    const o = JSON.parse(text ?? "{}") as Partial<Settings>;
    for (const k of Object.keys(s.tuning) as (keyof Tuning)[]) s.tuning[k] = num(o.tuning?.[k], 0, 2, s.tuning[k]);
    s.distance = num(o.distance, 0.6, 1.8, s.distance); s.record = num(o.record, 0, 1e7, 0); s.quality = Math.round(num(o.quality, -1, 3, -1)); if (Array.isArray(o.begun)) s.begun = o.begun.filter((h) => typeof h === "number").slice(-4); // The hour itself is not kept.
    for (const k of ["invert", "calm", "sound", "learned", "landed"] as const) if (typeof o[k] === "boolean") s[k] = o[k];
  } catch { /* start fresh */ }
  return s;
}
/** False where the browser keeps nothing (some frames, private windows). */
export function keeps(): boolean { try { localStorage.setItem(KEY + ".try", "1"); localStorage.removeItem(KEY + ".try"); return true; } catch { return false; } }
function read(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
export function save(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not kept then */ } }
