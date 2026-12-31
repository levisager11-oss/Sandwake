// The whale as the graphics card draws it: how each point of it is bent along the line of its body (the same as in world/whale-body.ts), and how the skin of a very old animal looks: leather with folds and pores,
// scars, crusts of shells, a throat full of grooves, curtains of baleen, and sand that runs off it.
import { LIT_GLSL } from "../rocks/lit.glsl";
import { TURN_GLSL } from "../sure.glsl";
import { APART, BILLOWS, DROPS, KNOTS } from "../../world/whale-body";
import { CORNER, EYE, FIN, FLUKE, HINGE, LONG, SKULL, wideAt } from "../../world/whale-form";
import * as B from "./parts";
import { EYE_GLSL, LID_GLSL } from "./eye";

const f = (v: number): string => v.toFixed(4);
/** So far round it the picture of its hide reaches to each side (m). */
export const HALF = 36;

/** For everybody who has to know where a place on it is: `frameAt(s, …)`. */
export const LINE_GLSL = /* glsl */`
uniform highp vec4 uKnot[${KNOTS}], uOver[${KNOTS}]; // the points of its line, and how much light of the sun gets there; which way is up, and how high the sand lies there
uniform highp vec3 uSkull[3]; // where its skull ends, which way its nose points, which way is up
vec3 knot(int k) { return k < 0 ? 2.0 * uKnot[0].xyz - uKnot[1].xyz : k >= ${KNOTS} ? 2.0 * uKnot[${KNOTS - 1}].xyz - uKnot[${KNOTS - 2}].xyz : uKnot[k].xyz; }
// A place on its line, which way its nose lies from there, which way is up. told: light, and how high the sand lies.
void frameAt(float s, out vec3 P, out vec3 W, out vec3 U, out vec2 told) {
  float x = clamp(s / ${f(APART)}, 0.0, ${f(KNOTS - 1)}); int k = int(min(floor(x), ${f(KNOTS - 2)})); float t = x - float(k);
  vec3 p = knot(k - 1), q = knot(k), r = knot(k + 1), v = knot(k + 2), m = r - p, n = 2.0 * p - 5.0 * q + 4.0 * r - v, o = 3.0 * q - p - 3.0 * r + v;
  P = 0.5 * (2.0 * q + m * t + n * t * t + o * t * t * t); W = normalize(-(m + 2.0 * n * t + 3.0 * o * t * t)); U = mix(uOver[k].xyz, uOver[k + 1].xyz, t); told = mix(vec2(uKnot[k].w, uOver[k].w), vec2(uKnot[k + 1].w, uOver[k + 1].w), t);
  float w = 1.0 - smoothstep(${f(SKULL - 4)}, ${f(SKULL + 9)}, s); P = mix(P, uSkull[0] + uSkull[1] * (${f(SKULL)} - s), w); W = normalize(mix(W, uSkull[1], w)); U = mix(U, uSkull[2], w);
  U = normalize(U - W * dot(U, W));
}
`;

