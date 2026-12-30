// The people of the house one is in, as one sees them: life.ts tells who is where and does what, render/inside/folk draws them. Only those are drawn who are in a part of the house that can be seen from where one stands, and not under a floor.
import { Color, Vector3, type IUniform } from "three";
import type { Folk, Somebody } from "./inside/folk";
import type { Life } from "./inside/life";
import type { Light } from "./render/api";
import type { Inside } from "./render/inside";
import { createFolk } from "./render/inside/folk";
import { LOOKS, PLAIN } from "./render/inside/looks";

/** So many people there are at most in a house. */
export const MOST = 14;
export interface Dwellers {
  /** Makes them, a little with each call (ms); true once they are there. */
  step(ms: number): boolean;
  /** Once a picture, everything in the space of the house: who they are, towards the sun, the light outside, the eye; which way it looks. */
  show(life: Life, sun: Vector3, light: Light, eye: Vector3, t: number, dt: number, way?: Vector3): void;
  readonly folk: Folk<import("three").Group>; dispose(): void;
  /** Where the sun reaches in this house and what that asks for, for others who are to be seen in it (visitors.ts). */
  readonly lit: { sunlit: string; uniforms: Record<string, IUniform>; probe(x: number, y: number, z: number, out: Float32Array): void };
}
/** The light of a house for whoever moves about in it. */
export function litIn(inside: Inside): Dwellers["lit"] {
  // (The discs of sunlight lie in the hall alone. From the rooms round it one would else be lit through its walls.)
  const uniforms: Record<string, IUniform> = { uSunAt: { value: new Vector3(0, -1, 0) }, uSunTint_: { value: new Color() }, uEyeAt: { value: new Vector3() }, uCold: { value: inside.house.cold ? 1 : 0 } }, look = LOOKS[inside.house.parts[0].name] ?? PLAIN, sunlit = look.sun.replace("float sunlit(vec3 p)", "float inHall(vec3 p)") + `float sunlit(vec3 p) { float lit = 0.0; if (${look.within ?? "true"}) lit = inHall(p); return lit; }\n`;
  /* (A little more than there is: cloth is darker than plaster, and people are what one looks at. And it comes from more sides than the grid knows, or their backs would be black.) */ const probe = (x: number, y: number, z: number, out: Float32Array): void => { inside.probe(x, y, z, out); for (const k of [0, 1, 2, 6, 7, 8]) out[k] *= 1.45; for (const k of [3, 4, 5, 9, 10, 11]) out[k] *= 0.72; }; return { sunlit, uniforms, probe };
}
export function createDwellers(inside: Inside): Dwellers {
  const { sunlit, uniforms, probe } = litIn(inside), { house } = inside, folk = createFolk({ sunlit, uniforms, most: MOST }), seen: (Somebody | null)[] = Array.from({ length: MOST }, () => null), at: [number, number, number] = [0, 0, 0]; inside.scene.add(folk.group);
  const floor = (x: number, z: number, y: number): number => { const h = house.floor(x, z, y); return h === -Infinity ? 0 : h; };
  return {
    folk, step: (ms) => folk.step(ms), lit: { sunlit, uniforms, probe },
    show(life, sun, light, eye, t, dt, way) {
      (uniforms.uSunAt.value as Vector3).copy(sun); (uniforms.uEyeAt.value as Vector3).copy(eye); (uniforms.uSunTint_.value as Color).copy(light.sun).multiplyScalar(sun.y > 0 ? light.direct : 0);
      // Whoever walks pushes the cloths aside: the two nearest ones are told to the rooms.
      const [a, b] = inside.others; a.y = b.y = -99; let da = 1e9, db = 1e9;
      for (let k = 0; k < MOST; k++) {
        const p = life.people[k] ?? null; seen[k] = p && inside.part(house.part(p.x, p.z))?.group.visible && !house.covers?.(eye, p.x, p.y, p.z) ? p : null; if (!p || p.pace < 0.05) continue; const d = Math.hypot(p.x - eye.x, p.z - eye.z);
        if (d < da) { b.copy(a); db = da; a.set(p.x, p.y, p.z); da = d; } else if (d < db) { b.set(p.x, p.y, p.z); db = d; }
      }
      // (Friends as well, wherever they stand: a cloth lies against whoever stands in it.)
      for (const p of life.others) { const d = Math.hypot(p.x - eye.x, p.z - eye.z); if (d < da) { b.copy(a); db = da; a.set(p.x, p.y, p.z); da = d; } else if (d < db) { b.set(p.x, p.y, p.z); db = d; } }
      at[0] = eye.x; at[1] = eye.y; at[2] = eye.z; folk.update(seen, probe, floor, at, t, dt, way);
    },
    dispose() { folk.dispose(); },
  };
}
