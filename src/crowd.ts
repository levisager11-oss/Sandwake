// What one sees of one's friends besides their aircraft: the pennant at the tail, the pilot on foot or on somebody's second seat, the flare in their hand.
// Always the same four places, one for each seat of the group.
import { Vector3, type IUniform, type PerspectiveCamera } from "three";
import type { Friend } from "./net/friend";
import type { Person } from "./net/crew";
import type { Craft as Model, Berth } from "./render/craft";
import { createFlares, type Burning } from "./render/flare";
import { createPennants, PENNANT_COLOURS, type Towed } from "./render/pennant";
import { createPilots, type PilotPose, type Pilots, type Shown } from "./render/pilot";
import type { LandscapeStage } from "./render/stage";

/** Somebody's aircraft as it is in this picture, one's own too. */
export interface Flying { body: Model; f: Friend["f"] }
export interface Crowd {
  /** `flying`: whose aircraft are there. `riders`: who sits behind whom. `me`: oneself on foot (one sees one's own flare, not oneself), or null. `burns`: seconds left of somebody's flare, below 0 for none. */
  show(o: { people: Iterable<Person>; flying: ReadonlyMap<string, Flying>; riders: ReadonlyMap<string, string>; me: { id: string; x: number; y: number; z: number; yaw: number } | null; burns(p: Person): number; wind: { x: number; z: number }; ground(x: number, z: number): number; t: number; dt: number }): void;
  /** Where the eyes of somebody are who sits behind the pilot of this aircraft, in the scene; which way the seat faces (a heading), and how it leans. False if there is no seat. */
  seat(on: Flying, eye: Vector3): { heading: number } | null;
  clear(): void;
  /** The figures of the group: asked for, they are fetched, if that has not been done. Null until they are there. */
  readonly pilots: Pilots | null;
}

