// On the title one goes from one aircraft to the next. Each really flies there: the next one is already
// beside the last, just out of sight, and the view glides over like a heavy door that closes by itself.
import { Vector3 } from "three";
import type { Controls, Pose, World } from "./core/types";
import type { CraftModel, Hangar } from "./craft";
import { autopilot } from "./flight/autopilot";
import { createFlight, step, type Flight } from "./flight/flight";
import { CRAFTS, sizeOf, SPECS, type Craft } from "./flight/spec";
import { newPose, poseWings } from "./flight/wings";
import { height } from "./world/dunes";
import { nearest, type Near } from "./world/rocks";

/** How far beside each other two of them fly (m), and how long the last one can still be seen (s). */
const APART = 48, LEAVES = 3.4;
/** How far away the camera follows each, how quickly, and from how far one looks at it on the title. The Heron is 1. */
export const VIEW: Record<Craft, { far: number; quick: number; title: number }> = { swift: { far: 0.74, quick: 1.25, title: 0.84 }, heron: { far: 1, quick: 1, title: 1 }, lammer: { far: 1.42, quick: 0.74, title: 1.32 }, shrike: { far: 0.88, quick: 1.12, title: 0.92 }, fulmar: { far: 1.25, quick: 0.84, title: 1.18 }, kestrel: { far: 0.79, quick: 1.18, title: 0.87 } };
const AXES = ["x", "y", "z"] as const;

/** One of them in the air, with all that moves on it. */
export interface Flown { kind: Craft; body: CraftModel; f: Flight; last: Flight; pose: Pose; hands: Controls }
interface Leaving extends Flown { seen: Flight; toward: number; age: number }

/** How a body rides on its own wingbeats: metres up from where the flight is, and its nose (radians). */
export function stance(s: Flight): { rise: number; pitch: number } {
  // (Hanging in the air the body stands still, and only the wings go.)
  const heave = Math.sin(s.phase * 2 * Math.PI) * Math.max(s.power, 0.7 * s.settle) * (1 - 0.93 * s.hang);
  how.rise = -0.14 * sizeOf(s.spec) * heave; how.pitch = s.pitch + 0.02 * heave + 0.26 * s.settle * (1 - s.hang);
  return how;
}
const how = { rise: 0, pitch: 0 };

/** Puts a model where its flight is. `lies`: so far it is turned back (see the camera). */
export function put(m: CraftModel, s: Flight, pose: Pose, origin: { x: number; z: number }, dt: number, lies = 0): void {
  const { rise, pitch } = stance(s);
  m.group.position.set(s.x - origin.x, s.y + rise, s.z - origin.z);
  m.group.rotation.set(pitch, lies - s.heading, -s.roll);
  m.update(pose, s.speed, s.t, dt);
}

export interface Formation {
  /** What the title looks at, measured from the aircraft, and how large what one sees there is. */
  readonly off: Vector3;
  readonly size: number;
  /** Chosen, but not built yet. */
  readonly awaited: Craft | null;
  /** On to another one. If it is not built yet it comes as soon as it is. */
  choose(next: Craft): void;
  /** A finger pulls at the picture (px to the right). */
  pull(dx: number): void;
  /** Everything stands still behind the aircraft. */
  reset(): void;
  /** Lets the view glide on. `view`: where the title looks (radians), `tall`: height of the picture (px). */
  glide(dt: number, view: number, tall: number): void;
  /** The aircraft the light and the shadow belong to: it changes over while neither is in the middle. */
  readonly settled: boolean;
  readonly alone: boolean;
  /** Those that leave: a step of their flight, and a picture. `mix` finds the moment between two steps. */
  step(world: World, dt: number): void;
  show(mix: (seen: Flight, last: Flight, f: Flight) => void, origin: { x: number; z: number }, dt: number): void;
}

