// Where others came down today in the daily run: asks the small server for it (server/fallen) and tells it of one's own crash.
// Without a connection there are none, and nobody has to know.
import { CRAFTS, type Craft } from "../flight/spec";
import { rand2 } from "../world/noise";

/** Where the server answers. Empty, as in every build for testing: there is none, and nothing is ever asked or told. */
const SERVER = import.meta.env.MODE === "release" ? "https://sandwake-fallen.levisager.workers.dev" : "";
/** One waits no longer than this for it (ms). */
const PATIENCE = 4000;
/** The same limits as the server's. */
const MOST = 200, WORLD = 1_000_000, LEGS = 40, LONG = 20;

export interface Fallen {
  x: number; z: number;
  /** Where its nose pointed, like the heading of an aircraft. */
  turn: number;
  craft: Craft;
  /** Which leg of the day it was on. */
  leg: number;
  /** Its pilot's name on Toki, or nothing. */
  name: string;
}

/** What is left of a name on a plate: letters of any script, digits, space, _ - and .; nothing if that is not 1 to 20 long. */
export function cleanName(name: unknown): string {
  if (typeof name !== "string") return "";
  // (Some letters cannot be seen; and more than two marks on one letter are no name but a tower.)
  const s = name.normalize("NFC").replace(/[^\p{L}\p{M}\p{Nd} _.-]|[\u115f\u1160\u3164\uffa0]/gu, "").replace(/(\p{M}{2})\p{M}+/gu, "$1").replace(/ +/g, " ").trim();
  return [...s].length <= LONG && /[\p{L}\p{Nd}]/u.test(s) ? s : "";
}
/** One of them as it can be used, or null: whatever comes over the net may be anything. */
function read(told: unknown): Fallen | null {
  if (typeof told !== "object" || !told) return null;
  const { x, z, turn, craft, leg, name } = told as Record<string, unknown>, fits = (v: unknown, most: number): v is number => typeof v === "number" && Math.abs(v) <= most;
  if (!fits(x, WORLD) || !fits(z, WORLD) || !fits(turn, 7) || !fits(leg, LEGS) || !Number.isInteger(leg) || leg < 1 || !CRAFTS.includes(craft as Craft)) return null;
  return { x, z, turn, craft: craft as Craft, leg, name: cleanName(name) };
}

/** All that is known of a day ("2026-12-25", in UTC). Never fails: what does not come, or is no such list, is an empty one. */
export async function fetchFallen(day: string, server = SERVER): Promise<Fallen[]> {
  if (!server) return [];
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const r = await fetch(`${server}/day/${day}`, { signal: stop.signal }), all: unknown = r.ok ? await r.json() : [];
    return Array.isArray(all) ? all.slice(0, MOST).map(read).filter((f) => f !== null) : [];
  } catch { return []; } finally { clearTimeout(late); }
}

/** Tells of one's own crash, and does not wait for an answer; it still gets there when the page is closed. */
export function reportFallen(day: string, site: Fallen, server = SERVER): void {
  if (!server) return;
  // (As plain text: then the browser does not have to ask first whether it may.)
  try { fetch(`${server}/day/${day}`, { method: "POST", body: JSON.stringify(site), keepalive: true }).catch(() => {}); } catch { /* then nobody hears of it */ }
}

const NAMES = ["Mira", "dune_rider", "Kestrel 7", "Oru", "", "Tomasz", "sandfuchs", "Çağrı", "LongWayFromHome", "Ayla.B", "no-brakes", "Jun", "", "Desert Wren", "Pim", "Мария"];
/** Invented ones for test builds: one for each of the places, within 240 m of it, always the same on the same day. */
export function madeUp(day: string, near: readonly { x: number; z: number }[]): Fallen[] {
  const seed = [...day].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7);
  return near.slice(0, MOST).map((at, k) => {
    const d = (n: number): number => rand2(k, n, seed), a = d(1) * Math.PI * 2, r = 60 + 180 * d(2);
    return { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r, turn: (d(3) - 0.5) * Math.PI * 2, craft: CRAFTS[Math.floor(d(4) * CRAFTS.length)], leg: 1 + k % LEGS, name: NAMES[Math.floor(d(5) * NAMES.length)] };
  });
}
