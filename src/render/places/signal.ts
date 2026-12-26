// The smoke that stands over a friend's wreck for the first two minutes, so that one finds it from the air. It is made as that of
// the fires on the landing tables (see rocks/marks.ts, the same shaders), but black, thick and not high, and the wind bends it over: nobody
// takes the one for the other. It climbs from the moment of the crash, whether the wreck itself has been laid down already or not. One
// draw for all of them (one more while the storm is in the picture), and none if no friend has come down.
import { InstancedBufferAttribute, type IUniform, type Object3D, type Texture } from "three";
import { height, WIND } from "../../world/dunes";
import { SMOKES } from "../../world/fallen";
import { friendsDown, moundAt } from "../../world/places";
import { drifted } from "../../world/rocks";
import { createAir } from "../rocks/marks";

/** So many at most. From so far one sees them (m), fading over the last part of it. */
const MOST = 4, SEEN = 4200, FADES = 1200;
/** How high it stands (m), and in how many seconds it has gone most of the way there; how much more than others the wind bends it, how much thicker and how much darker it is, and how much one sees of a fire under it, by day and by night. */
const HIGH = 190, CLIMBS = 13, BENDS = 3.2, WIDE = 2.4, PALE = 0.34, GLOWS = [0.10, 0.42] as const;
/** Seconds in which it dies down in the end. */
const DIES = 16;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Signal {
  mesh: Object3D;
  /** x, z: the eye, in the world. `t`: the clock by which friends have come down. */
  update(x: number, z: number, origin: { x: number; z: number }, t: number): void;
  /** How high and how strong each is that is seen now (for tests). */
  readonly shown: readonly { top: number; strong: number }[];
  dispose(): void;
}
export function createSignal(uniforms: Record<string, IUniform>, skins: Texture): Signal {
  const places = new Float32Array(MOST * 4), list = new InstancedBufferAttribute(places, 4), uTime = { value: 0 };
  const own: Record<string, IUniform> = { ...uniforms, uSkins: { value: skins }, uTime, uWindTo: { value: [WIND.x * BENDS, WIND.z * BENDS] }, uFire: { value: [0, 0.7, 0] }, uGlow: { value: 0 }, uShape: { value: [0, 1, WIDE, 0.45] }, uPale: { value: PALE } };
  const { shape, air, again, dispose } = createAir(own, list, [2]), ground = new Map<string, number>();
  let shown: { top: number; strong: number }[] = [];
  return {
    mesh: air, get shown() { return shown; },
    update(x, z, origin, t) {
      const all = friendsDown(); if (!all.length && !shown.length) return;
      shown = [];
      for (const w of all) {
        const age = t - w.fell, far = Math.hypot(w.x - x, w.z - z); if (age < 0 || age > SMOKES + DIES / 2 || far > SEEN || shown.length === MOST) continue;
        const key = w.x + "," + w.z; let y = ground.get(key); if (y === undefined) { if (ground.size > 20) ground.clear(); ground.set(key, y = drifted(w.x, w.z, height(w.x, w.z)) + moundAt(w.x, w.z)); }
        const top = Math.round(8 + (HIGH - 8) * (1 - Math.exp(-age / CLIMBS))), strong = 0.999 * smooth(0, 2.5, age) * smooth(SMOKES + DIES / 2, SMOKES - DIES / 2, age) * smooth(SEEN, SEEN - FADES, far);
        places.set([w.x - origin.x, y, w.z - origin.z, top * 10 + strong], shown.length * 4); shown.push({ top, strong });
      }
      air.visible = again.visible = shown.length > 0; if (!shown.length) return;
      shape.instanceCount = shown.length; uTime.value = t % 3600; own.uGlow.value = GLOWS[0] + (GLOWS[1] - GLOWS[0]) * ((uniforms.uNight?.value as number) ?? 0); list.needsUpdate = true;
    },
    dispose,
  };
}
