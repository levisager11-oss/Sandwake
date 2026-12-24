// The look of everything that lies in a place, in one shader: painted plates that the sand has blasted, bare metal and
// horn, torn cloth with the sun behind it, old wood, broken glass, blown sand, and the birds overhead.
import { GLSL3, ShaderMaterial, type IUniform, type Texture, type Vector3 } from "three";
import { WIND } from "../../world/dunes";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST, STONE, TIMBER } from "../rocks/skins";
import * as M from "./mould";
import { TORCH_GLSL } from "../torch";
import { PAST_GLSL } from "./past.glsl";
import type { Paint } from "./sheets";

const VERTEX = /* glsl */`
in vec3 aAt; in vec4 aNormal, aOn, aHow;
uniform vec3 uEye, uLamp; uniform float uTime;
out vec3 vPos, vNormal, vOwn, vFace; out vec4 vOn; out vec3 vHow; flat out ivec2 vStuff;
const vec2 WIND = vec2(${WIND.x.toFixed(4)}, ${WIND.z.toFixed(4)});
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  int told = int(aHow.x * 255.0 + 0.5);
  vStuff = ivec2(told & 15, told >> 4); vHow = aHow.yzw; vOn = aOn; vOwn = aAt; vFace = aNormal.xyz;
  vec3 p = aAt, n = aNormal.xyz;
  if (vStuff.x == ${M.BIRD}) {
    // Wide circles over the place, sailing, with a few strokes now and again. (aOn: dice, how wide, how high, how large.)
    float dice = aOn.x * 6.2832, own = uTime * (0.16 + 0.05 * fract(aOn.x * 7.3)) + dice, r = aOn.y * (1.0 + 0.18 * sin(own * 0.37 + dice)), work = smoothstep(0.55, 0.9, sin(uTime * 0.31 + dice * 3.0));
    float beat = 0.20 + 0.10 * sin(uTime * 1.3 + dice) + work * 0.55 * sin(uTime * 7.0 + dice - abs(p.x) * 1.5);
    float far = distance((modelMatrix * vec4(0.0, aOn.z, 0.0, 1.0)).xyz, uEye);
    p *= aOn.w * max(1.0, far * 0.0011);
    p.y += abs(p.x) * beat; p.xy = spin(p.xy, 0.38); p.xz = spin(p.xz, own + 3.1416);
    p += vec3(cos(own) * r, aOn.z + 5.0 * sin(own * 0.6 + dice), sin(own) * r); n = vec3(0.0, 1.0, 0.0);
  } else if (aNormal.w > 0.0) {
    // Cloth beats, in gusts, most where nothing holds it: the waves run with the wind.
    float along = dot(p.xz, WIND) * 1.7 + p.y * 1.1, gust = 0.55 + 0.45 * sin(uTime * 0.53 + along * 0.13) * sin(uTime * 0.21 + 1.0), a = uTime * 6.1 - along * 1.9, b = uTime * 9.7 - along * 3.7 + aAt.x * 1.3;
    float amp = aNormal.w * (0.10 + 0.34 * gust);
    p += n * amp * (sin(a) + 0.42 * sin(b)); p.xz += WIND * aNormal.w * 0.22 * gust;
    vec3 k = vec3(WIND.x * 1.7, 1.1, WIND.y * 1.7), slope = k * amp * (1.9 * cos(a) + 1.55 * cos(b));
    n = normalize(n + (slope - n * dot(slope, n)) * 0.9);
  } else if (vStuff.x == ${M.MIRROR}) {
    // A bright plate that turns on its wire. Now and then it throws the sun at whoever is on the way there, larger than it
    // is: from a kilometre off that is how one finds the place. (aOn: across and up, from its middle.)
    vec3 to = uEye - (modelMatrix * vec4(p, 1.0)).xyz; float far = length(to), a = uTime * 1.9 + 2.0 * sin(uTime * 0.37), flash = smoothstep(0.93, 1.0, sin(uTime * 1.35 + 2.0 * sin(uTime * 0.23))) * smoothstep(40.0, 120.0, far);
    n = normalize(mix(vec3(sin(a), 0.2 + 0.3 * sin(uTime * 1.3), cos(a)), normalize(to / far + uLamp), flash));
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n));
    p += (side * aOn.x + cross(n, side) * aOn.y) * mix(1.0, max(1.0, far * 0.015), flash);
  }
  vec4 at = modelMatrix * vec4(p, 1.0);
  vNormal = mat3(modelMatrix) * n;
  // Ribs are thinner than a pixel from the air: they get a little stouter there, or they would only flicker.
  float dist = distance(at.xyz, uEye);
  if (vStuff.x == ${M.HARD} || vStuff.x == ${M.WOOD}) at.xyz += vNormal * clamp(dist * 0.0003 - 0.015, 0.0, 0.10);
  vPos = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;
const FRAGMENT = LIT_GLSL + PAST_GLSL + TORCH_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins, uMap, uForm;
uniform float uTime; uniform int uLevel;
in vec3 vPos, vNormal, vOwn, vFace; in vec4 vOn; in vec3 vHow; flat in ivec2 vStuff;
out vec4 oColour;

/** Turns a surface by a painted relief, along the way in which the paint lies on it. */
vec3 turned(vec3 N, vec2 lean, vec2 uv) {
  vec3 a = dFdx(vPos), b = dFdy(vPos); vec2 s = dFdx(uv), t = dFdy(uv);
  vec3 p = cross(b, N), q = cross(N, a), T = p * s.x + q * t.x, B = p * s.y + q * t.y; float d = max(dot(T, T), dot(B, B));
  return d > 0.0 ? normalize(N + (T * lean.x + B * lean.y) * inversesqrt(d)) : N;
}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal);
  int stuff = vStuff.x;
  // (A bird has told the vertex shader other things in their place.)
  bool within = !gl_FrontFacing, cloth = stuff == ${M.CLOTH}, bird = stuff == ${M.BIRD};
  float shade = vHow.x, worn = vHow.y, age = vHow.z, left_ = bird ? 9.0 : vOn.z, above = bird ? 9.0 : vOn.w;
  if (within) G = -G;

  // The close-up skins are laid on from the side a place faces most.
  vec3 f = abs(vFace); bool flat_ = f.y > 0.7, aside = f.x > f.z;
  vec2 q = flat_ ? vOwn.xz : aside ? vOwn.zy : vOwn.xy;
  float close = 1.0 - smoothstep(10.0, 34.0, dist);
  vec4 coarse = texture(uSkins, vec3(q / 2.3 + 0.17, ${RUST}.0)), fine = vec4(0.5, 0.5, 0.74, 0.5);
  if (close > 0.0 && uLevel > 0) fine = mix(fine, texture(uSkins, vec3(q / 0.61 + 0.4, ${GRAIN}.0)), close);
  vec2 bump = (coarse.xy - 0.5) * 0.5 + (fine.xy - 0.5) * 0.7;
  float mottle = coarse.a - 0.44, grit = fine.a - 0.5;

  if (left_ < 1.5) {
    // Torn: cloth frays into threads, metal and wood break off in teeth.
    float fray = cloth ? (texture(uSkins, vec3(vOn.xy * vec2(9.0, 41.0), ${TIMBER}.0)).a - 0.5) * 0.36 + mottle * 0.30 : mottle * 0.10 + grit * 0.03;
    if (left_ + fray < 0.0) discard;
    left_ += fray;
  }
  vec3 N = G, colour; float open = shade, shine = 0.0, gloss = 0.0, back = 0.0, dusty = 1.0, metal = 0.0;
  vec3 rust = mix(vec3(0.050, 0.042, 0.040), vec3(0.215, 0.125, 0.075), smoothstep(0.22, 0.80, coarse.a + grit * 0.4)) * mix(0.6, 1.0, fine.b * 1.3);
  if (stuff == ${M.HULL} || stuff == ${M.HARD} || cloth) {
    vec3 at = vec3(vOn.xy, float(vStuff.y * 2 + (cloth ? 1 : 0)));
    vec4 paint = texture(uMap, at), form = texture(uForm, at);
    colour = paint.rgb;
    float grey = dot(colour, vec3(0.33, 0.45, 0.22));
    if (cloth) {
      // The sun has eaten the dye, and dust has gone into the weave.
      vec4 weave = texture(uSkins, vec3(q * vec2(1.9, 1.1), ${TIMBER}.0));
      colour = mix(colour, vec3(0.50, 0.425, 0.325) * (0.45 + 1.1 * grey), 0.25 + 0.65 * age) * (0.80 + 0.42 * weave.a + 0.35 * mottle);
      colour *= mix(0.62, 1.0, smoothstep(0.0, 0.10, left_));
      N = turned(G, -(form.xy * 2.0 - 1.0) * 1.1, vOn.xy); N = normalize(N - vec3(weave.x - 0.5, 0.0, weave.y - 0.5) * 0.25);
      back = form.a * (0.55 + 0.45 * smoothstep(0.75, 0.2, grey)) * smoothstep(0.92, 1.0, shade); dusty = 0.35; // (nothing comes through a whole roll of it)
      // Oiled cloth is dark and shines in its folds.
      if (worn > 0.0) { colour = mix(colour, vec3(0.115, 0.078, 0.040) * (0.55 + 0.9 * weave.a), worn); back *= 1.0 - worn; shine = 0.10 * worn; gloss = 0.35; dusty *= 1.0 - 0.6 * worn; }
    } else {
      float hard = smoothstep(0.03, 0.09, form.a); metal = smoothstep(0.6, 0.85, form.a);
      bool hull = stuff == ${M.HULL}, planks = hull && vStuff.y == 2;
      N = turned(G, -(form.xy * 2.0 - 1.0) * 1.2, vOn.xy);
      // Bleached first, then flaking: from its edges, from where it was rubbed, and in maps.
      vec3 bone = vec3(0.60, 0.535, 0.43) * (0.55 + 1.1 * grey);
      colour = mix(colour, mix(bone, vec3(0.56, 0.49, 0.385) * (0.35 + 1.5 * grey), hard), (hard > 0.5 ? 0.62 : 0.85) * smoothstep(0.1, 1.0, age));
      float loss = age * 0.62 + worn * (0.16 + 0.35 * age) + (hull ? 0.30 * smoothstep(0.22, 0.0, left_) : 0.0) + (paint.a - 0.5) * 0.30, bare = hard * smoothstep(-0.035, 0.035, mottle * 0.62 + grit * 0.30 + loss - 0.47);
      if (planks) {
        vec4 wood = texture(uSkins, vec3(vOn.x * 11.0, vOn.y * 14.0, ${TIMBER}.0));
        bump += (wood.yx - 0.5) * 1.1; colour = mix(colour, mix(vec3(0.13, 0.108, 0.088), vec3(0.45, 0.40, 0.33), wood.a) * mix(0.4, 1.0, wood.b * 1.3), bare * 0.92); metal *= 1.0 - bare;
      } else {
        // A bright rim where the paint has just come off, rust behind it.
        vec3 under = mix(rust, vec3(0.30, 0.245, 0.175) * (0.7 + 0.6 * fine.a), hull ? 0.12 : 0.45 * metal * (1.0 - age * 0.6));
        float rim = bare * (1.0 - smoothstep(0.02, 0.10, mottle * 0.62 + grit * 0.30 + loss - 0.47));
        colour = mix(colour, under, bare); colour = mix(colour, vec3(0.42, 0.37, 0.30), rim * 0.35 * hard);
        bump *= 0.45 + bare;
      }
      if (hull && within) {
        // From inside: bare sheet that was never painted for anybody to see.
        colour = mix(vec3(0.150, 0.128, 0.100), rust * 1.1, smoothstep(-0.12, 0.22, mottle + age * 0.3 - 0.1)) * (0.75 + 0.5 * fine.a); open *= 0.62; metal = 0.0; bump *= 1.4;
      }
      // Rust and dust run down from every edge.
      if (f.y < 0.8) { float run = smoothstep(0.52, 0.86, texture(uSkins, vec3((aside ? vOwn.z : vOwn.x) * 1.35, vOwn.y * 0.085, ${STONE}.0)).a + mottle * 0.3); colour = mix(colour, rust * 1.25 + vec3(0.03, 0.02, 0.01), run * hard * (0.22 + 0.4 * age)); }
      // What somebody has kept in oil is still bright.
      float kept = metal * smoothstep(0.24, 0.08, age);
      colour = mix(colour, vec3(0.62, 0.46, 0.25) * (0.35 + 0.65 * smoothstep(0.0, 0.5, colour.r)), kept * (0.35 + 0.55 * worn));
      shine = mix(0.03, 0.16, metal) * (1.0 - 0.75 * bare) + 0.42 * kept; gloss = mix(0.25, 0.6, metal) * (1.0 - 0.6 * age) + 0.18 * kept;
      // Torn edges are bent and bright.
      if (hull && left_ < 0.05) colour = mix(colour, vec3(0.36, 0.31, 0.25), 0.45 * (1.0 - age) * smoothstep(0.05, 0.0, left_));
    }
  } else if (stuff == ${M.WOOD}) {
    vec4 g = texture(uSkins, vec3(vOn.x / 2.1, vOn.y / 0.9, ${TIMBER}.0));
    colour = mix(mix(vec3(0.080, 0.056, 0.038), vec3(0.345, 0.250, 0.165), g.a), mix(vec3(0.14, 0.12, 0.10), vec3(0.50, 0.455, 0.39), g.a), smoothstep(0.1, 0.8, age)) * mix(0.35, 1.0, clamp(g.b * 1.35, 0.0, 1.0));
    bump = (g.yx - 0.5) * 1.2 + (fine.xy - 0.5) * 0.25;
    colour *= 1.0 - 0.35 * smoothstep(0.06, 0.0, left_);
  } else if (stuff == ${M.SAND}) {
    float r = sin(dot(vPos.xz, vec2(${WIND.x.toFixed(3)}, ${WIND.z.toFixed(3)})) * 41.0 + mottle * 9.0 + 2.0 * sin(dot(vPos.xz, vec2(${(-WIND.z).toFixed(3)}, ${WIND.x.toFixed(3)})) * 5.0)) * (1.0 - smoothstep(6.0, 22.0, dist));
    colour = mix(vec3(0.70, 0.602, 0.478), vec3(0.455, 0.355, 0.255), clamp(0.40 + mottle * 0.9 + grit * 0.6 - 0.12 * r, 0.0, 1.0));
    bump = bump * 0.35 + vec2(0.0, 0.0); N = normalize(G + vec3(${WIND.x.toFixed(3)}, 0.0, ${WIND.z.toFixed(3)}) * r * 0.10); dusty = 0.0;
  } else if (stuff == ${M.GLASS}) {
    float dim = smoothstep(0.15, 0.62, coarse.a + grit * 0.5 + age * 0.35); colour = mix(vec3(0.030, 0.036, 0.034), vec3(0.24, 0.20, 0.15), dim * 0.8); bump *= 0.10; shine = 0.85 * (1.0 - 0.85 * dim); gloss = 0.985; dusty = 0.7;
  } else if (bird) {
    colour = vec3(0.045, 0.040, 0.038); bump *= 0.0; dusty = 0.0;
  } else {
    colour = vec3(0.42, 0.38, 0.32); bump *= 0.10; shine = 1.6; gloss = 0.985; metal = 1.0; dusty = 0.0;
  }
  vec3 tx = flat_ ? vec3(1.0, 0.0, 0.0) : aside ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), ty = flat_ ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  if (!cloth) N = normalize(N - (tx * bump.x + ty * bump.y) * 0.62);

  // Sand lies on what faces up, in every corner, and has been blown against what goes into the ground.
  float lies = max(smoothstep(0.55, 0.92, N.y + mottle * 0.9 + (1.0 - shade) * 0.5) * 0.8, 1.0 - smoothstep(-0.03, 0.17, above + mottle * 0.35 + grit * 0.05)) * dusty * (0.3 + 0.7 * smoothstep(0.12, 0.3, age)); // (what one can take has not lain there as long)
  colour = mix(colour, vec3(0.60, 0.50, 0.385) * (0.88 + 0.35 * grit), lies);
  shine *= 1.0 - lies; open *= 0.45 + 0.55 * smoothstep(-0.05, 0.75, above);

  float sunny = reaches(vPos);
  if (sunny > 0.0) sunny *= sunPast(vPos, G, cloth ? 0.05 : 0.0) * shaded(vPos);
  vec3 sun = uSunLight * sunny;
  vec3 lit = sun * rough(N, V) + around(N, open) + torch(vPos, N);
  if (back > 0.0) {
    // What falls on its far side comes through warm; brightest where one looks through it towards the sun.
    float turned_ = dot(G, uLamp), ahead = max(-dot(V, uLamp), 0.0); ahead *= ahead; ahead *= ahead;
    lit += (sun * (clamp(0.1 - 0.9 * turned_, 0.0, 1.0) * (0.75 + 1.9 * ahead) + 1.2 * ahead * clamp(1.0 - 1.4 * abs(turned_), 0.0, 1.0)) + around(-N, open) * 0.45) * back * vec3(1.0, 0.80, 0.56);
  }
  colour *= lit;
  if (stuff == ${M.MIRROR}) shine *= 0.35 + 4.65 * smoothstep(40.0, 130.0, dist);
  if (shine > 0.0) {
    vec3 H = normalize(uLamp + V), R = reflect(-V, N); float hit = max(dot(N, H), 0.0), wide = mix(12.0, 1600.0, gloss * gloss * gloss * gloss);
    vec3 tint = mix(vec3(1.0), vec3(1.0, 0.86, 0.66), metal * 0.7);
    colour += tint * shine * (sun * pow(hit, wide) * min(0.5 + 0.03 * wide, 16.0) + max(uSky0 + R.x * uSkyX + R.y * uSkyY + R.z * uSkyZ, 0.0) * 0.55 * open * (0.35 + 0.65 * pow(1.0 - max(dot(N, V), 0.0), 3.0) + metal * 0.5));
  }
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

export interface Stuff { material: ShaderMaterial; time: { value: number }; level: { value: number } }
export function createStuff(shared: Record<string, IUniform>, skins: Texture, paint: Paint, past: Record<string, IUniform>, eye: Vector3): Stuff {
  const time = { value: 0 }, level = { value: 2 };
  const material = new ShaderMaterial({ name: "places", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, uniforms: { ...shared, ...past, uEye: { value: eye }, uTime: time, uLevel: level, uSkins: { value: skins }, uMap: { value: paint.map }, uForm: { value: paint.form } } });
  return { material, time, level };
}
