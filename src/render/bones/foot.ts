// Where a bone lies on the sand or stands in it, less of the sky gets to the sand: a soft dark rim along everything that touches it, and the dusk under the oldest skull, in which one's lamp shines. Thin sheets on the sand, all of them drawn in one go.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { SIZE, type Skeleton } from "../../world/bones-form";
import { HALL } from "../../world/bones-shape";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { TORCH_GLSL } from "../torch";
import { PLACE_GLSL } from "../scatter/lit.glsl";
import { late, rest } from "../../world/steps";

const VERTEX = PLACE_GLSL + /* glsl */`
in vec4 aAt; // x and z from the middle of the place; how far across the sheet, -1 to 1; how dark it is there
uniform vec2 uYard; uniform float uSeen;
out vec3 vPos; out vec3 vOn;
void main() { vec3 p = vec3(aAt.x + uYard.x, 0.0, aAt.y + uYard.y); p.y = sandAt(p.xz); vPos = p; vOn = vec3(aAt.zw, reached(p).x); 
  // (Between its points the sand may rise over it: so it lies a little nearer to the eye than other things that are laid on the ground.)
  vec3 away = uEye - p; float far = length(away); vec4 at = projectionMatrix * viewMatrix * vec4(p, 1.0), near = projectionMatrix * viewMatrix * vec4(p + away / far * min(0.20 + far * 0.012, far * 0.4), 1.0); at.z = near.z / near.w * at.w; gl_Position = at;
}
`;
const FRAGMENT = LIT_GLSL + TORCH_GLSL + /* glsl */`
uniform sampler2D uVeil;
uniform float uSeen, uOwnSun; uniform highp sampler2D uRuinMap; uniform mat4 uRuinSun; uniform vec3 uRuinReal;
in vec3 vPos, vOn; out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to), k = 1.0 - vOn.x * vOn.x, dark = vOn.y * k * k * uSeen * (1.0 - smoothstep(420.0, 800.0, dist));
  // (The lamp one carries shines on walls, but the desert's sand knows nothing of it: here it is told.)
  vec3 lamp = SAND * torch(vPos, vec3(0.0, 1.0, 0.0)) * min(1.0, 3.0 * vOn.y * k) * (0.55 + 0.7 * texture(uVeil, vPos.xz * 0.21).y); if (dark < 0.004 && lamp.r < 0.0005) discard;
  // Only the sky is hidden here, not the sun: where that shines hardly anything is seen of it.
  float sun = reaches(vPos) * vOn.z;
  if (sun > 0.0 && uOwnSun > 0.0) { vec3 q = (uRuinSun * vec4(vPos + uLamp * 0.3, 1.0)).xyz * 0.5 + 0.5; if (all(lessThan(abs(q - 0.5), vec3(0.495)))) { float past = 0.0; for (int i = 0; i < 5; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.4) / 5.0) * 0.8; past += step(q.z, textureLod(uRuinMap, q.xy + vec2(cos(a), sin(a)) * r / uRuinReal.xy, 0.0).r); } sun *= mix(1.0, past / 5.0, uOwnSun); } }
  vec3 lit = uSunLight * max(uLamp.y, 0.0) * 0.85 * sun, sky = max(uSky0 + uSkyY, 0.0) * 0.42; dark *= (sky.r + sky.g + sky.b) / max(lit.r + lit.g + lit.b + sky.r + sky.g + sky.b, 1e-6);
  oColour = vec4(airLight(-to / dist) * (1.0 - left(vPos, dist)) * dark + lamp, dark);
}
`;
/** (Not called transparent: else it would be drawn after the bones, over the foot of every one of them.) `more`: where the place's middle is in the scene, how much of it is seen, and the picture of the shadows. */
export const footMaterial = (sand: Record<string, IUniform>, more: Record<string, IUniform>): ShaderMaterial => new ShaderMaterial({ name: "bones' foot", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...sand, ...more } });

