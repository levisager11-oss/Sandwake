// The look of everything that lies in a place, in one shader: painted plates that the sand has blasted, bare metal and
// horn, torn cloth with the sun behind it, old wood, broken glass, blown sand, and the birds overhead.
import { AddEquation, CustomBlending, GLSL3, NoBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform, type Mesh, type Texture, type Vector3 } from "three";
import { WIND } from "../../world/dunes";
import { BAY, FIRST } from "../../world/giant-form";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST, STONE, TIMBER } from "../rocks/skins";
import { CAVE_GLSL, caveUniforms, CLAY, ROCK, WOOL } from "./cave-stone.glsl";
import * as M from "./mould";
import { WORK_GLSL, workUniforms } from "./old-work.glsl";
import { TORCH_GLSL } from "../torch";
import { DROWNED_GLSL, moves, seaUniforms } from "./drowned.glsl";
import { PAST_GLSL } from "./past.glsl";
import type { Paint } from "./sheets";

const VERTEX = /* glsl */`
in vec3 aAt; in vec4 aNormal, aOn, aHow;
uniform vec3 uEye, uLamp; uniform float uTime; uniform vec4 uSea, uSeaHow;
out vec3 vPos, vNormal, vOwn, vFace; out vec4 vOn; out vec3 vHow; flat out ivec2 vStuff;
const vec2 WIND = vec2(${WIND.x.toFixed(4)}, ${WIND.z.toFixed(4)});
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  int told = int(aHow.x * 255.0 + 0.5);
  vStuff = ivec2(told & 15, told >> 4); vHow = aHow.yzw; vOn = aOn; vOwn = aAt; vFace = aNormal.xyz;
  vec3 p = aAt, n = aNormal.xyz;
  if (vStuff.x == ${M.BIRD} && vStuff.y == 0) {
    // Wide circles over the place, sailing, with a few strokes now and again. (aOn: dice, how wide, how high, how large.)
    float dice = aOn.x * 6.2832, own = uTime * (0.16 + 0.05 * fract(aOn.x * 7.3)) + dice, r = aOn.y * (1.0 + 0.18 * sin(own * 0.37 + dice)), work = smoothstep(0.55, 0.9, sin(uTime * 0.31 + dice * 3.0));
    float beat = 0.20 + 0.10 * sin(uTime * 1.3 + dice) + work * 0.55 * sin(uTime * 7.0 + dice - abs(p.x) * 1.5);
    float far = distance((modelMatrix * vec4(0.0, aOn.z, 0.0, 1.0)).xyz, uEye);
    p *= aOn.w * max(1.0, far * 0.0011);
    p.y += abs(p.x) * beat; p.xy = spin(p.xy, 0.38); p.xz = spin(p.xz, own + 3.1416);
    p += vec3(cos(own) * r, aOn.z + 5.0 * sin(own * 0.6 + dice), sin(own) * r); n = vec3(0.0, 1.0, 0.0);
  } else if (vStuff.x == ${M.PANE}) {
    // A round window, given by its middle (aOn: across, up, which one of its row). In a low sun they flash one after the
    // other, from afar larger than they are.
    vec3 to = uEye - (modelMatrix * vec4(p, 1.0)).xyz; float far = length(to), run = abs(fract(aOn.z * 0.029 - uTime * 0.10) - 0.5);
    float flash = vStuff.y > 3 ? 0.0 : smoothstep(0.035, 0.012, run) * smoothstep(90.0, 220.0, far) * smoothstep(0.62, 0.30, uLamp.y) * smoothstep(-0.25, 0.1, dot(n, uLamp)) * smoothstep(0.0, 0.2, dot(n, to) / far);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n)); p += (side * aOn.x + cross(n, side) * aOn.y) * mix(1.0, max(1.0, far * 0.0023), flash);
    n = normalize(mix(n, normalize(to / far + uLamp), flash));
  } else if (vStuff.x == ${M.SHAFT} && vStuff.y == ${M.SMOKE}) {
    // Smoke, puff after puff: it creeps away from where it burns, low over the sand and with the wind, and grows as it goes.
    // (aOn: across, up, when, how large; aHow: how thick, dice, how high it rises.)
    float s = fract(uTime * (0.034 + 0.012 * aHow.z) + aOn.z), wide = aOn.w * mix(0.30, 3.3, pow(s, 0.7));
    vec3 mid = p + vec3(WIND.x, 0.0, WIND.y) * (s * (20.0 + 12.0 * aHow.z)) + vec3(-WIND.y, 0.0, WIND.x) * (aHow.z - 0.5) * 7.0 * s; mid.y += wide * 0.60 + aHow.w * 13.0 * s;
    vec3 to = uEye - (modelMatrix * vec4(mid, 1.0)).xyz; float d = length(to); to /= max(d, 1e-3); vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), to));
    p = mid + (side * aOn.x * 1.5 + cross(to, side) * aOn.y) * wide; vHow = vec3(aHow.y * smoothstep(0.0, 0.10, s) * (1.0 - s) * (1.0 - s) * smoothstep(0.8, 4.0, d), aHow.z, s);
  } else if (vStuff.x == ${M.SHAFT} && vStuff.y == ${M.FURROW}) {
    // It lies on the sand; as if a little nearer, but only for what hides it (see past.ts): the net of the desert is coarser than its walls.
    vec3 there = (modelMatrix * vec4(p, 1.0)).xyz; p += (uEye - there) * min((0.16 + 0.004 * distance(there, uEye)) / max(uEye.y - there.y, 0.6), 0.25);
  } else if (vStuff.x == ${M.SHAFT}) {
    // A band along the light, from the hole on, that always turns its broad side to the eye. (aOn: across, along, half as wide, how long.)
    vec3 mid = p - uLamp * aOn.w * aOn.y, side = cross(uLamp, uEye - (modelMatrix * vec4(mid, 1.0)).xyz);
    p = mid + side / max(length(side), 1e-3) * aOn.x * aOn.z * (1.0 + 0.10 * aOn.y);
  } else if (vStuff.x == ${M.MOTE}) {
    // Dust: it sinks through the light, and is carried about a little. (aOn: its corner, when, how long the way is; aNormal: where in the shaft.)
    float s = fract(uTime * (0.010 + 0.012 * aHow.z) + aOn.z), wave = aHow.z * 40.0;
    vec3 across = normalize(cross(uLamp, vec3(0.31, 0.9, 0.2))), up = cross(across, uLamp), mid = p - uLamp * aOn.w * s + (across * aNormal.x + up * aNormal.y) * aHow.w * 2.0 + 0.05 * vec3(sin(uTime * 0.31 + wave), 0.0, cos(uTime * 0.23 + wave * 1.7));
    vec3 to = uEye - (modelMatrix * vec4(mid, 1.0)).xyz; float d = length(to), wide = max(0.002 + 0.003 * aHow.z * aHow.z, d * 0.0011);
    to /= max(d, 1e-3); vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), to));
    p = mid + (side * aOn.x + cross(to, side) * aOn.y) * wide;
    vHow = vec3(aHow.y * smoothstep(0.0, 0.08, s) * smoothstep(1.0, 0.92, s) * (0.6 + 0.4 * sin(uTime * (0.6 + aHow.z) + wave)) * min(1.0, 0.0045 / wide) * smoothstep(0.25, 0.7, d), 0.0, 0.0);
${moves(M.BIRD, WOOL)}
  } else if (aNormal.w > 0.0 && vStuff.x != ${M.CLOTH}) {
    // A rope: it swings as a whole, slowly, and trembles a little in the gusts.
    float along = dot(p.xz, WIND) * 0.21 + p.y * 0.13, gust = 0.55 + 0.45 * sin(uTime * 0.53 + along) * sin(uTime * 0.21 + 1.0);
    p += vec3(WIND.x, 0.25, WIND.y) * aNormal.w * (0.55 * gust + 0.30 * sin(uTime * 1.3 + along * 5.0) + 0.06 * gust * sin(uTime * 7.0 + along * 23.0));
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
uniform sampler2DArray uSkins, uMap, uForm; uniform sampler2D uNames;
uniform float uTime, uDay; uniform int uLevel; // uDay: how much daylight gets to a thing that lies in the dark or is carried there
${CAVE_GLSL}in vec3 vPos, vNormal, vOwn, vFace; in vec4 vOn; in vec3 vHow; flat in ivec2 vStuff;
out vec4 oColour;

/** Turns a surface by a painted relief, along the way in which the paint lies on it. */
vec3 turned(vec3 N, vec2 lean, vec2 uv) {
  vec3 a = dFdx(vPos), b = dFdy(vPos); vec2 s = dFdx(uv), t = dFdy(uv);
  vec3 p = cross(b, N), q = cross(N, a), T = p * s.x + q * t.x, B = p * s.y + q * t.y; float d = max(dot(T, T), dot(B, B));
  return d > 0.0 ? normalize(N + (T * lean.x + B * lean.y) * inversesqrt(d)) : N;
}
${WORK_GLSL}${DROWNED_GLSL}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal);
  int stuff = vStuff.x, sheet = vStuff.y & 3, craft = vStuff.y >= ${M.FIFTH} ? vStuff.y - ${M.FIFTH - 4} : sheet;
  if (stuff == ${M.SHAFT} && sheet == ${M.SMOKE}) {
    // Grey-brown from oiled cloth, torn into wisps at its edges; the sun shines a little through it.
    float r = dot(vOn.xy, vOn.xy); vec2 u = vOn.xy * 0.16 + vec2(vHow.y * 5.0, vHow.y * 3.0 - uTime * 0.012);
    float murk = textureLod(uSkins, vec3(u, ${RUST}.0), 1.0).a * 0.62 + textureLod(uSkins, vec3(u * 2.3 + vHow.z * 0.3, ${GRAIN}.0), 1.0).a * 0.38, ahead = max(dot(-V, uLamp), 0.0);
    float thick = clamp(vHow.x * smoothstep(1.0, 0.1, r + (0.52 - murk) * 1.6) * (0.75 + 1.1 * murk), 0.0, 0.92);
    vec3 smoke = mix(vec3(0.150, 0.138, 0.128), vec3(0.42, 0.395, 0.365), sqrt(vHow.z)) * (uSunLight * reaches(vPos) * (0.34 + 0.9 * ahead * ahead * ahead) + around(vec3(0.0, 1.0, 0.0), 1.0) * vec3(1.22, 1.0, 0.78));
    oColour = vec4(through(smoke, vPos, V, dist) * thick, thick); return;
  }
  if (stuff == ${M.SHAFT} && sheet == ${M.FURROW}) {
    // What a hull has scraped into the sand. The sand itself is there already: this only gives and takes light as the hollow and
    // its walls would, and evens the ripples out. (vOn: metres to the right of its middle and along it, half as wide; vNormal: to the right.)
    float u = vOn.x, w = vOn.z, e = 0.05;
    vec4 lines = texture(uSkins, vec3(u * 0.85 + 0.3, vOn.y * 0.045, ${RUST}.0)), grit = texture(uSkins, vec3(vOn.xy * vec2(1.1, 0.42), ${GRAIN}.0));
    float wall = abs(u) - w + (lines.a - 0.44) * 0.35 + (grit.a - 0.5) * 0.10, deep = smoothstep(0.10, -0.55 * w, wall), cover = vHow.x * smoothstep(0.80, 0.10, wall);
    // How steeply it rises to the right: up out of the hollow, over the wall and down again; here more of it has slid back, there less.
    float broken = mix(0.25, 1.35, smoothstep(0.25, 0.70, textureLod(uSkins, vec3(vOn.xy * vec2(0.21, 0.13), ${RUST}.0), 2.0).a));
    float steep = broken * sign(u) * (0.85 * exp(-pow((wall + 0.16) / 0.20, 2.0)) - 0.50 * exp(-pow((wall - 0.36) / 0.24, 2.0))) + ((lines.x - 0.5) * 1.5 + (grit.x - 0.5) * 0.7) * (0.35 + 0.65 * deep);
    vec3 up = normalize(vec3(0.0, 1.0, 0.0) - normalize(vNormal) * steep * cover), sun = uSunLight * reaches(vPos) * sunPast(vPos, vec3(0.0, 1.0, 0.0), 0.05);
    vec3 was = sun * max(uLamp.y, 0.0) + around(vec3(0.0, 1.0, 0.0), 1.0), is = sun * max(dot(up, uLamp), 0.0) + around(up, 1.0 - 0.45 * deep * cover);
    float turned_ = max(dot(is, vec3(0.33)) / max(dot(was, vec3(0.33)), 1e-5), 0.45), even = 0.42 * deep * cover, keeps = min(turned_, 1.0) * (1.0 - even);
    vec3 more = SAND * was * min(max(turned_ - 1.0, 0.0), 0.5) * (1.0 - even) * left(vPos, dist);
    oColour = vec4(more + through(SAND * vec3(0.93, 0.90, 0.86) * is, vPos, V, dist) * even + airLight(-V) * (1.0 - left(vPos, dist)) * (1.0 - min(turned_, 1.0)) * (1.0 - even), 1.0 - keeps); return;
  }
  if (stuff == ${M.SHAFT}) {
    // Thicker here and thinner there, as smoke is; soft at every edge. (These are laid over the picture as light, see giant-light.ts.)
    float x = 1.0 - vOn.x * vOn.x, along = vOn.y, ahead = max(dot(-V, uLamp), 0.0);
    vec2 u = vec2(vOn.x * 0.23 + vHow.y * 7.0, along * vOn.w * 0.10 - uTime * 0.004);
    float murk = textureLod(uSkins, vec3(u, ${RUST}.0), 2.0).a * 0.6 + textureLod(uSkins, vec3(u * 2.7 + uTime * 0.003, ${GRAIN}.0), 2.0).a * 0.4;
    float light = vHow.x * x * x * smoothstep(0.0, 0.06, along) * smoothstep(1.0, 0.70, along) * smoothstep(0.4, 3.0, dist) * (0.75 + 0.5 * smoothstep(0.25, 0.65, murk));
    oColour = vec4(uSunLight * vec3(1.0, 0.90, 0.76) * light * (0.70 + 1.3 * ahead * ahead) * 0.14 * reaches(vPos), 0.0); return;
  }
  if (stuff == ${M.MOTE}) { oColour = vec4(uSunLight * vec3(1.0, 0.92, 0.80) * max(vHow.x, 0.0) * smoothstep(1.0, 0.2, dot(vOn.xy, vOn.xy)) * 0.5 * reaches(vPos), 0.0); return; }
  // (A bird has told the vertex shader other things in their place.)
  bool within = !gl_FrontFacing, cloth = stuff == ${M.CLOTH}, bird = stuff == ${M.BIRD} || stuff == ${M.PANE}, indoors = (vStuff.y & ${M.WITHIN}) > 0;
  float shade = vHow.x, worn = vHow.y, age = vHow.z, left_ = bird ? 9.0 : vOn.z, above = bird ? 9.0 : vOn.w;
  if (within && stuff != ${ROCK}) G = -G;
  float day = uDay;
  if (indoors) { day = shade * shade * shade; shade = 1.0; }
  // (Whoever sees the stone of a cave from behind looks in from afar, where nothing is drawn of the inside: there it is only dark.)
  if (stuff == ${ROCK} && within && dot(G, V) < -0.2) day = 0.0;

  // The close-up skins are laid on from the side a place faces most.
  vec3 f = abs(vFace); bool flat_ = f.y > 0.7, aside = f.x > f.z;
  vec2 q = flat_ ? vOwn.xz : aside ? vOwn.zy : vOwn.xy;
  float close = 1.0 - smoothstep(10.0, 34.0, dist);
  vec4 coarse = vec4(0.5, 0.5, 0.74, 0.44), fine = vec4(0.5, 0.5, 0.74, 0.5);
  if (stuff != ${ROCK}) coarse = texture(uSkins, vec3(q / 2.3 + 0.17, ${RUST}.0));
  if (stuff != ${ROCK} && close > 0.0 && uLevel > 0) fine = mix(fine, texture(uSkins, vec3(q / 0.61 + 0.4, ${GRAIN}.0)), close);
  vec2 bump = (coarse.xy - 0.5) * 0.5 + (fine.xy - 0.5) * 0.7;
  float mottle = coarse.a - 0.44, grit = fine.a - 0.5;

  if (stuff == ${WOOL} && sheet == ${M.WEED} && strand(vOn, vHow).x < 0.5) discard;
  if (left_ < 1.5) {
    // Torn: cloth frays into threads, metal and wood break off in teeth.
    float fray = stuff == ${M.PLATE} ? mottle * 0.20 + grit * 0.04 : cloth ? (texture(uSkins, vec3(vOn.xy * vec2(9.0, 41.0), ${TIMBER}.0)).a - 0.5) * 0.36 + mottle * 0.30 : mottle * 0.10 + grit * 0.03;
    if (left_ + fray < 0.0) discard;
    left_ += fray;
  }
  float crust = 0.0, clear_ = 0.0; bool salted = (sheet & ${M.SALTY}) > 0 && (stuff == ${M.WOOD} || stuff == ${M.SAND}), leafy = stuff == ${M.SAND} && sheet == ${M.LEAF};
  vec3 N = G, colour = vec3(0.0); float open = shade, shine = 0.0, gloss = 0.0, back = 0.0, dusty = 1.0, metal = 0.0;
  vec3 rust = mix(vec3(0.050, 0.042, 0.040), vec3(0.215, 0.125, 0.075), smoothstep(0.22, 0.80, coarse.a + grit * 0.4)) * mix(0.6, 1.0, fine.b * 1.3);
  if (stuff == ${M.HULL} || stuff == ${M.HARD} || cloth) {
    vec3 at = vec3(vOn.xy, float(craft * 2 + (cloth ? 1 : 0)));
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
      bool hull = stuff == ${M.HULL}, planks = hull && (craft == 2 || craft >= 4);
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
      // What somebody has kept in oil is still bright. (Small things only, which are all cut from the first sheet: a hull is not.)
      float kept = hull || craft > 0 ? 0.0 : metal * smoothstep(0.24, 0.08, age);
      colour = mix(colour, vec3(0.62, 0.46, 0.25) * (0.35 + 0.65 * smoothstep(0.0, 0.5, colour.r)), kept * (0.35 + 0.55 * worn));
      shine = mix(0.03, 0.16, metal) * (1.0 - 0.75 * bare) + 0.42 * kept; gloss = mix(0.25, 0.6, metal) * (1.0 - 0.6 * age) + 0.18 * kept;
      // Torn edges are bent and bright.
      if (hull && left_ < 0.05) colour = mix(colour, vec3(0.36, 0.31, 0.25), 0.45 * (1.0 - age) * smoothstep(0.05, 0.0, left_));
    }
  } else if (stuff == ${M.WOOD}) {
    vec4 g = texture(uSkins, vec3(vOn.x / 2.1, vOn.y / 0.9, ${TIMBER}.0));
    colour = mix(mix(vec3(0.080, 0.056, 0.038), vec3(0.345, 0.250, 0.165), g.a), mix(vec3(0.14, 0.12, 0.10), vec3(0.50, 0.455, 0.39), g.a), smoothstep(0.1, 0.8, age)) * mix(0.35, 1.0, clamp(g.b * 1.35, 0.0, 1.0));
    // (worn: a coat of white paint, of which some is left.)
    if (worn > 0.0 && sheet == 0) colour = mix(colour, vec3(0.56, 0.52, 0.42) * (0.70 + 0.45 * g.a), worn * smoothstep(0.62, 0.48, coarse.a + (g.a - 0.5) * 0.35 + grit * 0.4));
    if (sheet >= ${M.PAINTED}) colour = mix(colour, vec3(0.120, 0.170, 0.168) * (0.55 + 0.80 * g.a), 0.72 * smoothstep(0.62, 0.36, coarse.a * 0.45 + g.a * 0.45 + grit * 0.25 + 0.06));
    // (Salt sits in the cracks first, then it closes over them.)
    if (salted) crust = smoothstep(0.0, 0.46, worn * 1.6 - 0.34 + mottle * 0.75 + grit * 0.95 - (g.a - 0.5) * 1.1 + (0.74 - g.b) * 0.8);
    bump = (g.yx - 0.5) * 1.2 + (fine.xy - 0.5) * 0.25;
    colour *= 1.0 - 0.35 * smoothstep(0.06, 0.0, left_); if (indoors) dusty = 0.6; if (salted) dusty *= 0.42;
  } else if (salted) {
    crust = 1.0; dusty = 0.0;
  } else if (leafy) {
    // A leaf (vOn: along it, across it, both in shares; worn: a frond with small leaves on both sides, or a blade). The light shines through.
    float t = vOn.x, side = abs(vOn.y), way = t * 15.0 - side * 1.3, gap = abs(fract(way) - 0.5) * 2.0, far_ = smoothstep(5.0, 16.0, dist);
    if (worn < 0.25 && side > 0.07 && gap > mix(0.84, 0.10, side * side) + far_) discard;
    float dry = smoothstep(0.62, 1.0, age + (coarse.a - 0.44) * 0.6 + 0.25 * smoothstep(0.7, 1.0, t));
    colour = mix(mix(vec3(0.046, 0.058, 0.022), vec3(0.134, 0.146, 0.056), clamp(0.25 + 0.55 * t + (fine.a - 0.5) * 0.8 + 0.35 * age, 0.0, 1.0)), vec3(0.215, 0.150, 0.070), dry * 0.85);
    colour *= worn < 0.25 ? mix(0.72, 1.0, smoothstep(0.0, 0.35, side)) : 1.0; bump = vec2(0.0); back = 0.62; shine = 0.10; gloss = 0.55; dusty = 0.0;
  } else if (stuff == ${M.SAND}) {
    float r = sin(dot(vPos.xz, vec2(${WIND.x.toFixed(3)}, ${WIND.z.toFixed(3)})) * 41.0 + mottle * 9.0 + 2.0 * sin(dot(vPos.xz, vec2(${(-WIND.z).toFixed(3)}, ${WIND.x.toFixed(3)})) * 5.0)) * (1.0 - smoothstep(6.0, 22.0, dist));
    colour = mix(vec3(0.70, 0.602, 0.478), vec3(0.455, 0.355, 0.255), clamp(0.40 + mottle * 0.9 + grit * 0.6 - 0.12 * r, 0.0, 1.0));
    bump = bump * 0.35 + vec2(0.0, 0.0); N = normalize(G + vec3(${WIND.x.toFixed(3)}, 0.0, ${WIND.z.toFixed(3)}) * r * 0.10); dusty = 0.0;
    if (above > 50.0) { N = G; colour = caveSand(uSkins, vPos.xz, worn, dist, N); bump = vec2(0.0); } // (the floor of a cave: here age tells how open it lies)
  } else if (stuff == ${M.PLATE}) {
    // Large plates in rows, riveted one over the other (vOn: metres along, rows round). Each is a little dented and a little
    // otherwise than its neighbour; of the paint only maps are left.
    float wide = 1.0 - 0.75 * smoothstep(25.0, 160.0, dist);
    vec2 seam = vec2(abs(fract((vOn.x - ${FIRST.toFixed(1)}) / ${(BAY / 2).toFixed(2)} + 0.5) - 0.5) * ${(BAY / 2).toFixed(2)}, abs(fract(vOn.y + 0.5) - 0.5) * 2.2);
    vec4 dent = texture(uSkins, vec3(vOn.x / 7.3, vOn.y * 0.31, ${RUST}.0)); float near = 1.0 - smoothstep(7.0, 24.0, dist), line = min(seam.x, seam.y), flaked = smoothstep(indoors ? -0.05 : -0.16, indoors ? 0.05 : 0.22, (mottle * 0.75 + grit * 0.25) * wide + (dent.a - 0.44) * 0.8 + age * 0.34 - 0.27);
    vec3 paint = sheet == 0 ? vec3(0.070, 0.056, 0.050) : sheet == 1 ? vec3(0.155, 0.046, 0.030) : sheet == 2 ? vec3(0.47, 0.405, 0.305) : vec3(0.115, 0.165, 0.150), sheen = mix(vec3(0.125, 0.096, 0.074), rust * 1.05, smoothstep(0.35, 0.62, coarse.a + age * 0.2));
    if (indoors) paint = paint * 1.5 * mix(0.55, 1.0, smoothstep(0.30, 0.60, dent.a)); // (it never saw the sun, only smoke)
    // (Outside sun and sand have worked on it evenly: there the plates differ, not the spots on them.)
    else paint = mix(paint, vec3(dot(paint, vec3(0.4))) + vec3(0.050, 0.038, 0.026), 0.18 + 0.30 * smoothstep(0.35, 0.85, age)) * (1.10 + 0.75 * fract(age * 7.0));
    colour = mix(paint * (0.80 + 0.45 * fine.a), sheen, flaked * 0.55);
    bump = bump * (0.30 + 0.7 * flaked) + (dent.xy - 0.5) * 0.75;
    if (near > 0.0) {
      // Rivets along every seam, and the edge of the plate above.
      vec2 dot_ = seam.x < seam.y ? vec2(fract(vOn.y * 2.2 / 0.15) - 0.5, (seam.x - 0.07) / 0.15) : vec2(fract(vOn.x / 0.15) - 0.5, (seam.y - 0.07) / 0.15);
      float head = smoothstep(0.17, 0.09, length(dot_)) * (1.0 - smoothstep(3.0, 11.0, dist));
      bump -= dot_ * head * 3.0; colour *= mix(1.0, 0.45, smoothstep(0.022, 0.0, line) * near); colour = mix(colour, sheen * 1.35, head * 0.5);
    }
    if (f.y < 0.8 && !indoors) { float run = smoothstep(0.50, 0.86, texture(uSkins, vec3((aside ? vOwn.z : vOwn.x) * 0.42, vOwn.y * 0.05, ${STONE}.0)).a + mottle * 0.3); colour = mix(colour, rust * 1.3 + vec3(0.03, 0.02, 0.01), run * 0.6); }
    // Every plate is worn pale where the next one lies over it.
    if (!indoors) colour = mix(colour, vec3(0.30, 0.245, 0.185), 0.30 * smoothstep(0.22, 0.02, line));
    colour = mix(colour, vec3(0.30, 0.25, 0.20), 0.5 * smoothstep(0.05, 0.0, left_));
    if (within && !indoors) open *= 0.12;
    if (!indoors) mottle *= 0.22; // (dust lies on it as a film, not in patches)
    shine = 0.10 * (1.0 - 0.5 * flaked); gloss = 0.42; dusty = indoors ? 0.5 : 0.15 + 0.25 * smoothstep(0.25, 0.80, dent.a);
  } else if (stuff == ${M.NAMED}) {
    // A plate of yellow metal, the letters struck into it and blackened (vOn: across and up in its half of the picture).
    vec2 at = vec2(vOn.x, (vOn.y + float(sheet)) * 0.5), e = vec2(1.6 / 512.0, 1.6 / 256.0); float ink = texture(uNames, at).r, edge = min(min(vOn.x, 1.0 - vOn.x) * 4.0, min(vOn.y, 1.0 - vOn.y));
    vec2 lean = vec2(textureLod(uNames, at + vec2(e.x, 0.0), 1.0).r - textureLod(uNames, at - vec2(e.x, 0.0), 1.0).r, textureLod(uNames, at + vec2(0.0, e.y), 1.0).r - textureLod(uNames, at - vec2(0.0, e.y), 1.0).r);
    N = turned(G, -lean * 1.1, vOn.xy); bump *= 0.12;
    colour = mix(vec3(0.50, 0.385, 0.215) * (0.80 + 0.45 * fine.a + 0.35 * mottle), vec3(0.040, 0.030, 0.024), ink * 0.94) * mix(0.45, 1.0, smoothstep(0.0, 0.05, edge));
    metal = 1.0; shine = 0.17 * (1.0 - ink); gloss = 0.46; dusty = 0.0;
  } else if (stuff == ${M.PANE}) {
    // Panes that nobody has wiped for a lifetime: from indoors the day behind them glows in the dirt.
    float dim = smoothstep(0.20, 0.70, coarse.a + grit * 0.4 + 0.25 * smoothstep(0.2, 0.42, length(vOn.xy))); colour = mix(vec3(0.030, 0.036, 0.034), vec3(0.26, 0.215, 0.155), dim * 0.8); bump *= 0.06; shine = indoors ? 0.0 : 0.85 * (1.0 - 0.7 * dim); gloss = 0.985; dusty = 0.0;
    // (worn: there is no pane left. One sees the sky through it, or from outside the dark.)
    if (worn > 0.5) { dim = 0.0; colour *= 0.3; shine = 0.0; }
    if (indoors) { colour = mix(vec3(0.62, 0.74, 0.90), vec3(0.36, 0.34, 0.33), dim); back = 0.75 + worn; day = 0.0; }
  } else if (stuff == ${CLAY} && sheet > 0) {
    Work o = worked(sheet, vOn.xy, G, coarse, fine, worn, age, dist, indoors);
    colour = o.colour; N = o.n; open *= o.open; shine = o.shine; gloss = o.gloss; metal = o.metal; dusty = o.dusty; if (sheet > 1) bump *= 0.35;
  } else if (stuff == ${CLAY}) {
    colour = clay(vOn.xy, mottle, grit, age); if (worn > 0.0) crust = smoothstep(0.0, 0.30, worn * 1.5 - 0.35 + mottle * 1.2 + grit * 0.6); bump = bump * 0.55 + vec2(0.0, sin(vOn.y * 190.0) * 0.05); shine = 0.02; gloss = 0.3; dusty = 0.8;
  } else if (sheet > 0 && (stuff == ${WOOL} || stuff == ${M.BIRD})) {
    colour = creature(sheet, vOn, vOwn, vHow, age, fine, stuff == ${WOOL}); bump *= stuff == ${WOOL} ? 0.25 : 0.0; dusty = 0.0; shine = 0.10; gloss = 0.75; if (stuff == ${WOOL} && sheet == ${M.WEED}) { back = 0.35; shine = 0.30; }
  } else if (stuff == ${WOOL}) {
    vec4 weave = texture(uSkins, vec3(vOn.xy * vec2(1.7, 9.0), ${TIMBER}.0));
    colour = wool(vOn.xy, weave.a, mottle); bump = (weave.yx - 0.5) * 0.9; dusty = 0.45;
  } else if (stuff == ${M.GLASS}) {
    float dim = smoothstep(0.15, 0.62, coarse.a + grit * 0.5 + age * 0.35); colour = mix(vec3(0.030, 0.036, 0.034), vec3(0.24, 0.20, 0.15), dim * 0.8); bump *= 0.10; shine = 0.85 * (1.0 - 0.85 * dim); gloss = 0.985; dusty = 0.7;
  } else if (bird) {
    colour = vec3(0.045, 0.040, 0.038); bump *= 0.0; dusty = 0.0;
  } else {
    colour = vec3(0.42, 0.38, 0.32); bump *= 0.10; shine = 1.6; gloss = 0.985; metal = 1.0; dusty = 0.0;
  }
  if (crust > 0.0) {
    // Salt: lumps and creases, white where it is young, the colour of old teeth where it is not; a crystal is clear and smooth.
    vec4 lump = texture(uSkins, vec3(q / 1.9 + 0.31, ${STONE}.0)); clear_ = stuff == ${M.SAND} ? worn : 0.0; float old = clamp(age * 0.9 + mottle * 1.4 + (0.70 - lump.b) * 1.2 - 0.15, 0.0, 1.0);
    vec3 salt = mix(mix(vec3(0.855, 0.845, 0.820), vec3(0.625, 0.575, 0.500), old * 0.75) * (0.86 + 0.28 * fine.a), vec3(0.66, 0.70, 0.71), clear_ * 0.8);
    if (clear_ > 0.4) {
      // Its faces have grown in steps, one square in the other (vOn: across and up, from the middle), and it is cloudy at its heart.
      vec2 a = abs(vOn.xy); float e = max(a.x, a.y), way = e * 4.6 + mottle * 1.1 + age * 9.0, ring = fract(way), rise = smoothstep(0.0, 0.05, ring) * smoothstep(0.22, 0.10, ring) * (1.0 - smoothstep(6.0, 16.0, dist)) * step(1.0, way - age * 9.0);
      N = turned(G, (a.x > a.y ? vec2(sign(vOn.x), 0.0) : vec2(0.0, sign(vOn.y))) * rise * 0.9, vOn.xy); salt *= mix(0.62, 1.12, smoothstep(0.15, 1.0, e + mottle * 0.8)); salt += 0.16 * smoothstep(0.93, 0.99, e);
    }
    colour = mix(colour, salt, crust); bump = mix(bump, ((coarse.xy - 0.5) * 0.45 + (fine.xy - 0.5) * 0.8 + (lump.xy - 0.5) * 0.7) * (1.0 - 0.92 * clear_), crust);
    dusty *= 1.0 - crust; back = crust * (0.10 + 0.7 * clear_); shine = mix(shine, 0.05 + 0.75 * clear_, crust); gloss = mix(gloss, 0.45 + 0.42 * clear_, crust);
  }
  if (uSea.w > 0.0 && !bird && !cloth && stuff != ${WOOL}) {
    float wet = drowned(q, vPos.y, G.y, coarse, fine, dist, stuff == ${M.WOOD} ? 0.25 : stuff == ${CLAY} && sheet == ${M.BLOCKWORK} ? 0.62 : 0.0, colour, bump);
    shine = max(shine, 0.26 * wet); gloss = max(gloss, 0.72 * wet); metal *= 1.0 - 0.6 * wet; dusty *= 0.35;
  }
  vec3 tx = flat_ ? vec3(1.0, 0.0, 0.0) : aside ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), ty = flat_ ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  if (!cloth) N = normalize(N - (tx * bump.x + ty * bump.y) * 0.62);

  // Sand lies on what faces up, in every corner, and has been blown against what goes into the ground.
  float lies = max(smoothstep(0.55, 0.92, (stuff == ${M.PLATE} ? G.y : N.y) + mottle * 0.9 + (1.0 - shade) * 0.5) * 0.8, 1.0 - smoothstep(-0.03, 0.17, above + mottle * 0.35 + grit * 0.05)) * dusty * (0.3 + 0.7 * smoothstep(0.12, 0.3, age)); // (what one can take has not lain there as long)
  colour = mix(colour, (salted ? vec3(0.80, 0.785, 0.755) : uDust.rgb) * (0.88 + 0.35 * grit), lies); // (dust is salt there)
  shine *= 1.0 - lies; open *= 0.45 + 0.55 * smoothstep(-0.05, 0.75, above);
  if (above > 50.0) open = min(1.0, age * 2.0);
  float deep = 1.0;
  if (stuff == ${ROCK}) {
    N = G; shine = 0.0; deep = vOn.y;
    rock(vOwn, V, dist, vOn.x, deep, above, sheet == ${M.RED}, N, colour, open);
    if (sheet == ${M.RED}) overgrown(vPos, G, N, colour, shine, gloss);
    // Daylight has come one way in there (worn and age tell which): that brings out the grain of the stone.
    vec3 way = vec3(vHow.y * 2.0 - 1.0, 0.0, vHow.z * 2.0 - 1.0); way.y = sqrt(max(0.0, 1.0 - dot(way, way)));
    day *= mix((0.22 + max(dot(N, way), 0.0)) / (0.22 + max(dot(G, way), 0.0)), 1.0, smoothstep(0.5, 0.9, day));
  }

  vec3 atFall = indoors && uFallHere.w > 0.0 ? byFall(vPos) : vec3(1e3); bool byWater = atFall.y < 18.0; // (not the slab high over it)
  float sunny = reaches(vPos);
  if (byWater) sunny *= mix(1.0, watered(atFall, intoFall(uLamp), 0.0), smoothstep(-19.0, -16.0, atFall.z)) * smoothstep(0.015, 0.09, day) * fallSun(atFall);
  if (sunny > 0.0) {
    // (In a cave the edges of the light are looked at from close by. The grain of the stone frays them.)
    if (stuff == ${ROCK} || above > 50.0 || (salted && indoors && stuff == ${M.SAND}) || (indoors && uLava.w > 0.0 && stuff != ${M.PANE} && !cloth)) sunny *= sunIn(vPos + (N - G) * 0.12, G, stuff == ${ROCK} ? 0.06 : 0.0);
    else sunny *= sunPast(vPos - (indoors && stuff == ${M.PANE} ? G * 0.5 : vec3(0.0)), G, cloth ? 0.05 : salted && stuff == ${M.SAND} && !indoors ? 0.40 : 0.0);
    sunny *= shaded(vPos);
    // (Where nobody has worked out how the sun gets in: what sees no sky has none.)
    if (indoors || uDay < 1.0) { vec2 at = abs(vec2(dot(vec4(vPos, 1.0), uPastX), dot(vec4(vPos, 1.0), uPastY)) - 0.5); if (uPastHow.x < 1.0 || max(at.x, at.y) > 0.49) sunny *= smoothstep(0.20, 0.55, day); }
  }
  if (stuff == ${M.SAND} && !salted && !leafy) colour *= mix(vec3(1.0), vec3(1.10, 0.995, 0.885), (1.0 - sunny) * day); // (as the desert does)
  vec3 sun = uSunLight * sunny;
  // (At the end all light loses what the storm takes from the sky. The lamp burns on.)
  float gale = stormShade(vPos, uEye);
  vec3 lamp = (torch(vPos, N) + torch(vPos, -N) * 0.55 * clear_) / gale * (stuff == ${ROCK} || above > 50.0 ? open : 1.0), lit = sun * rough(N, V) * (stuff == ${ROCK} ? mix(1.0, open, 0.6) : 1.0) + around(N, open) * day + mix(lamp, vec3(dot(lamp, vec3(0.42))), 0.36 * crust); // (white stays white, also by a flame)
  // (And what the sun has lit in there lights the rest of the room.)
  if (byWater) {
    // Behind a waterfall it comes through the bright water, in threads that run down over the walls, and up from the pool in a net.
    float bright = fallSun(vec3(0.0, 8.0, -20.0)) * reaches(vPos), far_ = smoothstep(-15.0, -7.0, atFall.z), much = mix(1.0, watered(atFall, normalize(vec3(0.0, 7.0, -38.0) - atFall), 1.0), 0.25 + 0.75 * far_);
    lit += around(N, open) * day * (much - 1.0) + (uSunLight * bright * 2.5 + max(uSky0, 0.0) * 1.9) * vec3(0.96, 1.0, 0.92) * day * open * much * smoothstep(-15.5, -8.0, atFall.z);
    lit += uSunLight * bright * vec3(0.92, 1.0, 0.94) * netted(vPos) * smoothstep(0.55, -0.45, N.y) * smoothstep(-3.0, -11.0, atFall.z) * smoothstep(13.0, 3.0, abs(atFall.y - 1.0)) * smoothstep(17.0, 9.0, abs(atFall.x)) * 0.36;
  } else if (indoors) lit += uSunLight * (salted ? vec3(1.0, 0.92, 0.81) : vec3(1.0, 0.80, 0.58)) * reaches(vPos) * day * deep * (stuff == ${ROCK} ? 0.24 : 0.26 * smoothstep(0.75, 0.25, day));
  if (indoors || uDay < 1.0) lit += glow(vPos, N) * open * deep;
  if ((indoors || above > 50.0) && dot(uWallZ.xyz, uWallZ.xyz) > 0.5) lit += room(vPos) / gale * open * deep; // (only with a cave near by has that wall a direction)
  if (back > 0.0) {
    // What falls on its far side comes through warm; brightest where one looks through it towards the sun.
    float turned_ = dot(G, uLamp), ahead = max(-dot(V, uLamp), 0.0); ahead *= ahead; ahead *= ahead;
    lit += (sun * (clamp(0.1 - 0.9 * turned_, 0.0, 1.0) * (0.75 + 1.9 * ahead) + 1.2 * ahead * clamp(1.0 - 1.4 * abs(turned_), 0.0, 1.0)) + around(-N, open) * 0.45) * back * (leafy ? vec3(0.92, 1.0, 0.42) : vec3(1.0, 0.80, 0.56));
  }
  lit -= uBounce * (0.25 - 0.21 * N.y) * (0.35 + 0.65 * open) * day * (1.0 - uDust.w); // (black ground throws hardly any light back)
  vec3 fire = vec3(0.0), below = vec3(0.0, -1.0, 0.0);
  if (uLava.w > 0.0) {
    // (Indoors every point knows how much of it gets there: that is told in place of its height over the ground.)
    below = normalize(uLava.xyz - vPos); float on = max(above - 10.0, 0.0) * 0.1;
    fire = ember(vPos, indoors ? max(on * on * (1.0 + 1.3 * (dot(N, below) - dot(G, below))), 0.0) : max(dot(N, below), 0.0) * 0.30 * open);
    lit += fire * stormShade(vPos, uEye);
  }
  colour *= lit;
  if (stuff == ${M.MIRROR}) shine *= 0.35 + 4.65 * smoothstep(40.0, 130.0, dist);
  if (shine > 0.0) {
    vec3 H = normalize(uLamp + V), R = reflect(-V, N); float hit = max(dot(N, H), 0.0), wide = mix(12.0, 1600.0, gloss * gloss * gloss * gloss);
    vec3 tint = mix(vec3(1.0), vec3(1.0, 0.86, 0.66), metal * 0.7);
    colour += tint * shine * (sun * pow(hit, wide) * min(0.5 + 0.03 * wide, 16.0) + max(uSky0 + R.x * uSkyX + R.y * uSkyY + R.z * uSkyZ, 0.0) * 0.55 * open * day * (0.35 + 0.65 * pow(1.0 - max(dot(N, V), 0.0), 3.0) + metal * 0.5));
    if (uLava.w > 0.0) colour += tint * shine * fire * pow(max(dot(N, normalize(below + V + 1e-4)), 0.0), min(wide, 60.0)) * 5.0;
    // The flame of the lamp in brass and glass.
    if (uTorch.w > 0.0) { vec3 l = uTorch.xyz - vPos; float q = dot(l, l); colour += tint * shine * vec3(1.0, 0.60, 0.27) * uTorch.w * pow(max(dot(N, normalize(l * inversesqrt(q) + V)), 0.0), min(wide, 260.0)) * min(0.5 + 0.03 * wide, 6.0) / (0.35 + q); }
  }
  if (crust > 0.3 && dist < 34.0) {
    // Every grain of it is a small mirror: some of them always look at the sun, or at the lamp. (As large as two or three pixels, however far off.)
    uvec3 c = uvec3(ivec3(floor(vOwn / exp2(ceil(log2(max(dist, 0.8) * 0.0018)))) + 4096.0)); uint n = c.x * 0x27d4eb2du ^ c.y * 0x165667b1u ^ c.z * 0x9e3779b1u; n = (n ^ (n >> 15)) * 0x85ebca6bu; n ^= n >> 13;
    float some = step(0.62, float(n >> 24 & 255u) / 255.0) * (1.0 - clear_); vec3 face = normalize(N + (vec3(uvec3(n, n >> 10, n >> 20) & 1023u) / 1023.0 - 0.5) * 1.7), l = uTorch.xyz - vPos; float q = dot(l, l);
    colour += some * crust * (sun * pow(max(dot(face, normalize(uLamp + V)), 0.0), 260.0) * 3.5 + vec3(1.0, 0.62, 0.30) * uTorch.w * pow(max(dot(face, normalize(l * inversesqrt(q) + V)), 0.0), 160.0) * 2.2 / (0.35 + q)) * smoothstep(34.0, 9.0, dist);
  }
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

const day = { value: 1 };
/** Lets a single thing with this look tell how much daylight gets to it: `userData.day`, from 1 in the open to 0 in full dark. */
export function lightOf(mesh: Mesh): Mesh {
  mesh.userData.day = 1;
  const tell = (material: ShaderMaterial, now: number): void => { if (day.value !== now) { day.value = now; material.uniformsNeedUpdate = true; } };
  mesh.onBeforeRender = (_r, _s, _c, _g, m) => tell(m as ShaderMaterial, (mesh.userData.day as number) ** 3);
  mesh.onAfterRender = (_r, _s, _c, _g, m) => tell(m as ShaderMaterial, 1);
  return mesh;
}
export interface Stuff { material: ShaderMaterial; /** The same, but laid over the picture as light (or as smoke, which also takes some away): for SHAFT and MOTE. */ light: ShaderMaterial; time: { value: number }; level: { value: number } }
export function createStuff(shared: Record<string, IUniform>, skins: Texture, paint: Paint, past: Record<string, IUniform>, eye: Vector3, names: Texture): Stuff {
  const time = { value: 0 }, level = { value: 2 };
  // (Not the usual blending, which would make another program of the second one: so they are one and the same.)
  const common = { name: "places", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2 as const, uniforms: { ...shared, ...past, ...caveUniforms, ...workUniforms, ...seaUniforms, uDay: day, uEye: { value: eye }, uTime: time, uLevel: level, uSkins: { value: skins }, uMap: { value: paint.map }, uForm: { value: paint.form }, uNames: { value: names } } };
  const material = new ShaderMaterial({ ...common, blending: NoBlending }), light = new ShaderMaterial({ ...common, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  return { material, light, time, level };
}