/** Climbing up takes so long (s). */
const CLIMBS = 2.4;
/** `sand`: what the sand knows of light and shade. */
export function createCrowd(stage: LandscapeStage, sand: Record<string, IUniform>): Crowd {
  const pennants = createPennants(stage.uniforms), flares = createFlares(stage.uniforms), berth: Berth = { hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 };
  stage.scene.add(pennants.mesh); stage.over.add(flares.mesh);
  // (Whoever opens a group has no picture to lose yet: built at first sight, in full flight, it stood still for a second on a computer.)
  void stage.early(pennants.mesh); void stage.early(flares.mesh, true);
  const out = new Map<Model, number>(), at = { x: 0, y: 0, z: 0 }, spot = new Vector3(), head = { x: 0, y: 0, z: 0 }, lying: (Burning | null)[] = [null, null, null, null];
  // (The figures are only fetched once somebody may be seen on foot.)
  let pilots: Pilots | null = null, coming = false;
  function fetch(): void { if (coming) return; coming = true; const p = createPilots(sand); void p.ready.then(() => { stage.scene.add(p.group); return stage.early(p.group); }).then(() => { pilots = p; }); }
  /** Where somebody stood last, and for how long they have been climbing onto a seat from there (s). */
  const stood = new Map<string, { x: number; y: number; z: number; yaw: number; on: number }>();
  /** (The seat tells where it is on the aircraft: from there into the scene.) */
  function settle(body: Model): void { body.berth!(berth); berth.eye.applyMatrix4(body.group.matrixWorld); berth.hip.applyMatrix4(body.group.matrixWorld); }
  return {
    get pilots() { fetch(); return pilots; },
    seat({ body, f }, eye) { if (!body.berth) return null; settle(body); eye.copy(berth.eye); return { heading: f.heading + Math.PI }; },
    clear() { pennants.show([], stage.origin, stage.camera as PerspectiveCamera, 0, 0); pilots?.show([null, null, null, null], stage.origin, stage.light, stage.camera as PerspectiveCamera, () => 0, 0, 0); flares.clear(); stood.clear(); lying.fill(null); for (const b of out.keys()) b.seat?.(0); out.clear(); },
    show({ people, flying, riders, me, burns, wind, ground, t, dt }) {
      const cam = stage.camera as PerspectiveCamera, { origin } = stage, tow: Towed[] = [], shown: (Shown | null)[] = [null, null, null, null], lit: Burning[] = [], seated = new Set<Model>(), all = [...people].filter((p) => p.seat >= 0 && p.seat < 4);
      if (all.length > 1) fetch();
      for (const p of all) {
        const mine = flying.get(p.id);
        if (mine) { mine.body.hitch(1, spot); tow.push({ x: spot.x + origin.x, y: spot.y, z: spot.z + origin.z, vx: mine.f.vx, vy: mine.f.vy, vz: mine.f.vz, colour: p.seat }); }
        const carrier = riders.get(p.id), under = carrier ? flying.get(carrier) : undefined;
        if (under?.body.berth) {
          // The seat folds out in a second and a half, and whoever sits there is seen by all but themselves.
          const { body, f } = under, wide = Math.min(1, (out.get(body) ?? 0) + dt / 1.5); out.set(body, wide); body.seat?.(wide, true); seated.add(body); settle(body);
          // (Whoever stood beside it a moment ago is seen climbing up, as long as it does not take off.)
          const from = stood.get(p.id), u = from ? (from.on += dt) / CLIMBS : 1;
          if (from && (u >= 1 || !f.onSand || Math.hypot(from.x - f.x, from.z - f.z) > 16)) stood.delete(p.id);
          if (!p.me && from && u < 1 && stood.has(p.id)) shown[p.seat] = { colour: PENNANT_COLOURS[p.seat], pose: { x: from.x, y: from.y, z: from.z, yaw: from.yaw, pitch: 0, pace: 0, gait: 0, slide: 0, wind, deed: "board", done: u, at: { x: berth.hip.x + origin.x, y: berth.hip.y, z: berth.hip.z + origin.z }, faces: f.heading + Math.PI, seat: 0.4 } };
          else if (!p.me) shown[p.seat] = { colour: PENNANT_COLOURS[p.seat], pose: { x: berth.hip.x + origin.x, y: berth.hip.y, z: berth.hip.z + origin.z, yaw: p.walks?.yaw ?? f.heading + Math.PI, pitch: p.walks?.pitch ?? 0, pace: 0, gait: 0, slide: 0, wind: { x: wind.x - f.vx, z: wind.z - f.vz }, deed: "sit", done: 1, faces: f.heading + Math.PI, seat: 0.4, up: -f.pitch, roll: -f.roll } };
          continue;
        }
        const w = p.walks, left = burns(p);
        if (!p.me && w?.there) stood.set(p.id, { x: w.x, y: w.y, z: w.z, yaw: w.yaw, on: 0 }); else stood.delete(p.id);
        if (!p.me && w?.there) shown[p.seat] = { colour: PENNANT_COLOURS[p.seat], flare: left > 0 ? 1 : 0, pose: { x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: w.pitch, pace: w.pace, gait: w.gait, slide: w.slide, wind, deed: left > 0 && w.deed === "none" ? "flare" : w.deed, done: left > 0 ? 1 : w.done } satisfies PilotPose };
        if (left > 0) {
          if (p.me && me) lying[p.seat] = { x: me.x + 0.42 * Math.cos(me.yaw) + 0.55 * Math.sin(me.yaw), y: me.y + 1.95, z: me.z + 0.42 * Math.sin(me.yaw) - 0.55 * Math.cos(me.yaw), burns: left };
          else if (pilots && shown[p.seat]) { pilots.flareOf(p.seat, head); lying[p.seat] = { ...head, burns: left }; }
          else if (w) lying[p.seat] = { x: w.x, y: w.y + 2, z: w.z, burns: left };
        } else if (lying[p.seat]) lying[p.seat]!.burns = -1;
      }
      for (const [body, wide] of out) if (!seated.has(body)) { const now = Math.max(0, wide - dt / 1.5); body.seat?.(now); if (now) out.set(body, now); else out.delete(body); }
      pennants.show(tow, origin, cam, t, dt);
      pilots?.show(shown, origin, stage.light, cam, ground, t, dt);
      for (const l of lying) lit.push(l ?? { x: at.x, y: at.y, z: at.z, burns: -1 });
      flares.show(lit, origin, cam, wind, stage.dim, t, dt);
    },
  };
}
