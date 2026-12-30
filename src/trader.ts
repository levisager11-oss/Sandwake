// The bare ship of the proof in the game, only in builds for testing: a key and a button call it to where one flies, it is drawn, and it measures itself. What one may do on it stands in src/run/aboard.ts.
import type { Scene } from "three";
import type { Controls, World } from "./core/types";
import { createFlight, type Flight } from "./flight/flight";
import { type Flown, told } from "./render/measure";
import { createBareShip } from "./render/trader/bare";
import type { Afoot } from "./run/afoot";
import { createShip, type Ship } from "./run/aboard";
import type { Run } from "./run/run";
import { crosses, shipAt, newShipPose, type Passage } from "./world/ship-way";

/** So far before one it crosses (m), and after so many seconds. Farther off than this it is let go of (m). */
const AHEAD = 900, AFTER = 18, GONE = 6000;
/** From how far off the view goes along with it: it moves as one moves against the ship, not against the desert (m). */
const FAR = 280, NEAR = 130;

export interface Trader {
  /** The ship that flies here now; null: none. */
  readonly ship: Ship | null;
  /** To where one flies: it crosses right before one. `line`: another way than that. */
  call(line?: Passage): Ship;
  leave(): void;
  /** Whether an aircraft stands on it. */
  holds(f: Flight): boolean;
  /** How high its deck lies for somebody whose feet are at `y`; -Infinity: it is not under them. */
  under(x: number, z: number, y: number): number;
  /** Somebody climbs out onto it. */
  takes(who: Afoot, f: Flight): void;
  /** On to another moment, with everybody who walks on it (see `carry` in run/aboard.ts). */
  carry(t: number): void;
  /** The one who flies as somebody on the ship sees them: how fast against it, the nearer the more. */
  beside(seen: Flight): Flight;
  /** The picture. `flying`: one can call it. */
  show(t: number, origin: { x: number; z: number }, flying: boolean): void;
  /** While it measures itself this flies, instead of the game: one step. */
  drill: ((f: Flight, hands: Controls, dt: number) => void) | null;
  /** The row "ship" of the measuring run: a landing with quiet hands, twenty seconds on foot on its deck, and off again. */
  measured(fly: (seconds: number, until?: () => boolean) => Promise<Flown>, o: { put(f: Flight): void; f(): Flight; out(): Afoot; in(): void }): Promise<string>;
}

export function createTrader(o: { scene: Scene; root: HTMLElement; run(): Run; world(): World; flight(): Flight; early(things: Scene["children"][number]): Promise<void> }): Trader {
  const bare = createBareShip(), rel = {} as Flight; o.scene.add(bare.group);
  let ship: Ship | null = null, ready: Promise<void> | null = null; const where = newShipPose();
  const button = document.createElement("button"); button.className = "tag"; button.textContent = "Ship"; button.style.display = "none"; o.root.querySelector(".corner")?.append(button);
  const hail = (): void => { if (button.style.display !== "none") trader.call(); };
  button.addEventListener("click", () => { button.blur(); hail(); }); addEventListener("keydown", (e) => { if (e.code === "KeyT" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) hail(); });
  const trader: Trader = {
    get ship() { return ship; }, drill: null,
    call(line) {
      const f = o.flight(); ready ??= o.early(bare.group);
      // (Of a few that could come the one that flies lowest there: beside a great rock they are far up.)
      if (!line) { let low = Infinity; const from = Math.round(f.t * 10); for (let k = 0; k < 8; k++) { const one = crosses(from + k, f.x, f.z, f.heading, AHEAD, AFTER), { y } = shipAt(one, AFTER, where); if (y < low) { low = y; line = one; } } }
      ship = createShip(line!, f.t); return o.run().ship = ship;
    },
    leave() { o.run().ship = ship = null; },
    holds: (f) => !!ship && f.onSand && ship.under(f.x, f.z, f.y - f.spec.stand) > -Infinity,
    under: (x, z, y) => ship ? ship.under(x, z, y) : -Infinity,
    takes(who, f) { ship!.takes(who.walker, f); who.solids.push(ship!.rail); },
    carry(t) { ship?.carry(t); },
    beside(seen) {
      if (!ship) return seen;
      const { at } = ship, far = Math.hypot(seen.x - at.x, seen.z - at.z), up = seen.y - at.y; if (far > FAR || up < -30) return seen;
      const u = Math.min(1, (FAR - far) / (FAR - NEAR)) * Math.min(1, (up + 30) / 20), k = u * u * (3 - 2 * u); Object.assign(rel, seen); rel.vx -= at.vx * k; rel.vy -= at.vy * k; rel.vz -= at.vz * k; return rel;
    },
    show(t, origin, flying) {
      // (Another leg has begun, or one has flown on: it is gone.)
      const f = o.flight(); if (ship && !trader.drill && (o.run().ship !== ship || Math.hypot(f.x - ship.at.x, f.z - ship.at.z) > GONE)) trader.leave();
      bare.show(ship, t, origin); const want = flying ? "" : "none"; if (button.style.display !== want) button.style.display = want;
    },
    async measured(fly, { put, f: now, out, in: back }) {
      const line: Passage = { seed: 7, x: 3000, z: -8000, way: 0.6 }, { spec } = now(), s = shipAt(line, 0, where), sn = Math.sin(line.way), cs = Math.cos(line.way);
      let beat = 0; const hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
      try {
        // (Its shaders are built while one still flies about. Then from behind and a little above, as one comes in.)
        let there = false; trader.call(line); void ready!.then(() => { there = true; }); await fly(4, () => there); const { t } = now();
        put(createFlight(spec, { x: s.x - sn * 130, z: s.z + cs * 130, y: s.y + spec.stand + 14, heading: line.way, speed: 32 })); now().t = t; trader.call(line);
        trader.drill = (f, held, dt) => { const run = o.run(); run.ship = ship; run.who = f; Object.assign(hands, { x: 0, y: beat ? 0.15 : 0, beat }); ship!.aid(f, hands, dt); Object.assign(held, hands); ship!.step(f, hands, o.world(), dt); };
        const lands = await fly(11, () => now().rest > 0.6), stood = now().rest > 0.6; if (!stood) return "ship: nobody landed, " + told(lands);
        const { walker: w } = out(); let last = performance.now();
        // Round the deck, along its edge, looking out over it and back.
        let k = 0; const walks = await fly(20, () => {
          const is = performance.now(), dt = Math.min(0.1, (is - last) / 1000), { at } = ship!; last = is; k += dt; const dx = w.x - at.x, dz = w.z - at.z, a = Math.atan2(dx * cs + dz * sn, (dx * sn - dz * cs) * 0.34) + 0.35;
          const x = sn * Math.cos(a) * 34 + cs * Math.sin(a) * 11.5 - dx, z = -cs * Math.cos(a) * 34 + sn * Math.sin(a) * 11.5 - dz, far = Math.hypot(x, z) || 1, by = Math.min(far, 2.1 * dt); w.x += x / far * by; w.z += z / far * by; w.yaw += Math.sin(k * 0.5) * 0.9 * dt; w.pitch = -0.25 + 0.2 * Math.sin(k * 0.7); return false;
        });
        back(); beat = 1; const off = await fly(5);
        return "ship: landing " + told(lands) + ", on foot " + told(walks) + ", setting off " + told(off);
      } finally { trader.drill = null; trader.leave(); }
    },
  };
  return trader;
}
