// The stuff the storm is made of: one block of noise that can be laid next to itself in every
// direction. Made on the graphics card, layer by layer, behind the loading screen.
//   red, green, blue  round lumps of many sizes, soft where they meet: large, middle, small
//   alpha             smooth tangled noise, for edges that fray out
import { LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, WebGL3DRenderTarget, type Data3DTexture, type WebGLRenderer } from "three";
import { drawInto, fill } from "../passes";

/** Points along each side of the block. */
export const SIDE = 128;
/** Lumps along each side, for each of the three sizes. */
export const LUMPS = [4, 9, 20] as const;

const NOISE = /* glsl */`
uniform float uLayer;
out vec4 oOut;
uvec4 stir(uvec3 p) {
  uvec4 v = uvec4(p, p.x ^ (p.y << 7u) ^ (p.z << 14u)) * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v;
}
vec4 chance(ivec3 c, int n, int seed) { c = ((c % n) + n) % n; return vec4(stir(uvec3(c + seed * 137)) >> 8u) / 16777215.0; }
// Smooth noise, about -1 to 1.
float wave(vec3 p, int n, int seed) {
  p *= float(n);
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float sum = 0.0;
  for (int k = 0; k < 8; k++) {
    ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2);
    vec3 w = mix(1.0 - u, u, vec3(o)), g = normalize(chance(i + o, n, seed).xyz - 0.5 + 1e-4);
    sum += w.x * w.y * w.z * dot(g, f - vec3(o));
  }
  return sum * 1.5;
}
// Balls of unlike size thrown together; where two meet the crease is filled up a little.
float lumps(vec3 p, int n, int seed, float sharp) {
  p *= float(n);
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i);
  float sum = 0.0;
  for (int k = 0; k < 27; k++) {
    ivec3 o = ivec3(k % 3, (k / 3) % 3, k / 9) - 1;
    vec4 r = chance(i + o, n, seed);
    vec3 d = vec3(o) + 0.1 + 0.8 * r.xyz - f;
    float size = 0.62 + 0.55 * r.w;
    sum += exp(sharp * (size - dot(d, d) / size));
  }
  return log(sum) / sharp;
}
void main() {
  vec3 p = vec3(gl_FragCoord.xy, uLayer + 0.5) / ${SIDE}.0;
  vec3 bent = p + 0.045 * vec3(wave(p, 3, 1), wave(p, 3, 2), wave(p, 3, 3)) + 0.016 * vec3(wave(p, 9, 4), wave(p, 9, 5), wave(p, 9, 6));
  float tangle = wave(p, 5, 11) * 0.5 + wave(bent, 10, 12) * 0.28 + wave(bent, 21, 13) * 0.15 + wave(bent, 43, 14) * 0.08;
  oOut = vec4(
    (lumps(bent, ${LUMPS[0]}, 21, 5.0) - 0.05) / 1.15,
    (lumps(bent, ${LUMPS[1]}, 22, 5.5) - 0.05) / 1.15,
    (lumps(bent, ${LUMPS[2]}, 23, 6.0) - 0.05) / 1.15,
    0.5 + tangle * 0.9);
}
`;

export interface Volume {
  texture: Data3DTexture;
  /** Makes it if it is not there (at the start, and when the graphics card has lost everything). */
  prepare(renderer: WebGLRenderer): void;
  dispose(): void;
}

export function createVolume(): Volume {
  const target = new WebGL3DRenderTarget(SIDE, SIDE, SIDE, { depthBuffer: false, format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
  const texture = target.texture;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  const layer = { value: 0 }, pass = fill(NOISE, { uLayer: layer });
  let made = false;
  const lost = (): void => { made = false; };
  let canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  return {
    texture,
    prepare(renderer) {
      if (made) return;
      if (!canvas) { canvas = renderer.domElement; canvas.addEventListener("webglcontextrestored", lost); }
      for (let i = 0; i < SIDE; i++) {
        layer.value = i;
        // Its smaller copies are made once, after the last layer.
        texture.mipmapsAutoUpdate = i === SIDE - 1;
        drawInto(renderer, target, pass, i);
      }
      renderer.setRenderTarget(null);
      made = true;
    },
    dispose() { canvas?.removeEventListener("webglcontextrestored", lost); target.dispose(); pass.dispose(); },
  };
}

let one: Volume | null = null;
/** One block for all who are made of it: the storm and the clouds. (It stays as long as the page does.) */
export const sharedVolume = (): Volume => one ??= createVolume();