/** In small steps. `sand`: its height round the middle of the place. */
export function* layFeet(all: readonly Skeleton[], sand: (x: number, z: number) => number): Generator<undefined, BufferGeometry> {
  const at: number[] = [], index: number[] = [], put = (x: number, z: number, across: number, dark: number): number => { at.push(x, z, across, dark); return at.length / 4 - 1; };
  /** An oval sheet: its middle, its two half ways on the ground, how dark it is in the middle. */
  const oval = (x: number, z: number, ax: number, az: number, bx: number, bz: number, dark: number, sides = 10, rings = 1): void => {
    // (In rings: a large one has to follow the sand, or that hides it where it rises.)
    const m = put(x, z, 0, dark); for (let j = 1; j <= rings; j++) for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2, c = Math.cos(a) * j / rings, s = Math.sin(a) * j / rings, p = put(x + ax * c + bx * s, z + az * c + bz * s, j / rings, dark), q = p - sides - 1; if (k && j === 1) index.push(m, p - 1, p); else if (k) index.push(q - 1, p - 1, q, q, p - 1, p); }
  };
  for (const s of all) {
    if (late()) yield* rest();
    for (const b of s.blocks) {
      const g = sand(b.o[0], b.o[2]);
      if (b.shape === "skull") { const k = b.size[0], z = (v: number): [number, number] => [b.o[0] + b.z_[0] * v * k, b.o[2] + b.z_[2] * v * k], [x0, z0] = z(-6), [x1, z1] = z(HALL.z + 1.5); oval(x0, z0, b.x_[0] * 9 * k, b.x_[2] * 9 * k, b.z_[0] * 21 * k, b.z_[2] * 21 * k, 0.36, k > 0.95 ? 36 : 16, k > 0.95 ? 14 : 4); oval(x1, z1, b.x_[0] * 13.5 * k, b.x_[2] * 13.5 * k, b.z_[0] * 13 * k, b.z_[2] * 13 * k, 0.56, k > 0.95 ? 36 : 16, k > 0.95 ? 16 : 3); continue; }
      const r = b.size[0], h = b.o[1] - r - g; if (h > r * 2 || r < 0.8) continue; const dark = 0.62 * Math.min(1, Math.max(0, 1 - h / (r * 2)));
      oval(b.o[0], b.o[2], b.x_[0] * r * 2.4, b.x_[2] * r * 2.4, b.z_[0] * b.size[2] * 1.5, b.z_[2] * b.size[2] * 1.5, dark, 6);
    }
    for (const r of s.rods) {
      if (r.part === "rope" || r.part === "iron") continue; let before = -1;
      const every = r.part === "jaw" ? 3 : 2;
      for (let k = 0; k < r.n; k += every) {
        const o = k * SIZE, x = r.at[o], z = r.at[o + 2], b = Math.max(r.at[o + 6], r.at[o + 7]), g = sand(x, z), low = r.at[o + 1] - b - g, high = r.at[o + 1] + b - g; if (low > 2.6 || high < -0.2) { before = -1; continue; }
        const q = Math.min(r.n - 1, k + 1) * SIZE, p = Math.max(0, k - 1) * SIZE, dx = r.at[q] - r.at[p], dz = r.at[q + 2] - r.at[p + 2], l = Math.hypot(dx, dz) || 1, wide = b + 0.9 + Math.max(0, low) * 0.5, dark = 0.66 * Math.max(0, 1 - Math.max(0, low) / 3.2) * Math.min(1, Math.max(0, (high + 0.2) / 0.5)), a = put(x - dz / l * wide, z + dx / l * wide, -1, dark); put(x, z, 0, dark); put(x + dz / l * wide, z - dx / l * wide, 1, dark);
        if (before >= 0) index.push(before, a, before + 1, before + 1, a, a + 1, before + 1, a + 1, before + 2, before + 2, a + 1, a + 2);
        // (Something that stands steeply in the sand has a rim all round.)
        else if (Math.abs(r.at[q + 1] - r.at[p + 1]) > l) oval(x, z, wide * 1.3, 0, 0, wide * 1.3, dark, 6);
        before = a;
      }
    }
  }
  const g = new BufferGeometry(); g.setAttribute("aAt", new BufferAttribute(Float32Array.from(at), 4)); g.setIndex(new BufferAttribute(Uint16Array.from(index), 1)); return g;
}
