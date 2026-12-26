// Somebody is a guest in a haven: what is made ready while they stand on the table, going in through the gate and out again, and all they can do inside: walk about, turn the wheel over the well, sit down, look out of the window at their aircraft.
import { Quaternion, Vector3, type PerspectiveCamera, type Texture } from "three";
import { newWheel, turnWheel, type Wheel } from "./inside/dunes/wheel";
import { dunesHouse } from "./inside/house";
import { newLife, type Guest, type Life } from "./inside/life";
import { dunesSpots, type Seat, type Spots } from "./inside/spots";
import { roomOf } from "./inside/table";
import type { Input } from "./input";
import { raiseInside, type Raising } from "./render/inside";
import { showWheel, type WheelShown } from "./render/inside/wheel";
import type { LandscapeStage } from "./render/stage";
import { look, sightFor } from "./walk/eyes";
import { newWalker, walk, type Walker } from "./walk/walker";
import type { Haven } from "./world/havens";

export interface StayOptions {
  stage: LandscapeStage; input: Input; skins(): Texture; calm(): boolean;
  /** Covers the picture (1) or uncovers it (0) in so many milliseconds; `bright`: with light instead of darkness. */
  veil(to: number, ms: number, bright?: boolean): Promise<void>;
  /** Everything outside is hushed (true) or back (false). */
  within(on: boolean): void;
  /** One looks out of the window (true), or not any more; one has sat still for a while: words and buttons go. */
  gazes(on: boolean): void; rests(on: boolean): void;
  /** Which way the haven's wall lies from its table, and how far off it is. */
  wall(h: Haven): { face: number; far: number };
}
/** What can be done just now with the button: its word (a key of the texts), and doing it. */
export interface Offer { says: "goOut" | "sitDown" | "getUp" | "play"; act(): void }
export interface Stay {
  /** One is inside. */
  readonly on: boolean;
  /** One is inside, but looks out of the window: the desert is drawn, seen from there. */
  readonly gazing: boolean;
  readonly walker: Walker | null; readonly life: Life | null;
  /** The room of this haven is ready to be walked into. */
  open(h: Haven): boolean;
  /** Once a picture while one stands on the table of a haven, or null: the rooms behind its gate are made ready, a little at a time. */
  near(h: Haven | null, hour: number): void;
  enter(h: Haven): void;
  readonly offer: Offer | null;
  /** The wheel is within reach: how far one has turned it, 0 to 1. */
  readonly turns: number | null;
  leave(): void;
  /** One picture inside. */
  frame(dt: number, hour: number): void;
  /** One picture at the window: where the eye is in the world, and where it looks. */
  look(eye: Vector3, turn: Quaternion, dt: number): number;
  /** How bright it is to eyes that come from inside: more than 1 for a moment. */
  readonly dazzled: number; blink(dt: number): void;
  /** Back at once, without a fade: somebody has started something else. */
  drop(): void;
}
/** How fast eyes get used to another room (1/s); how long it takes to sit down (s); after how long words and buttons go. */
const USED = 1.1, SITS = 1.15, STILL = 4.5;
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function createStay(o: StayOptions): Stay {
  const { stage, input } = o, cam = stage.camera as PerspectiveCamera, eye = new Vector3(), turn = new Quaternion(), about = new Quaternion(), sun = new Vector3(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0);
  let raising: Raising | null = null, of: Haven | null = null, on = false, moving = false, w: Walker | null = null, eyes = 1, dazzled = 1, t = 0, near0 = cam.near, before = 0;
  let spots: Spots | null = null, life: Life | null = null, wheel: Wheel = newWheel(), shown: WheelShown | null = null, making: Generator<boolean, WheelShown> | null = null, seat: Seat | null = null, sits = 0, still = 0, rests = false, gazing = false, looks = 0, bend = 0;
  const guest: Guest = { x: 0, y: 0, z: 0, yaw: 0, pace: 0 };
  const rest = (yes: boolean): void => { if (yes !== rests) o.rests(rests = yes); }, gets = (): void => { seat = null; rest(false); };
  const goes = (): void => { on = false; w = null; seat = null; sits = 0; rest(false); if (gazing) { gazing = false; o.gazes(false); } stage.room = null; stage.mood.eyes = 1; stage.mood.near = 0; stage.mood.cabin = 0; cam.near = near0; cam.updateProjectionMatrix(); input.walk(false); input.walk(true); o.within(false); };
  function letGo(): void { raising?.cancel(); raising = null; of = null; spots = null; life = null; shown = null; making = null; wheel = newWheel(); }
  function gaze(yes: boolean): void {
    if (moving) return; moving = true; void o.veil(1, 170, true).then(() => { moving = false; if (!on) return; gazing = yes; o.gazes(yes); if (yes) { stage.room = null; cam.near = near0; cam.updateProjectionMatrix(); bend = 0; } else { stage.room = raising?.inside?.scene ?? null; eyes = 1.6; if (w) { w.yaw = near(w.yaw + Math.PI); const a = Math.atan2(w.x, w.z), r = Math.hypot(w.x, w.z) - 0.62; w.x = Math.sin(a) * r; w.z = Math.cos(a) * r; } } looks = 0; void o.veil(0, 420, true); });
  }
  const stay: Stay = {
    get on() { return on; }, get gazing() { return gazing; }, get walker() { return w; }, get life() { return life; }, get dazzled() { return dazzled; },
    open(h) { return of === h && !!raising?.inside && !moving; },
    near(h, hour) {
      if (!h || !roomOf(h)) { if (raising && !on && !moving) letGo(); return; }
      if (of !== h) { letGo(); of = h; const kind = Math.abs(h.i * 7 + h.j * 13), house = dunesHouse(kind); raising = raiseInside(house, o.skins()); spots = dunesSpots(house); life = newLife(house, kind * 31 + 17, hour); }
      // (A tenth of a picture's time, 2.5 ms at least: with slow pictures the gate would stay shut for a minute. The rooms round the hall are made ready while one is in there.)
      const now = performance.now(), ms = Math.min(25, Math.max(2.5, (now - before) * 0.1)); before = now; const inside = raising!.inside;
      if (inside && !shown) { making ??= showWheel(inside.part(0)!); const s = making.next(); if (s.done) { shown = s.value; making = null; void stage.early(inside.part(0)!.group); } return; }
      const part = raising!.step(ms); if (part && raising!.inside!.part(0) !== part) void stage.early(part.group);
    },
    enter(h) {
      const inside = raising?.inside; if (on || moving || of !== h || !inside) return; moving = true;
      void o.veil(1, 230).then(() => {
        moving = false; on = true; const { house } = inside, { gate } = house.parts[0].room; w = newWalker(gate.x, gate.z, gate.yaw, { ground: (x, z) => house.floor(x, z, 0) }); w.pitch = 0.05;
        near0 = cam.near; cam.near = 0.1; eyes = 1.4; stage.room = inside.scene; input.walk(false); input.walk(true); o.within(true); void o.veil(0, 420);
      });
    },
    get offer(): Offer | null {
      if (!w || moving || gazing) return null; if (seat) return sits >= 1 ? { says: "getUp" as const, act: gets } : null;
      if (Math.abs(w.x) < 1.6 && w.y < 1 && w.z > (raising?.inside?.house.parts[0].room.gate.z ?? 1e9) - 1.5) return { says: "goOut" as const, act: stay.leave };
      const s = spots?.seat(w.x, w.y, w.z, w.yaw); if (!s) return null; const offer: Offer = { says: s.plays ? "play" : "sitDown", act: () => { seat = s; still = 0; } }; return offer;
    },
    get turns() { return w && !seat && !moving && !gazing && spots?.wheel(w.x, w.y, w.z, w.yaw) ? wheel.brought ? 1 : Math.min(1, wheel.poured / 11) : null; },
    leave() { if (!on || moving) return; moving = true; void o.veil(1, 230).then(() => { moving = false; goes(); dazzled = 3.2; void o.veil(0, 520); }); },
    drop() { if (on) goes(); moving = false; dazzled = 1; },
    blink(dt) { dazzled += (1 - dazzled) * (1 - Math.exp(-2.2 * dt)); if (dazzled < 1.01) dazzled = 1; },
    frame(dt, hour) {
      const inside = raising?.inside; if (!w || !inside || !of || !spots) return; const { house } = inside, me = w, { legs } = input, open = (k: number): boolean => inside.ready(k); t += dt;
      const push = Math.hypot(legs.x, legs.y); if (seat && sits > 0.9 && push > 0.35) gets();
      if (dt > 0) {
        if (seat) { me.yaw += legs.turn; me.pitch = clamp(me.pitch + legs.tilt, -1.1, 1.1); me.pace = 0; me.steps.length = 0; if (sits >= 1) me.yaw = seat.yaw + clamp(near(me.yaw - seat.yaw), -1.9, 1.9); still = Math.abs(legs.turn) + Math.abs(legs.tilt) > 0.002 ? Math.min(still, STILL - 2.5) : still + dt; rest(still > STILL && sits >= 1); }
        else { legs.burden = 1; walk(me, legs, { ground: (x, z) => { const y = house.floor(x, z, me.y); return y === -Infinity ? me.y : y; }, firm: () => 1 }, [(at, y) => house.solid(at, y, open), (at, y) => life?.solid(at, y), (at, y) => house.solid(at, y, open)], dt); }
        if (seat && sits < 1) { const k = 1 - Math.exp(-4.5 * dt); me.yaw += near(seat.yaw - me.yaw) * k; me.pitch += (seat.pitch - me.pitch) * k; } sits = clamp(sits + (seat ? dt : -dt) / SITS, 0, 1);
        const held = !seat && input.holds && spots.wheel(me.x, me.y, me.z, me.yaw); turnWheel(wheel, held, dt);
        guest.x = me.x; guest.y = me.y; guest.z = me.z; guest.yaw = me.yaw; guest.pace = me.pace; life?.step(dt, guest);
        // Whoever stands at the window and looks out for a moment sees what is there.
        looks = !seat && !moving && spots.window(me.x, me.y, me.z, me.yaw) ? looks + dt : 0; if (looks > 0.35) gaze(true);
      }
      look(me, 0, o.calm(), eye, turn); const s = last ?? seat; if (seat) last = seat; if (s && sits > 0) { const k = smooth(sits); eye.set(eye.x + (s.eye[0] - eye.x) * k, eye.y + (s.eye[1] - eye.y) * k + 0.05 * Math.sin(Math.PI * k), eye.z + (s.eye[2] - eye.z) * k); } else if (!seat) last = null;
      cam.position.copy(eye); cam.quaternion.copy(turn); wide += ((rests ? 5 : 0) - wide) * (1 - Math.exp(-0.5 * dt)); const fov = sightFor(cam.aspect) + wide; if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== 0.1) { cam.fov = fov; cam.near = 0.1; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
      shown?.show(wheel);
      // (Into the room's own space: its gate looks to the table, and away from the wall.)
      const { dir } = stage.light, c = Math.cos(of.wall), n = Math.sin(of.wall); sun.set(c * dir.x + n * dir.z, dir.y, -(n * dir.x - c * dir.z));
      const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); const want = inside.update(sun, stage.light, eye, t, night); eyes += (want - eyes) * (1 - Math.exp(-USED * dt)); stage.mood.eyes = eyes; stage.mood.rush = stage.mood.heat = stage.mood.dust = 0; stage.mood.near = 1;
    },
    look(to, way, dt) {
      const h = of!, { face, far } = o.wall(h), { legs } = input, me = w!; bend = clamp(bend + legs.turn, -0.55, 0.55); me.pitch = clamp(me.pitch + legs.tilt, -0.5, 0.35); looks += dt;
      // (Whoever moves steps back into the room.)
      if (looks > 0.6 && Math.hypot(legs.x, legs.y) > 0.35) gaze(false);
      const off = far - 2.4, up = 6.4, breath = o.calm() ? 0 : 0.012 * Math.sin(t += dt); to.set(h.x + Math.sin(face) * off, h.table.top + up + breath, h.z - Math.cos(face) * off); way.setFromAxisAngle(Y, -(face + Math.PI + bend)).multiply(about.setFromAxisAngle(X, -Math.atan2(up - 1.5, off) + me.pitch * 0.6)); return 40;
    },
  };
  let last: Seat | null = null, wide = 0; return stay;
}
