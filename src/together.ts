// Only in builds for testing: the proof of flying together. One button on the title takes everybody who has the test page open into one group, in free flight
// over the dunes, side by side; it writes down by itself how good the line is, how smoothly friends fly and what they cost the device.
import type { Scene, WebGLRenderer } from "three";
import type { Controls, World } from "./core/types";
import type { Flight } from "./flight/flight";
import type { Craft } from "./flight/spec";
import { createFriends } from "./friends";
import type { Friend } from "./net/friend";
import { createGroup, type Group } from "./net/group";
import { pageLine, type Line } from "./net/line";
import { say } from "./net/word";
import { createPractice } from "./practice";
import type { SailId } from "./render/craft/sails";
import { store } from "./store";

const DE = navigator.language.startsWith("de"), W = DE
  ? { go: "Zusammen fliegen (Test)", waits: "Verbinde …", none: "Hier gibt es keine Verbindung", alone: "Warte auf das andere Gerät", back: "Zum Freund", more: "Übungspiloten: ", here: " da" }
  : { go: "Fly together (test)", waits: "Connecting …", none: "No connection here", alone: "Waiting for the other device", back: "To my friend", more: "Practice pilots: ", here: " here" };

/** What a device needed for its pictures with so many friends in sight. */
interface Cost { pictures: number; sum: number; late: number; longest: number; work: number }

export interface Together {
  /** Once a picture, after one's own flight. `real`: how long the last picture took (s), `work`: the processor's part of it (ms). */
  frame(now: number, dt: number, origin: { x: number; z: number }, real: number, work: number): void;
  readonly on: boolean;
  setLevel(level: number): void;
  /** For checks: another line than the test page's. */
  open(line: Line): void; readonly group: Group | null; practice(many: number): void;
}

export function createTogether(o: {
  root: HTMLElement; scene: Scene; renderer: WebGLRenderer; level: number; world: World;
  own(): { kind: Craft; sail: SailId | null; f: Flight; hands: Controls };
  /** Into the air: beside somebody, or where the first one begins. */
  fly(beside: Flight | null): void;
}): Together {
  const friends = createFriends(o.scene, o.renderer, o.level), practice = createPractice(o.world), costs = new Map<number, Cost>(), id = Date.now();
  let group: Group | null = null, trial: Group | null = null, joining = false, told = 0, flew = false;
  const bar = document.createElement("div"), go = document.createElement("button"), back = document.createElement("button"), more = document.createElement("button"), line = document.createElement("span");
  bar.className = "together"; for (const b of [go, back, more]) b.className = "tag";
  go.textContent = W.go; back.textContent = W.back; more.textContent = W.more + "0"; back.hidden = more.hidden = true; bar.append(go, back, more, line); o.root.append(bar);

  const first = (): Friend | null => { for (const f of group?.friends.values() ?? []) if (f.there) return f; return null; };
  const say0 = (n: number, now: number) => { const { kind, sail, f, hands } = o.own(); return say(kind, sail, f, hands, n, now); };
  function open(l: Line): void {
    group = createGroup(l, { mine: say0, world: o.world }); go.hidden = true; more.hidden = false; bar.classList.add("on"); line.textContent = W.alone;
    // (Whoever is there already is heard within a moment: then one begins beside them.)
    setTimeout(() => { flew = true; o.fly(first()?.f ?? null); }, 900);
  }
  go.addEventListener("click", () => {
    if (joining || group) return;
    joining = true; line.textContent = W.waits;
    void pageLine("sandwake").then((l) => { joining = false; if (l) open(l); else line.textContent = W.none; });
  });
  back.addEventListener("click", () => { const f = first(); if (f) o.fly(f.f); back.blur(); });
  const setPractice = (many: number): void => { practice.many = many; more.textContent = W.more + many; if (many && !trial) trial = createGroup(practice.line, { mine: say0, world: o.world }); };
  more.addEventListener("click", () => { setPractice((practice.many + 1) % 4); more.blur(); });

  /** Into the page's own store, the same sheet every time: whatever one flies is a measurement. */
  function note(): void {
    const n = group?.numbers, round = (v: number): number => Math.round(v * 100) / 100;
    void store().then((db) => db?.doc("measures/together-" + id).set({
      at: new Date().toISOString(), build: String(import.meta.env.VITE_BUILD ?? ""), screen: innerWidth + "x" + innerHeight + "@" + devicePixelRatio, kind: "together", friends: group?.friends.size ?? 0, practice: practice.many,
      net: n ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, round(v)])) : null,
      pictures: Object.fromEntries([...costs].map(([many, c]) => [many + " in sight", c.pictures + " pictures, " + round(c.sum / c.pictures) + " ms, " + round(100 * c.late / c.pictures) + "% late, longest " + Math.round(c.longest) + ", work " + round(c.work / c.pictures)])),
    })).catch(() => {});
  }

  return {
    get on() { return !!group; }, get group() { return group; }, open, practice: setPractice, setLevel: friends.setLevel,
    frame(now, dt, origin, real, work) {
      if (!group) return;
      const own = o.own();
      if (trial) { practice.fly(own.f, now, dt); trial.step(now); }
      group.step(now);
      friends.show([...group.friends, ...(trial?.friends ?? [])], origin, dt);
      const f = first(), n = group.numbers, far = f ? Math.hypot(f.f.x - own.f.x, f.f.y - own.f.y, f.f.z - own.f.z) : 0;
      back.hidden = !f || far < 250;
      if (flew && real > 0 && real < 1 && !friends.awaited) {
        let c = costs.get(friends.many); if (!c) costs.set(friends.many, c = { pictures: 0, sum: 0, late: 0, longest: 0, work: 0 });
        c.pictures++; c.sum += real * 1000; c.work += work; if (real > 0.024) c.late++; c.longest = Math.max(c.longest, real * 1000);
      }
      if (now - told > 500 && Math.floor(now / 500) !== Math.floor(told / 500)) {
        told = now; line.textContent = f ? group.friends.size + 1 + W.here + " · " + Math.round(n.delay) + " ms · " + (far < 1000 ? Math.round(far) + " m" : (far / 1000).toFixed(1) + " km") : W.alone;
        if (Math.floor(now / 10000) !== noted) { noted = Math.floor(now / 10000); if (f || trial) note(); }
      }
    },
  };
}
let noted = 0;
