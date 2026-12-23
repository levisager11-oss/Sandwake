// From the light in the scene to the picture on the screen: a faint glow round what is really
// bright, one film curve, and a little noise so that the wide smooth sky shows no bands.
import { DepthTexture, HalfFloatType, LinearFilter, RGBAFormat, UnsignedIntType, WebGLRenderTarget, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { Veil } from "./api";
import { drawInto, fill } from "./passes";

const DOWN = /* glsl */`
uniform sampler2D uFrom, uVeil; uniform vec2 uTexel; uniform float uFirst, uVeiled;
out vec4 oOut;
vec3 read(vec2 p) {
  vec3 c = min(textureLod(uFrom, p, 0.0).rgb, 40.0);
  if (uFirst > 0.0) {
    if (uVeiled > 0.0) { vec4 v = textureLod(uVeil, p, 0.0); c = c * v.a + v.rgb; }
    // Only what is far brighter than sunlit sand glows.
    float b = max(c.r, max(c.g, c.b));
    c *= smoothstep(1.3, 3.2, b) / (1.0 + b * 0.06);
  }
  return c;
}
void main() {
  vec2 p = gl_FragCoord.xy * uTexel;
  vec2 d = uTexel * 0.5;
  oOut = vec4((read(p) * 2.0 + read(p + d) + read(p - d) + read(p + vec2(d.x, -d.y)) + read(p + vec2(-d.x, d.y))) / 6.0, 1.0);
}
`;
const UP = /* glsl */`
uniform sampler2D uFrom, uWith; uniform vec2 uTexel;
out vec4 oOut;
void main() {
  vec2 p = gl_FragCoord.xy * uTexel, d = uTexel;
  vec3 s = textureLod(uFrom, p + vec2(d.x, 0), 0.0).rgb + textureLod(uFrom, p - vec2(d.x, 0), 0.0).rgb
    + textureLod(uFrom, p + vec2(0, d.y), 0.0).rgb + textureLod(uFrom, p - vec2(0, d.y), 0.0).rgb;
  oOut = vec4(s * 0.25 * 0.72 + textureLod(uWith, p, 0.0).rgb, 1.0);
}
`;
const SHOW = /* glsl */`
uniform sampler2D uPicture, uGlow, uDepth, uVeil, uVeilDepth; uniform vec2 uTexel, uNearFar; uniform float uGlowing, uSeed, uVeiled;
out vec4 oOut;
// A film curve after AgX (Troy Sobotka; the short fit is Benjamin Wrensch's): bright colours turn
// pale instead of garish, the way they do on film.
vec3 film(vec3 c) {
  const mat3 inside = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 back = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = clamp((log2(max(inside * c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 q = c * c, r = q * q;
  c = 15.5 * r * q - 40.14 * r * c + 31.96 * r - 6.868 * q * c + 0.4298 * q + 0.1191 * c - 0.00232;
  // A little more bite and colour than the plain curve.
  c = pow(max(c, 0.0), vec3(2.34));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.38);
  return clamp(back * c, 0.0, 1.0);
}
/** Metres along the view for a value of the depth buffer. */
float metres(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
// The coarse veil, brought to full size: of its four nearest pixels those count that were worked out
// for the same distance, so that a wing before the storm keeps its sharp edge.
vec4 veil(vec2 p) {
  ivec2 size = textureSize(uVeil, 0);
  vec2 g = p * vec2(size) - 0.5, f = fract(g);
  ivec2 at = ivec2(floor(g));
  float z = metres(textureLod(uDepth, p, 0.0).r), all = 0.0;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1), c = clamp(at + o, ivec2(0), size - 1);
    vec2 w = mix(1.0 - f, f, vec2(o));
    float k = (w.x * w.y + 1e-4) / (0.02 + abs(texelFetch(uVeilDepth, c, 0).r - z) / z);
    sum += texelFetch(uVeil, c, 0) * k; all += k;
  }
  return sum / all;
}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 p = gl_FragCoord.xy * uTexel;
  vec3 c = textureLod(uPicture, p, 0.0).rgb;
  if (uVeiled > 0.0) { vec4 v = veil(p); c = c * v.a + v.rgb; }
  if (uGlowing > 0.0) c += textureLod(uGlow, p, 0.0).rgb * uGlowing;
  c = film(c);
  float a = grain(gl_FragCoord.xy + uSeed), b = grain(gl_FragCoord.xy + uSeed + 71.7);
  oOut = vec4(c + (a + b - 1.0) / 255.0, 1.0);
}
`;

const SMALLER = 4;

export interface Post {
  /** The scene is drawn into this. */
  target: WebGLRenderTarget;
  /** Size of the drawn picture and of the canvas, both in real pixels. */
  resize(width: number, height: number, canvasW: number, canvasH: number, samples: number): void;
  /** `veil` hangs before the scene, or null. The camera is the one the scene was drawn with. */
  show(frame: number, camera: PerspectiveCamera, veil: Veil | null): void;
  dispose(): void;
}

export function createPost(renderer: WebGLRenderer): Post {
  const options = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
  const withDepth = (w: number, h: number, samples: number): WebGLRenderTarget => new WebGLRenderTarget(w, h, { ...options, samples, depthTexture: new DepthTexture(w, h, UnsignedIntType) });
  let target = withDepth(4, 4, 4);
  const small = Array.from({ length: SMALLER }, () => new WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }));
  const wide = Array.from({ length: SMALLER - 1 }, () => new WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }));
  const from = { value: small[0].texture }, texel = { value: [1, 1] }, withIt = { value: small[0].texture };
  const veiled = { value: 0 }, veil = { value: small[0].texture as Texture }, veilDepth = { value: small[0].texture as Texture };
  const down = fill(DOWN, { uFrom: from, uTexel: texel, uFirst: { value: 0 }, uVeil: veil, uVeiled: veiled }), up = fill(UP, { uFrom: from, uWith: withIt, uTexel: texel });
  const show = fill(SHOW, { uPicture: { value: target.texture }, uGlow: { value: wide[0].texture }, uTexel: { value: [1, 1] }, uGlowing: { value: 0.075 }, uSeed: { value: 0 }, uDepth: { value: target.depthTexture as Texture }, uNearFar: { value: [0.4, 40000] }, uVeil: veil, uVeilDepth: veilDepth, uVeiled: veiled });

  const post: Post = {
    get target() { return target; },
    resize(w, h, cw, ch, samples) {
      if (target.samples !== samples) {
        target.depthTexture?.dispose(); target.dispose();
        target = withDepth(w, h, samples);
        show.uniforms.uPicture.value = target.texture; show.uniforms.uDepth.value = target.depthTexture;
      } else target.setSize(w, h);
      // The glow is drawn small whatever the picture's size: that is cheap, and it stays the same width.
      let sw = Math.max(8, Math.round(cw / ch * 270)), sh = 270;
      if (sw > 480) { sh = Math.round(sh * 480 / sw); sw = 480; }
      for (let i = 0; i < SMALLER; i++) {
        small[i].setSize(Math.max(4, sw >> i), Math.max(4, sh >> i));
        if (i < SMALLER - 1) wide[i].setSize(Math.max(4, sw >> i), Math.max(4, sh >> i));
      }
      show.uniforms.uTexel.value = [1 / cw, 1 / ch];
    },
    show(frame, camera, hung) {
      veiled.value = hung?.active ? 1 : 0;
      if (hung?.active) { veil.value = hung.texture; veilDepth.value = hung.depth; }
      show.uniforms.uNearFar.value = [camera.near, camera.far];
      let last = target;
      small.forEach((s, i) => {
        from.value = last.texture; texel.value = [1 / s.width, 1 / s.height];
        down.uniforms.uFirst.value = i === 0 ? 1 : 0;
        drawInto(renderer, s, down);
        last = s;
      });
      for (let i = SMALLER - 2; i >= 0; i--) {
        from.value = last.texture; withIt.value = small[i].texture;
        texel.value = [1 / wide[i].width, 1 / wide[i].height];
        drawInto(renderer, wide[i], up);
        last = wide[i];
      }
      show.uniforms.uSeed.value = (frame % 16) * 5.588;
      drawInto(renderer, null, show);
    },
    dispose() {
      target.dispose(); small.forEach((s) => s.dispose()); wide.forEach((s) => s.dispose());
      down.dispose(); up.dispose(); show.dispose();
    },
  };
  return post;
}
