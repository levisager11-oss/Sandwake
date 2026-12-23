// What a player has set, kept in the browser. A broken or missing store never stops the game.
import { NEUTRAL, type Tuning } from "../flight/spec";

export interface Settings { tuning: Tuning; distance: number; hour: number; invert: boolean; calm: boolean; sound: boolean; learned: boolean }
const KEY = "sandwake.settings";
/** The hour that shows the dunes at their best. */
export const HOUR = 6.4;

export const fresh = (): Settings => ({
  tuning: { ...NEUTRAL }, distance: 1, hour: HOUR, invert: false,
  calm: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, sound: true, learned: false,
});

const num = (v: unknown, lo: number, hi: number, or: number): number => typeof v === "number" && v >= lo && v <= hi ? v : or;

export function load(text: string | null = read()): Settings {
  const s = fresh();
  try {
    const o = JSON.parse(text ?? "{}") as Partial<Settings>;
    for (const k of Object.keys(s.tuning) as (keyof Tuning)[]) s.tuning[k] = num(o.tuning?.[k], 0, 2, s.tuning[k]);
    s.distance = num(o.distance, 0.6, 1.8, s.distance); s.hour = num(o.hour, 5, 20, s.hour);
    for (const k of ["invert", "calm", "sound", "learned"] as const) if (typeof o[k] === "boolean") s[k] = o[k];
  } catch { /* start fresh */ }
  return s;
}
function read(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
export function save(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not kept then */ } }