export const VERTEX = LINE_GLSL + LID_GLSL + /* glsl */`
in vec2 aLook; in vec4 aWay, aWhat;
uniform vec4 uMouth, uFins[2]; // how far its lower jaw is down and its upper one up (radians), how far its throat is blown up (m), how its baleen sways; of each fin: back, up, turned, how much its tip lags
uniform vec2 uFluke; uniform vec4 uGaze; // how far its lids are open, where it looks (as a share of the ball: towards the tail, up); how much sand lies on it
out vec3 vPos, vNormal, vTail; out vec4 vRest; out vec4 vMore; flat out ivec2 vPart;
// About the hinge of its jaws, down by a.
void swings(inout vec3 p, inout vec3 n, float a) { float c = cos(a), s = sin(a), on = ${f(HINGE)} - p.x, up = p.z - ${f(CORNER)}; p.x = ${f(HINGE)} - (on * c + up * s); p.z = ${f(CORNER)} + up * c - on * s; n.xz = vec2(n.x * c - n.z * s, n.z * c + n.x * s); }
void main() {
  int part = int(aWhat.x + 0.5), joint = int(aWhat.y + 0.5); float much = aWhat.z / 255.0, more = aWhat.w / 255.0;
  vec3 p = position, n = aWay.xyz; float s = p.x; vPart = ivec2(part, joint); vRest = vec4(p, aLook.x); vMore = vec4(aLook.y, aWay.w, much, more);
  if (part == ${B.LIP}) p += n * uMouth.z * more;
  if (part == ${B.LID}) { slides(p, aLook.y, uGaze.x); vMore.x = 0.0; n = normalize(n + vec3(0.0, sign(position.y) * 0.45, 0.0)); /* (So steep are its folds that a low sun would leave them black and jagged.) */ }
  if (part == ${B.EYES}) p.y -= sign(p.y) * 0.05 * (1.0 - min(uGaze.x, 1.0));
  if (part == ${B.BALEEN}) { float t = aLook.y; p.x += t * t * uMouth.w; vMore = vec4(t, aWay.w, 0.0, more); }
  if (joint <= ${B.LOWER} && part <= ${B.FLESH}) p += n * uMouth.z * more * (part == ${B.FLESH} ? -1.0 : 1.0);
  if (joint == ${B.UPPER}) { swings(p, n, -uMouth.y * much); s = min(s, ${f(HINGE)}); } else if (joint == ${B.LOWER}) { swings(p, n, uMouth.x * much); s = min(s, ${f(HINGE)}); }
  else if (joint >= ${B.RIGHT} && joint <= ${B.LEFT}) {
    // A fin: it bends along its length, is turned about itself, and swept back.
    vec4 q = uFins[joint - ${B.RIGHT}]; float side = joint == ${B.RIGHT} ? 1.0 : -1.0, a = q.y + q.w * 0.5 * much, b = q.y * 0.7 + q.w * much, tw = q.z * (0.3 + 0.7 * much), ct = cos(tw), st = sin(tw), cs = cos(q.x), ss = sin(q.x);
    vec3 e = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct), m = vec3(n.x, n.y * ct - n.z * st, n.y * st + n.z * ct);
    float out_ = e.x * cos(a) - e.z * sin(b), up = e.x * sin(a) + e.z * cos(b), mo = m.x * cos(b) - m.z * sin(b), mu = m.x * sin(b) + m.z * cos(b);
    p = vec3(${f(FIN.s)} + out_ * ss - e.y * cs, side * (${f(wideAt(FIN.s) * 0.9)} - 0.6 + out_ * cs + e.y * ss), ${f(FIN.h)} + up); n = vec3(mo * ss - m.y * cs, side * (mo * cs + m.y * ss), mu); s = ${f(FIN.s)}; vRest.xy = vec2(38.0 + position.x, position.y);
  } else if (joint == ${B.TAIL}) {
    float a = uFluke.x + uFluke.y * much * 0.9, c = cos(a), e = sin(a), on = p.x - ${f(FLUKE.s)}; p.x = ${f(FLUKE.s)} + on * c - p.z * e; p.z = p.z * c + on * e + uFluke.y * much * much * 4.0; n.xz = vec2(n.x * c - n.z * e, n.z * c + n.x * e); s = ${f(FLUKE.s)};
  }
  vec3 P, W, U; vec2 told; frameAt(s, P, W, U, told); vec3 A = cross(W, U);
  vPos = P + W * (s - p.x) + A * p.y + U * p.z; vNormal = -W * n.x + A * n.y + U * n.z; vTail = -W; vMore.z = part == ${B.HIDE} && joint == ${B.LOWER} ? 1.0 : much;
  // (Its light, and how high it is over the sand, go along with what else is told of a place.)
  vRest.w = aLook.x; vLit = vec2(told.x, vPos.y - told.y); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`.replace("flat out ivec2 vPart;", "flat out ivec2 vPart; out vec2 vLit;");

