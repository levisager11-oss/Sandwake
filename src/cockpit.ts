// The view from the pilot's place: which cabin is there, where the head is, and what the instruments are told.
import { Euler, Quaternion, Vector3, type WebGLRenderer } from "three";
import type { Controls } from "./core/types";
import type { CraftModel } from "./craft";
import type { Flight } from "./flight/flight";
import type { Craft } from "./flight/spec";
import { stance } from "./formation";
import { bringCabin, CABINS, type Cabin, type ComingCabin, type Readings } from "./render/cabin";
import type { Chase } from "./render/camera";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DEG = 180 / Math.PI, G = 9.81;
/** Changing over takes this long (s): the picture goes dark for a blink, and in the middle of it the eye is somewhere else. */
export const BLINK = 0.24;

/** What the flight and the leg know and the instruments do not. */
export type Told = Pick<Readings, "ahead" | "inside" | "goal" | "way" | "lock" | "darts" | "dark"> & { /** How much of a mirror lies right below. */ glass: number };

export interface Cockpit {
  /** The picture is now taken from within. */
  readonly inside: boolean;
  /** How dark the blink is, 0 to 1. */
  readonly lid: number;
  /** Whether there is a cabin for this one at all. */
  has(kind: Craft): boolean;
  /** Which one is flown. Its cabin comes a little in each picture; the last one is let go of. */
  want(kind: Craft): void;
  readonly ready: boolean;
  /** For checks. */
  readonly cabin: Cabin | null;
  /** `wish`: the player wants to sit inside, and nothing speaks against it. */
  look(wish: boolean, body: CraftModel, dt: number): void;
  /** Places the eye (in the world) and turns the head. Only while `inside`. */
  place(seen: Flight, chase: Chase, aspect: number, calm: boolean, dt: number, eye: Vector3, turn: Quaternion): number;
  /** Moves hands and levers. */
  show(seen: Flight, hands: Controls, told: Told, dt: number): void;
}

/** What the pilot sees at once: up and down (degrees), or as much to the sides as the dials need on a narrow screen. */
export function viewFor(speed: number, aspect: number): number {
  const wide = 58 + 11 * smooth(36, 118, speed), least = 0.56; // (half of what must be seen to the sides, one metre away)
  return Math.max(wide, 2 * Math.atan(least / aspect) * DEG);
}

