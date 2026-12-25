// From the light in the scene to the picture on the screen: a faint glow round what is really
// bright, one film curve, and a little noise so that the wide smooth sky shows no bands.
import { BROKEN_GLSL } from "./sure.glsl";
import { Color, DataTexture, DataUtils, DepthTexture, HalfFloatType, LinearFilter, RGBAFormat, UnsignedIntType, Vector3, Vector4, WebGLRenderTarget, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import type { Light, Veil } from "./api";
import { createLens, type Mood } from "./lens";
import { drawInto, fill, HEAD } from "./passes";
import { BELOW_GLSL, SLIM, slimUniforms, trySlim } from "./slim";

const DOWN = /* glsl */`
uniform sampler2D uFrom, uVeil, uDepth; uniform vec2 uTexel, uNearFar; uniform float uFirst, uVeiled;
out vec4 oOut;
float hung; // whether the storm can stand before what is here
${BROKEN_GLSL}vec3 read(vec2 p) {
  vec3 c = textureLod(uFrom, p, 0.0).rgb;
  c = broken(c) ? vec3(0.0) : min(c, 40.0);
  if (uFirst > 0.0) {
    if (hung > 0.0) { vec4 v = textureLod(uVeil, p, 0.0); c = c * min(1.0, 1.6 / (max(1.0 - v.a, 0.01) * max(max(c.r, max(c.g, c.b)), 1e-4))) * v.a + v.rgb; }
    // Only what is far brighter than sunlit sand glows.
    float b = max(c.r, max(c.g, c.b));
    c *= smoothstep(1.3, 3.2, b) / (1.0 + b * 0.06);
  }
  return c;
}
void main() {
  vec2 p = gl_FragCoord.xy * uTexel;
  vec2 d = uTexel * 0.5;
  // (The veil looks past everything nearer than some forty metres: a sunlit cloud must not glow through a wing before it.)
  hung = uFirst > 0.0 && uVeiled > 0.0 && uNearFar.x * uNearFar.y > 42.0 * (uNearFar.y - textureLod(uDepth, p, 0.0).r * (uNearFar.y - uNearFar.x)) ? 1.0 : 0.0;
  oOut = vec4((read(p) * 2.0 + read(p + d) + read(p - d) + read(p + vec2(d.x, -d.y)) + read(p + vec2(-d.x, d.y))) / 6.0, 1.0);
}
`;
/** The glow, and round it the wide one out of the smaller picture. (Radii and weights are fitted to a chain of four sizes.) */
const UP = /* glsl */`
uniform sampler2D uFrom, uWith; uniform vec2 uTexel, uWide;
out vec4 oOut;
vec3 at(vec2 p) { return textureLod(uFrom, p, 0.0).rgb; }
void main() {
  vec2 p = gl_FragCoord.xy * uTexel, b = uWide * 0.42, c = uWide * 3.65;
  vec3 mid = at(p + vec2(b.x, 0)) + at(p - vec2(b.x, 0)) + at(p + vec2(0, b.y)) + at(p - vec2(0, b.y)) + at(p + b * 0.7) + at(p - b * 0.7) + at(p + vec2(b.x, -b.y) * 0.7) + at(p + vec2(-b.x, b.y) * 0.7);
  vec3 far = at(p + c * vec2(0.92, 0.38)) + at(p + c * vec2(0.38, 0.92)) + at(p + c * vec2(-0.38, 0.92)) + at(p + c * vec2(-0.92, 0.38))
    + at(p - c * vec2(0.92, 0.38)) + at(p - c * vec2(0.38, 0.92)) + at(p - c * vec2(-0.38, 0.92)) + at(p - c * vec2(-0.92, 0.38));
  oOut = vec4(at(p) * 0.748 + mid * 0.0965 + far * 0.012 + textureLod(uWith, p, 0.0).rgb, 1.0);
}
`;
/** The film curve, for those who draw over the finished picture. */
export const FILM_GLSL = /* glsl */`
// A film curve after AgX (Troy Sobotka; the short fit is Benjamin Wrensch's): bright colours turn
// pale instead of garish, the way they do on film.
const mat3 FILM_IN = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
const mat3 FILM_OUT = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
vec3 film(vec3 c) {
  c = clamp((log2(max(FILM_IN * c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 q = c * c, r = q * q;
  c = 15.5 * r * q - 40.14 * r * c + 31.96 * r - 6.868 * q * c + 0.4298 * q + 0.1191 * c - 0.00232;
  // A little more bite and colour than the plain curve.
  c = pow(max(c, 0.0), vec3(2.34));
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.38);
  return clamp(FILM_OUT * c, 0.0, 1.0);
}
`;
/** The curve of film() alone, for one colour after FILM_IN. The table runs over x / (x + 0.22). */
export function filmCurve(x: number): number {
  const c = Math.min(1, Math.max(0, (Math.log2(Math.max(x, 1e-6)) + 12.47393) / 16.5)), q = c * c, r = q * q;
  return Math.max(0, 15.5 * r * q - 40.14 * r * c + 31.96 * r - 6.868 * q * c + 0.4298 * q + 0.1191 * c - 0.00232) ** 2.34;
}
function filmTable(): DataTexture {
  const n = 1024, d = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) { const u = i / (n - 1); d.fill(DataUtils.toHalfFloat(filmCurve(u < 1 ? 0.22 * u / (1 - u) : 1e9)), i * 4, i * 4 + 4); }
  const t = new DataTexture(d, n, 1, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  return t;
}
// How much of the sun is free is the same for the whole picture: looked up once.
const SHOW_ONCE = HEAD + /* glsl */`
in vec3 position;
uniform sampler2D uLens; uniform vec4 uSunAt;
flat out float vFree;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
  vFree = uSunAt.z > 0.0 ? textureLod(uLens, clamp(uSunAt.xy, 0.01, 0.99), 0.0).a : 0.0;
}
`;
const SHOW = /* glsl */`
uniform sampler2D uPicture, uGlow, uDepth, uVeil, uVeilDepth, uLens; uniform vec2 uTexel, uNearFar; uniform float uGlowing, uSeed, uVeiled;
uniform vec3 uRaise;   // what the rounding in the picture has taken away (see slim.ts)
uniform vec4 uSunAt;   // where the sun is in the picture, how much of it, and the picture's width by its height
uniform vec3 uSunTint, uUp; // colour of its light; the sky's up as the camera sees it
uniform vec4 uMood;    // rushing, heat, dust, seconds
uniform float uClose;  // one sits in a cabin, or is on foot
uniform float uEyes;   // how much brighter one sees in the dark
uniform float uTall;   // half the height of the view, one metre away
flat in float vFree;
out vec4 oOut;
${FILM_GLSL}${BELOW_GLSL}${BROKEN_GLSL}uniform sampler2D uFilm;
// The same as film(), its curve read from a table: logarithms and powers for every pixel are what a phone is slow at.
vec3 filmed(vec3 c) {
  c = max(FILM_IN * c, 0.0); c = c / (c + ${0.22}) * ${(1023 / 1024).toFixed(8)} + ${(0.5 / 1024).toFixed(8)};
  c = vec3(textureLod(uFilm, vec2(c.r, 0.5), 0.0).r, textureLod(uFilm, vec2(c.g, 0.5), 0.0).r, textureLod(uFilm, vec2(c.b, 0.5), 0.0).r);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.38);
  return clamp(FILM_OUT * c, 0.0, 1.0);
}
bool hole(vec3 c) { return broken(c) || max(c.r, max(c.g, c.b)) <= 0.0; }
vec3 scene(vec2 p) {
  vec3 c = textureLod(uPicture, p, 0.0).rgb;
  // Should a shader ever fail at a point, it takes the colour of the next sound one: black is what nobody forgives.
  // (Some cards write a nought for it. Nothing real is that black: there is always air before it.)
  if (hole(c)) {
    vec2 e = 1.0 / vec2(textureSize(uPicture, 0));
    for (int i = 0; i < 24 && hole(c); i++) { float a = float(i) * 2.4, r = 1.5 + float(i) * 0.75; c = textureLod(uPicture, p + vec2(cos(a), sin(a)) * r * e, 0.0).rgb; }
    if (broken(c)) c = vec3(0.0);
  }
  return c + below(c) * uRaise;
}
// The same, but where the picture has fewer pixels than the screen its edges are kept sharp (Catmull and Rom's curve, in
// five reads instead of sixteen) and not smeared out. Bright light is held down meanwhile, or the sun would ring.
uniform float uFiner;
vec3 held(vec2 p) { vec3 c = textureLod(uPicture, p, 0.0).rgb; return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 sharp(vec2 p) {
  vec3 plain = scene(p);
  if (uFiner <= 0.0) return plain;
  vec2 size = vec2(textureSize(uPicture, 0)), q = p * size, m = floor(q - 0.5) + 0.5, f = q - m;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2;
  vec2 a = (m - 1.0) / size, b = (m + w2 / w) / size, d = (m + 2.0) / size;
  vec3 up = held(vec2(b.x, a.y)), left = held(vec2(a.x, b.y)), mid = held(b), right = held(vec2(d.x, b.y)), low = held(vec2(b.x, d.y));
  float wu = w.x * w0.y, wl = w0.x * w.y, wm = w.x * w.y, wr = w3.x * w.y, wd = w.x * w3.y;
  vec3 c = (up * wu + left * wl + mid * wm + right * wr + low * wd) / (wu + wl + wm + wr + wd);
  c = clamp(c, min(mid, min(min(up, low), min(left, right))), max(mid, max(max(up, low), max(left, right))));
  if (broken(c)) return plain;
  c /= max(1.0 - max(c.r, max(c.g, c.b)), 1e-4);
  return c + below(c) * uRaise;
}
/** Metres along the view for a value of the depth buffer. */
float metres(float d) { return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
// The coarse veil for something that is z metres away, at full size. The veil knows where along each
// ray the cloud begins and how quickly it closes: what stands before it stays free of it, crisp to
// the pixel, and what stands in it sinks in slowly.
vec4 veil(vec2 p, float z) {
  vec4 v = textureLod(uVeil, p, 0.0), k = textureLod(uVeilDepth, p, 0.0);
  if (k.w > 0.05) {
    // At the edge of a crest or a rock: those pixels do not count that ended before this place.
    ivec2 size = textureSize(uVeil, 0);
    vec2 g = p * vec2(size) - 0.5, f = fract(g);
    ivec2 at = ivec2(floor(g));
    float all = 0.0;
    v = vec4(0.0); k = vec4(0.0);
    for (int i = 0; i < 4; i++) {
      ivec2 o = ivec2(i & 1, i >> 1), c = clamp(at + o, ivec2(0), size - 1);
      vec2 w = mix(1.0 - f, f, vec2(o));
      vec4 kc = texelFetch(uVeilDepth, c, 0);
      float much = (w.x * w.y + 1e-3) * (kc.z > 0.9 * min(z, 50000.0) ? 1.0 : 1e-4);
      v += texelFetch(uVeil, c, 0) * much; k += kc * much; all += much;
    }
    v /= all; k /= all;
  }
  float o = 1.0 - v.a;
  if (o < 0.003) return v;
  // Dust begins thinly, so it closes slowly at first. At the end of the view all of it has been passed.
  vec2 x = 0.9 * max(vec2(z, k.z) * o - k.x, 0.0) / max(k.y, 1e-4), shut = 1.0 - exp(-x * sqrt(x));
  float much = min(shut.x / max(shut.y, 1e-3), 1.0);
  return vec4(v.rgb * much, 1.0 - o * much);
}
// Nothing is ever nearer than a metre: such a depth is a stray point of some net, and no veil would lie on it.
// (Except in a cabin, whose own parts lie there, before every veil, and on foot, beside a wing or with a crate in one's arms.)
float real(float z) { return z < 1.0 ? uClose > 0.0 ? 1.0 : 40000.0 : z; }
float away(vec2 p) { return real(metres(textureLod(uDepth, p, 0.0).r)); }
// A colour of the scene with a veil before it. The sun's own disc is so bright that a white dot of it
// would be left in the thickest dust, where only its glow gets through.
// (All three colours are held back alike, or a red evening sky would turn grey and green behind it.)
vec3 under(vec3 c, vec4 v) { return c * min(1.0, 1.6 / (max(1.0 - v.a, 0.01) * max(max(c.r, max(c.g, c.b)), 1e-4))) * v.a + v.rgb; }
// The veil before the scene's colour c. A pixel on the edge of a wing holds some of the wing and some
// of what is behind it: the two are told apart, or the bright sky would shine round it before the cloud.
vec3 behind(vec3 c, vec2 p, float z) {
  vec4 v = veil(p, z);
  // (Along the outline of things the veil itself, so much coarser, may not know of the bright sky in this pixel.)
  bool rim = textureLod(uVeilDepth, p, 0.0).w > 0.05;
  if (!rim && v.a > 0.997 && textureLod(uVeil, p, 0.0).a > 0.997) return c;
  vec2 e = 1.0 / vec2(textureSize(uPicture, 0)), dn = vec2(0.0), df = vec2(0.0);
  float zn = 1e6, zf = 0.0;
  for (int i = 0; i < 8; i++) {
    // Where an outline is nearly level or upright, the pixel beside this one may count as the same thing and yet
    // both hold some sky: left alone it would shine as a white dot. So there it looks one farther.
    if (i == 4 && (!rim || max(zf, z) > 1.25 * min(zn, z))) break;
    int k = i & 3;
    vec2 d = (k < 2 ? vec2(float(k * 2 - 1) * e.x, 0.0) : vec2(0.0, float(k * 2 - 5) * e.y)) * (i < 4 ? 1.0 : 2.0);
    float n = away(p + d);
    if (n < zn) { zn = n; dn = d; }
    if (n > zf) { zf = n; df = d; }
  }
  if (max(zf, z) > 1.25 * min(zn, z)) {
    // Beside it, what is near and what is far. A thread as thin as the pixel has none of its own kind there.
    bool thin = zn > 1.25 * z, hole = zf * 1.25 < z;
    if (thin) { zn = z; dn = vec2(0.0); }
    if (hole) { zf = z; df = vec2(0.0); }
    // One pixel farther out where that is still the same thing: the next one is often mixed itself.
    vec2 pn = p + dn, pf = p + df;
    float on = away(pn + dn), of = away(pf + df);
    if (max(on / zn, zn / on) < 1.25) pn += dn;
    if (max(of / zf, zf / of) < 1.25) pf += df;
    vec4 near = veil(pn, zn), far = veil(pf, zf);
    if (abs(near.a - far.a) > 0.04) {
      vec3 a = scene(pn), b = scene(pf), d = a - b;
      // The thread itself is what is left when half of what lies behind it is taken away, or more: a tip of
      // rock may fill only a corner of the pixel, and the sky before the sun is so bright that the rest
      // of it would stay as a white dot.
      if (thin) {
        vec3 q = c / max(b, 1e-4);
        float sky = mix(0.5, clamp(min(q.r, min(q.g, q.b)), 0.5, 1.0), smoothstep(0.6, 1.6, max(b.r, max(b.g, b.b))));
        return under(max(c - sky * b, 0.0), vec4(near.rgb * (1.0 - sky), near.a)) + sky * under(b, far);
      }
      // Along a level outline the pixels beside this one are mixed with the sky just as it is. What the near
      // thing really looks like is then seen two pixels away, on the side where it differs most from the sky.
      // (Near the sun that is twenty times as bright as white: a tenth of it in a pixel is a white dot.)
      float differs = dot(d, d), bright = max(b.r, max(b.g, b.b));
      if (bright > 3.0 || differs < 0.35 * dot(b, b)) for (int k = 0; k < 4; k++) {
        vec2 q = p + 2.0 * (k < 2 ? vec2(float(k * 2 - 1) * e.x, 0.0) : vec2(0.0, float(k * 2 - 5) * e.y));
        if (away(q) * 1.25 > zf) continue;
        vec3 s = scene(q);
        float m = dot(s - b, s - b);
        if (m > differs) { differs = m; a = s; d = a - b; }
      }
      // Where both look alike (pale sand before a pale evening sky) nobody can tell. Then it goes by the one depth that
      // is known of this pixel, or crests would carry a thin light line before the dark cloud. But hardly anything is
      // as bright as the sky round the sun.
      float guess = z * 1.25 < zf ? 0.62 : 0.06;
      float same = 0.01 * dot(a + b, a + b) + 1e-6, share = clamp((dot(c - b, d) + guess * (1.0 - smoothstep(1.0, 2.5, bright)) * same) / (dot(d, d) + same), 0.0, 1.0);
      return mix(under(b, far), under(a, near), share);
    }
  }
  return under(c, v);
}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 p = gl_FragCoord.xy * uTexel, wide = vec2(uSunAt.w, 1.0);
  float far = metres(textureLod(uDepth, p, 0.0).r), here = far;
  if (uMood.y > 0.0 && far > 400.0) {
    // Hot air over the sand: only right at the horizon does one look through enough of it. (Long waves: a few pixels
    // short, they cut saw teeth into every rock out there.)
    float el = dot(vec3((p * 2.0 - 1.0) * wide * uTall, -1.0), uUp), t = uMood.w; // (as good as its sine there)
    float band = abs(el) > 0.075 ? 0.0 : uMood.y * exp(-el * el * 900.0) * smoothstep(400.0, 2200.0, far);
    if (band > 0.02) {
    vec2 q = p + band * vec2(sin(p.y * 230.0 - t * 5.0 + 2.2 * sin(p.x * 31.0 + t * 1.7)), 1.2 * sin(p.x * 95.0 + t * 3.1 + 2.0 * sin(p.y * 120.0 - t * 3.7))) * 0.00085;
    float there = metres(textureLod(uDepth, q, 0.0).r);
    if (there > 300.0) { p = q; here = there; }
    }
  }
  vec3 c = sharp(p);
  if (uVeiled > 0.0) c = behind(c, p, real(here));
  // Rushing along, the edges of the picture smear away from where one is heading. The aircraft stays sharp: one's own wings seen from
  // within, or all of it from behind. From there on it comes in softly, or a line would run over the sand where it begins.
  vec2 from = uClose > 0.0 ? vec2(9.0, 34.0) : vec2(42.0, 120.0);
  if (uMood.x > 0.0 && far > from.x) {
    vec2 off = p - vec2(0.5, 0.54);
    float much = uMood.x * smoothstep(from.x, from.y, far) * smoothstep(0.24, 0.80, length(off * wide) / max(1.0, uSunAt.w * 0.62));
    if (much > 0.01) {
      vec3 sum = c; float all = 1.0, shift = grain(gl_FragCoord.xy + uSeed);
      for (int i = 0; i < 6; i++) {
        vec2 q = p - off * much * 0.085 * (float(i) + shift) / 6.0;
        float z = away(q), w = step(from.x, z);
        vec3 s = scene(q);
        if (uVeiled > 0.0) s = under(s, veil(q, z));
        sum += s * w; all += w;
      }
      c = sum / all;
    }
  }
  if (uSunAt.z > 0.0) {
    // Rays, and the glare round the sun as far as it is not covered.
    vec2 off = (p - uSunAt.xy) * wide;
    float r2 = dot(off, off);
    // (A lens does not get used to the dark as the eyes behind it do: through a crack in a cave the sun would be one white fog.)
    c += textureLod(uLens, p, 0.0).rgb * uSunAt.z * (0.045 + 0.5 * uMood.z) / uEyes;
    c += uSunTint * vFree * uSunAt.z / uEyes * (0.0030 / (0.008 + r2) + 0.008 / (1.0 + 7.0 * r2));
  }
  if (uGlowing > 0.0) c += textureLod(uGlow, p, 0.0).rgb * uGlowing / uEyes;
  // A lens gives its corners a little less light.
  vec2 corner = (gl_FragCoord.xy * uTexel - 0.5) * vec2(0.92, 1.0);
  c *= 1.0 - 0.34 * smoothstep(0.30, 0.95, dot(corner, corner) * 1.9);
  // The dusty air round the sun is so bright that it would be one white hole. Film lets it roll off
  // softly, and a little golden.
  vec2 toSun = (gl_FragCoord.xy * uTexel - uSunAt.xy) * wide;
  float top = max(c.r, max(c.g, c.b)), round = top > 2.4 && uSunAt.z > 0.0 ? smoothstep(0.0, 0.25, uSunAt.z) * exp(-2.6 * dot(toSun, toSun)) : 0.0;
  if (round > 0.0) c *= mix(vec3(1.0), (2.4 + pow(top - 2.4, 0.78)) / top * mix(vec3(1.0), vec3(1.04, 0.985, 0.90), smoothstep(2.4, 9.0, top)), round);
  c = filmed(c * uEyes);
  float a = grain(gl_FragCoord.xy + uSeed), b = grain(gl_FragCoord.xy + uSeed + 71.7);
  oOut = vec4(c + (a + b - 1.0) / 255.0, 1.0);
}
`;

const SMALLER = 2;

export interface Post {
  /** The scene is drawn into this. */
  target: WebGLRenderTarget;
  /** Size of the drawn picture and of the canvas, both in real pixels. */
  resize(width: number, height: number, canvasW: number, canvasH: number, samples: number): void;
  /** Gives up all that saves memory, for a card that cannot be trusted with it. */
  plain(): void;
  /** Draws the rays once, wherever the sun is, so that they are ready when it comes into view. */
  early(camera: PerspectiveCamera): void;
  /** `veil` hangs before the scene, or null. The camera is the one the scene was drawn with. */
  show(frame: number, camera: PerspectiveCamera, veil: Veil | null, light: Light, mood: Mood, parts?: { glow: boolean; rays: boolean }): void;
  dispose(): void;
}

export function createPost(renderer: WebGLRenderer): Post {
  const options = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
  let raise = trySlim(renderer), light: typeof options | (Omit<typeof options, "type" | "format"> & typeof SLIM) = raise ? { ...options, ...SLIM } : options;
  const withDepth = (w: number, h: number, samples: number): WebGLRenderTarget => new WebGLRenderTarget(w, h, { ...light, samples, depthTexture: new DepthTexture(w, h, UnsignedIntType) });
  let target = withDepth(4, 4, 4);
  const small = Array.from({ length: SMALLER }, () => new WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }));
  const wide = new WebGLRenderTarget(4, 4, { ...options, depthBuffer: false });
  const from = { value: small[0].texture }, texel = { value: [1, 1] }, withIt = { value: small[0].texture };
  const veiled = { value: 0 }, veil = { value: wide.texture as Texture }, veilDepth = { value: small[0].texture as Texture };
  const down = fill(DOWN, { uFrom: from, uTexel: texel, uFirst: { value: 0 }, uVeil: veil, uVeiled: veiled }), up = fill(UP, { uFrom: from, uWith: withIt, uTexel: texel, uWide: { value: [1, 1] } });
  const lens = createLens(), ahead = new Vector3();
  const show = fill(SHOW, { uPicture: { value: target.texture }, uGlow: { value: wide.texture }, uTexel: { value: [1, 1] }, uGlowing: { value: 0.075 }, uFiner: { value: 0 }, uSeed: { value: 0 }, uDepth: { value: target.depthTexture as Texture }, uNearFar: { value: [0.4, 40000] }, uVeil: veil, uVeilDepth: veilDepth, uVeiled: veiled,
    uFilm: { value: filmTable() }, uLens: { value: lens.texture }, uSunAt: { value: new Vector4() }, uSunTint: { value: new Color() }, uUp: { value: new Vector3() }, uMood: { value: new Vector4() }, uEyes: { value: 1 }, uTall: { value: 1 }, uClose: { value: 0 }, uRaise: { value: raise ?? new Vector3() } }, {}, SHOW_ONCE);

  down.uniforms.uDepth = show.uniforms.uDepth; down.uniforms.uNearFar = show.uniforms.uNearFar;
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
      wide.setSize(sw, sh);
      small.forEach((s, i) => s.setSize(Math.max(4, sw >> i * 2), Math.max(4, sh >> i * 2)));
      show.uniforms.uTexel.value = [1 / cw, 1 / ch]; show.uniforms.uFiner.value = w < cw * 0.98 ? 1 : 0;
      lens.resize(cw / ch);
    },
    plain() {
      raise = null; light = options; slimUniforms.uStep.value.set(0, 0, 0); show.uniforms.uRaise.value = new Vector3();
      const { width, height, samples } = target;
      target.depthTexture?.dispose(); target.dispose();
      target = withDepth(width, height, samples);
      show.uniforms.uPicture.value = target.texture; show.uniforms.uDepth.value = target.depthTexture;
    },
    early(camera) { lens.render(renderer, target.texture, target.depthTexture!, null, camera, camera.getWorldDirection(ahead)); },
    show(frame, camera, hung, light, mood, parts = { glow: true, rays: true }) {
      veiled.value = hung?.active ? 1 : 0;
      if (hung?.active) { veil.value = hung.texture; veilDepth.value = hung.depth; }
      const u = show.uniforms;
      u.uNearFar.value[0] = camera.near; u.uNearFar.value[1] = camera.far;
      if (parts.rays) lens.render(renderer, target.texture, target.depthTexture!, hung?.active ? hung.texture : null, camera, light.dir);
      u.uSunAt.value.set(lens.at[0], lens.at[1], lens.strength * light.direct, camera.aspect); u.uSunTint.value = light.sun;
      u.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      u.uMood.value.set(mood.rush, mood.heat, mood.dust, mood.time % 1000); u.uClose.value = mood.cabin; u.uEyes.value = mood.eyes; u.uTall.value = Math.tan(camera.fov * Math.PI / 360);
      let last = target;
      // (Two sizes and one pass to join them. It was four sizes and seven passes: hardly any work, but a phone that has
      // slowed down lost 2 to 10 ms a picture going from one target to the next.)
      if (parts.glow) {
        small.forEach((s, i) => {
          from.value = last.texture; texel.value = [1 / s.width, 1 / s.height];
          down.uniforms.uFirst.value = i === 0 ? 1 : 0;
          drawInto(renderer, s, down);
          last = s;
        });
        from.value = small[1].texture; withIt.value = small[0].texture;
        texel.value = [1 / wide.width, 1 / wide.height]; up.uniforms.uWide.value = [1 / small[1].width, 1 / small[1].height];
        drawInto(renderer, wide, up);
      }
      show.uniforms.uSeed.value = (frame % 16) * 5.588;
      drawInto(renderer, null, show);
    },
    dispose() {
      target.depthTexture?.dispose(); target.dispose(); lens.dispose(); small.forEach((s) => s.dispose()); wide.dispose();
      down.dispose(); up.dispose(); show.dispose();
    },
  };
  return post;
}
