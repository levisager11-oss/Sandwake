// The first times somebody flies one that can stand still in the air they are told, in one line each: how it comes to hang, how it comes down again, and how it flies on. Each line comes at the moment in which one can do it.
// Whoever has done it hears no more of it, and nobody is told a thing on more than three flights.
import type { Flight } from "./flight/flight";

/** What one is told: how it hangs, how it is let down, how it flies on. With the mouse it is done by pointing, with everything else by the stick. */
export const TELLS = {
  en: { hang: ["Point well up and keep beating: it hangs still", "Nose up and keep beating: it hangs still"], down: ["Point down, rest the wings: it sets down", "Rest the wings: it sinks like a feather"], on: ["Point far ahead, rest the wings: it flies on", "Nose all the way down: it flies on"] },
  de: { hang: ["Zeig weit hinauf und schlag weiter: Er steht still", "Nase hoch und weiterschlagen: Er steht still"], down: ["Zeig nach unten, lass die Flügel ruhen: Er setzt auf", "Lass die Flügel ruhen: Er sinkt wie eine Feder"], on: ["Zeig weit voraus, lass die Flügel ruhen: Er fliegt weiter", "Nase ganz nach unten: Er fliegt weiter"] },
} as const;
const WHAT = ["hang", "down", "on"] as const, KEY = "sandwake.hover";
/** On so many flights a thing is told at most; so long after setting off (s) the first line comes, and so long (s) each of them stays. */
const TIMES = 3, FIRST = 3, STAYS = [9, 6, 6] as const;

/** `done`: 3 bits, one for each that has been done; `told`: on how many flights each has been told. */
export interface Known { done: number; told: number[] }
export function read(text: string | null): Known {
  try { const o = JSON.parse(text ?? "null") as Known | null; if (o && Number.isInteger(o.done) && Array.isArray(o.told) && o.told.length === 3 && o.told.every((n) => Number.isInteger(n))) return { done: o.done & 7, told: o.told }; } catch { /* as for the first time */ }
  return { done: 0, told: [0, 0, 0] };
}
const kept = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } }, keep = (k: Known): void => { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* then it is told again */ } };

export interface Tells {
  /** Every picture; gives back the line that is to be read now, or nothing. `flies`: one has it in one's own hands. `points`: with the mouse. */
  frame(f: Flight, flies: boolean, points: boolean, dt: number): string;
}
export function createTells(known = read(kept()), save = keep, german = (): boolean => document.documentElement.lang.startsWith("de")): Tells {
  /** Of this flight: how long it has been in the air, and hung; for how long each has been told; and whether it hung a moment ago. */
  let aloft = 0, hangs = 0, hung = false; const said = [0, 0, 0];
  const did = (k: number): void => { if (known.done >> k & 1) return; known.done |= 1 << k; save(known); };
  const says = (k: number, dt: number, points: boolean): string => {
    if (known.done >> k & 1 || said[k] >= STAYS[k] || known.told[k] >= TIMES && !said[k]) return "";
    if (!said[k]) { known.told[k]++; save(known); } said[k] += dt; return TELLS[german() ? "de" : "en"][WHAT[k]][points ? 0 : 1];
  };
  return {
    frame(f, flies, points, dt) {
      if (!f.spec.hangs || known.done === 7) return "";
      if (!flies || f.crashed) { aloft = hangs = 0; hung = false; said.fill(0); return ""; }
      const was = hung; hung = f.hang > 0.9 || hung && f.hang > 0.3; if (f.onSand) { aloft = 0; if (was) did(1); hung = false; } else { aloft += dt; if (was && !hung) did(2); }
      hangs = hung ? hangs + dt : 0; if (hangs > 1) did(0);
      if (!hung) return aloft > FIRST ? says(0, dt, points) : "";
      // (First how it comes down; and when that has been read, or is known, how it flies on.)
      return hangs < 0.6 ? "" : says(1, dt, points) || says(2, dt, points);
    },
  };
}