export function createFormation(o: { hangar: Hangar; now(): Flown; view(): number; /** Another one takes over. */ take(next: Flown): void }): Formation {
  const { hangar } = o, off = new Vector3(), drift = new Vector3(), held = new Vector3(), near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
  let leaving: Leaving[] = [], awaited: Craft | null = null, pulled = 0, growth = 0, size = VIEW[o.now().kind].title, stiff = 3.8;

  /** Beside another one as one sees it, as fast and as high; a little nearer or farther if a rock stands there. */
  function beside(old: Flight, next: Craft, by: number): Flight {
    const spec = SPECS[next], v = o.view();
    let x = 0, y = 0, z = 0;
    for (const far of [1, 1.35, 0.8, 1.8]) {
      x = old.x + Math.cos(v) * by * far * APART; z = old.z + Math.sin(v) * by * far * APART;
      y = Math.max(old.y + (spec.stand - old.spec.stand), height(x, z) + spec.stand + 22);
      if (nearest(x, y, z, near).d > 30) break;
    }
    const f = createFlight(spec, { x, y, z, heading: old.heading, speed: 0, tuning: old.tuning });
    return Object.assign(f, { vx: old.vx, vy: old.vy, vz: old.vz, speed: old.speed, pitch: old.pitch, roll: old.roll * 0.5, t: old.t, above: old.above });
  }

  return {
    off, get size() { return size; }, get awaited() { return awaited; },
    get settled() { return off.length() < APART * 0.5; }, get alone() { return !leaving.length; },
    choose(next) {
      awaited = null;
      const now = o.now(), body = hangar.get(next);
      if (next === now.kind) return;
      if (!body) { awaited = next; hangar.fill(next); return; }
      const by = Math.sign(CRAFTS.indexOf(next) - CRAFTS.indexOf(now.kind)), old = now.f;
      // Whoever comes back to the one that is just leaving finds it where it is.
      const again = leaving.find((l) => l.body === body), f = again?.f ?? beside(old, next, by);
      leaving = [...leaving.filter((l) => l !== again), { ...now, seen: { ...old }, pose: { ...now.pose, left: { ...now.pose.left }, right: { ...now.pose.right } }, hands: { ...now.hands }, toward: old.heading - by * 1.1, age: 0 }];
      off.x += old.x - f.x; off.y += old.y - f.y; off.z += old.z - f.z;
      drift.x += old.vx - f.vx; drift.y += old.vy - f.vy; drift.z += old.vz - f.vz;
      stiff *= 0.35; // (it sets off gently)
      body.group.visible = true;
      // (What is seen lies between two steps of the flight: the one before belongs to it.)
      const step = 1 / 120, last = again?.last ?? { ...f, x: f.x - f.vx * step, y: f.y - f.vy * step, z: f.z - f.vz * step };
      o.take({ kind: next, body, f, last, pose: again?.pose ?? newPose(), hands: now.hands });
    },
    pull(dx) { pulled = dx; },
    reset() {
      // (Whoever is just leaving does so somewhere else by now.)
      for (const l of leaving) if (l.body !== o.now().body) l.body.group.visible = false;
      leaving = []; pulled = growth = 0; off.set(0, 0, 0); drift.set(0, 0, 0); size = VIEW[o.now().kind].title; },
    glide(dt, view, tall) {
      // Softly less, the farther the finger goes.
      const metre = 2 * 19 * size * Math.tan(25 * Math.PI / 180) / Math.max(1, tall), far = 14 * size, d = far * Math.tanh(-pulled * metre / far);
      held.set(Math.cos(view) * d, 0, Math.sin(view) * d);
      stiff += (3.8 - stiff) * (1 - Math.exp(-4 * dt));
      const w = pulled ? 16 : stiff, h = dt / 4;
      const wide = VIEW[o.now().kind].title;
      for (let i = 0; i < 4; i++) {
        for (const a of AXES) { drift[a] += (w * w * (held[a] - off[a]) - 2 * w * drift[a]) * h; off[a] += drift[a] * h; }
        growth += (stiff * stiff * (wide - size) - 2 * stiff * growth) * h; size += growth * h;
      }
      for (const l of leaving) if ((l.age += dt) > LEAVES) { l.body.group.visible = false; leaving = leaving.filter((q) => q !== l); }
    },
    step(world, dt) {
      for (const l of leaving) { Object.assign(l.last, l.f); step(l.f, autopilot(l.f, world, l.hands, nearest, l.toward), world, dt); l.f.events.length = 0; }
    },
    show(mix, origin, dt) {
      for (const l of leaving) { mix(l.seen, l.last, l.f); if (dt > 0) poseWings(l.seen, l.hands, l.pose, dt); put(l.body, l.seen, l.pose, origin, dt); }
    },
  };
}
