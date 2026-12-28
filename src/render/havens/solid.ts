// The look of everything a haven is built of, in one shader: cut and washed stone, old timber, iron,
// clay, cloth that moves in the wind, ropes, lamps, and rooms one can look into; for those in the salt boards, reed,
// sheets of iron, and the salt itself, which climbs everything that stands in the water; for those in the coast pale stone
// under lime, slates, brass and cut glass; for the works in the black land basalt, ash instead of sand, lava, and what glows in the hearths.
import { CustomBlending, GLSL3, MaxEquation, OneFactor, ShaderMaterial, type IUniform } from "three";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { TURN_GLSL } from "../sure.glsl";
import { FACE, GRAIN, RUST, STONE, TILE, TIMBER, WALL } from "../rocks/skins";
import { RANGES } from "../rocks/walls";
import * as K from "./kit";

/** From a haven's own space into the scene, and what the wind and time do to things on the way. */
export const PLACE_GLSL = /* glsl */`
uniform vec4 uAt;    // zero of the haven in the scene; how much of it is shown
uniform vec4 uTurn;  // cosine and sine of its direction (longer than 1: it is drawn larger than it is); the wind in its own space (x, z)
uniform float uTime;
vec3 turned(vec3 p) { return vec3(uTurn.x * p.x - uTurn.y * p.z, p.y * length(uTurn.xy), uTurn.y * p.x + uTurn.x * p.z); }
vec3 back(vec3 p) { return vec3(uTurn.x * p.x + uTurn.y * p.z, p.y, uTurn.x * p.z - uTurn.y * p.x); }
// Things are drawn a little nearer than they are, along the line to the eye: that changes nothing in
// the picture, but the rock behind them is drawn more coarsely from afar and would swallow them.
vec3 nearer(vec3 p, vec3 eye, float more) { float d = distance(p, eye); return p + (eye - p) * min(0.0015 + 1.4e-6 * d + more / max(d, 1.0), 0.3); }
`;
/** Whether the sun or the moon reaches a place past the haven itself, its rock and the dunes. */
export const CAST_GLSL = /* glsl */`
uniform highp sampler2D uCast; uniform vec4 uCastX, uCastY, uCastZ; uniform vec2 uCastSize; // texels along a side, how much of the shadows is seen
uniform float uDune, uBeyond; // up to these heights the dunes shade the haven, and the ground whatever of it lies beyond the picture of the shadows
vec2 castAt(vec2 at, float d, float thin) {
  ivec2 i = ivec2(floor(at)); vec2 f = at - vec2(i);
  vec4 r = vec4(texelFetch(uCast, i, 0).r, texelFetch(uCast, i + ivec2(1, 0), 0).r, texelFetch(uCast, i + ivec2(0, 1), 0).r, texelFetch(uCast, i + ivec2(1, 1), 0).r);
  r = clamp((r - d - thin) * 5.0, 0.0, 1.0);
  return vec2(1.0 - mix(mix(r.x, r.y, f.x), mix(r.z, r.w, f.x), f.y), 0.0);
}
// x: past the haven's own things; y: past the great rock.
vec2 sunPast(vec3 p, vec3 n, float soft) {
  if (uCastSize.y <= 0.0) return vec2(1.0);
  vec4 q = vec4(p + n * 0.16, 1.0);
  vec2 at = vec2(dot(q, uCastX), dot(q, uCastY));
  if (max(abs(at.x), abs(at.y)) > 0.985) return vec2(1.0, smoothstep(-9.0, 9.0, p.y - uBeyond));
  float d = dot(q, uCastZ);
  at = (at * 0.5 + 0.5) * uCastSize.x - 0.5;
  float own = castAt(at, d, 0.10).x;
  if (soft > 0.0) own = (own + castAt(at + vec2(1.3, 0.6) * soft, d, 0.12).x + castAt(at + vec2(-0.6, 1.3) * soft, d, 0.12).x + castAt(at + vec2(-1.3, -0.6) * soft, d, 0.12).x + castAt(at + vec2(0.6, -1.3) * soft, d, 0.12).x) * 0.2;
  float rock = texture(uCast, (at + 0.5) / uCastSize.x).g;
  return mix(vec2(1.0), vec2(own, 1.0 - smoothstep(13.0, 24.0, rock - d)), uCastSize.y);
}
`;

const MOVE = /* glsl */`
in vec3 aAt; in vec4 aNormal, aOn, aHow;
uniform vec3 uEye;
void shape(out vec3 p, out vec3 n, vec3 eye) {
  int stuff = int(aHow.x * 255.0 + 0.5);
  p = aAt; n = aNormal.xyz;
  if (stuff == ${K.CLOTH}) {
    // Waves that run down the cloth and push it out to one side, stronger in a gust.
    float amp = aOn.z, beat = uTime * 2.1 + aOn.w * 6.2832 + aOn.y * 0.62 - aOn.x * 0.35, gust = 0.55 + 0.45 * sin(uTime * 0.41 + aOn.w * 11.0 + p.x * 0.03);
    vec3 across = normalize(cross(vec3(0.0, 1.0, 0.02), n)), down = cross(n, across);
    float into = dot(uTurn.zw, n.xz), wave = sin(beat) + 0.30 * sin(beat * 1.83 + aOn.x * 1.1);
    p += n * amp * (0.30 * wave * gust + 0.55 * into * (0.4 + 0.6 * gust)) + vec3(uTurn.z, 0.0, uTurn.w) * amp * 0.25 * gust;
    float slope = -0.30 * gust * amp * (0.62 * cos(beat) + 0.40 * cos(beat * 1.83 + aOn.x * 1.1)) * 0.8;
    n = normalize(n - down * slope + across * slope * 0.7);
  } else if (stuff == ${K.ROPE}) {
    float amp = aOn.z;
    p += vec3(uTurn.z, 0.0, uTurn.w) * amp * (0.6 + 0.4 * sin(uTime * 0.9 + aOn.w * 6.28)) + vec3(uTurn.w, 0.35, -uTurn.z) * amp * 0.5 * sin(uTime * 1.7 + aOn.w * 6.28);
    vec3 to = eye - p; float far = length(to), wide = far > 1700.0 ? 0.0 : max(aOn.y, far * 0.00042);
    vec3 side = cross(n, to / far); side = dot(side, side) > 1e-4 ? normalize(side) : vec3(1.0, 0.0, 0.0);
    p += side * aOn.x * wide;
    n = normalize(to / far + vec3(0.0, 0.7, 0.0) + side * aOn.x * 0.6);
  } else if (stuff == ${K.POLE}) {
    p += n * max(0.0, distance(p, eye) * 0.00040 - aOn.x);
    p.xz += uTurn.zw * aOn.z * (0.5 + 0.5 * sin(uTime * 0.8 + aHow.y * 40.0));
  } else if (stuff == ${K.LIFT}) {
    // Up, a rest, down, a rest; the rope above it gets shorter and longer. (On a wall that leans it goes back with that.)
    float c = fract(uTime * 0.021 + aOn.z); p.yz += aOn.x * aOn.yw * (smoothstep(0.06, 0.42, c) - smoothstep(0.56, 0.94, c));
  } else if (stuff == ${K.LEAF}) {
    p.xz += uTurn.zw * aOn.w * (0.6 * sin(uTime * 1.3 + aHow.y * 40.0 + p.x) + 0.4 * sin(uTime * 2.9 + aHow.y * 70.0));
  } else if (stuff == ${K.TURN}) {
    float a = uTime * aOn.z + aOn.w * 6.2832, c = cos(a), s = sin(a);
    vec2 q = p.xz - aOn.xy; p.xz = aOn.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y); n.xz = vec2(c * n.x - s * n.z, s * n.x + c * n.z);
  } else if (stuff == ${K.WHEEL}) {
    // Round a level axle: across it, and along it.
    vec2 d = vec2(cos(aOn.w), -sin(aOn.w)), l = vec2(-d.y, d.x); float a = uTime * aOn.z, c = cos(a), s = sin(a);
    vec2 q = vec2(dot(p.xz, d) - aOn.x, p.y - aOn.y), m = vec2(dot(n.xz, d), n.y); float along = dot(p.xz, l), deep = dot(n.xz, l);
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); m = vec2(c * m.x - s * m.y, s * m.x + c * m.y);
    p = vec3(d.x * (q.x + aOn.x) + l.x * along, q.y + aOn.y, d.y * (q.x + aOn.x) + l.y * along); n = vec3(d.x * m.x + l.x * deep, m.y, d.y * m.x + l.y * deep);
  } else if (stuff == ${K.BEAT}) p.y += aOn.x * aOn.y * (0.5 - 0.5 * cos(6.2832 * (uTime * aOn.z + aOn.w)));
}
`;

/** Far away the net of the ground knows nothing of the shelf in a gorge any more, and its wall runs right through a village there. So all of the
 * village is drawn this much nearer to the eye, its lamps and its smoke as well (soft.ts), more and more between these distances (m). Once the shelf holds
 * from afar this can be 0. */
const AHEAD = { by: 34, from: 2300, to: 2900 } as const;
export const AHEAD_GLSL = /* glsl */`
uniform float uGorge; // 1: it hangs between the red walls of a gorge
float ahead(vec3 p, vec3 eye) { return uGorge > 0.5 ? ${AHEAD.by.toFixed(1)} * smoothstep(${AHEAD.from.toFixed(1)}, ${AHEAD.to.toFixed(1)}, distance(p, eye)) : 0.0; }
`;

