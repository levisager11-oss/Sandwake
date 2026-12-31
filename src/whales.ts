// The bare whale of the proof in the game, only in builds for testing: a key and a button call it to where one flies, and it measures itself. Where it swims stands in src/world/whale-way.ts, the wave it raises in src/world/swell.ts.
import type { Object3D, Scene } from "three";
import { createFlight, type Flight } from "./flight/flight";
import { type Flown, told } from "./render/measure";
import { createBareWhale } from "./render/whale/bare";
import { height } from "./world/dunes";
import { swell } from "./world/swell";
import { EVERY, RING, SPEED, swimAt, type Home } from "./world/whale-way";

/** So far before one is the middle of the ring in which it swims (m); farther off than this it is let go of. */
const AHEAD = 520, GONE = 5000;
export interface Whales {
  /** Where the one lives that swims here now; null: none. */ readonly home: Home | null;
  call(home?: Home): void; leave(): void;
  /** On to a moment: its wave is there. For every step of the flight, and once more for the picture. */ swim(t: number): void;
  show(t: number, origin: { x: number; z: number }, flying: boolean): void;
  /** Along beside it, through its leap, and close over its wave: its row. */ measured(fly: (seconds: number) => Promise<Flown>, put: (f: Flight) => void, now: () => Flight): Promise<string>;
}
export function createWhales(o: { scene: Scene; root: HTMLElement; flight(): Flight; early(things: Object3D): Promise<void> }): Whales {
  const bare = createBareWhale(); o.scene.add(bare.group); let home: Home | null = null, ready: Promise<void> | null = null;
  const button = document.createElement("button"); button.className = "tag"; button.textContent = "Whale"; button.style.display = "none"; o.root.querySelector(".corner")?.append(button);
  const hail = (): void => { if (button.style.display === "none") return; if (whales.home) whales.leave(); else whales.call(); };
  button.addEventListener("click", () => { button.blur(); hail(); }); addEventListener("keydown", (e) => { if (e.code === "KeyG" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) hail(); });
  const whales: Whales = {
    get home() { return home; },
    call(at) { const f = o.flight(); ready ??= o.early(bare.group); home = at ?? { x: f.x + Math.sin(f.heading) * AHEAD, z: f.z - Math.cos(f.heading) * AHEAD }; },
    leave() { home = null; swell.high = 0; bare.group.visible = false; },
    swim(t) { if (home) swimAt(home, t, swell); },
    show(t, origin, flying) { const f = o.flight(); if (home && Math.hypot(f.x - home.x, f.z - home.z) > GONE) whales.leave(); if (home) bare.frame(home, t, origin); const want = flying ? "" : "none"; if (button.style.display !== want) button.style.display = want; },
    async measured(fly, put, now) {
      const { spec } = now(), at: Home = { x: 2600, z: -5200 }, from = (t: number, side: number, back: number, up: number): void => { const a = (t * SPEED - back) / RING, x = at.x + Math.cos(a) * (RING + side), z = at.z + Math.sin(a) * (RING + side); put(createFlight(spec, { x, z, y: height(x, z) + up, heading: a + Math.PI, speed: 30 })); now().t = t; };
      try {
        let there = false; whales.call(at); void ready!.then(() => { there = true; }); for (let n = 0; n < 5 && !there; n++) await fly(1);
        from(EVERY * 0.4, 62, 120, 22); const beside = await fly(7); from(EVERY - 1.4, 46, 90, 26); const leaps = await fly(6); from(EVERY * 1.4, 2, 130, 26); return "whale: beside " + told(beside) + ", its leap " + told(leaps) + ", over the wave " + told(await fly(7));
      } finally { whales.leave(); }
    },
  };
  return whales;
}
