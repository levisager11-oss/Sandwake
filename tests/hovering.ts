// A game without a picture for one who hovers: real events of a mouse, keys, two thumbs or a gamepad go into the real input, from there through the hand that flies where one points into the real
// flight with everything that belongs to a run, and the real camera looks on, for from there one points.
import type { Controls, World } from "../src/core/types";
import { steer } from "../src/flight/aiming";
import { createFlight, type Flight } from "../src/flight/flight";
import { KESTREL, type Spec } from "../src/flight/spec";
import type { Input } from "../src/input";
import { createChase, type Chase } from "../src/render/camera";
import type { Ship } from "../src/run/aboard";
import { freeRun, runStep, type Run } from "../src/run/run";

export type Hand = "mouse" | "keys" | "touch" | "pad";
export const HANDS: readonly Hand[] = ["mouse", "keys", "touch", "pad"];
type Heard = Record<string, ((e: object) => void)[]>;
const NAMES = ["HTMLInputElement", "HTMLButtonElement", "matchMedia", "addEventListener", "window", "document", "performance"] as const;
const W = 1200, H = 700;

export interface Sim {
  readonly f: Flight; readonly run: Run; readonly chase: Chase; readonly input: Input; readonly hand: Hand;
  /** Hardest touch (m/s) and harm so far; how often it has scraped along something. */
  hard: number; harm: number; scrapes: number;
  /** What the hands hold from now on: how far the stick is over (x right, y nose up; the mouse knows nothing of it), beating, folding. */
  holds(o: { x?: number; y?: number; beat?: boolean; fold?: boolean }): void;
  /** The mouse goes to where the ring stands there (radians), within so many seconds. (The others have none.) */
  points(yaw: number, pitch: number, seconds?: number): void;
  /** It stands at the edge of the window, uncaught (-1 to 1 from the middle to the rims); null: in the middle. */
  edge(at: { x: number; y: number } | null): void;
  /** From now on the hand trembles so much: pixels a picture. */
  trembles: number;
  /** Time passes; `each` is asked before every picture. Gives back the seconds until `until` was so, or all of them. */
  go(seconds: number, until?: (() => boolean) | null, each?: (t: number) => void): number;
  end(): void;
}
const rel = {} as Flight;
/** Near the ship the hand that flies where one points reckons how fast one is against the ship, as in the game (src/trader.ts). */
const beside = (f: Flight, { at }: Ship): Flight => { if (Math.hypot(f.x - at.x, f.z - at.z) > 160) return f; Object.assign(rel, f); rel.vx -= at.vx; rel.vy -= at.vy; rel.vz -= at.vz; return rel; };
/** `ship`: one that flies by. `blows`: the air in place of the real one. */
export async function hovers(hand: Hand, at: { x: number; z: number; y: number; heading: number; speed: number; t?: number }, o: { ship?: Ship; blows?: World["wind"]; spec?: Spec } = {}): Promise<Sim> {
  const g = globalThis as Record<string, unknown>, kept = Object.fromEntries(NAMES.map((k) => [k, g[k]])), on: Heard = {}, stage: Heard = {}, to = (map: Heard) => (t: string, f: (e: object) => void): void => { (map[t] ??= []).push(f); };
  const el = { addEventListener: to(stage), getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }), setPointerCapture() {} }, doc = { hasFocus: () => true, addEventListener: to(on), documentElement: { addEventListener() {} }, pointerLockElement: null, hidden: false, exitPointerLock() {} }, pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })) };
  // (While it is made and while events come it finds the page there; in between the globals are as they were, for other games may stand beside this one.)
  const page = { HTMLInputElement: class {}, HTMLButtonElement: class {}, matchMedia: () => ({ matches: false }), addEventListener: to(on), window: { focus() {} }, document: doc, performance: { now: () => f.t * 1000 + 5000 } }, inPage = <T>(what: () => T): T => { Object.assign(g, page); try { return what(); } finally { Object.assign(g, kept); } };
  const nav = navigator as unknown as { getGamepads?: () => unknown[] }, f = createFlight(o.spec ?? KESTREL, at); if (at.t) f.t = at.t; const run = freeRun(f, false); if (o.ship) run.ship = o.ship; if (o.blows) run.world.wind = o.blows;
  const { createInput } = await import("../src/input/index"), input = inPage(() => createInput(el as unknown as HTMLElement)), chase = createChase(); chase.distance = 0.79; chase.quick = 1.18; chase.reset(f);
  input.aims = true; input.aim.reset(at.heading, 0);
  const happens = (map: Heard, t: string, e: object = {}): void => inPage(() => { for (const q of map[t] ?? []) q({ pointerType: "mouse", target: null, preventDefault() {}, repeat: false, clientX: W / 2, clientY: H / 2, movementX: 0, movementY: 0, buttons: 0, button: 0, pointerId: 1, ...e }); });
  let seed = 5; const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, shook = { x: 0, y: 0 }, held = { x: 0, y: 0 }, dice = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647; let buttons = 0, rim: { x: number; y: number } | null = null, thumb = false, wing = false, way: { yaw: number; pitch: number; left: number } | null = null;
  const key = (code: string, down: boolean): void => happens(on, down ? "keydown" : "keyup", { code }), where = (): object => rim ? { clientX: W / 2 * (1 + rim.x), clientY: H / 2 * (1 - rim.y) } : {};
  if (hand === "keys") { inPage(() => { input.aims = false; }); key("Space", true); key("Space", false); input.aims = true; } // (as whoever begins with the space bar: from then on the mouse has no say)
  const sim: Sim = {
    f, run, chase, input, hand, hard: 0, harm: 0, scrapes: 0, trembles: 0,
    holds({ x = 0, y = 0, beat = false, fold = false }) {
      held.x = x; held.y = y;
      if (hand === "mouse") { buttons = (beat ? 1 : 0) | (fold ? 2 : 0); happens(stage, "pointermove", { buttons, ...where() }); for (const [code, is] of [["ArrowLeft", x < -0.3], ["ArrowRight", x > 0.3], ["ArrowUp", y > 0.3], ["ArrowDown", y < -0.3]] as const) if (x || y) key(code, is); else happens(on, "keyup", { code }); if (!x && !y) happens(stage, "pointermove", { buttons, movementX: 3, ...where() }); }
      else if (hand === "keys") { for (const [code, is] of [["ArrowLeft", x < -0.3], ["ArrowRight", x > 0.3], ["ArrowUp", y > 0.3], ["ArrowDown", y < -0.3], ["Space", beat], ["ShiftLeft", fold]] as const) key(code, is); }
      else if (hand === "pad") { pad.axes[0] = x; pad.axes[1] = -y; pad.buttons[7].value = beat ? 1 : 0; pad.buttons[6].value = fold ? 1 : 0; }
      else {
        const X = W * 0.2, Y = H * 0.6, X1 = W * 0.8, finger = { pointerType: "touch" };
        if (x || y) { if (!thumb) happens(stage, "pointerdown", { ...finger, pointerId: 5, clientX: X, clientY: Y }); happens(stage, "pointermove", { ...finger, pointerId: 5, clientX: X + 64 * x, clientY: Y - 64 * y }); } else if (thumb) happens(stage, "pointerup", { ...finger, pointerId: 5 });
        if (beat || fold) { if (!wing) happens(stage, "pointerdown", { ...finger, pointerId: 6, clientX: X1, clientY: Y }); happens(stage, "pointermove", { ...finger, pointerId: 6, clientX: X1, clientY: Y + (fold ? 60 : 0) }); } else if (wing) happens(stage, "pointerup", { ...finger, pointerId: 6 });
        thumb = !!(x || y); wing = beat || fold;
      }
    },
    points(yaw, pitch, seconds = 0.4) { if (hand === "mouse") way = { yaw, pitch, left: Math.max(1, Math.round(seconds * 60)) }; },
    edge(at0) { rim = at0; happens(stage, "pointermove", { buttons, ...where() }); },
    go(seconds, until, each) {
      const pads = nav.getGamepads; let n = 0;
      for (; n < seconds * 60; n++) {
        each?.(n / 60); if (f.crashed || until?.()) break;
        if (way) { const { aim } = input, turn = Math.atan2(Math.sin(way.yaw - aim.yaw), Math.cos(way.yaw - aim.yaw)); happens(stage, "pointermove", { buttons, movementX: turn / 0.0017 / way.left, movementY: (aim.pitch - way.pitch) / 0.0017 / way.left, ...where() }); if (--way.left < 1) way = null; }
        if (sim.trembles) { const a = dice() * 6.283, by = sim.trembles, dx = by * Math.cos(a), dy = by * Math.sin(a); if (hand === "mouse") { happens(stage, "pointermove", { buttons, movementX: dx - shook.x, movementY: dy - shook.y, ...where() }); shook.x = dx; shook.y = dy; } else if (hand === "pad") { pad.axes[0] = held.x + dx / 64; pad.axes[1] = -held.y + dy / 64; } else if (hand === "touch" && thumb) happens(stage, "pointermove", { pointerType: "touch", pointerId: 5, clientX: W * 0.2 + 64 * held.x + dx, clientY: H * 0.6 - 64 * held.y + dy }); }
        nav.getGamepads = () => hand === "pad" ? [pad] : []; input.aims = true; if (!input.aiming) { const v = Math.hypot(f.vx, f.vz); input.aim.reset(f.heading, f.onSand || v < 6 ? 0 : Math.atan2(f.vy, v)); } chase.aim = input.aiming ? input.aim : null; inPage(() => input.update(1 / 60)); nav.getGamepads = pads;
        for (let k = 0; k < 2; k++) {
          Object.assign(c, input.controls); c.pulls = undefined; if (input.aiming) steer(o.ship ? beside(f, o.ship) : f, input.aim, c, chase, run.world.ground); runStep(run, f, c, 1 / 120); sim.harm += run.harm;
          for (const e of f.events) if (e.type === "touch") sim.hard = Math.max(sim.hard, e.hard); else if (e.type === "scrape") sim.scrapes++; f.events.length = 0;
        }
        chase.update(f, run.world, W / H, 1 / 60);
      }
      return n / 60;
    },
    end() { inPage(() => input.dispose()); },
  };
  return sim;
}