/** The lamps at the gate burn brighter as long as a friend is inside: all that is near them, `own` in the haven's own space. (`uCalls`: where they are, and how bright.) */
export const CALLS_GLSL = /* glsl */`
uniform vec4 uCalls;
float calls(vec3 own) { vec3 d = own - uCalls.xyz; return uCalls.w * exp(-0.10 * dot(d, d)); }
`;
const VERTEX = PLACE_GLSL + MOVE + AHEAD_GLSL + /* glsl */`
out vec3 vPos, vNormal, vOwn;
out vec4 vOn;
out vec2 vBake; // how open it lies to the sky, lamplight
flat out ivec2 vStuff; flat out float vDice, vThere;
uniform float uSmall; // how much of the small things is there
void main() {
  vec3 p, n, eye = back(uEye - uAt.xyz);
  shape(p, n, eye);
  int stuff = int(aHow.x * 255.0 + 0.5), dye = int(aHow.w * 255.0 + 0.5);
  bool lift = stuff == ${K.LIFT};
  // (What goes round an axle is made of something as well; bare iron has no number there.)
  bool round_ = (stuff == ${K.TURN} && dye > 0) || stuff == ${K.WHEEL} || stuff == ${K.BEAT};
  vStuff = stuff == ${K.POLE} || lift ? ivec2(dye, 0) : round_ ? ivec2(dye & 31, dye >> 5) : ivec2(stuff, dye);
  vDice = aHow.y; vOn = stuff == ${K.POLE} ? vec4(aOn.y, aOn.w * 6.2832 * aOn.x, p.y, 0.0) : lift || round_ ? vec4(aAt.x + aAt.z, aAt.y, 9.0, 0.5) : aOn; bool small = aNormal.w < 0.0; vBake = vec2(small ? -aNormal.w - 0.008 : aNormal.w, aHow.z * aHow.z * 2.0); vThere = uAt.w * (small ? uSmall : 1.0);
  vOwn = p; vNormal = turned(n);
  vPos = uAt.xyz + turned(p);
  bool deep = stuff == ${K.DEEP};
  gl_Position = projectionMatrix * viewMatrix * vec4(nearer(vPos, uEye, deep ? 0.4 : ahead(vPos, uEye)), 1.0);
  if (deep) gl_Position.z = gl_Position.w * 0.99999; // behind everything else that is built
}
`;

const FRAGMENT = LIT_GLSL + PLACE_GLSL + CAST_GLSL + TURN_GLSL + CALLS_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins;
uniform int uLevel;
uniform vec4 uLit; // colour of the lamps' light, and how strong it is at this hour
uniform float uNight, uCold, uAsh, uGorge; // uAsh: 1 in the black land; uGorge: 1 between the red walls of a gorge
uniform vec4 uHearth; // where the lamps are white: the one fire that still burns orange, its place and how strong it is
uniform vec3 uSalt; // in the salt: the height at which it lies, how high it climbs from there, and 1
in vec3 vPos, vNormal, vOwn;
in vec4 vOn;
in vec2 vBake;
flat in ivec2 vStuff; flat in float vDice, vThere;
out vec4 oColour;

const vec3 DYES[9] = vec3[9](vec3(0.56, 0.485, 0.375), vec3(0.105, 0.145, 0.235), vec3(0.47, 0.29, 0.10), vec3(0.33, 0.095, 0.062), vec3(0.055, 0.056, 0.070), vec3(0.43, 0.26, 0.20), vec3(0.23, 0.25, 0.185), vec3(0.17, 0.115, 0.08), vec3(0.72, 0.655, 0.55));

float dice(float n) { return fract(sin(vDice * 91.7 + n * 47.3) * 437.58); }
/** A line of a given width every so often, soft where the picture is too coarse for it. */
float line(float x, float wide) { float w = fwidth(x) * 0.75 + 0.002; return (1.0 - smoothstep(wide - w, wide + w, abs(x))) * min(1.0, wide / w); }

const vec3 SALTY = vec3(0.80, 0.785, 0.76), ASHEN = vec3(0.128, 0.120, 0.113);
// What is painted on a landing table: white rings and strokes (x), and a dark heart to aim for (y). p: from its middle (m).
vec2 marks(vec2 p, float soft) {
  float r = length(p), turn = turnOf(p) * 1.909859, ring = smoothstep(-soft, soft, 1.25 - abs(r - 21.0)), rim = smoothstep(-soft, soft, 0.16 - abs(r - 23.2)) + smoothstep(-soft, soft, 0.16 - abs(r - 18.8)), stroke = smoothstep(-soft, soft, 0.34 - abs(fract(turn + 0.5) - 0.5) * 0.5236 * r) * smoothstep(-soft, soft, 2.1 - abs(r - 26.4));
  return vec2(max(max(ring, rim), stroke), smoothstep(-soft, soft, 3.4 - r) + smoothstep(-soft, soft, 0.22 - abs(r - 5.2)));
}
// What lies in rows: boards, bare, painted, tarred or with the marks of a landing table on them; reed; sheets of iron; slates; slabs of stone.
// vOn is where on them a place lies (m): along them, across them; on a table also how far from its middle. paint: see marks.
vec3 laid(inout vec3 N, inout float open, inout float shine, float dist, float loose, vec2 paint) {
  int kind = vStuff.y; bool red = kind == ${K.PAVED_RED}; if (red) kind = ${K.PAVED}; vec2 c = vOn.xy, cx = dFdx(c), cy = dFdy(c); vec3 px = dFdx(vPos), py = dFdy(vPos);
  float det = cx.x * cy.y - cy.x * cx.y; det = abs(det) < 1e-12 ? 1e-12 : det;
  vec3 along = px * cy.y - py * cx.y, across = py * cx.x - px * cy.x; along *= sign(det) / max(length(along), 1e-9); across *= sign(det) / max(length(across), 1e-9);
  bool reed = kind == ${K.REED}, iron = kind == ${K.SHEET};
  float wide = iron ? 0.9 : 0.283, x = c.y / wide, id = floor(x), f = x - id, own = fract(sin(id * 12.99 + vDice * 78.2) * 4375.5), near = 1.0 - smoothstep(0.4, 1.7, (abs(cx.y) + abs(cy.y)) / wide);
  // (The skin of timber shows four boards side by side: each of ours takes one of them. Reed is stone drawn out into threads.)
  vec2 size = reed ? vec2(8.0, 0.60) : iron ? vec2(3.1, 2.3) : vec2(3.6, wide * 4.0);
  vec4 g = textureGrad(uSkins, vec3(reed || iron ? c / size + vDice * vec2(5.0, 3.0) : vec2(c.x / size.x + own * 7.0, (floor(fract(own * 9.7) * 4.0) + 0.02 + 0.96 * f) * 0.25), reed ? ${STONE}.0 : iron ? ${RUST}.0 : ${TIMBER}.0), cx / size, cy / size);
  N = normalize(N - (along * (g.x - 0.5) + across * (g.y - 0.5)) * (reed ? 2.2 : 0.7));
  if (reed) {
    // Bundles in courses, one over the other, each with its own shadow on the next.
    float row = c.x / 0.74 + 0.9 * (loose - 0.5) + 0.5 * (g.a - 0.5), saw = fract(row), soft = 1.0 - smoothstep(0.2, 0.8, fwidth(row));
    vec3 straw = mix(vec3(0.150, 0.124, 0.094), mix(vec3(0.53, 0.435, 0.295), vec3(0.43, 0.385, 0.315), vDice), smoothstep(0.24, 0.70, g.a + 0.30 * (loose - 0.5) + 0.10 * (vDice - 0.5)));
    open *= mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 0.35, 1.0 - saw), soft);
    return straw * mix(0.93, 0.76 + 0.24 * smoothstep(0.0, 0.3, 1.0 - saw), soft) * mix(0.55, 1.0, clamp(g.b * 1.4, 0.0, 1.0));
  }
  if (iron) {
    float wave = c.y * 48.0, fine = 1.0 - smoothstep(0.6, 2.2, (abs(cx.y) + abs(cy.y)) * 48.0), rust = smoothstep(0.36, 0.72, g.a + 0.55 * (loose - 0.5) + 0.42 * (dice(31.0) - 0.42));
    N = normalize(N + across * cos(wave) * 0.42 * fine); open *= 1.0 - 0.22 * fine * (0.5 - 0.5 * sin(wave)); shine = 0.10 * (1.0 - rust);
    vec3 zinc = dice(32.0) < 0.66 ? vec3(0.265, 0.272, 0.275) : mix(vec3(0.27), DYES[dice(33.0) < 0.5 ? 6 : 1] * 1.5, 0.6);
    if (uAsh > 0.5) { zinc *= 0.42; rust = smoothstep(0.30, 0.66, g.a + 0.45 * (loose - 0.5) + 0.42 * (dice(31.0) - 0.30)); shine *= 0.5; }
    return (uAsh > 0.5 ? 0.62 : 1.0) * mix(zinc * (0.85 + 0.3 * loose), mix(vec3(0.150, 0.078, 0.050), vec3(0.265, 0.160, 0.100), g.a), rust);
  }
  float seam, tone; vec3 wood;
  if (kind >= ${K.SLATE}) {
    // Slates in courses, each lapped over the next one down; or slabs, in rows as well, that feet have worn hollow.
    bool slate = kind == ${K.SLATE}; vec2 many = slate ? vec2(0.29, 0.36) : kind == ${K.PAVED} ? vec2(0.92, 1.55) : vec2(1.62, 2.30), w = (slate ? c : c.yx) / many;
    float row = floor(w.x), q = w.y + fract(sin(row * 12.99 + 4.1) * 437.5), at = floor(q); vec2 e = vec2(w.x - row, q - at); e = min(e, 1.0 - e) * many;
    float each = fract(sin(dot(vec2(row, at), vec2(12.9898, 78.233))) * 4375.85), close = 1.0 - smoothstep(0.25, 1.3, (abs(cx.x) + abs(cy.x) + abs(cx.y) + abs(cy.y)) / many.x * 0.6);
    g = textureGrad(uSkins, vec3(c / 2.9 + vDice * 3.0, ${STONE}.0), cx / 2.9, cy / 2.9); seam = max(line(e.x, slate ? 0.007 : 0.016), line(e.y, slate ? 0.006 : 0.016)) * close; f = 0.5; own = each;
    tone = 0.5 + (g.a - 0.5) * 1.1 + (slate ? 0.55 : 0.36) * (each - 0.5) * close + 0.8 * (loose - 0.5);
    if (slate) {
      float lap = smoothstep(0.62, 1.0, w.x - row) * close, moss = smoothstep(0.58, 0.80, loose * 0.75 + 0.35 * g.a + 0.10 * (vDice - 0.5));
      wood = mix(mix(vec3(0.066, 0.074, 0.086), vec3(0.205, 0.216, 0.228), clamp(tone, 0.0, 1.0)), vec3(0.300, 0.285, 0.190), moss * 0.55);
      N = normalize(N - along * (0.10 - 0.30 * lap) * close); open *= 1.0 - 0.38 * lap; shine = 0.09 * (1.0 - moss);
    } else { wood = red ? mix(vec3(0.300, 0.178, 0.125), vec3(0.600, 0.420, 0.300), clamp(tone, 0.0, 1.0)) : mix(vec3(0.300, 0.274, 0.234), vec3(0.560, 0.522, 0.455), clamp(tone, 0.0, 1.0)); }
  } else {
  seam = max(line(min(f, 1.0 - f) * wide, 0.008), line((fract(c.x / 3.6 + own * 7.0) - 0.5) * 3.6, 0.007)); tone = 0.55 + (g.a - 0.5) * 0.85 + 0.44 * (own - 0.5) * near + 0.18 * (vDice - 0.5);
  // The sun and the salt have bleached them to silver; what is dark is still damp, or old.
  wood = mix(vec3(0.090, 0.080, 0.071), vec3(0.385, 0.362, 0.328), smoothstep(0.08, 0.98, tone + 0.24 * (loose - 0.5)));
  if (kind == ${K.TARRED}) { wood = mix(vec3(0.014, 0.0135, 0.0145), vec3(0.058, 0.055, 0.053), smoothstep(0.2, 1.0, tone)); shine = 0.05; }
  else if (kind < 9) wood = mix(wood, mix(DYES[8], DYES[kind], kind == 8 ? 0.0 : 0.72) * (0.62 + 0.5 * g.a), 0.80 * smoothstep(0.36, 0.60, loose + 0.45 * (g.a - 0.5) + 0.16 * (own - 0.5)));
  }
  if (kind == ${K.TABLE_BOARD} || kind == ${K.TABLE_STONE}) {
    float r = length(vOn.zw), wear = (g.a - 0.5) * 1.2 + (loose - 0.5) * 1.6 + 0.5 * (own - 0.5);
    if (kind == ${K.TABLE_BOARD}) seam = max(seam, line(c.y * 0.19891 - abs(c.x), 0.012));
    // Where most come down the boards are trodden pale, and towards the rim they are as the weather has left them.
    wood *= mix(1.30, 0.98, smoothstep(9.0, 30.0, r + (loose - 0.5) * 12.0));
    wood = mix(wood, kind == ${K.TABLE_STONE} ? vec3(0.86, 0.845, 0.80) : vec3(0.72, 0.70, 0.66), paint.x * smoothstep(-0.52, 0.10, wear + 0.12) * 0.88);
    wood = mix(wood, vec3(0.055, 0.050, 0.048), paint.y * smoothstep(-0.5, 0.1, wear + 0.15) * 0.85);
  }
  if (red) seam *= 0.5; // (laid close, and the same dust lies in all of it)
  N = normalize(N + across * (f - 0.5) * 0.20 * near); open *= 1.0 - 0.45 * seam;
  return wood * mix(0.55, 1.0, clamp(g.b * 1.35, 0.0, 1.0)) * (1.0 - 0.72 * seam);
}

