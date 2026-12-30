// Draws the house somebody is in. Its hall is made ready while they stand on the table before its gate, a little with every picture; the rooms round it while they are in the hall. Only what can be seen from where they stand is drawn.
import { aside } from "./aside";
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
  /** The hall did not come the last time it was asked for. */ readonly failed: boolean; /** Every room has been made, or could not be. */ readonly done: boolean; /** The hall is there: one may come in. */ readonly inside: Inside | null; cancel(): void;
  /** Everything of this room has been drawn once, unseen: it may be seen. */ shows(p: Shown): void;
}
/** `waits`: a room is seen only once somebody has said so (`shows`). Else it would be drawn as soon as it has been raised, and the picture would stand still until its shaders are there. */
export function raiseInside(house: House, skins: Texture, waits = false): Raising {
  const { parts, doors } = house, shown: (Shown | null)[] = parts.map(() => null), scene = new Scene(), here = { x: 0, z: 0 }, s = new Vector3(), e = new Vector3(), others = [new Vector3(0, -99, 0), new Vector3(0, -99, 0)] as const, rust = new Color(), dim: Light = { dir: s, sun: new Color(), sky: new Color(), bounce: new Color(), direct: 1 }; scene.background = new Color(0.004, 0.003, 0.002); scene.matrixAutoUpdate = false;
  const fit: boolean[] = parts.map(() => !waits), shut: number[] = [0, 1, 2].map((j) => doors[j] === undefined ? 0 : 1); let last = 0, over = false, at = 0, work: Steps<Shown> | null = null, tries = 0, again = 0;
  const local = (k: number, v: Vector3, out: Vector3): Vector3 => { house.into(k, v.x, v.z, here); return out.set(here.x, v.y, here.z); };
  const inside: Inside = {
    house, scene, others, drawn: [], over: 0, ready: (k) => !!shown[k] && fit[k], part: (k) => shown[k],
    open: (k) => !!shown[k] && fit[k] && (!doors.includes(k) || shut[doors.indexOf(k)] < 0.45),
    update(sun, light, eye, t, night, way) {
      const now = house.part(eye.x, eye.z), { over } = inside, dt = Math.min(0.1, Math.max(0, t - last)); last = t; let eyes = 1; if (!waits) for (const p of shown) for (const h of p?.fresh.splice(0) ?? []) h.visible = true; /* (Whoever is in it already sees it, whatever that costs.) */ if (shown[now]) fit[now] = true;
      // (As soon as a room is there its curtain is drawn aside, if somebody is in the hall to see it; at once when nobody is.)
      inside.drawn.length = 0; for (const [j, k] of doors.entries()) { if (!shown[k] || !fit[k]) continue; if (shut[j] === 1) inside.drawn.push(k); if (shut[j] > 0) shut[j] = Math.max(0, shut[j] - dt / 1.7); } (shown[0]!.uniforms.uShut.value as Vector3).fromArray(shut);
      const behind = (k: number): boolean => { const m = k === 0 ? now : k; if (!way || k === now || !doors.includes(m) || now !== 0 && !doors.includes(now)) return false; house.way(m, here); return aside(here.x - eye.x, here.z - eye.z, way, 2, 1.3); }, visible = (k: number): boolean => fit[k] && house.seen(k, eye.x, eye.z, eye.y) && !behind(k) && (k === 0 || k === now || !doors.includes(k) || shut[doors.indexOf(k)] < 1);
      // (Under a storm no sun comes through, and what comes from the sky is brown.)
      if (over > 0) { dim.dir = light.dir; dim.sun.copy(light.sun).multiplyScalar((1 - over) ** 2); const l = (light.sky.r + light.sky.g + light.sky.b) / 3; dim.sky.copy(light.sky).lerp(rust.setRGB(0.37 * l, 0.255 * l, 0.165 * l), Math.min(1, over * 1.15)); dim.bounce = light.bounce; dim.direct = light.direct; light = dim; }
      for (let k = 0; k < parts.length; k++) { const p = shown[k]; if (!p) continue; if (p.group.visible = visible(k)) for (let i = 0; i < 2; i++) local(k, others[i], (p.uniforms.uOthers.value as Vector3[])[i]); if (p.group.visible) p.uniforms.uDraught.value = 1 + 2.2 * over; if (p.group.visible) { const { turn } = parts[k], c = Math.cos(turn), n = Math.sin(turn); p.update(s.set(sun.x * c - sun.z * n, sun.y, sun.x * n + sun.z * c), light, local(k, eye, e), t, night); } }
      const p = shown[now] ?? shown[0]!; (scene.background as Color).copy(p.behind); const sees = (r: Shown): number => r.room.eyes[0] + (r.room.eyes[1] - r.room.eyes[0]) * night; eyes = sees(p);
      // (In a doorway one's eyes are already on the way from the one light to the other.)
      for (const k of doors) { const r = shown[k]; if (!r) continue; house.into(k, eye.x, eye.z, here); if (Math.abs(here.x) < 1.2 && here.z > 11.6 && here.z < 15.6) { const u = Math.min(1, Math.max(0, (here.z - 11.6) / 4)); eyes = sees(shown[0]!) + (sees(r) - sees(shown[0]!)) * u * u * (3 - 2 * u); } } return eyes;
    },
    probe(x, y, z, out) { const k = shown[house.part(x, z)] ? house.part(x, z) : 0; house.into(k, x, z, here); shown[k]?.probe(here.x, y, here.z, out); },
  };
  return {
    get failed() { return !shown[0] && again > 0; }, get done() { return at >= parts.length; }, get inside() { return shown[0] ? inside : null; },
    step(ms) {
      if (over || at >= parts.length || performance.now() < again) return null; const until = performance.now() + ms;
      try {
        do { work ??= raisePart(house, at, skins, () => over); const n = work.next(); if (n.done) { const p = shown[at++] = n.value; work = null; tries = 0; p.uniforms.uCold.value = house.cold ? 1 : 0; p.group.visible = at === 1; scene.add(p.group); return p; } if (n.value) return null; } while (performance.now() < until);
      } catch (x) {
        // (On a phone's net a picture now and then does not arrive: it is asked for once more after a while. The hall is waited for as long as it takes; any other room that does not come at all keeps its door shut, and the others are there all the same.)
        console.error(x); work = null; if (at > 0 && ++tries > 4) { tries = 0; at++; } else again = performance.now() + (at ? 2500 : 4000);
      }
      return null;
    },
    shows(p) { const k = shown.indexOf(p); if (k >= 0) fit[k] = true; },
    cancel() { over = true; for (const p of shown) p?.dispose(); scene.clear(); putAway(); },
  };
}
