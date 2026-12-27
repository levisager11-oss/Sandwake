// Draws the house somebody is in. Its hall is made ready while they stand on the table before its gate, a little with every picture; the rooms round it while they are in the hall. Only what can be seen from where they stand is drawn.
import { Color, Scene, Vector3, type Texture } from "three";
import { DOORS, type House } from "../../inside/house";
import type { Light } from "../api";
import { raisePart, type Shown, type Steps } from "./part";
import { putAway } from "./stuff";

export interface Inside {
  readonly house: House; readonly scene: Scene;
  /** The part is there and can be walked into. */
  ready(k: number): boolean; part(k: number): Shown | null;
  /** Once a picture. `sun`: towards it, in the space of the house; the light outside; the eye, and the seconds. Tells how bright one sees where one is: for the eyes, which get used to it. */
  update(sun: Vector3, light: Light, eye: Vector3, t: number, night: number, /** Which way one looks: rooms behind one are not drawn. */ way?: Vector3): number;
  /** The curtain before that part is drawn aside: one may walk in. */
  open(k: number): boolean;
  /** Whose curtain has begun to be drawn aside in the last picture: for whoever makes sounds. */
  readonly drawn: number[];
  /** The light at a place in the house (probe.glsl.ts). */
  probe(x: number, y: number, z: number, out: Float32Array): void;
  /** Two who walk about (in the space of the house): the cloths give way before them too. Far below the floor: nobody. */
  readonly others: readonly [Vector3, Vector3];
  /** A storm passes over the roof (inside/gust.ts), 0 to 1. */
  over: number;
}
export interface Raising {
  /** Goes on with what is not there yet (ms); gives back a part that has just been finished, so that it can be drawn once unseen. */
  step(ms: number): Shown | null;
  readonly failed: boolean; /** The hall is there: one may come in. */ readonly inside: Inside | null; cancel(): void;
}
export function raiseInside(house: House, skins: Texture): Raising {
  const { parts } = house, shown: (Shown | null)[] = parts.map(() => null), scene = new Scene(), here = { x: 0, z: 0 }, s = new Vector3(), e = new Vector3(), others = [new Vector3(0, -99, 0), new Vector3(0, -99, 0)] as const, rust = new Color(), dim: Light = { dir: s, sun: new Color(), sky: new Color(), bounce: new Color(), direct: 1 }; scene.background = new Color(0.004, 0.003, 0.002); scene.matrixAutoUpdate = false;
  const shut: [number, number, number] = [1, 1, 1]; let last = 0, failed = false, over = false, at = 0, work: Steps<Shown> | null = null;
  const local = (k: number, v: Vector3, out: Vector3): Vector3 => { house.into(k, v.x, v.z, here); return out.set(here.x, v.y, here.z); };
  const inside: Inside = {
    house, scene, others, drawn: [], over: 0, ready: (k) => !!shown[k], part: (k) => shown[k],
    open: (k) => !!shown[k] && (k === 0 || k === 4 || shut[DOORS.indexOf(parts[k].turn)] < 0.45),
    update(sun, light, eye, t, night, way) {
      const now = house.part(eye.x, eye.z), { over } = inside, dt = Math.min(0.1, Math.max(0, t - last)); last = t; let eyes = 1;
      // (As soon as a room is there its curtain is drawn aside, if somebody is in the hall to see it; at once when nobody is.)
      inside.drawn.length = 0; for (let k = 1; k <= 3 && k < parts.length; k++) { const j = DOORS.indexOf(parts[k].turn); if (shown[k] && shut[j] === 1) inside.drawn.push(k); if (shown[k] && shut[j] > 0) shut[j] = Math.max(0, shut[j] - dt / 1.7); } (shown[0]!.uniforms.uShut.value as Vector3).fromArray(shut);
      const behind = (k: number): boolean => { if (!way || k === now || k === 4 || now === 4) return false; const { turn } = parts[k === 0 ? now : k], dx = Math.sin(turn) * 12.9 - eye.x, dz = Math.cos(turn) * 12.9 - eye.z; return dx * way.x + dz * way.z < -1.3; }, visible = (k: number): boolean => house.seen(k, eye.x, eye.z) && !behind(k) && (k === 0 || k === now || k === 4 || shut[DOORS.indexOf(parts[k].turn)] < 1);
      // (Under a storm no sun comes through, and what comes from the sky is brown.)
      if (over > 0) { dim.dir = light.dir; dim.sun.copy(light.sun).multiplyScalar((1 - over) ** 2); const l = (light.sky.r + light.sky.g + light.sky.b) / 3; dim.sky.copy(light.sky).lerp(rust.setRGB(0.37 * l, 0.255 * l, 0.165 * l), Math.min(1, over * 1.15)); dim.bounce = light.bounce; dim.direct = light.direct; light = dim; }
      for (let k = 0; k < parts.length; k++) { const p = shown[k]; if (!p) continue; if (p.group.visible = visible(k)) for (let i = 0; i < 2; i++) local(k, others[i], (p.uniforms.uOthers.value as Vector3[])[i]); if (p.group.visible) p.uniforms.uDraught.value = 1 + 2.2 * over; if (p.group.visible) p.update(local(k, sun, s), light, local(k, eye, e), t, night); }
      const p = shown[now] ?? shown[0]!; (scene.background as Color).copy(p.behind); const sees = (r: Shown): number => r.room.eyes[0] + (r.room.eyes[1] - r.room.eyes[0]) * night; eyes = sees(p);
      // (In a doorway one's eyes are already on the way from the one light to the other.)
      for (let k = 1; k <= 3 && k < parts.length; k++) { const r = shown[k]; if (!r) continue; house.into(k, eye.x, eye.z, here); if (Math.abs(here.x) < 1.2 && here.z > 11.6 && here.z < 15.6) { const u = Math.min(1, Math.max(0, (here.z - 11.6) / 4)); eyes = sees(shown[0]!) + (sees(r) - sees(shown[0]!)) * u * u * (3 - 2 * u); } } return eyes;
    },
    probe(x, y, z, out) { const k = shown[house.part(x, z)] ? house.part(x, z) : 0; house.into(k, x, z, here); shown[k]?.probe(here.x, y, here.z, out); },
  };
  return {
    get failed() { return failed; }, get inside() { return shown[0] ? inside : null; },
    step(ms) {
      if (over || failed || at >= parts.length) return null; const until = performance.now() + ms;
      try {
        do { work ??= raisePart(parts[at], skins, () => over); const n = work.next(); if (n.done) { const p = shown[at++] = n.value; work = null; p.group.visible = at === 1; scene.add(p.group); return p; } if (n.value) return null; } while (performance.now() < until);
      } catch (x) { console.error(x); work = null; if (at === 0) failed = true; else at++; /* (A room that does not come keeps its door shut; the others are there all the same.) */ }
      return null;
    },
    cancel() { over = true; for (const p of shown) p?.dispose(); putAway(); },
  };
}