// Looking into a room: a box behind the opening, lit by its own lamp. Where the line of sight meets
// its walls is worked out here, so the room is as deep as it looks from every side.
vec3 room(vec3 V, vec3 n, float dist) {
  vec3 right = normalize(vec3(n.z, 0.0, -n.x)), out_ = normalize(vec3(n.x, 0.0, n.z));
  vec3 d = vec3(-dot(V, right), -V.y, -dot(V, out_));
  d.z = min(d.z, -0.05);
  vec3 half_ = vec3(vOn.z, vOn.w, 2.2 + 2.6 * dice(1.0)); // half its width, its height, its depth
  vec3 from = vec3(clamp(vOn.x, -half_.x + 0.01, half_.x - 0.01), clamp(vOn.y, 0.01, half_.y - 0.01), 0.0);
  float tx = ((d.x > 0.0 ? half_.x : -half_.x) - from.x) / (abs(d.x) < 1e-4 ? (d.x > 0.0 ? 1e-4 : -1e-4) : d.x), ty = ((d.y > 0.0 ? half_.y : 0.0) - from.y) / (abs(d.y) < 1e-4 ? (d.y > 0.0 ? 1e-4 : -1e-4) : d.y), tz = -half_.z / d.z;
  float t = min(min(tx, ty), tz);
  vec3 h = from + d * t, face = t == tz ? vec3(0.0, 0.0, 1.0) : t == ty ? vec3(0.0, -sign(d.y), 0.0) : vec3(-sign(d.x), 0.0, 0.0);
  vec3 wall = mix(vec3(0.46, 0.36, 0.26), DYES[int(dice(2.0) * 8.0)], 0.30 * step(0.4, dice(3.0)));
  if (uCold > 0.5) wall = vec3(0.30, 0.31, 0.33);
  if (uAsh > 0.5) wall *= 0.42;
  if (dist < 420.0) {
    // A darker foot, shelves and jars before the back wall, a mat.
    vec4 g = texture(uSkins, vec3(h.xy * 0.13 + vDice, ${STONE}.0));
    wall *= 0.72 + 0.6 * (g.a - 0.2);
    wall *= mix(1.0, 0.55, step(h.y, 0.75) * (1.0 - abs(face.y)));
    if (t == tz && uCold < 0.5 && uAsh < 0.5) {
      float at = h.x / half_.x * 2.0 + dice(4.0) * 3.0, cell = floor(at), x = fract(at) - 0.5, tall = fract(sin(cell * 17.3 + vDice * 60.0) * 91.0);
      float jar = step(h.y, 0.5 + 0.8 * tall) * step(abs(x), 0.36 * sqrt(max(0.0, 1.0 - pow(abs(h.y / (0.5 + 0.8 * tall) * 2.0 - 0.9), 2.0) * 0.8))) * step(0.45, tall);
      float shelf = step(abs(h.y - 1.55), 0.045) + step(abs(h.y - 1.70), 0.11) * step(0.30, fract(h.x * 2.7 + dice(5.0))) * step(fract(h.x * 0.9), 0.75);
      wall *= 1.0 - 0.72 * max(jar, shelf * step(0.5, dice(6.0)));
    }
    if (face.y > 0.5 && uAsh < 0.5) wall = mix(wall, DYES[1 + int(dice(7.0) * 3.0)], 0.5 * step(abs(h.x), half_.x * 0.6) * step(abs(h.z + half_.z * 0.5), half_.z * 0.3));
  }
  vec3 lamp = vec3(half_.x * (dice(8.0) - 0.5) * 1.2, half_.y * 0.72, -half_.z * (0.35 + 0.35 * dice(9.0))), to;
  // (In a smithy the light comes from the fire, low at the back.)
  if (uAsh > 0.5) lamp = vec3(lamp.x, 0.9, -half_.z * 0.8);
  // A shaft many floors high is lit all the way up.
  if (vOn.w > 9.0) lamp = vec3(0.0, mix(h.y, from.y, 0.5), -half_.z * 0.75);
  to = lamp - h;
  float d2 = dot(to, to), shine = (0.25 + 0.75 * max(dot(face, to) / sqrt(d2), 0.0)) / (0.45 + d2 * 0.42);
  // Some rooms are bright, some nearly dark; vBake.x tells which.
  vec3 light = uLit.rgb * uLit.w * vBake.x * (0.95 + 0.05 * sin(uTime * 7.0 + vDice * 60.0) * sin(uTime * 3.1 + vDice * 20.0) * (1.0 - uCold));
  vec3 colour = wall * light * shine * 3.4;
  // Daylight that falls in through the opening.
  colour += wall * around(out_, 0.16) * exp(h.z * 0.65);
  // The lamp itself.
  float along = dot(lamp - from, d); vec3 miss = from + d * along - lamp;
  if (vOn.w > 9.0) colour += light * 0.5 * exp(-abs(h.x) * 0.8); else colour += light * (1.0 - smoothstep(0.05, 0.13, length(miss))) * step(along, t + 0.1) * 5.0;
  return colour;
}

