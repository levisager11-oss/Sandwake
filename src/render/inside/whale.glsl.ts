// What is special about the belly of the whale for whoever draws it. Its skin is thin, and the sun stands behind it: one sees its veins, its folds and its scars in that light, as one sees one's own hand held before a lamp, and the dunes it swims under go over it as shadows. All of that goes when it dives; then there is only one's own lamp. Its walls breathe and give way to its heart.
// In its back is the hole through which it breathes: a shaft of white daylight falls through it onto the sand. Its floor is wet, and the ribs stand in it upside down.
import { Vector3, Vector4 } from "three";
import { BEAT_GLSL } from "../../inside/whale/clock";
import { BACK_GLSL, FOLD, LAID } from "../../inside/whale/mouths";
import { BAY, BELLY, BLOW, BLOW_AT, POOL, SHAFT } from "../../inside/whale/shape";
import { UNDER_GLSL, underUniforms } from "./guests.glsl";
import { CAGE_GLSL, lanternUniforms } from "./lantern.glsl";
import { GRIT } from "./left.glsl";
import { f, PLAIN, type Look } from "./room.glsl";

/** How it is in there just now; set by works/whale.ts. `day`: how much daylight comes through its skin, 0 to 1 and a little more with every beat; `night`: how far the night has come outside. */
export const belly = { day: 1, night: 0 };
/** `uBeat`: its heart (`beatAt`). `uBelly`: that daylight (x), how far the dunes over it have gone by (y), how far the hole in its back is open (z), how much sand is in the air (w). `uOut`: the light outside, as it falls through that hole. */
export const bellyUniforms = { uBeat: { value: { x: 0, y: 9 } }, uBelly: { value: new Vector4(1, 0, 0, 0) }, uOut: { value: new Vector3(1, 0.93, 0.8) } };
const v3 = (p: readonly number[]): string => `vec3(${p.map(f).join(", ")})`;
const NO_SUN = /* glsl */`
vec2 hole(vec3 q) { return vec2(9.0, 0.0); }
float sunlit(vec3 p) { return 0.0; }
`;
/** The shaft of light, for all who draw something in there: how far from its middle a place is, as a share of its width there (x), and how far down it (y, m). */
export const SHAFT_GLSL = /* glsl */`
const vec3 BLOW = ${v3(BLOW_AT)}, FALLS = ${v3(SHAFT)}, POOL = ${v3(POOL)};
/** Half of how wide and how long it is, so far down (m): as the hole is open, from a blade to a pillar. */
vec2 halfOf(float t) { return vec2(${f(BLOW.wide * 0.80)} * (0.10 + 0.90 * uBelly.z), ${f(BLOW.long * 0.72)} * (0.45 + 0.55 * min(1.0, uBelly.z * 2.0))) + 0.052 * t; }
vec2 inShaft(vec3 p) { vec3 X = normalize(cross(FALLS, vec3(0.0, 0.0, 1.0))), Z = cross(X, FALLS), d = p - BLOW; float t = -dot(d, FALLS); vec2 q = vec2(dot(d, X), dot(d, Z)); float a = turnOf(q), r = 1.0 + 0.08 * sin(3.0 * a + 0.8) + 0.05 * sin(5.0 * a + 2.1); return vec2(length(q / halfOf(t)) / r, t); }
`;
const HEAD = CAGE_GLSL + UNDER_GLSL + GRIT + "uniform vec4 uBelly; uniform vec3 uOut;\n" + SHAFT_GLSL + BACK_GLSL + /* glsl */`/** What gets through skin that is so thick: thin, it is amber; thick, a red that is nearly none. */
vec3 through_(float thick) { return exp(-thick * vec3(0.74, 2.45, 4.10)); }
/** How bright it is behind the skin there: by how far round from the spine (radians), and where along it. Dunes go by above it. */
float behind_(float a, float z) {
  float l = 0.17 + 1.06 * exp(-(a - 0.62) * (a - 0.62) * 1.384) + 0.26 * exp(-(a + 0.95) * (a + 0.95) * 1.5625), p = z * 0.23 + 0.35 * a + uBelly.y, dune = 0.5 + 0.30 * sin(p) + 0.20 * sin(p * 2.3 + 1.0 + 0.6 * a) ; return l * mix(0.50, 1.18, smoothstep(0.10, 0.80, dune)) * (1.0 - 0.35 * smoothstep(13.0, 20.5, abs(z)) + 0.70 * smoothstep(-20.8, -22.0, z) + 0.20 * smoothstep(20.8, 22.0, z));
}
/** Eyes that have been in red light for a while see a pale thing in it as pale again. */
vec3 used_(vec3 l) { return mix(l, dot(l, vec3(0.46, 0.44, 0.10)) * vec3(1.24, 0.92, 0.70), 0.42); }
/** What a ray meets that goes up from the wet floor: ribs before a glowing skin, and the hole. */
vec3 mirrored(vec3 p, vec3 d, vec3 sky_) {
  float e = abs(p.z) / ${f(BELLY.half)}, k = 1.0 - 0.55 * e * e * e * e, w = ${f(BELLY.wide + 0.3)} * k, m = ${f(BELLY.middle)} * mix(0.42, 1.0, k), h = ${f(BELLY.high - BELLY.middle)} * k; vec2 o = vec2(p.x / w, (p.y - m) / h), q = vec2(d.x / w, d.y / h);
  float A = dot(q, q) + 1e-4, B = dot(o, q), C = dot(o, o) - 1.0, t = min((-B + sqrt(max(B * B - A * C, 0.0))) / A, 60.0); vec3 s = p + d * t; float a = turnOf(vec2(s.y - m, s.x * h / w)), rib = abs(abs(fract(s.z / ${f(BAY)}) - 0.5) * ${f(BAY)}), far = smoothstep(20.0, 24.0, abs(s.z));
  vec3 c = through_(1.05 + 1.5 * smoothstep(1.3, 0.35, rib) + 0.8 * smoothstep(1.3, 2.0, abs(a))) * behind_(a, s.z) * sky_ * 0.62; c = mix(c, sky_ * vec3(0.075, 0.034, 0.022), max(smoothstep(0.42, 0.26, rib), smoothstep(0.07, 0.03, abs(a))));
  return mix(c, sky_ * vec3(0.030, 0.008, 0.004), far) + uOut * uBelly.z * smoothstep(1.5, 0.4, distance(s, BLOW)) * 3.0;
}
`;
/** What things are made of in there. `veil`: how much of a thing sand lies over; `film`: how much water stands on the floor. */
const STUFF = /* glsl */`  float code = skin == 1 ? vHow.y : 0.0, thick = 1.0, turn_ = 0.0, film = 0.0, glint_ = 0.0, open_ = 0.0, rim_ = 0.0, clear_ = 0.0; bool hide = code > 4.705 && code < 4.715, ground = code > 4.715 && code < 4.725, bone = code > 4.725 && code < 4.735, salt = code > 4.735 && code < 4.745, bronze = code > 6.6 && code < 6.7; const vec3 DUST = vec3(0.60, 0.475, 0.335), SALT = vec3(0.80, 0.755, 0.68);
  if (hide) {
    // Every bay has another piece of the same skin.
    bool end_ = abs(lay.x) > 60.5; float bay = end_ ? sign(vPos.z) * 9.0 : floor(vPos.z * ${f(1 / BAY)} + 0.5), side = lay.y < 0.0 ? -1.0 : 1.0, d1 = fract(sin(bay * 12.9898 + side * 4.1 + 2.0) * 43758.5453), d2 = fract(d1 * 97.31); turn_ = lay.y * 0.1655;
    vec2 p1 = vec2(abs(lay.y) / 9.6 + d1, lay.x * side / 4.8 + d2), x1 = vec2(lx.y * side / 9.6, lx.x * side / 4.8), y1 = vec2(ly.y * side / 9.6, ly.x * side / 4.8), p0 = vec2(lay.x / 4.8 + d2, lay.y / 2.4 + d1), S0 = vec2(4.8, 2.4);
    vec4 ve = textureGrad(uStone, vec3(p1, 1.0), x1, y1); vec4 h = textureGrad(uStone, vec3(p0, 0.0), lx / S0, ly / S0); g = h;
    slope = (h.rg - 0.5) * 3.0; colour = vec3(0.300, 0.190, 0.150) * (0.34 + 1.30 * h.a); colour = mix(colour, vec3(0.120, 0.062, 0.062), ve.g * 0.55 + ve.r * 0.15); colour = mix(colour, vec3(0.42, 0.30, 0.24), ve.a * 0.6); shade = mix(0.55, 1.0, smoothstep(0.02, 0.55, h.b)); smooth_ = 0.30 + 0.30 * h.b;
    // (Thick where the ribs hold it, and low down; thin in the middle of a bay.)
    float at_ = abs(vPos.z - bay * ${f(BAY)}) * ${f(2 / BAY)}, low = smoothstep(3.4, 0.3, vPos.y); thick = 0.66 + 1.55 * smoothstep(0.40, 0.98, at_) + 2.0 * low * low + (0.5 - ve.b) * 0.95 + (h.b - 0.45) * 0.80 + ve.r * 0.70 + ve.g * 0.42 - ve.a * 0.60 + 0.40 * smoothstep(20.0, 20.9, abs(vPos.z));
    if (end_) {
      // Where it draws together (inside/whale/mouths.ts): thin on the backs of the folds, where the day stands behind them; double in the creases between; and towards the middle one lies on the other, and it is as dark in there as far down a throat.
      float v_ = clamp((abs(lay.x) - ${f(BELLY.half + 40)}) / ${f(LAID)}, 0.0, 1.0), f_ = lay.y / ${f(FOLD)}, back_ = hill_(f_), gathers = smoothstep(0.0, 0.26, v_), small = smoothstep(0.16, 0.55, v_), turns = f_ * 12.6 + 1.7 * sin(f_ * 1.9 + 1.0) + 2.6 * v_, crease = pow(1.0 - back_, 1.5);
      thick = 0.80 + 2.0 * low * low + (0.5 - ve.b) * 0.95 + (h.b - 0.45) * 0.80 + ve.r * 0.70 + ve.g * 0.42 - ve.a * 0.50 + gathers * (1.55 * crease - (vPos.z > 0.0 ? 0.18 : 0.45) * back_) + small * 0.30 * sin(turns) + 0.55 * smoothstep(0.13, 0.0, v_) + 6.0 * smoothstep(0.42, 0.88, v_);
      // (Looked at along it, light has a longer way through it: that makes the folds round.)
      thick *= mix(1.0, 1.0 / max(abs(dot(n, v)), 0.30), 0.6 * gathers); turn_ = turnOf(vec2(vPos.y - ${f(BELLY.middle - 1)}, vPos.x));
      slope.y += 0.50 * small * cos(turns); shade *= (1.0 - 0.60 * crease * gathers) * mix(1.0, 0.08, smoothstep(0.42, 0.94, v_)); colour = mix(colour, colour * vec3(0.72, 0.60, 0.60), small);
    }
    // (Never quite nothing: at its thinnest it is amber.)
    thick = 0.42 + log(1.0 + exp(5.0 * (thick - 0.42))) / 5.0;
    // The hole: two soft lips that lie on each other, and part when it breathes.
    vec2 q = vec2((vPos.z - ${f(BLOW.z)}) / ${f(BLOW.long)}, distance(vPos.xy, BLOW.xy) / ${f(BLOW.wide)} * (vPos.x < BLOW.x ? -1.0 : 1.0)); float l_ = length(q * vec2(0.80, 0.72)); if (l_ < 1.5) {
      float line_ = 0.10 * sin(q.x * 5.0) + 0.04 * sin(q.x * 13.0), wide_ = uBelly.z * sqrt(max(0.0, 1.0 - q.x * q.x)), d = abs(q.y - line_ * (1.0 - uBelly.z)) - wide_, w = fwidth(q.y) + 0.01; open_ = smoothstep(w, -w, d) * step(abs(q.x), 1.0); float ring = smoothstep(1.25, 0.85, l_), lip = exp(-max(d, 0.0) * max(d, 0.0) * 22.0) * smoothstep(1.12, 0.95, abs(q.x));
      thick = mix(thick, 2.3 - 1.0 * lip * uBelly.z, ring); rim_ = ring * exp(-max(d, 0.0) * 5.5) * smoothstep(0.02, 0.25, uBelly.z); slope.y += ring * (0.9 * sin(clamp(d, 0.0, 1.0) * 9.0) + 0.25 * sin(q.x * 31.0 + 3.0 * sin(q.y * 4.0))) * (vPos.x < BLOW.x ? -1.0 : 1.0); colour = mix(colour, vec3(0.20, 0.145, 0.125) * (0.5 + h.a), ring * 0.7); shade *= 1.0 - 0.45 * ring * exp(-abs(d) * 14.0); }
  } else if (ground) {
    float amt = vTint.r / 0.320, fold = 0.0; vec2 S0 = vec2(4.8, 2.4), p0 = vPos.zx / S0 + 0.31; vec4 h = textureGrad(uStone, vec3(p0, 0.0), px.zx / S0, py.zx / S0), fine = textureGrad(uSkins, vec3(vPos.xz * 1.7, 1.0), px.xz * 1.7, py.xz * 1.7), slow = textureGrad(uStone, vec3(vPos.xz / vec2(9.6, 4.8) * 1.3, 1.0), px.xz / vec2(9.6, 4.8) * 1.3, py.xz / vec2(9.6, 4.8) * 1.3); g = h;
    // Sand: thin sheets of it reach far out, and lie in every furrow.
    float cover = smoothstep(0.80, 1.10, amt + 0.42 * (0.5 - h.b) + 0.34 * (slow.b - 0.5) + 0.10 * (fine.a - 0.5)); vec3 rip = ripples(vPos.xz * 0.9, px.xz * 0.9, py.xz * 0.9); float flat_ = smoothstep(0.86, 0.965, n.y), wind = clamp(amt - 1.0, 0.0, 1.0) * flat_;
    vec2 s0 = (h.gr - 0.5) * 3.0, s1 = rip.xy * wind * 0.75 + (fine.rg - 0.5) * 0.42; vec3 skin_ = vec3(0.205, 0.135, 0.108) * (0.34 + 1.25 * h.a), grain = DUST * (0.80 + 0.40 * fine.a) * (1.0 + 0.35 * (slow.b - 0.5)) * (1.0 + 0.16 * (rip.z - 0.5) * wind); grain *= mix(0.50, 1.0, smoothstep(0.92, 1.45, amt)); /* (Where it runs out it is wet, and dark.) */
    vec2 s = mix(s0, s1, cover); colour = mix(skin_, grain, cover); slope = vec2(dot(T, vec3(s.x, 0.0, s.y)), dot(B, vec3(s.x, 0.0, s.y))); shade = mix(mix(0.55, 1.0, smoothstep(0.02, 0.5, h.b)), 1.0, cover); smooth_ = mix(0.42, 0.02, cover);
    film = (1.0 - cover) * smoothstep(0.93, 0.985, n.y) * max(0.75 * smoothstep(0.62, 0.30, h.b + 0.55 * smoothstep(0.02, 0.40, vPos.y) + 0.35 * (slow.b - 0.5)), smoothstep(0.034, 0.006, vPos.y + 0.050 * (h.b - 0.5) + 0.04 * (slow.b - 0.5))); slope *= 1.0 - 0.9 * film; colour *= 1.0 - 0.45 * film; if (dist < 6.0) { float one = dice_(floor(vPos.xz * 190.0)); glint_ = step(0.9935, one) * cover * smoothstep(6.0, 2.0, dist) * pow(0.5 + 0.5 * sin(one * 9000.0 + dot(uEyeAt.xz, vec2(9.0, 7.0)) + dot(v.xz, vec2(14.0, 11.0))), 6.0); }
  } else if (bone) {
    vec2 S0 = vec2(3.4, 1.7); vec4 h = textureGrad(uStone, vec3(lay / S0, 2.0), lx / S0, ly / S0), big = textureGrad(uStone, vec3(lay.yx / vec2(9.6, 4.8) * 0.9, 1.0), lx.yx / vec2(9.6, 4.8) * 0.9, ly.yx / vec2(9.6, 4.8) * 0.9); g = h; float tone = h.a + 0.30 * (big.b - 0.5);
    slope = (h.rg - 0.5) * 3.0 * 1.15; colour = pow(vTint, vec3(1.0) + vec3(0.30, 0.75, 1.15) * (0.60 - tone) * 1.5) * (0.42 + 0.95 * tone); shade = mix(0.55, 1.0, smoothstep(0.05, 0.6, h.b)); smooth_ = 0.10 + 0.22 * h.b;
    // (Where the skin holds it, it is darker; salt has crept up its foot.)
    float foot_ = smoothstep(1.9, 0.5, vPos.y + 0.9 * (big.b - 0.5)); colour = mix(colour, SALT * (0.55 + 0.6 * h.a), foot_ * 0.55 * smoothstep(0.30, 0.62, h.a + 0.3 * big.b)); colour *= mix(vec3(0.62, 0.50, 0.44), vec3(1.0), smoothstep(0.30, 0.75, 0.5 + 0.5 * dot(n, normalize(vec3(-vPos.x, ${f(BELLY.middle)} - vPos.y, 0.0) + 1e-4))));
  } else if (salt) {
    vec2 S0 = vec2(2.4, 1.2); vec4 h = textureGrad(uStone, vec3(lay / S0, 3.0), lx / S0, ly / S0); g = h; slope = (h.rg - 0.5) * 0.55; colour = vec3(0.86, 0.800, 0.735) * (0.62 + 0.50 * h.a); shade = mix(0.85, 1.0, h.b); smooth_ = 0.55 + 0.35 * h.b; clear_ = 0.42; if (dist < 5.0) { float one = dice_(floor(lay * 90.0)); glint_ = step(0.985, one) * smoothstep(5.0, 1.5, dist) * pow(0.5 + 0.5 * sin(one * 9000.0 + dot(v, vec3(23.0, 17.0, 19.0))), 6.0); }
  } else {
    if (bronze) {
      vec4 b = textureGrad(uSkins, vec3(vLay * vec2(0.9, 0.35), 3.0), lx * vec2(0.9, 0.35), ly * vec2(0.9, 0.35)), e = textureGrad(uSkins, vec3(vLay * 2.6, 1.0), lx * 2.6, ly * 2.6); float runs = clamp(0.70 + 1.9 * (b.a - 0.5) + 0.5 * (e.a - 0.5), 0.0, 1.0);
      colour = mix(vec3(0.150, 0.105, 0.062), mix(vec3(0.110, 0.225, 0.180), vec3(0.260, 0.420, 0.345), clamp(1.6 * (e.a - 0.3) + 0.5 * (b.r - 0.5), 0.0, 1.0)), runs); smooth_ = mix(0.75, 0.18, runs); slope = (b.rg - 0.5) * 0.35 + (e.rg - 0.5) * 0.30 * runs;
    }
    // Whatever has lain here for a hundred years: sand on all that looks up, salt that has crept up from the floor.
    vec4 fine = textureGrad(uSkins, vec3(vPos.xz * 1.7, 1.0), px.xz * 1.7, py.xz * 1.7), slow = textureGrad(uStone, vec3((vPos.xz + vPos.y) / vec2(9.6, 4.8) * 2.1, 1.0), (px.xz + px.y) / vec2(9.6, 4.8) * 2.1, (py.xz + py.y) / vec2(9.6, 4.8) * 2.1); if (dot(n, v) < 0.0) n = -n;
    float veil = smoothstep(0.45, 0.95, n.y) * clamp(0.30 + 2.6 * (slow.b - 0.42) + 0.5 * (fine.a - 0.5), 0.0, 0.92) * (vHow.w > 0.02 ? 1.0 : 0.0), crept = smoothstep(0.62, 0.95, slow.b + 0.34 * smoothstep(1.3, 0.1, vPos.y) + 0.30 * (g.a - 0.5)) * 0.75 * (vHow.w > 0.02 ? 1.0 : 0.0);
    colour = mix(colour, SALT * (0.45 + 0.65 * fine.a), crept); colour = mix(colour, DUST * (0.80 + 0.40 * fine.a), veil); slope = mix(slope, vec2(dot(T, vec3(fine.r - 0.5, 0.0, fine.g - 0.5)), dot(B, vec3(fine.r - 0.5, 0.0, fine.g - 0.5))) * 0.42, max(veil, crept * 0.5)); smooth_ *= 1.0 - max(veil, crept);
  }
`;
/** The skin before the sun; and the bright day in the hole. */
const GLOWS = /* glsl */`glows = vec3(0.0); if (hide) glows = through_(thick) * behind_(turn_, vPos.z) * uSkyTint * 0.62;
`;
/** One's own lamp, as in an abandoned haven: what its light meets lies in it, what is turned away gets what the walls throw back (that has been worked out for lamps that stand everywhere, `lamps`). The shadow of the aircraft, on either of the two lights. The shaft of daylight, straight and thrown back from the sand; and the red dusk in the air between here and there. */
const LAST = /* glsl */`  c += colour * shade * (used_(sky) - sky); { vec2 open2 = beside(vPos); vec3 to_ = transpose(mat3(uRoom)) * (uLantern.xyz - uRoom[3].xyz) - vPos; float q = dot(to_, to_); to_ /= max(sqrt(q), 1e-3);
    vec3 own_ = LAMP * uLampTint * uLantern.w * cage(-to_) / (0.62 + 0.80 * exp(-0.55 * q) + pow(q, 0.88)); float faces = smoothstep(-0.04, 0.14, dot(n, to_)), thin_ = hide ? 0.20 * exp(-thick) : clear_ * 0.5;
    c += colour * shade * lamps * (LAMP * uLantern.w * 0.62 / (1.0 + 0.10 * q) - 1.0); c *= open2.x;
    c += own_ * mix(faces, 1.0, clear_) * (colour * (max(dot(N, to_), 0.0) + thin_) * mix(0.55, 1.0, shade) + smooth_ * (pow(max(dot(R, to_), 0.0), 26.0) * 0.75 + pow(max(dot(R, to_), 0.0), 6.0) * 0.12) + film * pow(max(dot(reflect(-v, vec3(0.0, 1.0, 0.0)), to_), 0.0), 240.0) * 9.0 + glint_ * 3.0) * open2.y;
    if (uFriend.w > 0.0) { vec3 f_ = transpose(mat3(uRoom)) * (uFriend.xyz - uRoom[3].xyz) - vPos; float r = dot(f_, f_); f_ /= max(sqrt(r), 1e-3); vec3 theirs = LAMP * uLampTint * uFriend.w * cage(-f_) / (0.62 + pow(r, 0.88)); c += theirs * smoothstep(-0.04, 0.14, dot(n, f_)) * (colour * max(dot(N, f_), 0.0) * mix(0.55, 1.0, shade) + smooth_ * pow(max(dot(R, f_), 0.0), 22.0)); }
    // The shaft.
    if (uBelly.z > 0.004) { vec2 s = inShaft(vPos); float lies = smoothstep(1.12, 0.55, s.x) * smoothstep(0.35, 1.2, s.y); vec3 light_ = uOut * sqrt(uBelly.z) * min(1.0, uBelly.z * 3.0); c += light_ * lies * open2.x * (colour * max(dot(N, FALLS), 0.0) * smoothstep(-0.05, 0.1, dot(n, FALLS)) * mix(0.6, 1.0, shade) * 2.6 + smooth_ * pow(max(dot(R, FALLS), 0.0), 14.0) * 1.5 + glint_ * 2.0);
      vec3 b_ = POOL + vec3(0.0, 0.55, 0.0) - vPos; float r = dot(b_, b_); b_ /= sqrt(r + 1e-3); vec3 h_ = BLOW - vPos; float u = dot(h_, h_); h_ /= sqrt(u + 1e-3); c += light_ * uBelly.z * colour * shade * (vec3(1.0, 0.80, 0.56) * 1.15 * max(0.35 + 0.65 * dot(N, b_), 0.0) / (1.6 + r * 0.55) + 2.4 * max(0.25 + 0.75 * dot(N, h_), 0.0) / (3.0 + u)) * mix(1.0, open2.x, 0.7); }
    if (film > 0.0) { vec3 W = normalize(vec3(0.006 * sin(vPos.x * 9.0 + uSeconds * 0.7) + 0.004 * sin(vPos.z * 17.0 - uSeconds * 0.9 + vPos.x * 5.0) + 0.008 * slope.x, 1.0, 0.006 * sin(vPos.z * 8.0 - uSeconds * 0.6) + 0.008 * slope.y)), M = reflect(-v, W); float f0 = 0.07 + 0.93 * pow(1.0 - max(dot(W, v), 0.0), 3.2); c = mix(c, mirrored(vPos, vec3(M.x, max(M.y, 0.02), M.z), uSkyTint) * open2.x, f0 * film * 0.92); }
    // (The bright day behind the hole, and what of it glows in its lips.)
    if (rim_ > 0.0) c += uOut * vec3(1.0, 0.34, 0.12) * rim_ * uBelly.z * 0.85; if (open_ > 0.0) c = mix(c, uOut * 5.5, open_);
    c = mix(c, uSkyTint * vec3(0.115, 0.028, 0.012) * (0.7 + 0.5 * behind_(0.4, 0.5 * (vPos.z + uEyeAt.z))) + uOut * uBelly.z * uBelly.z * vec3(0.062, 0.044, 0.028), (1.0 - exp(-dist * 0.030)) * (1.0 - open_)); }
`;
export const WHALE_HALL: Look = {
  ...PLAIN, sun: NO_SUN, unlit: true, panes: "false", ends: "0.0", dust: 0, foot: "vec3(0.70, 0.60, 0.56)", stones: "whale", paints: "none", moving: [1, 2, 3, 15],
  // (All that comes in has gone through sand and skin: it has no direction any more, and only their colour.)
  comes: (_, night) => { belly.night = night; return [belly.day, 0, 1]; },
  own: { head: HEAD, stuff: STUFF, glows: GLOWS, last: LAST, moves: { head: BEAT_GLSL, how: "return p + beats(p);" } },
  uniforms: () => ({ ...lanternUniforms, ...underUniforms, ...bellyUniforms }),
};
