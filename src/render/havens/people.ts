// Whoever lives in a haven. Its people: small robed figures who stand about, walk a few steps, carry
// water, look up at whoever comes flying, wave, and run to meet them. Its animals (beasts.ts) and its birds
// (birds.ts). One form for each kind, moved by the graphics card, all in one shader.
import { TURN_GLSL } from "../sure.glsl";
import { AddEquation, type BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, MaxEquation, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, TIMBER } from "../rocks/skins";
import { beastBody, BEAST_GLSL, CLOTHS, GROUND, HERD, HORN, LEG, NECK, PACKS } from "./beasts";
import { BIRD_GLSL, birdBody, FLOCK, TRUNK, WINGS } from "./birds";
import { Body } from "./body";
import { BEARS_BUNDLE, BEARS_LAMP, BEARS_WATER, HOPS, KEEPS, RUNS, STANDS, STARES, SITS, TAU, WALKS, type Kit, type Person } from "./kit";
import { CAST_GLSL, PLACE_GLSL } from "./solid";

/** Most people in one haven. */
export const CROWD = 30;
const ROBE = 0, HEAD = 1, LEFT = 2, RIGHT = 3, TAIL = 4, SHADE = 5, WATER = 6, BUNDLE = 7, LIGHT = 8, STAFF = 9, LANCE = 10;
/** Where the hand of the hanging right arm is, and its shoulder: what it carries is moved with it. */
const HAND = [-0.23, 0.70, 0.07] as const;

function figure(): BufferGeometry {
  const body = new Body(), net = body.net.bind(body), rings = body.rings.bind(body);
  // Everybody looks along +z. A long robe that falls in folds, a belt, a cloth wound round head and shoulders.
  net(7, 5, ROBE, (u, v) => {
    const [y, w, d, z] = [[0.02, 0.25, 0.245, 0], [0.50, 0.21, 0.195, 0.01], [0.98, 0.17, 0.14, 0.01], [1.30, 0.205, 0.145, 0], [1.41, 0.185, 0.125, -0.01], [1.50, 0.075, 0.075, 0]][Math.round(v * 5)], a = -u * TAU, fold = 1 + 0.10 * Math.cos(a * 5 + 1) * Math.max(0, 1 - y / 0.95);
    return [Math.cos(a) * w * fold, y, Math.sin(a) * d * fold + z];
  });
  rings(HEAD, 6, [[1.33, 0.24, 0.185, -0.01], [1.49, 0.115, 0.118, -0.008], [1.62, 0.118, 0.134, 0.0], [1.74, 0.095, 0.112, -0.02], [1.80, 0.0, 0.0, -0.03]]);
  for (const [what, e] of [[LEFT, 1], [RIGHT, -1]]) net(4, 3, what, (u, v) => { const a = -u * TAU, i = [0, 2, 3, 4][Math.round(v * 3)], r = [0.075, 0.068, 0.072, 0.092, 0.028][i], y = 1.375 - [0, 0.24, 0.46, 0.60, 0.70][i]; return [e * (0.185 + [0, 0.035, 0.045, 0.045, 0.045][i]) + Math.cos(a) * r, y, Math.sin(a) * r + [0, -0.01, 0.03, 0.06, 0.075][i]]; });
  // A cloak over the back, open in front, longer on one side.
  net(4, 3, TAIL, (u, v) => { const a = Math.PI * (1.0 + 0.10 + u * 0.80) + 0.0, y = 1.40 - v * (0.72 + 0.26 * u), w = 0.205 + 0.055 * v + 0.02 * Math.cos(u * 9) * v; return [-Math.cos(a) * w * 1.08, y, Math.sin(a) * w * 0.92 - 0.01]; }, false);
  body.shade(SHADE);
  return body.geometry();
}
/** What some of them carry: all of it in one piece, of which the shader shows the part somebody has. */
function gear(): BufferGeometry {
  const body = new Body();
  // Two jars on a bent pole across the shoulders.
  body.tube(WATER, 3, [[-0.82, 1.43, 0.0, 0.018], [0, 1.52, 0.02, 0.026], [0.82, 1.43, 0.0, 0.018]], 0);
  for (const e of [-1, 1]) { body.rings(WATER, 6, [[0.62, 0.08, 0.08, 0, e * 0.79], [0.80, 0.18, 0.18, 0, e * 0.79], [0.98, 0.10, 0.10, 0, e * 0.79], [1.07, 0.095, 0.095, 0, e * 0.79]], 1); body.leaf(WATER, [e * 0.79 - 0.09, 1.04, 0], [e * 0.79 + 0.09, 1.04, 0], [e * 0.80 + 0.004, 1.43, 0], [e * 0.80 - 0.004, 1.43, 0], 1, 1, 0); }
  // A bundle on the head.
  body.rings(BUNDLE, 6, [[1.79, 0.14, 0.12, -0.02], [1.92, 0.31, 0.25, -0.02], [2.08, 0.20, 0.17, -0.02], [2.12, 0.02, 0.02, -0.02]]);
  // A lamp that hangs from the hand, a long staff, a lance with a white light at its tip: from the hand.
  body.rings(LIGHT, 5, [[-0.40, 0.02, 0.02, 0], [-0.32, 0.090, 0.090, 0], [-0.19, 0.085, 0.085, 0], [-0.10, 0.012, 0.012, 0]], 1);
  body.leaf(LIGHT, [-0.012, -0.12, 0], [0.012, -0.12, 0], [0.012, 0.02, 0], [-0.012, 0.02, 0], 1, 1, 0);
  body.tube(STAFF, 3, [[0, -1.02, 0.10, 0.020], [0, 0.80, -0.06, 0.020]], 0);
  body.tube(LANCE, 3, [[0, -1.05, 0.06, 0.030], [0, 2.55, -0.03, 0.024]], 0);
  body.rings(LANCE, 4, [[2.50, 0.02, 0.02, -0.03], [2.60, 0.085, 0.085, -0.03], [3.05, 0.004, 0.004, -0.03]], 1);
  return body.geometry();
}