// Behind a pane too, but instead of a room a stair that leads down into the rock, to where it is warm and light. (Which step a ray meets is found
// without going down step by step: between the line along their edges and the one along their feet there are only two or three it can be.)
const float TREAD = 0.31, RISE = 0.19, FALLS = RISE / TREAD, DEEP_ = 5.2;
vec3 stair(vec3 V, vec3 n) {
  vec3 right = normalize(vec3(n.z, 0.0, -n.x)), out_ = normalize(vec3(n.x, 0.0, n.z)), d = vec3(-dot(V, right), -V.y, max(dot(V, out_), 0.05)), from = vec3(vOn.xy, 0.0);
  float tx = ((d.x > 0.0 ? vOn.z : -vOn.z) - from.x) / (d.x > 0.0 ? max(d.x, 1e-4) : min(d.x, -1e-4)), up = d.y + FALLS * d.z, tc = up > 1e-4 ? (vOn.w - from.y) / up : 1e3, tz = DEEP_ / d.z, ts = 1e3;
  if (up < -1e-4) {
    float i = floor(max(0.0, (RISE - from.y) / up * d.z) / TREAD), low = min(d.y, -1e-4);
    vec3 at = (-RISE * vec3(i, i + 1.0, i + 2.0) - from.y) / low, z = at * d.z, ends = TREAD * vec3(i + 1.0, i + 2.0, i + 3.0);
    ts = z.x < ends.x ? at.x : z.y < ends.y ? at.y : at.z;
  }
  float t = min(min(tx, tc), min(ts, tz)); vec3 h = from + d * t; bool tread = t == ts, side = t == tx; float below = h.y + FALLS * h.z; // how high over the slope of the stair
  vec4 g = texture(uSkins, vec3((side ? h.zy : t == tz ? h.xy : h.xz) * 0.33 + vDice, ${STONE}.0));
  vec3 wall = (tread ? vec3(0.50, 0.42, 0.32) : vec3(0.66, 0.57, 0.45)) * (0.70 + 0.6 * g.a) * (0.6 + 0.4 * g.b);
  // (Worn in the middle, and its edge is brighter.)
  if (tread) { float f = fract(h.z / TREAD); wall *= (0.72 + 0.28 * f + 0.35 * smoothstep(0.86, 0.95, f)) * (1.0 + 0.25 * exp(-9.0 * h.x * h.x)); }
  // A lamp in a niche half way down, and the light of the hall at the end.
  vec3 lamp = vec3(-vOn.z + 0.10, 1.55 - FALLS * 2.6, 2.6), to = lamp - h; float d2 = dot(to, to);
  vec3 warm = uLit.rgb * max(uLit.w, 0.55) * (vStuff.y == ${K.UNLIT} ? 1.2 * calls(vOwn) : 1.0), colour = wall * warm * (0.85 / (0.12 + d2) + 2.2 * exp(-0.85 * (DEEP_ - h.z)) * (tread ? 0.6 : 1.0)) * (0.96 + 0.04 * sin(uTime * 7.0) * sin(uTime * 3.1));
  colour += wall * around(out_, 0.16) * exp(-0.95 * h.z) * (tread ? 1.0 : 0.65) * smoothstep(-0.1, 0.5, below + 0.25);
  // (At its end an arch, and through it the floor and the far wall of the hall.)
  if (t == tz) { float y = below, r = length(vec2(h.x, max(0.0, y - 1.35)) / vec2(0.62, 0.66)), in_ = smoothstep(1.03, 0.97, r); colour = mix(wall * warm * (0.5 + 1.1 * exp(-3.0 * abs(r - 1.0))), warm * mix(vec3(1.5, 1.45, 1.35), vec3(0.62, 0.55, 0.48), smoothstep(0.05, 1.5, y + 0.35 * abs(h.x))) * (0.85 + 0.3 * g.a), in_); }
  float along = dot(lamp - from, d); vec3 miss = from + d * along - lamp; colour += warm * (1.0 - smoothstep(0.03, 0.09, length(miss * vec3(1.0, 0.7, 1.0)))) * step(along, t + 0.12) * 6.0;
  return colour;
}

