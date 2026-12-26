// Draws the house somebody is in. Its hall is made ready while they stand on the table before its gate, a little with every picture; the rooms round it while they are in the hall. Only what can be seen from where they stand is drawn.
import { Color, Scene, Vector3, type Texture } from "three";
import type { House } from "../../inside/house";
import type { Light } from "../api";
import { raisePart, type Shown, type Steps } from "./part";
import { putAway } from "./stuff";

export interface Inside {
  readonly house: House; readonly scene: Scene;
  /** The part is there and can be walked into. */
  ready(k: number): boolean; part(k: number): Shown | null;
  /** Once a picture. `sun`: towards it, in the space of the house; the light outside; the eye, and the seconds. Tells how bright one sees where one is: for the eyes, which get used to it. */
  update(sun: Vector3, light: Light, eye: Vector3, t: number, night: number): number;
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
  let failed = false, over = false, at = 0, work: Steps<Shown> | null = null;
  const local = (k: number, v: Vector3, out: Vector3): Vector3 => { house.into(k, v.x, v.z, here); return out.set(here.x, v.y, here.z); };
  const inside: Inside = {
    house, scene, others, over: 0, ready: (k) => !!shown[k], part: (k) => shown[k],
    update(sun, light, eye, t, night) {
      const now = house.part(eye.x, eye.z), { over } = inside; let eyes = 1;
      // (Under a storm no sun comes through, and what comes from the sky is brown.)
      if (over > 0) { dim.dir = light.dir; dim.sun.copy(light.sun).multiplyScalar((1 - over) ** 2); const l = (light.sky.r + light.sky.g + light.sky.b) / 3; dim.sky.copy(light.sky).lerp(rust.setRGB(0.37 * l, 0.255 * l, 0.165 * l), Math.min(1, over * 1.15)); dim.bounce = light.bounce; dim.direct = light.direct; light = dim; }
      for (let k = 0; k < parts.length; k++) { const p = shown[k]; if (!p) continue; if (p.group.visible = house.seen(k, eye.x, eye.z)) for (let i = 0; i < 2; i++) local(k, others[i], (p.uniforms.uOthers.value as Vector3[])[i]); if (p.group.visible) p.uniforms.uDraught.value = 1 + 2.2 * over; if (p.group.visible) p.update(local(k, sun, s), light, local(k, eye, e), t, night); }
      const p = shown[now] ?? shown[0]!; (scene.background as Color).copy(p.behind); eyes = p.room.eyes[0] + (p.room.eyes[1] - p.room.eyes[0]) * night; return eyes;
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
