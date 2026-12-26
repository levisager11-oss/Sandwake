// Somebody is a guest in a haven: which room is made ready, going in through the gate and out again, and walking about inside.
import { Quaternion, Vector3, type PerspectiveCamera, type Texture } from "three";
import { dunesHouse } from "./inside/house";
import { roomOf } from "./inside/table";
import type { Input } from "./input";
import { raiseInside, type Raising } from "./render/inside";
import type { LandscapeStage } from "./render/stage";
import { look, sightFor } from "./walk/eyes";
import { newWalker, walk, type Walker } from "./walk/walker";
import type { Haven } from "./world/havens";

export interface StayOptions {
  stage: LandscapeStage; input: Input; skins(): Texture; calm(): boolean;
  /** Covers the picture (1) or uncovers it (0) in so many milliseconds. */
  veil(to: number, ms: number): Promise<void>;
  /** Everything outside is hushed (true) or back (false). */
  within(on: boolean): void;
}
export interface Stay {
  /** One is inside. */
  readonly on: boolean;
  readonly walker: Walker | null;
  /** The room of this haven is ready to be walked into. */
  open(h: Haven): boolean;
  /** Once a picture while one stands on the table of a haven, or null: the room behind its gate is made ready, a little at a time. */
  near(h: Haven | null): void;
  enter(h: Haven): void;
  /** Whether one stands before the way out; and out through it. */
  readonly out: boolean; leave(): void;
  /** One picture inside. */
  frame(dt: number, hour: number): void;
  /** How bright it is to eyes that come from inside: more than 1 for a moment. */
  readonly dazzled: number; blink(dt: number): void;
  /** Back at once, without a fade: somebody has started something else. */
  drop(): void;
}
/** How fast eyes get used to another room (1/s). */
const USED = 1.1;

export function createStay(o: StayOptions): Stay {
  const { stage, input } = o, cam = stage.camera as PerspectiveCamera, eye = new Vector3(), turn = new Quaternion(), sun = new Vector3();
  let raising: Raising | null = null, of: Haven | null = null, on = false, moving = false, w: Walker | null = null, eyes = 1, dazzled = 1, t = 0, near0 = cam.near, before = 0;
  const goes = (): void => { on = false; w = null; stage.room = null; stage.mood.eyes = 1; stage.mood.near = 0; stage.mood.cabin = 0; cam.near = near0; cam.updateProjectionMatrix(); input.walk(false); input.walk(true); o.within(false); };
  return {
    get on() { return on; }, get walker() { return w; }, get dazzled() { return dazzled; },
    open(h) { return of === h && !!raising?.inside && !moving; },
    near(h) {
      const name = h && roomOf(h); if (!name) { if (raising && !on && !moving) { raising.cancel(); raising = null; of = null; } return; }
      if (of !== h) { raising?.cancel(); of = h; raising = raiseInside(dunesHouse(Math.abs(h!.i * 7 + h!.j * 13)), o.skins()); }
      // (A tenth of a picture's time, 2.5 ms at least: with slow pictures the gate would stay shut for a minute. The rooms round the hall are made ready while one is in there.)
      const now = performance.now(), ms = Math.min(25, Math.max(2.5, (now - before) * 0.1)), part = raising!.step(ms); before = now; if (part) void stage.early(part.group);
    },
    enter(h) {
      const inside = raising?.inside; if (on || moving || of !== h || !inside) return; moving = true;
      void o.veil(1, 230).then(() => {
        moving = false; on = true; const { house } = inside, { gate } = house.parts[0].room; w = newWalker(gate.x, gate.z, gate.yaw, { ground: (x, z) => house.floor(x, z, 0) }); w.pitch = 0.05;
        near0 = cam.near; cam.near = 0.1; eyes = 1.4; stage.room = inside.scene; input.walk(false); input.walk(true); o.within(true); void o.veil(0, 420);
      });
    },
    get out() { return !!w && !moving && Math.abs(w.x) < 1.6 && w.z > (raising?.inside?.house.parts[0].room.gate.z ?? 1e9) - 1.5; },
    leave() { if (!on || moving) return; moving = true; void o.veil(1, 230).then(() => { moving = false; goes(); dazzled = 3.2; void o.veil(0, 520); }); },
    drop() { if (on) goes(); moving = false; dazzled = 1; },
    blink(dt) { dazzled += (1 - dazzled) * (1 - Math.exp(-2.2 * dt)); if (dazzled < 1.01) dazzled = 1; },
    frame(dt, hour) {
      const inside = raising?.inside; if (!w || !inside || !of) return; const { house } = inside, me = w, open = (k: number): boolean => inside.ready(k); t += dt;
      if (dt > 0) { const legs = input.legs; legs.burden = 1; walk(me, legs, { ground: (x, z) => { const y = house.floor(x, z, me.y); return y === -Infinity ? me.y : y; }, firm: () => 1 }, [(at, y) => house.solid(at, y, open)], dt); }
      look(me, 0, o.calm(), eye, turn); cam.position.copy(eye); cam.quaternion.copy(turn); const fov = sightFor(cam.aspect); if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== 0.1) { cam.fov = fov; cam.near = 0.1; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
      // (Into the room's own space: its gate looks to the table, and away from the wall.)
      const { dir } = stage.light, c = Math.cos(of.wall), s = Math.sin(of.wall); sun.set(c * dir.x + s * dir.z, dir.y, -(s * dir.x - c * dir.z));
      const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); const want = inside.update(sun, stage.light, eye, t, night); eyes += (want - eyes) * (1 - Math.exp(-USED * dt)); stage.mood.eyes = eyes; stage.mood.rush = stage.mood.heat = stage.mood.dust = 0; stage.mood.near = 1;
    },
  };
}
