// The lamp one carries where it is dark: an oil flame behind a pane, held low on the left. It swings with every step and so does
// its light. And one's eyes, which take a moment to get used to the dark, and to the sun again.
import { Vector4 } from "three";
import type { Walker } from "../walk/walker";
import { noise } from "../world/noise";

export const torchUniforms = { uTorch: { value: new Vector4() } };

/** For shaders of what can stand in the dark. `torch` is light like that of the sun: times the colour of a surface. */
export const TORCH_GLSL = /* glsl */`
uniform vec4 uTorch; // where the flame is in the scene; how bright, 0 when it is out
vec3 torch(vec3 p, vec3 n) {
  if (uTorch.w <= 0.0) return vec3(0.0);
  vec3 to = uTorch.xyz - p; float q = dot(to, to), turned = dot(n, to) * inversesqrt(q);
  // (A small flame, but in a room its light comes back from all walls: what is turned away is never quite black.)
  return vec3(1.0, 0.60, 0.27) * uTorch.w * (max(turned, 0.0) * 0.88 + 0.12) / (0.35 + q) * smoothstep(900.0, 300.0, q);
}
`;

export interface Torch {
  /** 0 out, 1 burning. */
  readonly lit: number;
  /** How much brighter one sees than in daylight: 1 outside, more the longer one is in the dark. */
  readonly eyes: number;
  /** Where the flame is in the world. */
  readonly at: { x: number; y: number; z: number };
  /** It has just been lit or put out. */
  readonly turned: 1 | 0 | -1;
  /** `dark`: how dark it is where one stands, 0 to 1. `w`: null while nobody walks. */
  update(w: Walker | null, dark: number, origin: { x: number; z: number }, dt: number): void;
}

/** How bright the flame is, in the light of the pictures; and how far one's eyes open in full darkness. */
const FLAME = 0.62, WIDE = 3.4;

export function createTorch(): Torch {
  const at = { x: 0, y: 0, z: 0 };
  let lit = 0, on = false, eyes = 1, turned: 1 | 0 | -1 = 0, swing = 0, speed = 0;
  return {
    get lit() { return lit; }, get eyes() { return eyes; }, get turned() { return turned; }, at,
    update(w, dark, origin, dt) {
      const was = on;
      on = !!w && (on ? dark > 0.25 : dark > 0.5);
      turned = on === was ? 0 : on ? 1 : -1;
      lit += ((on ? 1 : 0) - lit) * (1 - Math.exp(-(on ? 2.6 : 5) * dt)); if (lit < 0.004 && !on) lit = 0;
      // Eyes open slowly and close quickly.
      const want = w ? 1 + (WIDE - 1) * dark : 1;
      eyes += (want - eyes) * (1 - Math.exp(-(want > eyes ? 0.7 : 2.2) * dt)); if (Math.abs(eyes - 1) < 0.003 && want === 1) eyes = 1;
      if (w) {
        speed += (-30 * swing - 2.2 * speed + 5 * Math.min(1.5, w.pace / 2) * Math.cos(w.gait * Math.PI)) * Math.min(dt, 0.05); swing += speed * Math.min(dt, 0.05);
        const s = Math.sin(w.yaw), c = Math.cos(w.yaw), aside = -0.42 + 0.12 * swing, ahead = 0.50;
        at.x = w.x + c * aside + s * ahead; at.y = w.y + 1.12 + 0.02 * Math.cos(2 * swing); at.z = w.z + s * aside - c * ahead;
      }
      const flicker = 0.93 + 0.09 * noise((w?.t ?? 0) * 7, 3, 71) + 0.05 * noise((w?.t ?? 0) * 19, 5, 72);
      torchUniforms.uTorch.value.set(at.x - origin.x, at.y, at.z - origin.z, lit * FLAME * flicker);
    },
  };
}