const MOVE = PLACE_GLSL + /* glsl */`${TURN_GLSL}
uniform vec4 uGuest;  // where the aircraft is, in the haven's own space, and how much it is noticed
uniform vec3 uGreet;  // seconds since it came close, since it landed, and since it landed first (less than 0: it has not)
in vec3 aAt, aNormal; in vec2 aPart;
// Place and turn; size, dice, dye, what they do; where they walk to, lamplight, what they carry; how high
// that place lies, and for a bridge on the way where its supports stand (shares of the way) and how long it is.
in vec4 aWho, aHow, aWay, aRun;
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
/** The height of the sand along the way of a caravan, known at its beginning, at two places between, and at its end. */
float over(float k, float y0) {
  float a = k * 3.0, b = a - 1.0, d = a - 2.0, e = a - 3.0;
  return -y0 * b * d * e / 6.0 + aRun.x * a * d * e / 2.0 - aRun.y * a * b * e / 2.0 + aRun.z * a * b * d / 6.0;
}
/** How far a bridge hangs down a share of the way along it. */
float sag(float k) {
  if (aRun.w <= 0.0) return 0.0;
  float a = k < aRun.y ? 0.0 : k < aRun.z ? aRun.y : aRun.z, b = k < aRun.y ? aRun.y : k < aRun.z ? aRun.z : 1.0, l = (b - a) * aRun.w, q = l > 0.0 ? clamp((k - a) / max(b - a, 1e-3), 0.0, 1.0) : 0.0;
  return (0.018 * l + l * l * 0.00055) * 4.0 * q * (1.0 - q);
}
/** How far forward the hand with a lamp, a staff or a lance is held. A keeper lifts the lamp when somebody has come. */
float held(float notice) { return aWay.w == ${BEARS_LAMP}.0 ? 0.75 + (aHow.w == ${KEEPS}.0 ? 1.15 : 0.35) * notice * smoothstep(0.5, 2.5, uGreet.y) : 0.85; }
void figure(out vec3 p, out vec3 n, out vec3 at, float still) {
  float dice = aHow.y, does = aHow.w, bears = aWay.w, t = uTime + dice * 50.0, turn = aWho.w, walk = 0.0, pace = 5.6, there = 0.0;
  p = aAt; n = aNormal;
  at = aWho.xyz;
  if (does == ${WALKS}.0 && still < 0.5) {
    // To and fro, with a rest at both ends.
    bool herds = aRun.w < 0.0; vec2 way = aWay.xy - at.xz; float far = max(length(way), 0.01), go = far / 0.95, rest = herds ? 16.0 : 3.0 + 5.0 * dice, all = 2.0 * (go + rest), c = mod(herds ? uTime - aRun.w * 90.0 : t, all);
    float k = c < go ? c / go : c < go + rest ? 1.0 : c < 2.0 * go + rest ? 1.0 - (c - go - rest) / go : 0.0, back_ = step(go + rest, c);
    walk = step(0.001, k) * step(k, 0.999) ;
    at.xz += way * k; at.y = herds ? over(k, at.y) : mix(at.y, aRun.x, k) - sag(k); float ahead = turnOf(way.yx);
    // They turn round while they rest.
    turn = ahead + 3.14159 * (c < go + rest ? smoothstep(go + rest - 1.2, go + rest, c) : 1.0 + smoothstep(all - 1.2, all, c));
  } else if (does == ${RUNS}.0 && still < 0.5) {
    // Somebody has landed: over the bridge to meet them, and there they stay.
    vec2 way = aWay.xy - at.xz; float far = max(length(way), 0.01), go = max(uGreet.z - 0.6 - 2.5 * dice, 0.0) * (3.1 + 0.9 * dice), k = clamp(go / far, 0.0, 1.0);
    walk = step(0.0005, k) * step(k, 0.9995) * 1.35; pace = 9.5; there = step(0.9995, k);
    at.xz += way * k; at.y = mix(at.y, aRun.x, k) - sag(k); turn = k > 0.0 ? turnOf(way.yx) : turn;
  }
  vec3 to = uGuest.xyz - at; float side = turnOf(to.zx) - turn; side -= 6.28318 * floor(side / 6.28318 + 0.5);
  float notice = uGuest.w * (does == ${STARES}.0 ? smoothstep(1.0 + dice * 2.0, 6.0 + dice * 3.0, uGreet.y) : smoothstep(dice * 1.5, dice * 1.5 + 1.0, uGreet.x)) * (1.0 - min(walk, 1.0));
  float up = turnOf(vec2(length(to.xz), to.y));
  // Breathing, a shift of weight from one foot to the other.
  float idle = does == ${STARES}.0 ? 0.0 : sin(t * 0.7) * 0.5 + 0.5 * sin(t * 0.31 + 2.0);
  float body = side * notice * (does == ${SITS}.0 ? 0.25 : 0.72), sit = does == ${SITS}.0 ? 1.0 : 0.0;
  if (aPart.x < ${ROBE}.5 && sit > 0.5) { p.y *= p.y < 1.0 ? 0.52 : 1.0; if (aAt.y >= 1.0) p.y -= 0.48; p.xz *= 1.0 + 0.45 * (1.0 - smoothstep(0.2, 1.0, aAt.y)); p.z += 0.12 * (1.0 - smoothstep(0.1, 0.9, aAt.y)); }
  else p.y -= sit * 0.48;
  if (sit > 0.5 && aPart.x > ${TAIL - 0.5} && aPart.x < ${TAIL}.5) { p.y = max(p.y, 0.03); p.xz *= 1.0 + 0.3 * aPart.y; }
  if (aPart.x > ${LEFT - 0.5} && aPart.x < ${RIGHT}.5) {
    float e = aPart.x < ${LEFT}.5 ? 1.0 : -1.0, lift = 0.10 + 0.05 * idle, swing = walk * 0.45 * sin(t * pace) * e;
    // Some wave with one arm, a few with both; when somebody has just landed all of them do.
    float eager = smoothstep(0.25, 0.9, sin(t * 0.33 + dice * 30.0) + 1.4 * (1.0 - smoothstep(3.0, 14.0, uGreet.y < 0.0 ? 9.0 : uGreet.y)) * step(0.0, uGreet.y) + 0.35);
    if (does == ${HOPS}.0 || there > 0.5) eager = 1.0;
    float wave = does == ${STARES}.0 || does == ${KEEPS}.0 ? 0.0 : notice * eager * (e < 0.0 ? max(step(0.35, dice), max(step(1.5, does) * step(does, 2.5), step(${RUNS - 0.5}, does) * step(does, ${HOPS}.5))) : max(step(0.84, dice), step(${HOPS - 0.5}, does) * step(does, ${HOPS}.5)));
    // Hands that hold something do not wave.
    if (bears == ${BEARS_WATER}.0 || (e < 0.0 && bears > 0.5)) wave = 0.0;
    vec3 joint = vec3(e * 0.215, 1.38 - sit * 0.48, 0.0), q = p - joint;
    float a = mix(lift, 2.55 + 0.42 * sin(t * 7.5 + dice * 9.0), wave), f = swing + 0.12;
    if (bears == ${BEARS_WATER}.0) { a = 1.75; f = 0.30; } else if (e < 0.0 && bears == ${BEARS_BUNDLE}.0) { a = 2.75; f = 0.25; } else if (e < 0.0 && bears > 2.5) { a = 0.10; f = held(notice) + 0.3 * swing; }
    q.xy = e > 0.0 ? spin(q.xy, -a) : spin(q.xy, a); n.xy = e > 0.0 ? spin(n.xy, -a) : spin(n.xy, a);
    q.yz = spin(q.yz, f); n.yz = spin(n.yz, f);
    p = q + joint;
  }
  if (aPart.x > ${HEAD - 0.5} && aPart.x < ${HEAD}.5) {
    vec3 joint = vec3(0.0, 1.50 - sit * 0.48, 0.0), q = p - joint; float nod = -clamp(up, -0.3, 0.7) * notice + 0.10 * idle * (1.0 - notice), yaw = (side - body) * notice + 0.35 * sin(t * 0.23) * (1.0 - notice) * (does == ${STARES}.0 ? 0.0 : 1.0);
    q.yz = spin(q.yz, nod); n.yz = spin(n.yz, nod); q.xz = spin(q.xz, -yaw); n.xz = spin(n.xz, -yaw);
    p = q + joint;
  }
  if (aPart.x > ${WATER - 0.5}) {
    if (aPart.x != bears + ${WATER - 1}.0) { p = vec3(0.0, 1.0, 0.0); }
    else if (aPart.x > ${LIGHT - 0.5}) {
      // From the hand, wherever that is now; and upright.
      vec3 joint = vec3(-0.215, 1.38 - sit * 0.48, 0.0), q = vec3(${HAND.map((v) => v.toFixed(3)).join(", ")}) - vec3(-0.215, 1.38, 0.0);
      q.xy = spin(q.xy, 0.10); q.yz = spin(q.yz, held(notice) - 0.135 * walk * sin(t * pace));
      p = aAt + joint + q; if (bears == ${BEARS_LAMP}.0) p.xz += 0.05 * vec2(sin(t * 2.3), cos(t * 1.9)) * (0.4 + walk);
    } else if (bears == ${BEARS_WATER}.0) p.y += walk * 0.03 * sin(t * pace * 2.0) * abs(aAt.x);
  }
  // The wind in robe and cape; the hem swings with every step.
  vec2 wind = spin(uTurn.zw, turn + body);
  float loose = aPart.x < ${ROBE}.5 ? 0.05 * (1.0 - smoothstep(0.0, 0.9, aAt.y)) : aPart.x > ${TAIL - 0.5} && aPart.x < ${TAIL}.5 ? 0.13 * aPart.y * aPart.y : 0.0;
  p.xz += wind * loose * (1.0 + 0.8 * sin(t * 3.1 + aAt.y * 5.0 + aAt.x * 3.0));
  if (aPart.x < ${ROBE}.5) { p.z += walk * 0.10 * sin(t * pace + (aAt.x > 0.0 ? 3.14 : 0.0)) * (1.0 - smoothstep(0.1, 0.7, aAt.y)); n.xz += 0.35 * vec2(cos(turnOf(aAt.xz) * 5.0 + dice * 9.0)) * (1.0 - smoothstep(0.5, 1.2, aAt.y)) * vec2(-aNormal.z, aNormal.x); }
  p.x += 0.03 * idle * smoothstep(0.3, 1.4, aAt.y); p.y += walk * 0.025 * abs(sin(t * pace));
  if (does == ${HOPS}.0) p.y += notice * 0.20 * abs(sin(t * 5.2)) * smoothstep(-0.2, 0.4, sin(t * 0.8));
  if (does == ${RUNS}.0) p.z += walk * 0.16 * p.y * p.y * 0.4;
  p *= aHow.x;
  p.xz = spin(p.xz, turn + body); n.xz = spin(n.xz, turn + body);
  p += at;
}
`;
/** Everything that moves, whichever kind it is. */
const ALL = MOVE + BEAST_GLSL + BIRD_GLSL + /* glsl */`
uniform float uCrowd; // how large they are: from afar they grow out of nothing
void living(out vec3 p, out vec3 n, out vec3 at, float still) { if (aPart.x < 19.5) figure(p, n, at, still); else if (aPart.x < 39.5) beast(p, n, at, still); else bird(p, n, at); p = at + (p - at) * uCrowd; }
bool goes() { return aHow.w == ${WALKS}.0 || aHow.w == ${RUNS}.0; }
bool shadow() { return (aPart.x > ${SHADE - 0.5} && aPart.x < ${SHADE}.5) || (aPart.x > ${GROUND - 0.5} && aPart.x < ${GROUND}.5); }
`;
const VERTEX = ALL + /* glsl */`
uniform vec3 uEye, uLamp;
out vec3 vPos, vNormal, vOwn; flat out vec4 vWho; out vec3 vPart; flat out float vBears;
void main() {
  vec3 p, n, at;
  if (shadow()) {
    // The shadow of those who walk: a soft streak away from the light. The others are in the great shadow.
    vec3 lamp = back(uLamp); vec2 way = -normalize(lamp.xz + 1e-5); bool great = aPart.x > 19.5; float tall = great ? 2.3 : 1.7, far = goes() ? min(tall * length(lamp.xz) / max(lamp.y, 0.05), tall * 3.0) : 0.0;
    living(p, n, at, 0.0);
    p = at + vec3(0.0, 0.05, 0.0); p.xz += uCrowd * (way * aAt.z * far + vec2(-way.y, way.x) * aAt.x * (great ? 0.75 : 0.26)) * step(0.01, far); n = vec3(0.0, 1.0, 0.0);
    if (far <= 0.0) p = vec3(0.0, -1e4, 0.0);
  } else living(p, n, at, 0.0);
  vOwn = aAt; vPart = vec3(aPart.x, aAt.z, aPart.y); vBears = aWay.w; vWho = vec4(aHow.yz, aWay.z, aAt.x);
  vNormal = turned(n); vPos = uAt.xyz + turned(p);
  gl_Position = projectionMatrix * viewMatrix * vec4(nearer(vPos, uEye, 0.02), 1.0);
}
`;
const FRAGMENT = LIT_GLSL + PLACE_GLSL + CAST_GLSL + /* glsl */`${TURN_GLSL}
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform vec4 uLit; uniform float uCold, uNight, uAsh;
in vec3 vPos, vNormal, vOwn; flat in vec4 vWho; in vec3 vPart; flat in float vBears;
out vec4 oColour;
const vec3 ROBES[8] = vec3[8](vec3(0.40, 0.335, 0.255), vec3(0.085, 0.105, 0.155), vec3(0.34, 0.22, 0.10), vec3(0.23, 0.085, 0.06), vec3(0.055, 0.055, 0.065), vec3(0.38, 0.24, 0.185), vec3(0.24, 0.245, 0.19), vec3(0.16, 0.11, 0.08));
// The coat of the animals, their loads, and the birds.
vec3 creature(vec3 N, vec3 V, float dist, float sunny) {
  vec3 colour; float open = 0.9, dice = vWho.x;
  if (vPart.x < 39.5) {
    // Long hair that hangs in strands, pale where the sun has been at it, dark and matted below.
    vec4 g = texture(uSkins, vec3(vOwn.y * 0.30 + dice, turnOf(vec2(abs(vOwn.x), vOwn.z * 0.45)) * 0.62 + dice * 3.0, ${TIMBER}.0)), h = texture(uSkins, vec3(vOwn.zy * vec2(1.1, 0.55) + vOwn.x * 0.4 + dice, ${GRAIN}.0));
    g = mix(g, h, 0.55);
    vec3 pale = mix(vec3(0.40, 0.315, 0.225), vec3(0.30, 0.225, 0.160), dice), dark = vec3(0.105, 0.075, 0.055);
    colour = mix(dark, pale, clamp(0.25 + 0.9 * (g.a - 0.25) + 0.35 * smoothstep(0.9, 2.1, vOwn.y), 0.0, 1.0)) * (0.6 + 0.6 * clamp(g.b * 1.3, 0.0, 1.0));
    N = normalize(N + vec3(N.z, 0.0, -N.x) * (g.y - 0.5) * 1.3); open = 0.35 + 0.65 * smoothstep(0.7, 1.9, vOwn.y);
    if (vPart.x > ${LEG - 0.5} && vPart.x < ${LEG + 3.5}) { colour = mix(dark, pale * 0.75, (1.0 - smoothstep(0.1, 0.55, vPart.z))) * (0.7 + 0.5 * g.a); if (vPart.z > 0.75) colour = vec3(0.07, 0.055, 0.045); open = 0.35 + 0.45 * vPart.z; }
    else if (vPart.x > ${NECK - 0.5} && vPart.x < ${NECK}.5) { colour = mix(colour, dark * 0.9, smoothstep(0.86, 1.0, vPart.z)); }
    else if (vPart.x > ${HORN - 0.5} && vPart.x < ${HORN}.5) colour = vOwn.y > 2.25 ? vec3(0.13, 0.11, 0.095) : pale * 0.8;
    else if (vPart.x > ${CLOTHS - 0.5} && vPart.x < ${CLOTHS}.5) {
      float x = vPart.z * 9.0; vec3 dye = ROBES[1 + int(fract(dice * 3.7) * 2.99)] * 1.15; if (uCold > 0.5) dye = vec3(0.16, 0.17, 0.185);
      colour = mix(dye, ROBES[0], 0.75 * step(abs(fract(x) - 0.5), 0.12)) * (0.75 + 0.5 * g.a); open = 0.95;
    } else if (vPart.x > ${PACKS - 0.5} && vPart.x < ${PACKS}.5) { colour = mix(ROBES[0], ROBES[5 + int(fract(dice * 6.1) * 2.99)], 0.45) * (0.65 + 0.6 * g.a); colour *= 1.0 - 0.7 * step(abs(abs(vOwn.z + 0.08) - 0.28), 0.03); open = 0.75; }
  } else {
    float tip = smoothstep(0.42, 0.62, abs(vOwn.x));
    colour = mix(vec3(0.52, 0.46, 0.38), vec3(0.075, 0.066, 0.060), max(tip, 0.75 * (1.0 - smoothstep(-0.36, -0.30, vOwn.z)) * step(vPart.x, ${TRUNK}.5)));
    // Light shines through spread wings.
    if (vPart.x > ${WINGS - 0.5}) { if (dot(N, V) < 0.0) N = -N; return colour * (uSunLight * sunny * (rough(N, V) + 0.35 * max(-dot(N, uLamp), 0.0)) + around(N, 1.0)); }
  }
  colour *= uSunLight * sunny * rough(N, V) + around(N, open) + uLit.rgb * uLit.w * vWho.z * mix(0.45, 1.1, uNight);
  return colour;
}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, N = normalize(vNormal);
  float sunny = reaches(vPos); vec2 c = vec2(1.0);
  if (sunny > 0.0) { c = sunPast(vPos + uLamp * 0.35, N * 0.0, 0.0); sunny *= c.x * c.y * smoothstep(-9.0, 9.0, vPos.y - uDune); }
  if ((vPart.x > ${SHADE - 0.5} && vPart.x < ${SHADE}.5) || (vPart.x > ${GROUND - 0.5} && vPart.x < ${GROUND}.5)) {
    vec3 sun = uSunLight * uLamp.y * sunny, sky = around(vec3(0.0, 1.0, 0.0), 0.7); float share = dot(sun, vec3(1.0)) / max(dot(sun + sky, vec3(1.0)), 1e-6);
    float a = share * (1.0 - smoothstep(0.5, 1.0, vPart.y)) * 0.85; if (a < 0.02) discard;
    oColour = vec4(0.0, 0.0, 0.0, a); return;
  }
  if (!gl_FrontFacing) N = -N;
  if (vPart.x > 19.5) { oColour = vec4(through(creature(N, V, dist, sunny), vPos, V, dist), 1.0); return; }
  if (vPart.x > ${WATER - 0.5}) {
    // What they carry: wood, clay, cloth; and light.
    vec3 stuff = vPart.x < ${WATER}.5 ? mix(vec3(0.12, 0.085, 0.06), mix(vec3(0.36, 0.20, 0.12), vec3(0.42, 0.31, 0.21), vWho.x), step(0.5, vPart.z)) : vPart.x < ${BUNDLE}.5 ? ROBES[int(fract(vWho.x * 9.1) * 7.99)] * 1.1 : vec3(0.11, 0.08, 0.06);
    stuff *= uSunLight * sunny * rough(N, V) + around(N, 0.8) + uLit.rgb * uLit.w * vWho.z * 1.6;
    if (vPart.x > ${LIGHT - 0.5} && vPart.z > 0.5) stuff = (uCold > 0.5 ? vec3(0.80, 0.93, 1.0) : uLit.rgb) * (0.35 + 1.1 * pow(abs(dot(N, V)), 1.4)) * (0.5 + 2.2 * uLit.w);
    oColour = vec4(through(stuff, vPos, V, dist), 1.0); return;
  }
  int dye = int(vWho.y + 0.5); vec3 colour = ROBES[dye];
  vec4 g = texture(uSkins, vec3(vOwn.xy * vec2(1.3, 0.4) + vWho.x, ${TIMBER}.0));
  bool head = vPart.x > ${HEAD - 0.5} && vPart.x < ${HEAD}.5;
  if (head) colour = ROBES[int(vWho.x * 7.99)]; else if (vPart.x > ${TAIL - 0.5}) colour = mix(ROBES[int(fract(vWho.x * 5.3) * 7.99)], colour, 0.35);
  // In a cold haven everybody wears the same: ash and slate.
  if (uCold > 0.5) colour = head ? vec3(0.045, 0.047, 0.053) : vPart.x > ${TAIL - 0.5} ? vec3(0.055, 0.058, 0.066) : vec3(0.120, 0.124, 0.132);
  // A face in the shadow of its cloth, hands, a belt, a hem that has seen much sand.
  if (head && vOwn.z > 0.075 && abs(vOwn.x) < 0.062 && vOwn.y > 1.565 && vOwn.y < 1.675) colour = vec3(0.10, 0.062, 0.043);
  if (vPart.x > ${LEFT - 0.5} && vPart.x < ${RIGHT}.5 && vOwn.y < 0.74) colour = vec3(0.17, 0.105, 0.07);
  if (vPart.x < ${ROBE}.5) { colour = mix(colour, uCold > 0.5 ? vec3(0.03) : ROBES[(dye + 4) % 8], step(abs(vOwn.y - 1.03), 0.035)); colour = mix(colour, SAND * 0.8, 0.45 * (1.0 - smoothstep(0.05, 0.6, vOwn.y))); }
  // Where iron is forged they wear leather aprons, burned black in places, and everything is full of soot.
  if (uAsh > 0.5) {
    colour *= 0.62;
    if (vPart.x < ${ROBE}.5 && vOwn.z > 0.035 && abs(vOwn.x) < 0.165 - 0.05 * smoothstep(1.0, 1.35, vOwn.y) && vOwn.y > 0.30 && vOwn.y < 1.36) colour = mix(vec3(0.175, 0.098, 0.052), vec3(0.060, 0.038, 0.026), clamp(1.5 * (g.a - 0.35) + 0.4 * vWho.x, 0.0, 1.0));
  }
  colour *= 0.80 + 0.40 * g.a;
  float open = (0.40 + 0.60 * smoothstep(0.0, 1.5, vOwn.y)) * 0.85;
  // Whoever carries a lamp stands in its light.
  if (vBears == ${BEARS_LAMP}.0) colour *= 1.0 + 0.6 * uLit.w * smoothstep(-0.1, 0.2, vPart.y);
  // Folds, and shade where the cloak hangs over the robe.
  N = normalize(N + vec3(N.z, 0.0, -N.x) * 0.45 * sin(turnOf(vOwn.xz) * 9.0 + vOwn.y * 2.0 + vWho.x * 30.0) * (head ? 0.4 : 1.0));
  if (vPart.x > ${TAIL - 0.5} && !gl_FrontFacing) open *= 0.4;
  colour *= uSunLight * sunny * (rough(N, V) + 0.10) + around(N, open) + uLit.rgb * uLit.w * (vWho.z * mix(0.7, 1.6, uNight) * (1.0 - 0.6 * uAsh) + (vBears == ${BEARS_LAMP}.0 ? 0.55 * smoothstep(-0.12, 0.2, vPart.y) * smoothstep(0.2, 1.1, vOwn.y) : 0.0));
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

export interface People {
  /** Everybody, the animals, and the birds. */
  readonly meshes: readonly Mesh<InstancedBufferGeometry, ShaderMaterial>[];
  /** Those who throw a shadow. */
  readonly bodies: readonly Mesh[];
  /** The same for the light. */
  caster: ShaderMaterial;
  /** Takes up whoever lives in a haven; on the lower levels fewer, on the lowest only those who matter most. */
  invite(k: Kit, level: number): void;
  show(on: boolean): void;
  readonly triangles: number; readonly calls: number;
  dispose(): void;
}

export function createPeople(shared: Record<string, IUniform>, own: Record<string, IUniform>): People {
  // (Not in the list of see-through things: they have to be there before the lids over the caves.)
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, ...own }, side: 2, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const caster = new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...shared, ...own }, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: ALL + /* glsl */`
uniform vec4 uCastX, uCastY, uCastZ; out float vNear;
void main() { vec3 p, n, at; living(p, n, at, 1.0); if (shadow() || goes()) p = vec3(0.0, -1e4, 0.0); vec4 q = vec4(uAt.xyz + turned(p), 1.0); vNear = dot(q, uCastZ) - 0.12; gl_Position = vec4(dot(q, uCastX), dot(q, uCastY), 0.0, 1.0); }
`,
    fragmentShader: "in float vNear; out vec4 oOut; void main() { oOut = vec4(vNear, -1e4, 0.0, 1.0); }",
  });
  const kind = (base: BufferGeometry, most: number) => {
    const geometry = new InstancedBufferGeometry(), list = ["aWho", "aHow", "aWay", "aRun"].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(DynamicDrawUsage); geometry.setAttribute(name, a); return a; });
    geometry.index = base.index; for (const n of ["aAt", "aNormal", "aPart"]) geometry.setAttribute(n, base.getAttribute(n));
    geometry.instanceCount = 0;
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false;
    return { base, geometry, mesh, most, put(i: number, ...rows: readonly (readonly [number, number, number, number])[]): void { rows.forEach((r, n) => list[n].setXYZW(i, ...r)); }, send(n: number): void { geometry.instanceCount = n; for (const a of list) a.needsUpdate = true; } };
  };
  const folk = kind(figure(), CROWD), herd = kind(beastBody(), HERD), flock = kind(birdBody(), FLOCK), things = kind(gear(), CROWD), all = [folk, herd, flock, things];
  const self: People = {
    meshes: all.map((q) => q.mesh), bodies: [folk.mesh, herd.mesh], caster,
    get triangles() { return all.reduce((n, q) => n + (q.mesh.visible ? q.geometry.instanceCount * q.base.index!.count / 3 : 0), 0); },
    get calls() { return all.reduce((n, q) => n + (q.mesh.visible ? 1 : 0), 0); },
    show(on) { for (const q of all) q.mesh.visible = on && q.geometry.instanceCount > 0; },
    invite(k, level) {
      const few = level < 1;
      // The lamps near by shine on them.
      const lit = (x: number, y: number, z: number): number => { let sum = 0; for (const l of k.lamps) { const d2 = (l.x - x) ** 2 + (l.y - y - 1) ** 2 + (l.z - z) ** 2; if (d2 < l.reach * l.reach * 4) sum += l.power * (1 - Math.sqrt(d2) / (l.reach * 2)) ** 2 / (0.6 + d2 / (l.reach * l.reach) * 9); } return Math.min(1.6, sum * 0.6); };
      const put = (to: typeof folk, i: number, p: Person): void => to.put(i, [p.x, p.y, p.z, p.turn], [p.size, p.dice, p.dye, p.does], [p.toX, p.toZ, lit(p.x, p.y, p.z), few ? 0 : p.bears], p.run);
      const rank = (p: Person): number => p.does === STANDS || p.does === SITS ? 2 : p.does === WALKS && p.run[3] === 0 ? 1 : 0;
      const people = (few ? [...k.people].sort((a, b) => rank(a) - rank(b)) : k.people).slice(0, few ? 16 : CROWD), beasts = k.beasts.slice(0, level < 2 ? 4 : HERD), birds = k.perches.slice(0, few ? 14 : FLOCK);
      people.forEach((p, i) => put(folk, i, p)); folk.send(people.length);
      const carriers = few ? [] : people.filter((p) => p.bears > 0); carriers.forEach((p, i) => put(things, i, p)); things.send(carriers.length);
      beasts.forEach((p, i) => put(herd, i, p)); herd.send(beasts.length);
      // They circle over the way between the houses and the table.
      const c = k.circle;
      birds.forEach((b, i) => flock.put(i, [b.x, b.y, b.z, Math.atan2(b.z - c.z, b.x - c.x) + 0.5], [b.size, b.dice, 0, 0], [c.x, c.z, lit(b.x, b.y, b.z), 0], [c.y, c.r, 0, 0])); flock.send(birds.length);
    },
    dispose() { for (const q of all) { q.base.dispose(); q.geometry.dispose(); } material.dispose(); caster.dispose(); },
  };
  return self;
}