export function createCockpit(renderer: WebGLRenderer): Cockpit {
  let kind: Craft | null = null, cabin: Cabin | null = null, coming: ComingCabin | null = null, home: CraftModel | null = null, inside = false, blink = 0;
  const body = new Quaternion(), lean = new Euler(0, 0, 0, "YXZ"), nod = new Quaternion(), back = new Quaternion();
  const head = new Vector3(), pace = new Vector3(), want = new Vector3(), pull = new Vector3(0, -1, 0), felt = new Vector3(0, -1, 0), was = new Vector3();
  let known = false, yaw = 0, level = 0, leans = 0;
  const readings: Readings = { speed: 0, high: 0, strain: 0, seized: false, ahead: Infinity, inside: 0, goal: 0, way: 0, lock: 0, darts: 0, x: 0, y: 0, beat: 0, fold: 0, power: 0, phase: 0, pull: felt, dark: 0, tremble: 0, t: 0 };

  function step(into: boolean, model: CraftModel): void {
    inside = into; known = false;
    if (home && (!into || home !== model)) { home.inside(false); if (cabin) home.group.remove(cabin.group); home = null; }
    if (into && cabin) { home = model; model.inside(true, cabin.apart); model.group.add(cabin.group); }
  }
  const drop = (): void => { if (home) step(false, home); coming?.cancel(); coming = null; cabin?.dispose(); cabin = null; };

  return {
    get inside() { return inside; }, get ready() { return cabin !== null; }, get cabin() { return cabin; }, has: (k) => !!CABINS[k],
    get lid() { return blink > 0 ? Math.sin(Math.PI * blink / BLINK) ** 0.6 : 0; },
    want(next) {
      if (next === kind) return;
      kind = next; drop();
      const plan = CABINS[next];
      if (!plan) return;
      const mine = coming = bringCabin(plan, renderer);
      void mine.ready.then((c) => { if (!c) return; if (coming !== mine) { c.dispose(); return; } coming = null; cabin = c; });
    },
    look(wish, model, dt) {
      const into = wish && cabin !== null;
      if (inside && home !== model) step(into, model); // (another aircraft: at once)
      if (into !== inside && blink <= 0) blink = BLINK;
      if (blink > 0) {
        const before = blink;
        blink = Math.max(0, blink - dt);
        if (before > BLINK / 2 && blink <= BLINK / 2 && into !== inside) step(into, model);
      }
    },
    place(s, chase, aspect, calm, dt, eye, turn) {
      const at = stance(s);
      lean.set(at.pitch, -s.heading, -s.roll); body.setFromEuler(lean); back.copy(body).invert();
      // What one feels: the weight, and against it every change of speed.
      if (!known) { was.set(s.vx, s.vy, s.vz); head.set(0, 0, 0); pace.set(0, 0, 0); pull.set(0, -1, 0); known = true; yaw = level = leans = 0; }
      if (dt > 0) {
        want.set(-(s.vx - was.x) / dt / G, -1 - (s.vy - was.y) / dt / G, -(s.vz - was.z) / dt / G).clampLength(0, 7);
        was.set(s.vx, s.vy, s.vz);
        pull.lerp(want, 1 - Math.exp(-9 * dt));
      }
      felt.copy(pull).applyQuaternion(back);
      // The head sinks when it gets heavy, and is thrown about a little, on a neck.
      const give = calm ? 0.35 : 1;
      want.set(clamp(felt.x * 0.03, -0.05, 0.05), clamp((felt.y + 1) * 0.016, -0.05, 0.03), clamp(felt.z * 0.03, -0.05, 0.05)).multiplyScalar(give);
      for (let left = Math.min(dt, 0.1); left > 0; left -= 0.01) { const h = Math.min(left, 0.01); pace.addScaledVector(want, 81 * h).addScaledVector(head, -81 * h).multiplyScalar(1 - 11 * h); head.addScaledVector(pace, h); }
      const ease = 1 - Math.exp(-3.2 * dt);
      yaw += (clamp(s.headingRate * 0.2, -0.2, 0.2) * give - yaw) * ease;
      // It keeps itself a little more upright than the aircraft is.
      level += ((calm ? 0.42 : 0.13) * clamp(s.roll, -1.2, 1.2) - level) * ease;
      // (Leaning out over the edge, to see what is below: a little up, and as far aside as one's shoulder goes.)
      leans += ((calm ? 0 : chase.leans) - leans) * (1 - Math.exp(-(Math.abs(chase.leans) > Math.abs(leans) ? 3.4 : 1.8) * dt));
      const { at: seat, look, group } = cabin!;
      group.position.set(seat[0], seat[1], seat[2]);
      eye.set(seat[0] + head.x + 0.44 * leans, seat[1] + head.y + 0.13 * Math.abs(leans), seat[2] + head.z - 0.05 * Math.abs(leans)).applyQuaternion(body);
      eye.x += s.x; eye.y += s.y + at.rise; eye.z += s.z;
      // (Standing still in the air the aircraft hangs with its nose up. The head does not: it looks down to where one could land.)
      const down = s.hang * (0.9 * clamp(at.pitch, -0.1, 0.65) + 0.13);
      nod.setFromEuler(lean.set(look - down + chase.lookY * 1.6 + chase.shakeY * 0.7, -yaw - chase.lookX * 1.9 + chase.shakeX * 0.7, level + chase.shakeR * 0.7));
      turn.copy(body).multiply(nod);
      return viewFor(s.speed, aspect);
    },
    show(s, hands, told, dt) {
      if (!inside || !cabin) return;
      const r = Object.assign(readings, told);
      r.speed = s.speed; // (Over a mirror its hand finds no ground, and wanders.)
      r.high = told.glass > 0 ? s.above * (1 - told.glass) + told.glass * (26 + 17 * Math.sin(s.t * 1.13) * Math.sin(s.t * 0.47 + 1)) : s.above; r.strain = s.strain; r.seized = s.seized; r.t = s.t;
      r.x = hands.x; r.y = hands.y; r.beat = hands.beat; r.fold = hands.fold; r.power = s.power; r.phase = s.phase;
      r.tremble = clamp(0.25 * s.power + smooth(60, 125, s.speed) + told.inside + 0.5 * s.stalled, 0, 1.5);
      cabin.update(r, dt);
    },
  };
}
