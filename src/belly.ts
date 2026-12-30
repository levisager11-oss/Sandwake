// The belly of the whale in the game, only in builds for testing: a key and a button let one be swallowed where one flies (and get out again), and it measures itself. What it is stands in src/inside/whale, how one gets in and out in src/stay.ts, one's own aircraft in it in src/render/inside/guests.ts.
import type { Swallowed } from "./inside/kinds";
import type { Flight } from "./flight/flight";
import { type Flown, told } from "./render/measure";
import type { Stay } from "./stay";

export interface Belly {
  /** What has to be made ready, or what one is in; null: nobody is to be swallowed. */ readonly wanted: Swallowed | null;
  /** One is to be swallowed: from now on its belly is made ready, a little with each picture, and as soon as it is there one is in it. False: not now. */ call(): boolean;
  /** Out again; whoever is not in it yet stays where they are. */ leave(): void;
  /** One has been thrown out of it. */ over(): void;
  /** Once a picture, after it has been worked on. `may`: one flies, and could be swallowed. */ frame(may: boolean): void;
  /** Swallowed, once round on one's heel, and out again: its row. */ measured(fly: (seconds: number, until?: () => boolean) => Promise<Flown>, put: (f: Flight) => void): Promise<string>;
}
export function createBelly(o: { root: HTMLElement; stay(): Stay; flight(): Flight; hour(): number; may(): boolean }): Belly {
  const WHALE: Swallowed = { whale: true, i: 0, j: 0, wall: 0 }; let wanted = false;
  const button = document.createElement("button"); button.className = "tag"; button.textContent = "Belly"; button.style.display = "none"; o.root.querySelector(".corner")?.append(button);
  const hail = (): void => { if (button.style.display === "none") return; if (wanted) belly.leave(); else belly.call(); };
  button.addEventListener("click", () => { button.blur(); hail(); }); addEventListener("keydown", (e) => { if (e.code === "KeyB" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) hail(); });
  const belly: Belly = {
    get wanted() { return wanted ? WHALE : null; },
    call() { if (o.stay().on || !o.may()) return false; WHALE.wall = o.flight().heading; return wanted = true; },
    leave() { const stay = o.stay(); if (stay.on) stay.leave(); else if (!stay.comes) wanted = false; },
    over() { wanted = false; },
    frame(may) {
      const stay = o.stay(), inside = wanted && (stay.on || stay.comes); if (wanted && !inside) { if (!may) wanted = false; else if (stay.open(WHALE)) stay.enter(WHALE); }
      const want = may || inside ? "" : "none"; if (button.style.display !== want) button.style.display = want;
    },
    async measured(fly, put) {
      const stay = o.stay(), f = o.flight(), began = performance.now(); let most = 0; const near = (): void => { const from = performance.now(); stay.near(WHALE, o.hour()); most = Math.max(most, performance.now() - from); }; WHALE.wall = f.heading;
      try {
        // (While one flies on: what of it took longest is the longest piece of the work, or four milliseconds if all of them are shorter.)
        const making = await fly(14, () => { near(); return stay.open(WHALE); }), ready = performance.now() - began, piece = most; if (!stay.open(WHALE)) return "belly: not ready in time, " + told(making);
        stay.enter(WHALE); const from = performance.now(), dark = await fly(11, () => { near(); return !!stay.walker && !stay.dark; }), blind = performance.now() - from, at = performance.now();
        const turns = await fly(10, () => { near(); const w = stay.walker; if (w) Object.assign(w, { yaw: (performance.now() - at) / 1000 * 0.63, pitch: 0.05, vx: 0, vz: 0 }); return false; });
        stay.leave(); const out = await fly(1.6);
        return "belly: ready after " + ready.toFixed(0) + " ms, longest piece " + piece.toFixed(1) + " ms, making " + told(making) + ", dark for " + blind.toFixed(0) + " ms " + told(dark) + ", turning round " + told(turns) + ", coming out " + told(out);
      } finally { stay.drop(); stay.near(null, o.hour()); put(f); }
    },
  };
  return belly;
}
