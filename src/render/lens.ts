// What the air and a lens add to the light: rays that come past dunes, wings and clouds, and the
// glare of the sun. Worked out very small: it is soft anyway.
import { BROKEN_GLSL } from "./sure.glsl";
import { HalfFloatType, LinearFilter, RGBAFormat, Vector3, WebGLRenderTarget, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import { drawInto, fill } from "./passes";

/** What the picture is told about the moment, besides the scene itself. */
export interface Mood {
  /** Rushing along, 0 to 1: the edges of the picture blur. */
  rush: number;
  /** Hot ground, 0 to 1: far things shimmer. */
  heat: number;
  /** Dust in the air, 0 to 1: rays show more. */
  dust: number;
  /** Seconds, for what moves. */
  time: number;
  /** 1 while things can be as near as an arm's length: in a cabin, and on foot. */
  cabin: number;
  /** How far one's eyes have opened in the dark: 1 in daylight. */
  eyes: number;
  /** 1 while one stands on the sand or walks over it: then it is worked out down to its grains. */
  near: number }

// Where the open sky is bright near the sun, and nothing where something stands before it.
const MASK = /* glsl */`
uniform sampler2D uPicture, uDepth, uVeil; uniform vec2 uTexel, uSunAt; uniform float uVeiled, uWide;
out vec4 oOut;
${BROKEN_GLSL}void main() {
  vec2 p = gl_FragCoord.xy * uTexel, off = (p - uSunAt) * vec2(uWide, 1.0);
  float near = 1.0 / (1.0 + 14.0 * dot(off, off)), open = 0.0;
  // Four looks at the depth, or thin wings would flicker in the rays.
  for (int i = 0; i < 4; i++) open += step(0.99999, textureLod(uDepth, p + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uTexel * 0.6, 0.0).r) * 0.25;
  if (uVeiled > 0.0) open *= textureLod(uVeil, p, 0.0).a;
  vec3 c = textureLod(uPicture, p, 0.0).rgb;
  c = broken(c) ? vec3(0.0) : min(c, 6.0); // (one such point would spoil every ray)
  oOut = vec4(c * open * near * near, open * near);
}
`;
// Drags the light away from the sun. Three times, each time further: 216 looks for the price of 18.
const DRAG = /* glsl */`
uniform sampler2D uFrom; uniform vec2 uTexel, uSunAt; uniform float uStep, uSeed;
out vec4 oOut;
void main() {
  vec2 p = gl_FragCoord.xy * uTexel, way = (uSunAt - p) * uStep;
  vec4 sum = vec4(0.0); float all = 0.0;
  for (int i = 0; i < 6; i++) {
    vec2 q = p + way * float(i);
    float w = 1.0 - 0.11 * float(i);
    sum += textureLod(uFrom, clamp(q, 0.002, 0.998), 0.0) * w; all += w;
  }
  oOut = sum / all;
}
`;

export interface Lens {
  /** Rays in rgb, and in alpha how much of the open light round the sun is seen. */
  readonly texture: Texture;
  /** Where the sun is in the picture (0 to 1), and how much of all this there is (0 when it is behind). */
  readonly at: number[];
  readonly strength: number;
  resize(aspect: number): void;
  render(renderer: WebGLRenderer, picture: Texture, depth: Texture, veil: Texture | null, camera: PerspectiveCamera, sun: Vector3): void;
  dispose(): void;
}

export function createLens(): Lens {
  const options = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false } as const;
  const a = new WebGLRenderTarget(4, 4, options), b = new WebGLRenderTarget(4, 4, options);
  const at = { value: [0.5, 0.5] }, texel = { value: [1, 1] }, from = { value: a.texture };
  const mask = fill(MASK, { uPicture: { value: null }, uDepth: { value: null }, uVeil: { value: null }, uTexel: texel, uSunAt: at, uVeiled: { value: 0 }, uWide: { value: 1.7 } });
  const drag = fill(DRAG, { uFrom: from, uTexel: texel, uSunAt: at, uStep: { value: 0 }, uSeed: { value: 0 } });
  const seen = new Vector3();
  let strength = 0;
  return {
    texture: b.texture, at: at.value,
    get strength() { return strength; },
    resize(aspect) {
      const h = 135, w = Math.min(320, Math.round(h * aspect));
      a.setSize(w, h); b.setSize(w, h);
      texel.value = [1 / w, 1 / h]; mask.uniforms.uWide.value = aspect;
    },
    render(renderer, picture, depth, veil, camera, sun) {
      // The sun as a point very far away in the camera's own space.
      seen.copy(sun).transformDirection(camera.matrixWorldInverse);
      const front = -seen.z;
      strength = 0;
      if (front < 0.05) return;
      const tall = Math.tan(camera.fov * Math.PI / 360);
      at.value[0] = 0.5 + seen.x / front / tall / camera.aspect * 0.5; at.value[1] = 0.5 + seen.y / front / tall * 0.5;
      // Out of the picture it fades: rays still come in from the side.
      const out = Math.max(Math.abs(at.value[0] - 0.5), Math.abs(at.value[1] - 0.5)) - 0.5;
      strength = Math.max(0, 1 - Math.max(0, out) / 0.6) * Math.min(1, (front - 0.05) / 0.3);
      if (strength <= 0) return;
      mask.uniforms.uPicture.value = picture; mask.uniforms.uDepth.value = depth; mask.uniforms.uVeil.value = veil ?? picture; mask.uniforms.uVeiled.value = veil ? 1 : 0;
      drawInto(renderer, b, mask);
      for (const [to, source, step] of [[a, b, 0.0045], [b, a, 0.027], [a, b, 0.15]] as const) {
        from.value = source.texture; drag.uniforms.uStep.value = step;
        drawInto(renderer, to, drag);
      }
      // The last pass once more very short, so that the result ends in b.
      from.value = a.texture; drag.uniforms.uStep.value = 0.012; drawInto(renderer, b, drag);
    },
    dispose() { a.dispose(); b.dispose(); mask.dispose(); drag.dispose(); },
  };
}