export const FRAGMENT = LIT_GLSL + TURN_GLSL + EYE_GLSL + /* glsl */`
in vec3 vPos, vNormal, vTail; in vec4 vRest, vMore; in vec2 vLit; flat in ivec2 vPart; out vec4 oColour;
uniform sampler2D uHide, uPores, uVeil; uniform vec4 uMouth, uFlow, uGaze; // uFlow: which way sand runs off it (along it and round it), how far it has run (m), how much of it there is; uGaze: how far its eye is open, where it looks, how much sand lies on it
uniform vec4 uBlock[12]; uniform float uRoll, uFine;
const vec3 DUST = vec3(0.560, 0.468, 0.358);
// Whether something that is not this very part stands before the sun: three rounded lumps, its two jaws and its trunk.
float past(vec3 p, int k) { vec3 d = p - uBlock[k * 4].xyz, q = vec3(dot(d, uBlock[k * 4 + 1].xyz), dot(d, uBlock[k * 4 + 2].xyz), dot(d, uBlock[k * 4 + 3].xyz)), l = vec3(dot(uLamp, uBlock[k * 4 + 1].xyz), dot(uLamp, uBlock[k * 4 + 2].xyz), dot(uLamp, uBlock[k * 4 + 3].xyz)); float t = -dot(q, l) / dot(l, l); return t < 0.0 ? 1.0 : smoothstep(0.78, 1.12, length(q + l * t)); }
void main() {
  int part = vPart.x, joint = vPart.y; vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal), N = G, Ts = normalize(vTail - G * dot(vTail, G) + 1e-5), Ta = cross(G, Ts);
  float s = vRest.x, round_ = vRest.w, open = vMore.y, dull = 0.8, shine = 0.03, gloss = 0.0, thin = 0.0; vec3 colour = vec3(0.2), glow = vec3(0.0);
  float sun = vLit.x * reaches(vPos) * shaded(vPos), low = vLit.y;
  if (part == ${B.HIDE} || part == ${B.LID} || part == ${B.LIP}) {
    vec2 at = vec2(s, round_); vec4 hide = texture(uHide, vec2(s / ${f(LONG)}, 0.5 + round_ / ${f(HALF * 2)})), pores = texture(uPores, at / 4.3), cloud = texture(uVeil, at / 23.0);
    vec4 fine = uFine > 0.5 && dist < 90.0 ? texture(uPores, at.yx / 1.19 + 0.37) : vec4(0.5); float close = uFine * smoothstep(90.0, 45.0, dist);
    vec2 large = (hide.xy - 0.5) * 3.4, lean = large + (pores.xy - 0.5) * 1.6 + (fine.xy - 0.5) * 1.0 * close, lamp = vec2(dot(uLamp, Ts), dot(uLamp, Ta));
    // A fold throws a shadow: does the skin climb faster towards the sun than the sun stands there?
    { float flat_ = max(length(lamp), 0.05); vec2 on = lamp / flat_ * 0.30, climbs = (texture(uHide, vec2((s + on.x) / ${f(LONG)}, 0.5 + (round_ + on.y) / ${f(HALF * 2)})).xy - 0.5) * 3.4; sun *= 1.0 - 0.80 * smoothstep(-0.05, 0.30, dot(climbs, lamp / flat_) - max(dot(uLamp, G), 0.0) / flat_); }
    float cavity = pores.z * 0.65 + 0.35 * mix(0.5, fine.z, close), crease = smoothstep(0.42, 0.05, hide.w), crust = smoothstep(0.58, 0.95, hide.w), under = smoothstep(1.0, -5.5, vRest.z + 2.5 * (cloud.y - 0.5));
    // Its throat: some thirty long folds that lie close together, and part when it blows it up.
    float cut = 0.0, fold = 0.0, wide = uMouth.z / ${f(BILLOWS)};
    if (part == ${B.HIDE} && vMore.x != 0.0 && joint <= ${B.LOWER}) {
      // (No two are as wide as each other, and here and there one leans over its neighbour.)
      vec4 lies = texture(uVeil, vec2(s / 190.0, vMore.x / 5.3)); float v = vMore.x + 0.75 * (lies.y - 0.5) + 0.22 * (lies.x - 0.5), e = min(fwidth(v), fwidth(vMore.x) * 2.0), t = abs(fract(v) - 0.5) * 2.0, w = 0.09 + 0.26 * wide + 0.13 * lies.z, soft = clamp(2.0 * e, 0.05, 1.0), there = (joint == ${B.LOWER} ? smoothstep(-1.0, 1.5, s) : vMore.z) * smoothstep(0.35, 0.9, abs(vMore.x)) * (0.45 + 0.55 * smoothstep(0.30, 0.62, cloud.y + 0.3 * lies.x));
      cut = mix(smoothstep(1.0 - w - soft, 1.0 - w + soft * 0.5, t), w, smoothstep(0.35, 1.2, e)) * there; fold = there * (1.0 - smoothstep(0.35, 1.0, e)) * smoothstep(0.25, 1.0 - w * 0.5, t);
      float side = fract(v) < 0.5 ? -1.0 : 1.0, bend = t * t * (1.0 - smoothstep(1.0 - w * 0.5, 1.0, t)); lean.y += side * bend * 1.9 * there * (1.0 - smoothstep(0.25, 0.8, e)); lean.x *= 1.0 - 0.6 * there;
    }
    N = normalize(G - Ts * lean.x - Ta * lean.y);
    float tone = 1.25 * hide.z + 0.5 * (cloud.y - 0.5) + 0.35 * (cloud.z - 0.5) + 0.30 * (pores.w - 0.5);
    colour = mix(vec3(0.094, 0.102, 0.110), vec3(0.292, 0.298, 0.302), smoothstep(0.05, 0.95, tone)); colour = mix(colour, vec3(0.392, 0.392, 0.388) * (0.75 + 0.5 * tone), 0.62 * under);
    // (Below it is white and black in great blots, like marble, and no two of its kind have the same.)
    { vec4 blots = texture(uVeil, at / vec2(71.0, 47.0) + 0.17); colour *= 1.0 - 0.66 * under * smoothstep(0.47, 0.56, blots.y + 0.35 * (cloud.x - 0.5) + 0.12 * (pores.w - 0.5)); } colour = mix(colour, vec3(0.500, 0.482, 0.455), 0.9 * smoothstep(0.90, 1.20, 1.25 * hide.z));
    // Leather that has been rubbed for a hundred years: pale on every little hill, dark in every crack.
    colour *= mix(0.52, 1.16, smoothstep(0.12, 0.62, cavity)); colour *= 1.0 - 0.46 * crease; open *= (1.0 - 0.50 * crease) * mix(0.50, 1.10, smoothstep(0.12, 0.66, cavity));
    colour = mix(colour, mix(vec3(0.290, 0.240, 0.165), vec3(0.420, 0.385, 0.320), pores.w) * (0.6 + 0.7 * cavity), 0.72 * crust);
    // (Between the folds the skin is thin and dusky; what lies deeper sees less of the sky, on either side of the gap too.)
    colour = mix(colour, mix(vec3(0.066, 0.059, 0.056), vec3(0.165, 0.118, 0.108), wide) * (0.8 + 0.4 * tone), cut * 0.94); open *= (1.0 - 0.62 * cut * (1.0 - 0.4 * wide)) * (1.0 - 0.42 * fold); colour *= 1.0 - 0.30 * fold * (1.0 - cut);
    if (joint == ${B.TAIL} || joint == ${B.RIGHT} || joint == ${B.LEFT}) { colour = mix(colour, vec3(0.44, 0.415, 0.38) * (0.55 + 0.7 * tone), 0.55 * vMore.w); thin = 0.25 * smoothstep(0.2, 1.0, vMore.z); }
    dull = 0.62 + 0.25 * cavity; shine = 0.045; gloss = 0.22 * (1.0 - crust);
    // Sand: fine dust in every crack; what still lies on its back; and what runs off, in strings and sheets, wherever down is.
    float up = smoothstep(0.25, 0.95, N.y), rests = min(uGaze.w * 1.2, 1.0) * smoothstep(0.80, 1.04, up * 0.8 + 0.9 * (cloud.y - 0.5) + 0.7 * (0.5 - cavity) + 0.35 * crease), dusty = clamp(0.24 + 0.55 * (0.5 - cavity) + 0.30 * crease + 0.12 * up, 0.0, 1.0);
    float q0 = round_ / 9.2 + uRoll, a = abs(q0 - 6.2832 * floor(q0 / 6.2832 + 0.5)) * 9.2, runs = s * uFlow.x + a * uFlow.y, across = s * uFlow.y - a * uFlow.x, streams = 0.0;
    if (uFlow.w > 0.01) {
      vec4 one = texture(uVeil, vec2(across / 27.0 + 0.30 * cloud.x, (runs - uFlow.z) / 34.0)), two = texture(uVeil, vec2(across / 8.0 + 0.3 + 0.16 * cloud.z, (runs - 1.35 * uFlow.z) / 19.0)); float torn = one.y * 0.50 + two.x * 0.30 + 0.60 * (cloud.y - 0.5) + 0.30 * (0.5 - cavity);
      streams = smoothstep(0.98 - 0.86 * uFlow.w, 1.24 - 0.84 * uFlow.w, torn + 0.16); N = normalize(N + Ta * (two.x - one.x) * 0.7 * streams);
    }
    // (What hangs over sheds it first: there it only lies in the gaps.)
    streams *= 0.74 * (1.0 - 0.86 * under) * (1.0 - 0.7 * fold); float sand = max(max(rests, streams), smoothstep(1.6, -0.2, low + 2.6 * (cloud.y - 0.5)) * 0.9); colour = mix(colour, DUST, (0.27 - 0.15 * under) * dusty); colour = mix(colour, DUST * (0.92 + 0.35 * pores.w), sand); N = normalize(mix(N, G, 0.6 * sand)); gloss *= 1.0 - sand; dull = mix(dull, 1.0, sand);
    // Its lips are smooth and dark, worn pale where they lie on each other, and nicked.
    if (part == ${B.LIP}) { float worn = smoothstep(0.10, 0.34, vMore.x) * smoothstep(0.75, 0.48, vMore.x) * (0.45 + 0.8 * cloud.z), nick = smoothstep(0.60, 0.80, cloud.x + 0.35 * (pores.w - 0.5)); colour *= 0.82; colour = mix(colour, vec3(0.260, 0.246, 0.234) * (0.75 + 0.5 * cavity), 0.45 * worn); colour = mix(colour, vec3(0.055, 0.050, 0.048), 0.45 * nick); gloss = 0.34; dull = 0.52; }
    // Round its eye the skin is thin and dark, and black in the folds; the edges of its lids have been rubbed pale, and are wet; and from the corner before it water has run down for a hundred years. No sand stays where it blinks.
    if (part == ${B.LID}) {
      float x = s - ${f(EYE.s)}, y = vRest.z - ${f(EYE.h)}, here = smoothstep(1.0, 0.45, length(vec2(x / 2.5, y / 1.7))), rim = 1.0 - smoothstep(0.08, 0.62, vMore.z), deep = vMore.w, tears = smoothstep(0.20, 0.03, abs(x + 0.80 - 0.22 * y + 0.05 * sin(y * 7.0))) * smoothstep(0.0, -0.25, y) * smoothstep(-1.9, -0.5, y);
      colour = mix(colour, vec3(0.105, 0.098, 0.093) * (0.55 + 0.7 * cavity) * (0.8 + 0.4 * tone), 0.62 * here); colour *= 1.0 - here * (0.10 + 0.42 * deep); colour *= 1.0 - 0.50 * tears;
      colour = mix(colour, mix(vec3(0.048, 0.039, 0.036), vec3(0.205, 0.188, 0.176), smoothstep(0.02, 0.30, vMore.z)) * (0.70 + 0.5 * cavity), 0.88 * rim); gloss = mix(gloss, 0.75 * smoothstep(0.30, 0.62, vMore.y) * (0.15 + 0.85 * smoothstep(0.0, 0.07, vMore.z)), max(rim, 0.7 * tears)); dull = mix(dull, 0.36, max(rim, 0.7 * tears));
    }
  } else if (part == ${B.FLESH}) {
    // The roof of its mouth, its tongue, its gullet: wet, dusky, and dark towards the back.
    vec4 pores = texture(uPores, vec2(s, vMore.x) / 3.1), cloud = texture(uVeil, vec2(s, vMore.x) / 13.0); float folds = joint == ${B.UPPER} ? sin(s * 2.6 + 2.2 * cloud.y) : sin(vMore.x * 2.1 + 1.6 * cloud.y);
    N = normalize(G - Ts * ((pores.x - 0.5) * 0.9 + (joint == ${B.UPPER} ? folds * 0.22 : 0.0)) - Ta * ((pores.y - 0.5) * 0.9 + (joint == ${B.UPPER} ? 0.0 : folds * 0.20)));
    colour = mix(vec3(0.105, 0.070, 0.066), vec3(0.232, 0.176, 0.164), smoothstep(0.2, 0.9, cloud.y + 0.16 * folds)) * (0.75 + 0.5 * pores.z); colour = mix(colour, vec3(0.150, 0.130, 0.122), smoothstep(0.75, 1.0, open)); 
    float gape = clamp(uMouth.x / ${f(DROPS)}, 0.0, 1.0); /* (Its lips lie outside even when it is shut.) */ open *= mix(gape * smoothstep(${f(HINGE + 8)}, ${f(HINGE - 9)}, s), 1.0, smoothstep(0.80, 1.0, vMore.y)); colour = mix(colour, DUST, 0.38 * smoothstep(0.5, 0.8, cloud.z + 0.3 * G.y) * (1.0 - smoothstep(18.0, 26.0, s))); dull = 0.36; shine = 0.05; gloss = 0.75 * (1.0 - smoothstep(0.55, 0.95, vMore.y)); sun *= smoothstep(${f(HINGE + 3)}, ${f(HINGE - 4)}, s);
  } else if (part == ${B.BALEEN}) {
    // Horn, in plates that fray into bristles: black at the gum, straw at the ends, and the sun shines through where they are thin.
    float t = vMore.x; vec4 hair = texture(uVeil, vec2(vRest.y * 0.9 + vRest.x * 1.7, vRest.z * 0.045)); N = normalize(G + Ts * (hair.x - 0.5) * 0.9); colour = mix(vec3(0.040, 0.036, 0.033), vec3(0.330, 0.262, 0.165), smoothstep(0.10, 1.0, t + 0.5 * (hair.x - 0.5) + 0.35 * (vMore.w - 0.5))) * (0.55 + 0.9 * hair.x);
    float gape = clamp(uMouth.x / ${f(DROPS)}, 0.0, 1.0); open *= max(gape, 0.95 * smoothstep(0.50, 0.04, t)) * (0.45 + 0.55 * t); thin = 0.65 * smoothstep(0.15, 1.0, t); dull = 0.5; gloss = 0.35; shine = 0.045; colour = mix(colour, DUST, 0.22 * smoothstep(0.55, 0.8, hair.y));
  } else if (part == ${B.EYES}) {
    // Dark as a well, and wet. Only where the sun falls through it does one see that there is something brown in there; and its pupil lies across, like that of everything that has looked up through water.
    vec2 e = vec2(vRest.w, vMore.x), lids = lidsAt(e.x, uGaze.x), q = e - uGaze.yz; vec3 toward = Ts * q.x + Ta * (vMore.w > 0.5 ? -q.y : q.y); float r = length(q), in_ = smoothstep(0.60, 0.50, r), over = lids.x - e.y, below = e.y - lids.y;
    vec4 rays = texture(uVeil, vec2(turnOf(q) * 0.95, 0.31 + r * 0.22)), veins = texture(uVeil, e * vec2(0.55, 1.3) + 0.2);
    float falls = clamp(2.2 * dot(G, uLamp) * sun, 0.0, 1.0), cup = smoothstep(-0.25, 0.75, -dot(toward, uLamp) / max(r, 0.12)) * smoothstep(0.10, 0.34, r), pupil = smoothstep(1.18, 0.72, length(vec2(q.x / 0.250, (q.y + 0.55 * q.x * q.x) / 0.098)));
    vec3 iris = mix(vec3(0.0150, 0.0105, 0.0080), vec3(0.027, 0.0190, 0.0138) * (0.90 + 0.20 * rays.x), cup * falls) * smoothstep(0.62, 0.45, r) + vec3(0.0045, 0.0052, 0.0060), white = mix(vec3(0.034, 0.027, 0.024), vec3(0.092, 0.066, 0.058), smoothstep(0.55, 0.92, abs(e.x))) * (0.65 + 0.7 * veins.y);
    colour = mix(mix(white, iris, in_), vec3(0.0026, 0.0024, 0.0024), pupil * in_);
    // Its lids keep the light off it; where the lower one touches it stands water, and in the corner before it sand.
    float grit = smoothstep(0.50, 0.68, 0.45 * veins.z + 0.75 * smoothstep(-0.60, -0.90, e.x) - 0.12), brink = smoothstep(0.050, 0.012, below); open *= (0.22 + 0.78 * smoothstep(-0.02, 0.36, over)) * smoothstep(-0.06, 0.12, below); sun *= smoothstep(0.00, 0.10 + 0.12 * max(uLamp.y, 0.0), over);
    colour = mix(colour, vec3(0.150, 0.128, 0.118), 0.7 * brink); colour = mix(colour, DUST, 0.75 * grit); N = normalize(G + toward * 0.60 * smoothstep(0.66, 0.40, r) + (vec3(veins.x, rays.y, veins.z) - 0.5) * (0.03 + 0.5 * grit)); gloss = 1.0 - 0.85 * grit; dull = mix(0.055, 0.8, grit); shine = 0.045;
  } else {
    vec4 pores = texture(uPores, vec2((part == ${B.SHELL} ? 0.0 : vRest.w * 3.0) + vRest.x, vRest.y + vRest.z) / 1.7);
    if (part == ${B.SHELL}) {
      // A wall of plates grown together: a rib on each, pale where it is worn, dirt and sand between them; dark at its foot, where the skin has closed round it; and black inside.
      float a = fract(vRest.w / 32.0) * 32.0 - 1.0, who = fract(sin(floor(vRest.w / 32.0) * 12.9898) * 43758.5453), e = fwidth(a), rib = 0.5 + 0.5 * cos(6.2832 * a), clear_ = 1.0 - smoothstep(0.30, 0.80, e), v = vMore.x, wall = smoothstep(0.02, 0.16, v) * smoothstep(1.02, 0.94, v), rings = 0.5 + 0.5 * sin(v * 26.0 + 5.0 * pores.w + 9.0 * who);
      vec3 dx = dFdx(vPos), dy = dFdy(vPos), r1 = cross(dy, G), r2 = cross(G, dx), grad = (dFdx(a) * r1 + dFdy(a) * r2) * sign(dot(dx, r1)); float gl = length(grad); if (gl > 1e-7 && gl < 1e7) N = normalize(N + grad / gl * sin(6.2832 * a) * 0.62 * wall * clear_);
      float ridge = mix(0.5, rib, clear_); colour = mix(vec3(0.262, 0.236, 0.196), vec3(0.500, 0.468, 0.408) * (0.74 + 0.45 * who), smoothstep(0.05, 0.95, ridge * 0.55 + 0.35 * v + 0.55 * (pores.w - 0.5))) * (0.84 + 0.22 * rings) * (0.75 + 0.4 * pores.z);
      colour = mix(colour, DUST * 0.85, 0.55 * smoothstep(0.42, 0.05, v) * (1.0 - 0.6 * ridge)); colour *= mix(0.34, 1.0, smoothstep(0.02, 0.24, v)); colour *= mix(1.0, 0.07, smoothstep(1.02, 1.42, v)); open *= (0.55 + 0.45 * smoothstep(0.0, 0.5, v)) * (0.72 + 0.28 * ridge); sun *= 1.0 - 0.92 * smoothstep(1.10, 1.45, v);
    }
    else if (part == ${B.IRON}) { colour = mix(vec3(0.055, 0.028, 0.018), vec3(0.265, 0.118, 0.050), pores.w) * (0.7 + 0.6 * pores.z); gloss = 0.12; dull = 0.7; }
    else if (part == ${B.WOOD}) { float grain = texture(uVeil, vec2(vMore.x * 1.6, vRest.w * 0.10)).x; colour = mix(vec3(0.130, 0.105, 0.080), vec3(0.370, 0.330, 0.275), grain); N = normalize(G + Ta * (grain - 0.5) * 0.6); }
    else { float lay = sin((vMore.x * 3.0 + vRest.w * 5.2) * 6.2832); colour = mix(vec3(0.120, 0.092, 0.060), vec3(0.400, 0.330, 0.228), 0.5 + 0.5 * lay) * (0.75 + 0.5 * pores.w); N = normalize(G + Ts * lay * 0.35); }
    colour = mix(colour, DUST, part == ${B.SHELL} ? 0.08 : 0.25);
  }
  // --- Light ---
  if (dot(N, V) < 0.0) N = normalize(N - V * dot(N, V) * 1.02);
  if (joint == ${B.LOWER}) sun *= past(vPos, 0); else if (joint == ${B.UPPER} && part != ${B.HIDE} && part != ${B.LIP}) sun *= past(vPos, 1) * past(vPos, 0); else if (joint == ${B.RIGHT} || joint == ${B.LEFT}) sun *= past(vPos, 2);
  open *= mix(0.40, 1.0, smoothstep(-0.5, 7.0, low + 3.0 * G.y)); float nl = dot(N, uLamp), nv = clamp(dot(N, V), 0.03, 1.0), face = part == ${B.LID} ? smoothstep(-0.45, 0.35, dot(G, uLamp)) : smoothstep(-0.10, 0.10, dot(G, uLamp));
  vec3 light = uSunLight * sun * face, H = normalize(uLamp + V), R = reflect(-V, N), all = colour * (light * rough(N, V) + around(N, open) * clamp(1.0 + 1.20 * (N.y - G.y), 0.50, 1.75));
  // (Thin fins and horn let some of the light through.)
  if (thin > 0.0) all += colour * mix(vec3(1.0, 0.72, 0.50), vec3(1.0), 0.3) * uSunLight * sun * thin * max(-dot(G, uLamp), 0.0) * 0.55;
  float a2 = max(dull * dull, 0.012), nh = max(dot(N, H), 0.0), q2 = nh * nh * (a2 * a2 - 1.0) + 1.0, rim = pow(1.0 - nv, 5.0), F = shine + (1.0 - shine) * rim * 0.65; vec3 sky = mix(uBounce * 0.7, airLight(normalize(vec3(R.x, max(R.y, 0.03), R.z))), smoothstep(-0.10, 0.14, R.y));
  all += gloss * F * (light * max(nl, 0.0) * min(a2 * a2 / (3.1416 * q2 * q2) * 0.8, 40.0) + mix(around(R, open), sky * open, (1.0 - dull) * (1.0 - dull)));
  oColour = vec4(through(all, vPos, V, dist), 1.0);
}
`;
 