// What a place looks like from right before it. (All that is asked here in more than one case is asked once for all of them, and what only one kind
// of haven has stands behind a question about the whole haven: on Windows every function is copied to each place that calls it, and all
// cases that hang on what a place is made of are worked out for every one.)
vec3 made(vec3 V, float dist) {
  vec3 G = normalize(vNormal);
  if (vThere < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= vThere) discard;
  int stuff = vStuff.x;
  if (stuff == ${K.ROOM}) return vStuff.y >= ${K.STAIR} ? stair(V, G) * (0.62 + 1.3 * calls(vOwn)) : room(V, G, dist);
  float risen = reaches(vPos);
  if (stuff == ${K.LAMP}) {
    if (vStuff.y == ${K.LENS}) {
      // Prisms of glass, one over the other: by day they hold the sky upside down in thin lines, at night they are full of light.
      float cut = sin(vOwn.y * 46.0) * (1.0 - smoothstep(40.0, 160.0, dist)), mid = pow(abs(dot(G, V)), 1.4); vec3 R = reflect(-V, normalize(G + vec3(0.0, cut * 0.7, 0.0)));
      vec3 glass = around(R, 1.0) * mix(vec3(0.42, 0.52, 0.46), vec3(0.85, 0.90, 0.84), 1.0 - mid) + uSunLight * risen * pow(max(dot(R, uLamp), 0.0), 40.0) * 0.5, flame = mix(vec3(1.0, 0.84, 0.58), vec3(0.86, 0.93, 1.0), uCold);
      return glass + flame * uNight * (1.1 + 3.4 * mid) * (0.85 + 0.15 * cut);
    }
    // Oiled skin round a flame: brightest in the middle.
    float mid = pow(abs(dot(G, V)), 1.6); vec3 glow = mix(uLit.rgb, vec3(1.0, 0.93, 0.80), 0.16 * mid) * (0.30 + 1.2 * mid) * (0.5 + 2.2 * uLit.w); float bright = calls(vOwn);
    return vec3(0.42, 0.35, 0.26) * (uSunLight * risen * 0.25 + around(G, 0.9)) * (1.0 - uNight) + glow * (0.45 + 0.55 * max(uNight, bright)) * (1.0 + 2.6 * bright);
  }
  if (uAsh > 0.5) { if (stuff == ${K.HOT}) {
    // What burns: vOn is where on it a place lies (m, across and up), how hot it is there, and up to where its flames reach.
    vec2 c = vOn.xy; float slow = 0.88 + 0.12 * sin(uTime * 2.7 + vDice * 40.0) * sin(uTime * 1.1 + vDice * 17.0), heat = vOn.z * slow, f;
    if (vStuff.y == ${K.FIRE}) {
      float a = texture(uSkins, vec3(c.x * 0.085 + vDice * 5.0, c.y * 0.050 - uTime * 0.075, ${STONE}.0)).a, b = texture(uSkins, vec3(c.x * 0.21 - vDice * 3.0, c.y * 0.13 - uTime * 0.19, ${GRAIN}.0)).a, up = clamp(c.y / max(vOn.w, 0.1), 0.0, 1.0);
      f = heat * (1.15 * smoothstep(0.55, 0.0, up) + 1.1 * smoothstep(0.30, 0.85, a + 0.45 * (b - 0.5) + 0.42 * (0.6 - up)));
    } else if (vStuff.y == ${K.RUNNING}) {
      // A dark skin floats on what runs, torn open where it moves.
      float a = texture(uSkins, vec3(c.x * 0.16 + vDice, c.y * 0.055 - uTime * 0.012 * vOn.w, ${STONE}.0)).a, b = texture(uSkins, vec3(c.x * 0.42, c.y * 0.20 - uTime * 0.03 * vOn.w + vDice, ${GRAIN}.0)).a;
      f = heat * (0.30 + 1.25 * smoothstep(0.34, 0.74, a + 0.5 * (b - 0.5)));
    } else f = heat * (0.75 + 0.5 * texture(uSkins, vec3(c * 0.11 + vDice * 3.0, ${STONE}.0)).a);
    vec3 cold = vec3(0.022, 0.020, 0.020) * (uSunLight * risen * 0.35 + around(G, 0.5));
    return cold + mix(vec3(1.25, 0.14, 0.010), vec3(3.3, 1.25, 0.24), smoothstep(0.25, 1.15, f)) * f;
  } }
  if (!gl_FrontFacing) G = -G;
  // The skins are laid on from the side a place faces most, in the haven's own space.
  vec3 own = back(G), a = abs(own);
  bool flat_ = a.y > 0.72, aside = a.x > a.z;
  vec2 q = flat_ ? vOwn.xz : aside ? vOwn.zy : vOwn.xy;
  vec3 tx = turned(!flat_ && aside ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)), ty = flat_ ? turned(vec3(0.0, 0.0, 1.0)) : vec3(0.0, 1.0, 0.0);
  vec3 N = G, colour = vec3(0.21, 0.175, 0.135) /* rope */, powder = mix(mix(mix(SAND, SALTY, uSalt.z), ASHEN, uAsh), vec3(0.600, 0.395, 0.268), uGorge); float open = vBake.x, back_ = 0.0, shine = 0.0, dusty = 1.0;
  bool stone = stuff == ${K.ROCK} || stuff == ${K.DEEP} || stuff == ${K.WASH} || stuff == ${K.DRESSED} || stuff == ${K.SAND};
  vec2 paint = marks(stuff == ${K.FLAGS} ? vOn.xy : vOn.zw, 0.03 + dist * 0.0012); // (of a landing table, if this is one)
  if (stone) {
    // Rock that has been cut shows its thin layers and hollows; what has been smoothed or blown together does not.
    bool rough_ = stuff == ${K.ROCK} || stuff == ${K.DEEP} || stuff == ${K.WASH};
    vec4 T = texture(uSkins, rough_ ? vec3(q / 19.0 + 0.37, ${FACE}.0) : vec3(q / ${(TILE[0] * 0.5).toFixed(1)} + 0.37, ${STONE}.0)), t = vec4(0.5, 0.5, 0.74, 0.5);
    if (rough_) T.b = 0.74 + (T.b - 0.655) * 0.85;
    float close = 1.0 - smoothstep(120.0, 380.0, dist);
    if (close > 0.0 && uLevel > 0) t = mix(t, texture(uSkins, vec3(q / ${TILE[1].toFixed(1)}, ${GRAIN}.0)), close);
    float pits = clamp(T.b * 1.35, 0.0, 1.0) * clamp(t.b * 1.35, 0.0, 1.0), loose = (T.a - 0.5) * 1.4 + (t.a - 0.5) * 0.8;
    if (stuff == ${K.SAND}) {
      // The same two sands as out there, sorted by the wind; narrow ripples and wide ones across it.
      vec2 to_ = normalize(uTurn.zw), w = flat_ ? vOwn.xz : q; float bend = (T.a - 0.5) * 5.0;
      float fine = sin(dot(w, to_) * 11.0 + bend * 3.0) * (1.0 - smoothstep(16.0, 75.0, dist)), wide = sin(dot(w, to_) * 2.6 + bend + 1.3 * sin(dot(w, vec2(-to_.y, to_.x)) * 0.35 + T.x * 4.0)) * (1.0 - smoothstep(170.0, 420.0, dist)) * smoothstep(0.55, 0.85, own.y);
      colour = mix(vec3(0.60, 0.51, 0.40), vec3(0.42, 0.33, 0.238), clamp(0.35 + (T.a - 0.5) * 1.6 + (t.a - 0.5) * 0.5 - 0.16 * wide, 0.0, 1.0)); pits = 1.0; open *= 0.86;
      if (vStuff.y == ${K.RED}) { colour = mix(vec3(0.470, 0.305, 0.200), vec3(0.235, 0.150, 0.102), clamp(0.5 + (T.a - 0.5) * 1.5 + (t.a - 0.5) * 1.2, 0.0, 1.0)); fine = wide = 0.0; } // (earth that somebody has carried up here)
      N = normalize(G + (tx * to_.x + ty * to_.y) * (fine * 0.12 + wide * 0.17) - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * 0.35);
    } else {
      float bite = stuff == ${K.DRESSED} ? 0.55 : stuff == ${K.WASH} ? 0.8 : 1.0;
      N = normalize(G - (tx * (T.x - 0.5) + ty * (T.y - 0.5)) * 1.9 * bite - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * 1.4 * bite);
      float tone = 0.60 + (T.a - 0.5) * 0.95 + (t.a - 0.5) * 0.5 + (vDice - 0.5) * 0.07;
      float bed = 0.5 + 0.5 * sin(vOwn.y * 0.55 + (T.a - 0.5) * 3.0);
      // Rock nobody has cut has its beds and ledges like the cliff, and the varnish that hangs down from them.
      // (Only these two: a house of bare rock keeps the number of the paint it never got.)
      if (stuff == ${K.ROCK} && (vStuff.y == ${K.RAW} || vStuff.y == ${K.RED})) {
        vec4 W = texture(uSkins, vec3(q / 82.0 + 0.21, ${WALL}.0)); float side = 1.0 - smoothstep(0.35, 0.75, own.y);
        tone += (W.a - 0.60) * 1.15 * side - 0.05; pits *= clamp(1.0 + min(W.b - 0.52, 0.0) * 1.8, 0.4, 1.0);
        N = normalize(N - (tx * (W.x - 0.498) + ty * (W.y - 0.498)) * ${(0.8 / RANGES.wall.steep).toFixed(2)} * side);
      }
      vec3 mid = mix(vec3(0.316, 0.250, 0.210), vec3(0.332, 0.264, 0.202), bed);
      if (uAsh > 0.5) colour = mix(mix(vec3(0.025, 0.0245, 0.0265), vec3(0.098, 0.095, 0.094), smoothstep(0.12, 1.0, tone)), vec3(0.094, 0.072, 0.057) * (0.4 + tone), 0.5 * smoothstep(0.52, 0.80, T.a + 0.35 * (vDice - 0.5)));
      else colour = tone < 0.55 ? mix(vec3(0.078, 0.066, 0.058), mid, smoothstep(0.08, 0.57, tone)) : mix(mid, vec3(0.470, 0.405, 0.335), smoothstep(0.54, 1.0, tone));
      if (uGorge > 0.5) { if (stuff == ${K.ROCK} && vStuff.y == ${K.RED}) {
        // The canyon's own colours, and its layers (render/canyon.glsl.ts and cliff.glsl.ts).
        float k = 0.62 * texture(uSkins, vec3(q.x * 0.0017 + 0.3, (vOwn.y + 1.6 * (T.a - 0.5)) / 71.0, ${STONE}.0)).a + 0.38 * texture(uSkins, vec3(q.x * 0.006, vOwn.y / 23.0, ${STONE}.0)).a;
        colour = mix(vec3(0.255, 0.135, 0.100), vec3(0.405, 0.205, 0.138), smoothstep(0.30, 0.42, k)); colour = mix(colour, vec3(0.585, 0.355, 0.235), smoothstep(0.44, 0.53, k)); colour = mix(colour, vec3(0.755, 0.625, 0.485), smoothstep(0.58, 0.68, k)) * clamp(0.40 + tone, 0.3, 1.5);
        // (Where it broke off not long ago it is paler, and has no varnish yet.)
        colour = mix(colour, vec3(0.610, 0.385, 0.262) * (0.55 + 0.75 * tone), 0.75 * vOn.w);
      } }
      if (stuff == ${K.DRESSED}) {
        // Great blocks, set without mortar by somebody who measured everything.
        // (Those of basalt are as large as somebody can lift, and no two are alike.)
        if (uAsh > 0.5 && vOn.x > 50.0) q.x = vOn.x; // (round a chimney)
        vec2 size = mix(vec2(3.4, 1.7), vec2(1.02, 0.47), uAsh), b = q / size; if (uAsh > 0.5) b.y += 0.10 * sin(q.x * 0.9 + vDice * 9.0);
        float row = floor(b.y); if (uAsh > 0.5) b.x += 0.23 * sin(row * 5.3 + vDice * 20.0) + 0.16 * sin(b.x * 2.3 + row * 1.9); b.x += 0.5 * mod(row, 2.0); vec2 id = vec2(floor(b.x), row);
        float own_ = fract(sin(dot(id, vec2(12.98, 78.23))) * 437.5), joint = max(line((fract(b.x + 0.5) - 0.5) * size.x, 0.022), line((fract(b.y + 0.5) - 0.5) * size.y, 0.022)) * (1.0 - smoothstep(150.0, 500.0, dist));
        if (uAsh > 0.5) { float apart = 1.0 - smoothstep(0.35, 1.3, fwidth(b.y)); colour *= 1.0 + (0.58 * own_ - 0.27) * apart; N = normalize(N + (tx * (fract(own_ * 7.3) - 0.5) + ty * (fract(own_ * 13.1) - 0.5)) * 0.24 * apart); }
        else colour = vStuff.y == ${K.GRANITE} ? mix(colour * 1.5, vec3(0.640, 0.636, 0.618), 0.80) * (0.84 + 0.26 * own_ + 0.30 * (t.a - 0.5)) : mix(colour, vec3(0.405, 0.372, 0.338), 0.74) * (0.92 + 0.16 * own_);
        // Rust and dust run down from what is above.
        float run = smoothstep(0.50, 0.85, texture(uSkins, vec3(q.x / 11.0, q.y / 150.0, ${STONE}.0)).a + 0.1 * (T.a - 0.5));
        colour *= 1.0 - 0.42 * run;
        colour *= 1.0 - 0.6 * joint; pits = mix(pits, 1.0, 0.5);
      }
      if (stuff == ${K.WASH}) {
        // Limewash, many coats of it, gone again where wind and hands have been.
        float left_ = smoothstep(-0.32, 0.12, vOn.w - 0.62 + (T.a - 0.5) * 1.5 + (t.a - 0.5) * 0.9 + 0.25 * smoothstep(0.0, 1.6, vOn.y) - 0.25);
        left_ *= 1.0 - 0.55 * uAsh; // (soot has been at work there)
        vec3 wash = mix(DYES[8], DYES[vStuff.y], vStuff.y == 8 ? 0.0 : 0.42) * (0.90 + 0.35 * (T.a - 0.5));
        colour = mix(colour, wash, left_ * 0.86);
        pits = mix(pits, 1.0, 0.45 * left_);
      }
      // A painted band round openings, soot over them, hand-worn dirt at the foot of walls.
      if (vOn.x < 0.42 && uCold < 0.5 && uAsh < 0.5) colour = mix(colour, DYES[dice(11.0) < 0.45 ? 8 : dice(11.0) < 0.75 ? 1 : 3] * 0.95, (1.0 - smoothstep(0.24, 0.32, vOn.x + (t.a - 0.5) * 0.12)) * smoothstep(-0.45, 0.0, (t.a - 0.5) * 1.4 + (T.a - 0.5) + vOn.w - 0.55) * 0.8);
      colour *= 1.0 - 0.82 * clamp(vOn.z * (0.75 + loose), 0.0, 1.0);
      colour *= mix(0.72, 1.0, smoothstep(0.0, 0.9, vOn.y + loose * 0.5));
      colour *= mix(0.62, 1.0, pits);
      dusty = smoothstep(0.66, 0.93, G.y + loose * 0.42) * 0.85;
      // Drifts of dust where floor and wall meet.
      dusty = max(dusty, (1.0 - smoothstep(0.0, 0.5, vOn.y + loose * 0.8)) * 0.6 * step(own.y, 0.6)) * (1.0 - 0.35 * uAsh);
      colour = mix(colour, mix(SAND, ASHEN, uAsh) * (0.94 + (t.a - 0.5) * 0.25), dusty);
    }
    open *= mix(1.0, pits, 0.8);
  } else if (stuff == ${K.CLOTH}) {
    vec2 c = vOn.xy; vec3 dye = DYES[vStuff.y];
    vec4 w = texture(uSkins, vec3(c * vec2(0.42, 0.21) + vDice * 7.0, ${TIMBER}.0)), T = texture(uSkins, vec3(c / 13.0 + vDice, ${STONE}.0));
    float style = dice(21.0), taut = step(1.5, mod(vOn.w, 4.0)); bool torn = vOn.w > 3.5 && vOn.w < 7.5;
    if (vOn.w > 7.5) {
      // A net: nothing but knotted lines. From afar a part of the picture's points stands for them.
      vec2 n = abs(fract(c / 0.30 + 0.12 * sin(c.yx * 1.7 + vDice * 9.0)) - 0.5) * 0.30, w_ = min(fwidth(c) * 0.75 + 0.002, vec2(1.0)), cover = (1.0 - smoothstep(0.016 - w_, 0.016 + w_, n)) * min(vec2(1.0), 0.030 / w_);
      if (max(cover.x, cover.y) < 0.12 + 0.76 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
    }
    if (torn) {
      // Holes that the wind has made larger and larger, most of them near the hem, which is gone in strips.
      float hole = texture(uSkins, vec3(c * vec2(0.055, 0.030) + vDice * 3.0, ${STONE}.0)).a * 1.3 + 0.35 * (w.a - 0.5), strip = texture(uSkins, vec3(c.x * 0.11 + vDice * 9.0, 0.4, ${RUST}.0)).a;
      if (hole > 0.86 + 0.05 * c.y || c.y < 3.4 * (strip - 0.30)) discard;
    }
    // Bands woven across it near its lower hem, one of them broad; or a few wide stripes along it.
    float v = c.y * (0.85 + 0.4 * dice(22.0)), band = style < 0.66 ? line(v - 0.55, 0.10) + line(v - 0.95, 0.045) + line(v - 1.65, 0.34) * step(0.3, dice(25.0)) + line(v - 2.3, 0.045) + line(fract(v * 0.17 + dice(23.0)) - 0.5, 0.022) * step(2.6, v) : style < 0.74 ? smoothstep(0.02, 0.10, abs(fract(c.x * 0.30 + dice(26.0)) - 0.5) - 0.24) * 0.5 : 0.0;
    vec3 other = DYES[style < 0.3 ? 0 : 8];
    colour = mix(dye, other * 0.85, clamp(band, 0.0, 1.0) * 0.58);
    // It hangs in folds, deeper towards the hem and drawn together at the top.
    float ph = c.x * (3.2 + 1.6 * dice(27.0)) + 1.5 * sin(c.y * 0.45 + vDice * 20.0) + 0.7 * sin(c.y * 1.1 + c.x), fold = (1.0 - taut) * (1.0 - smoothstep(170.0, 420.0, dist));
    float deep = 0.35 + 0.65 * smoothstep(0.2, 0.7, T.b); G = normalize(G + tx * cos(ph) * 0.27 * fold * deep); open *= 1.0 - 0.16 * fold * deep * (0.5 - 0.5 * sin(ph));
    // The sun has taken the colour out where the folds stood highest.
    float faded = clamp(0.33 + (T.a - 0.5) * 0.9 + 0.12 * dice(24.0) + (torn ? 0.25 : 0.0), 0.0, 0.8);
    colour = mix(colour, vec3(0.52, 0.44, 0.35), faded) * (0.75 + 0.5 * w.a);
    N = normalize(G - (tx * (w.x - 0.5) + ty * (w.y - 0.5)) * 0.25);
    back_ = 0.62; dusty = 0.0;
  } else if (stuff == ${K.WOOD}) {
    vec4 g = texture(uSkins, vec3(vOn.x / 7.0 + vDice * 3.0, vOn.y / 2.1 + vDice, ${TIMBER}.0));
    colour = mix(vec3(0.085, 0.066, 0.052), vec3(0.355, 0.300, 0.240), smoothstep(0.10, 0.92, g.a + 0.30 * (vDice - 0.5))) * mix(0.4, 1.0, clamp(g.b * 1.35, 0.0, 1.0));
    N = normalize(G - (tx * (g.y - 0.5) + ty * (g.x - 0.5)) * 0.9);
    if (uCold > 0.5) colour *= mix(1.0, 0.36, uSalt.z); // (there every post is tarred)
    colour *= 1.0 - 0.5 * uAsh;
    dusty = smoothstep(0.80, 0.98, G.y + (g.a - 0.5) * 0.5) * 0.45; colour = mix(colour, powder, dusty); open *= 0.9;
  } else if (stuff == ${K.BOARD}) {
    vec4 T = texture(uSkins, vec3(q / 9.0 + 0.37, ${STONE}.0));
    colour = laid(N, open, shine, dist, T.a, paint);
    // White dust in the corners, and where it is flat.
    dusty = smoothstep(0.75, 0.98, own.y) * smoothstep(0.56, 0.80, T.a) * (vStuff.y == ${K.TARRED} ? 0.2 : 0.38); colour = mix(colour, powder, dusty);
  } else if (stuff == ${K.IRON} || stuff == ${K.TURN}) {
    vec4 g = texture(uSkins, vec3(q / 3.7 + vDice, ${RUST}.0));
    colour = mix(vec3(0.042, 0.042, 0.046), vec3(0.150, 0.110, 0.085), smoothstep(0.30, 0.90, g.a));
    if (uCold > 0.5) colour = mix(vec3(0.060, 0.063, 0.070), vec3(0.150, 0.140, 0.130), smoothstep(0.35, 0.95, g.a));
    // (Where it is forged it is black from the fire, and what stands in the weather rusts.)
    if (uAsh > 0.5) colour = mix(mix(vec3(0.034, 0.034, 0.037), vec3(0.075, 0.068, 0.064), g.a), mix(vec3(0.085, 0.040, 0.024), vec3(0.205, 0.105, 0.058), g.a), smoothstep(0.46, 0.80, g.a + 0.55 * (vDice - 0.5)) * (uCold > 0.5 ? 0.3 : 0.85));
    N = normalize(G - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * 0.8);
    if (vStuff.y == ${K.BRASS}) { colour = mix(vec3(0.420, 0.285, 0.100), vec3(0.160, 0.115, 0.060), smoothstep(0.40, 0.85, g.a)); N = normalize(mix(N, G, 0.7)); }
    if (vStuff.y == ${K.COPPER}) colour = mix(vec3(0.225, 0.305, 0.268), vec3(0.080, 0.094, 0.084), smoothstep(0.45, 0.88, g.a + 0.25 * sin(vOwn.y * 3.1)));
    shine = 0.10; if (vStuff.y > 0) shine = 0.22; dusty = smoothstep(0.85, 1.0, G.y) * 0.4; colour = mix(colour, powder, dusty);
  } else if (stuff == ${K.CLAY}) {
    vec4 g = texture(uSkins, vec3(vOn.xy / 2.7 + vDice, ${GRAIN}.0));
    colour = mix(vec3(0.34, 0.185, 0.105), vec3(0.42, 0.30, 0.20), vDice) * (0.65 + 0.7 * g.a);
    colour = mix(colour, DYES[vDice > 0.5 ? 8 : 4], step(abs(fract(vOn.y * 1.7 + vDice) - 0.5), 0.07) * 0.5 * step(0.3, dice(3.0)));
    N = normalize(G - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * 0.4); shine = 0.02;
  } else if (stuff == ${K.SACK}) {
    vec4 g = texture(uSkins, vec3(q / 1.3 + vDice, ${GRAIN}.0));
    colour = mix(DYES[vStuff.y], DYES[0] * 0.8, 0.35) * (0.7 + 0.6 * g.a) * mix(vec3(1.0), vec3(0.44, 0.36, 0.30), uAsh); N = normalize(G - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * 0.7);
  }
  // What there is in the salt only, not there nor in the black land, in the black land only, and between red walls only.
  if (uSalt.z > 0.5) { if (stuff == ${K.CRUST}) {
    // Salt: white as it dries, grey where it is wet, and a little light goes through it.
    vec4 T = texture(uSkins, vec3(q / 7.3 + 0.21, ${STONE}.0)), t = texture(uSkins, vec3(q / 1.9 + vDice, ${GRAIN}.0));
    N = normalize(G - (tx * (T.x - 0.5) + ty * (T.y - 0.5)) * 1.1 - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * 0.9 * (1.0 - smoothstep(60.0, 220.0, dist)));
    colour = SALTY * (0.90 + 0.24 * (T.a - 0.5) + 0.20 * (t.a - 0.5)) * mix(0.86, 1.0, smoothstep(0.0, 0.3, vOwn.y - uSalt.x)) * mix(0.8, 1.0, clamp(t.b * 1.35, 0.0, 1.0));
    back_ = 0.30; shine = 0.03;
  } }
  if (uSalt.z + uAsh < 0.5) { if (stuff == ${K.PALE}) {
    // Pale stone in courses, as sailors lay it: well, and without a line. vOn: along the wall, up, what has run down it or splashed up, how much lime is on it.
    vec4 T = texture(uSkins, vec3(q / 9.0 + 0.37, ${STONE}.0)), t = vec4(0.5, 0.5, 0.74, 0.5); float close = 1.0 - smoothstep(110.0, 340.0, dist);
    if (close > 0.0 && uLevel > 0) t = mix(t, texture(uSkins, vec3(q / 1.9, ${GRAIN}.0)), close);
    // (Red ones are laid as they were picked up from the slope, smaller and without mortar.)
    bool red = vStuff.y > 15; int tint = vStuff.y & 15; vec2 laid_ = red ? vec2(0.66, 0.29) : vec2(1.12, 0.47);
    float loose = (T.a - 0.5) * 1.3 + (t.a - 0.5) * 0.7, y = (vOn.y + 0.05 * (T.x - 0.5)) / laid_.y, row = floor(y), x = vOn.x / laid_.x + fract(sin(row * 12.99) * 437.5), id = floor(x), each = fract(sin(dot(vec2(id, row), vec2(12.98, 78.23))) * 437.5);
    float joint = max(line((abs(fract(x) - 0.5) - 0.5) * laid_.x, 0.016), line((abs(y - row - 0.5) - 0.5) * laid_.y, 0.016)) * (1.0 - smoothstep(70.0, 260.0, dist)) * smoothstep(0.22, 0.62, T.a + 0.5 * (t.a - 0.5));
    float lime = smoothstep(-0.30, 0.16, vOn.w - 0.52 + loose * 0.95), run = smoothstep(0.46, 0.74, texture(uSkins, vec3(vOn.x / 6.5, vOn.y / 62.0, ${RUST}.0)).a + 0.10 * (T.a - 0.5));
    colour = mix(red ? vec3(0.262, 0.140, 0.098) : vec3(0.335, 0.302, 0.252), red ? vec3(0.660, 0.455, 0.325) : vec3(0.690, 0.648, 0.565), clamp(0.52 + loose * 0.75 + (each - 0.5) * (red ? 0.34 : 0.42) * (1.0 - smoothstep(red ? 50.0 : 120.0, red ? 170.0 : 400.0, dist)), 0.0, 1.0)) * (1.0 - 0.55 * joint);
    vec3 coat = vec3(0.745, 0.722, 0.675) * (0.95 + 0.26 * loose); if (tint > 0) coat = mix(coat, DYES[tint] * 1.7, red ? 0.42 : 0.30); if (red) coat *= vec3(1.05, 0.985, 0.90);
    // (Under so many coats one hardly sees the single stones any more, only that the wall was never even.)
    float lumps = close * (texture(uSkins, vec3(q / 4.7 + 0.61, ${STONE}.0)).a - 0.5);
    colour = mix(colour, coat * (1.0 - 0.05 * joint + 0.20 * lumps), lime * 0.94);
    // Rain has drawn grey and rust down from whatever is above, and at the foot it stays damp and green.
    colour *= mix(vec3(1.0), vec3(0.66, 0.585, 0.485), run * (0.16 + 0.84 * vOn.z)); colour = mix(colour, red ? vec3(0.390, 0.215, 0.140) : vec3(0.170, 0.176, 0.118), smoothstep(0.30, 1.0, vOn.z + loose * 0.75) * 0.55);
    N = normalize(G - (tx * (T.x - 0.5) + ty * (T.y - 0.5)) * mix(1.3, 0.75, lime) - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * mix(1.1, 0.6, lime));
    open *= mix(1.0, clamp(T.b * 1.35, 0.0, 1.0) * clamp(t.b * 1.35, 0.0, 1.0), 0.6) * (1.0 - 0.26 * joint * (1.0 - 0.9 * lime));
  } }
  if (uAsh > 0.5) { if (stuff == ${K.FLAGS}) {
    // The top of a table of stone: flags in rings round its middle, trodden pale where most come down, and the marks painted on them.
    float r = length(vOn.xy), ring = floor(r / 1.9), many = floor(ring * 2.9 + 4.0), turn = turnOf(vOn.xy) * 0.1591549 * many + 0.37 * ring, own_ = fract(sin(dot(vec2(floor(turn), ring), vec2(12.98, 78.23))) * 437.5);
    vec4 T = texture(uSkins, vec3(vOn.xy / 9.0, ${STONE}.0)), t = texture(uSkins, vec3(vOn.xy / 2.3 + 0.3, ${GRAIN}.0));
    float joint = max(line((fract(r / 1.9 + 0.5) - 0.5) * 1.9, 0.024), line((fract(turn + 0.5) - 0.5) * 6.2832 * r / many, 0.024)), near = 1.0 - smoothstep(180.0, 700.0, dist), wear = (T.a - 0.5) * 1.5 + (t.a - 0.5) * 0.6 + 0.3 * (own_ - 0.5);
    N = normalize(G - (tx * (T.x - 0.5) + ty * (T.y - 0.5)) * 0.7 - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * 0.8 * near + (tx * (fract(own_ * 7.3) - 0.5) + ty * (fract(own_ * 13.1) - 0.5)) * 0.06 * near);
    colour = mix(vec3(0.052, 0.050, 0.050), vec3(0.135, 0.127, 0.120), clamp(0.42 + 0.55 * wear + 0.5 * (own_ - 0.5) + 0.22 * (1.0 - smoothstep(9.0, 30.0, r)), 0.0, 1.0));
    colour = mix(colour, vec3(0.50, 0.475, 0.44), paint.x * smoothstep(-0.55, 0.10, wear + 0.10) * 0.86); colour = mix(colour, vec3(0.020), paint.y * 0.8);
    colour *= (1.0 - 0.6 * joint * near) * mix(0.7, 1.0, clamp(t.b * 1.35, 0.0, 1.0)); dusty = smoothstep(0.58, 0.80, T.a) * 0.5; colour = mix(colour, ASHEN, dusty * (1.0 - paint.x)); shine = 0.03;
  } else if (stuff == ${K.LAVA}) {
    // As it came to rest: ropes and folds, glass where it is young, ash where it is level; slag, ore and coal lie there in lumps.
    int kind = vStuff.y; bool lumps = kind > ${K.YOUNG};
    vec4 T = texture(uSkins, vec3(q / 11.0 + 0.21, ${STONE}.0)), W = texture(uSkins, vec3(q / 34.0 + 0.4, ${FACE}.0)), r_ = texture(uSkins, vec3((q.x + (T.a - 0.5) * 7.0) / (flat_ ? 6.0 : 23.0) + vDice, (q.y + (T.x - 0.5) * 4.0) / (flat_ ? 4.6 : 2.6), ${STONE}.0)), t = texture(uSkins, vec3(q / 1.7 + vDice, ${GRAIN}.0));
    float close = 1.0 - smoothstep(90.0, 320.0, dist);
    N = normalize(G - (tx * (W.x - 0.5) + ty * (W.y - 0.5)) * (lumps ? 0.6 : 1.5) - (tx * (T.x - 0.5) + ty * (T.y - 0.5)) * 1.3 - (lumps ? vec3(0.0) : (tx * (r_.x - 0.5) * 0.3 + ty * (r_.y - 0.5)) * 1.7 * close) - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * (lumps ? 1.6 : 0.7) * close);
    float tone = clamp(0.5 + (T.a - 0.5) * 1.1 + (W.a - 0.5) * 0.8 + (t.a - 0.5) * 0.5, 0.0, 1.0);
    if (kind == ${K.YOUNG}) {
      // Its skin was pushed together while it still ran below: ropes across the way it went, bent like a bow.
      // (Bent only by what is large in the skins: their fine grain would make worms of them.)
      // It came in tongues side by side, each a little faster in its middle: there the ropes hang through. (They are bent only by what is
      // large in the skins: the fine grain would make worms of them.)
      vec4 B = textureLod(uSkins, vec3(q / 57.0 + vDice, ${STONE}.0), 5.0), C = textureLod(uSkins, vec3(q / 21.0 - vDice, ${STONE}.0), 5.0);
      float l = q.x / 6.4 + 5.0 * (B.a - 0.5) + 2.2 * (C.a - 0.5) + 0.30 * sin(q.y * 0.23 + vDice * 9.0), id = floor(l), side = l - id - 0.5, each = fract(sin(id * 12.99 + vDice * 40.0) * 437.5);
      float bow = (q.y - 7.0 * side * side) * (3.6 + 2.2 * each) + 26.0 * (B.y - 0.5) + 12.0 * (C.y - 0.5) + 40.0 * each, some = mix(0.22, 1.0, smoothstep(0.15, 0.55, fract(each * 7.3) + 1.6 * (C.x - 0.5))) * (1.0 - smoothstep(0.7, 2.2, fwidth(bow))), seam = smoothstep(0.36, 0.5, abs(side));
      N = normalize(G - (tx * (T.x - 0.5) + ty * (T.y - 0.5)) * 1.1 + ty * cos(bow) * 0.78 * some - (tx * (t.x - 0.5) + ty * (t.y - 0.5)) * 0.22 * close); tone = clamp(tone + 0.30 * sin(bow) * some, 0.0, 1.0); W.b = 0.7; t.b = 0.74 + (t.b - 0.74) * 0.25; tone *= 1.0 - 0.6 * seam; N = normalize(N + tx * sign(side) * seam * 0.7); open *= (1.0 - 0.35 * some * (0.5 - 0.5 * sin(bow))) * (1.0 - 0.5 * seam);
    }
    colour = kind == ${K.OLD} ? mix(vec3(0.015, 0.015, 0.0165), vec3(0.050, 0.047, 0.046), tone) : kind == ${K.YOUNG} ? mix(vec3(0.005, 0.005, 0.0062), vec3(0.0185, 0.0182, 0.0205), tone) : kind == ${K.SLAG} ? mix(vec3(0.018, 0.019, 0.022), vec3(0.098, 0.088, 0.081), tone * tone) : kind == ${K.ORE} ? mix(vec3(0.060, 0.026, 0.018), vec3(0.205, 0.098, 0.060), tone) : mix(vec3(0.007), vec3(0.030, 0.029, 0.031), tone);
    if (kind == ${K.OLD}) colour = mix(colour, vec3(0.064, 0.044, 0.033), 0.55 * smoothstep(0.60, 0.84, W.a + 0.3 * (T.a - 0.5)));
    float cracks = clamp(W.b * 1.3, 0.0, 1.0) * clamp(T.b * 1.35, 0.0, 1.0); colour *= mix(0.45, 1.0, cracks) * mix(0.6, 1.0, clamp(t.b * 1.35, 0.0, 1.0)); open *= mix(0.6, 1.0, cracks);
    shine = kind == ${K.YOUNG} ? 0.035 : kind == ${K.OLD} ? 0.05 : kind == ${K.ORE} ? 0.01 : 0.05;
    dusty = kind == ${K.OLD} ? smoothstep(0.80, 0.98, own.y) * (0.16 + 0.44 * smoothstep(0.34, 0.86, 0.6 * T.a + 0.4 * W.a + 0.15 * (t.a - 0.5))) : kind == ${K.SLAG} ? smoothstep(0.7, 0.95, own.y) * 0.25 : 0.0; colour = mix(colour, ASHEN * (0.8 + 0.4 * t.a), dusty); shine *= 1.0 - dusty;
  } }
  if (uGorge > 0.5) { if (stuff == ${K.LEAF}) {
    // Leaves, each a small ellipse that lies its own way, in two layers. From afar a part of the picture's points stands for them.
    float w = max(fwidth(vOn.x), fwidth(vOn.y)) / 0.17, clump = texture(uSkins, vec3(vOn.xy / 3.1 + vDice * 5.0, ${STONE}.0)).a, dense = clamp(vOn.z * (0.30 + 1.35 * clump), 0.0, 1.0), there = 0.0; vec3 h = vec3(0.5);
    for (int i = 0; i < 2; i++) {
      vec2 c = vOn.xy / 0.17 + float(i) * vec2(0.47, 0.53), id = floor(c), f = c - id - 0.5; vec3 d = fract(sin(vec3(dot(id, vec2(12.99, 78.23)), dot(id, vec2(39.35, 11.14)), dot(id, vec2(73.16, 52.24))) + vDice * 60.0 + float(i) * 7.0) * vec3(4375.5, 2758.3, 6174.1));
      f += (d.yz - 0.5) * 0.35; float a = d.x * 6.2832; f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f; float on_ = smoothstep(0.5 + w, 0.5 - w, length(f * vec2(0.95, 1.7))) * step(d.z, dense); if (on_ > there) { there = on_; h = d; }
    }
    // (Far away they are only the ragged outline of all of them together.)
    float ragged = smoothstep(0.40, 0.46, vOn.z * 0.62 + (clump - 0.5) * 0.75 + (h.y - 0.5) * 0.30 * (1.0 - smoothstep(0.8, 2.5, w)));
    if (mix(there, ragged, smoothstep(0.30, 0.75, w)) < 0.5) discard;
    float tone = clamp(0.55 * h.y + 0.75 * clump - 0.12, 0.0, 1.0); int kind = vStuff.y;
    colour = kind == 0 ? mix(vec3(0.080, 0.090, 0.058), vec3(0.265, 0.272, 0.190), tone) : kind == 2 ? mix(vec3(0.150, 0.110, 0.050), vec3(0.420, 0.325, 0.155), tone) : mix(vec3(0.046, 0.070, 0.022), vec3(0.205, 0.245, 0.080), tone);
    if (kind == 3) colour = mix(colour, mix(vec3(0.330, 0.045, 0.120), vec3(0.640, 0.150, 0.270), h.y), step(0.42, fract(h.x * 7.0 + h.z)) * smoothstep(0.38, 0.62, clump + 0.15 * vOn.z) * (1.0 - 0.45 * smoothstep(0.5, 1.5, w)));
    N = normalize(G + (h - 0.5) * 1.2 * (1.0 - smoothstep(0.3, 1.0, w))); open *= 0.62 + 0.38 * tone; back_ = 0.55; dusty = 0.0;
  } }
  // The salt climbs from the water up everything that stands in it.
  // (Boards down there are boats and stages: somebody knocks it off those, or used to.)
  float over = vOwn.y - uSalt.x, climbs = uSalt.y * (stuff == ${K.BOARD} ? 0.16 : 1.0);
  if (uSalt.z > 0.5) { if (stuff != ${K.CRUST} && over < climbs * 1.7) {
    float grown = 1.0 - smoothstep(0.35, 0.75, over / climbs * 0.62 + (texture(uSkins, vec3(q / 2.3 + vDice, ${GRAIN}.0)).a - 0.5) * 1.5);
    colour = mix(colour, SALTY * 0.94, grown * 0.9); shine *= 1.0 - grown;
  } }

  float sunny = risen;
  if (sunny > 0.0) {
    vec2 c = sunPast(vPos, G * (back_ > 0.0 ? 2.0 : 1.0), uLevel > 2 ? 1.0 : 0.0);
    sunny *= c.x * c.y * smoothstep(-9.0, 9.0, vPos.y - uDune);
    if (uLevel > 0) sunny *= shaded(vPos);
  }
  // (The salt throws back more light than sand does, and whiter; and what shines into a heap of it comes out again elsewhere.)
  // (And lava hardly any.)
  vec3 white = -uAsh * uBounce * (0.22 - 0.19 * N.y) * (0.35 + 0.65 * open) + uSalt.z * (uBounce * vec3(0.34, 0.58, 0.99) * (0.25 - 0.21 * N.y) * (0.35 + 0.65 * open) + (stuff == ${K.CRUST} ? uSunLight * (0.04 * sunny + 0.085 * risen) : vec3(0.0)));
  // (Between red walls there is less sky, and the light that they throw back is red: as on the walls themselves, see canyon.glsl.ts.)
  float sky = 1.22; if (uGorge > 0.5) { white += vec3(0.585, 0.355, 0.235) * (uSunLight * (0.10 + 0.30 * max(uLamp.y, 0.0)) * risen + max(uSky0, 0.0) * 0.55) * (0.22 + 0.50 * open); sky = 0.80; }
  vec3 lit = white + uSunLight * sunny * (rough(N, V) + back_ * max(-dot(N, uLamp), 0.0) * 0.7) + around(N, open) * sky; // (thrown back and forth between so many walls)
  float fire_ = 0.0; if (uHearth.w > 0.0) { vec3 way = uHearth.xyz - vOwn; float d = length(way); fire_ = uHearth.w * max(dot(back(N), way) / d * 0.85 + 0.15, 0.0) * (0.92 + 0.08 * sin(uTime * 6.0)) / (0.35 + d * d * 0.045) * smoothstep(34.0, 12.0, d); }
  colour *= lit + vec3(1.0, 0.44, 0.14) * fire_ + (1.0 + 0.9 * uAsh) * uLit.rgb * uLit.w * vBake.y * (1.0 + 2.6 * calls(vOwn)) * (0.94 + 0.06 * sin(uTime * 6.0 + vOwn.x * 0.8) * (1.0 - uCold)) * 2.0;
  if (shine > 0.0) colour += uSunLight * sunny * shine * pow(max(dot(N, normalize(uLamp + V)), 0.0), 24.0);
  return colour;
}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist;
  // (On a line of its own: Microsoft's compiler gives up, "invalid access of unbound variable", where a function that returns in many places stands inside the
  // call of another one. It only says so with the first picture, and then the browser has no graphics any more.)
  vec3 seen = made(V, dist);
  oColour = vec4(through(seen, vPos, V, dist), 1.0);
}
`;

export function solidMaterial(shared: Record<string, IUniform>, own: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, ...own }, side: 2 });
}

/** The same things as the light sees them: only how near to it each one is. */
export function casterMaterial(own: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, uniforms: own, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: PLACE_GLSL + MOVE + /* glsl */`
uniform vec4 uCastX, uCastY, uCastZ;
out float vNear;
void main() {
  vec3 p, n; shape(p, n, back(uEye - uAt.xyz));
  vec4 q = vec4(uAt.xyz + turned(p), 1.0);
  vNear = dot(q, uCastZ);
  // (What is only shade throws none, nor does what goes round or up and down: the picture of the shadows is a second old.)
  int stuff = int(aHow.x * 255.0 + 0.5); bool none = stuff == ${K.DEEP} || stuff == ${K.LIFT} || (stuff == ${K.TURN} && aHow.w > 0.0) || stuff == ${K.WHEEL} || stuff == ${K.BEAT};
  gl_Position = vec4(dot(q, uCastX), dot(q, uCastY), none ? 9.0 : 0.0, 1.0);
}
`,
    fragmentShader: /* glsl */`
in float vNear;
out vec4 oOut;
void main() { oOut = vec4(vNear, -1e4, 0.0, 1.0); }
`,
  });
}
