// What is special about the houses in the sea for whoever draws them: old paint and limewash on the planks of ships, panes of old glass with the sea behind them, the net of light that water throws up onto a ceiling, and in the great room
// the light of the lens.
import { CLOUDS_GLSL } from "./clouds";
import { Vector4, type IUniform } from "three";
import { FIGURE, HALL, HELIX, HIGH, inBay, LENS, LIGHTS, LOOKOUT, LEAF_GAP, PLANK_DOOR, SEA, shell, SHIFT, UPPER, upTo, heightAt } from "../../inside/coast/shape";
import { BENCH_WINDOWS, BOATS } from "../../inside/coast/boats";
import { CABIN, LANTERN } from "../../inside/coast/hidden";
import { EYE, REST } from "../../inside/coast/rest";
import { f, type Look } from "./room.glsl";

/** So far below the floors the sea lies (m); and how much of the light out there one sees through old panes: eyes that are used to a room would see nothing but white. */
const LOW = 6.4, SEEN = 0.150; export const OUTSIDE = SEEN;
/** The great lamp, for every room that has a window: how far its lens is turned; how strongly it burns; whether it shines on her who points; to which side she points. (Whoever turns it writes here: works/coast.ts.) */
export const LAMP: IUniform = { value: new Vector4(0.9, 0, 0, 1) };
/** What one sees of its light out there: four beams that stand in the haze and go round, and under each a lane of light on the water, that wanders with it over the waves. By day only the lane is seen, where the lens throws the sun out again. `t`: how far off the water is (0: one looks into the sky); `z`: where the lamp is in the space of the room. */
const lampOut = (z: number): string => /* glsl */`uniform vec4 uLamp;
vec3 lampOut(vec3 from, vec3 d, float t) {
  float day = step(0.0, uSunAt.y) * (1.0 - uLamp.y); vec3 w = from - vec3(0.0, ${f(LENS.y)}, ${f(z)}), c = vec3(0.0); if (uLamp.y < 0.01 && day <= 0.0) return c;
  if (uLamp.y > 0.01) for (int k = 0; k < 4; k++) { float a = uLamp.x + float(k) * 1.5707963; vec3 b = normalize(vec3(sin(a), -0.012, cos(a))); float bd = dot(b, d), down = max(1.0 - bd * bd, 1e-4), e = dot(b, w), o = dot(d, w), s = (bd * e - o) / down, u = (e - bd * o) / down; if (s < 1.0 || u < 6.0 || t > 0.0 && s > t) continue; float R = 0.75 + 0.021 * u, x = length(w + d * s - b * u) / R; c += vec3(1.0, 0.85, 0.58) * uLamp.y * 0.40 * smoothstep(1.0, 5.0, s) * exp(-x * x * 1.7) * pow(min(R / sqrt(down), 12.0), 0.6) * exp(-u * 0.0045) * smoothstep(6.0, 9.0, u); }
  if (t > 0.0) { vec2 p = w.xz + d.xz * t; float r = length(p), by = mod(turnOf(vec2(p.y, p.x)) - uLamp.x + 0.78539816, 1.57079633) - 0.78539816, x = sin(by) * r / (1.6 + 0.034 * r); if (abs(x) < 2.2) { float spark = cloud(p * vec2(1.9, 1.9) + uSeconds * 0.9) * cloud(p * 0.63 - uSeconds * 0.55), near_ = smoothstep(9.0, 26.0, r) * exp(-r * 0.0030); c += exp(-x * x * 1.5) * near_ * (0.10 + 3.4 * spark * spark) * (vec3(1.0, 0.86, 0.60) * uLamp.y * 0.95 + uSunTint_ * day * 1.05); } }
  return c;
}
`;
/** (A room without a window knows nothing of it.) */
const NO_LAMP = "vec3 lampOut(vec3 from, vec3 d, float t) { return vec3(0.0); }\n";
const headOf = (lamp: string): string => /* glsl */`
${CLOUDS_GLSL}${lamp}/** The sky, whitish over the water; in it the sun, or the moon. */
vec3 skyward(vec3 d, float sharp) {
  float up = max(d.y, 0.0), to = max(dot(d, uSunAt), 0.0), low = 1.0 - smoothstep(0.0, 0.40, up), grey = dot(uSkyTint, vec3(0.3, 0.5, 0.2)); vec3 tone = mix(uSkyTint, vec3(grey), 0.42), c = tone * mix(vec3(0.70, 0.77, 0.86), vec3(1.14, 1.12, 1.08), low * low);
  if (sharp > 0.5) { vec2 q = d.xz / (up + 0.10); float veil = cloud(q * vec2(0.55, 1.3) + 3.0) * 0.6 + cloud(q * vec2(1.3, 3.1) + 9.0) * 0.4; c *= 1.0 + 0.34 * smoothstep(0.45, 0.85, veil) * (1.0 - low * 0.6); }
  return c + uSunTint_ * step(0.0, uSunAt.y) * (0.030 * low * pow(to, 5.0) + 0.050 * pow(to, 24.0) + 0.35 * pow(to, 400.0) + (uSunTint_.b > uSunTint_.r ? 0.20 * smoothstep(0.99550, 0.99575, to) * (0.75 + 0.45 * cloud(d.xy * 26.0 + d.z * 9.0)) : 9.0 * smoothstep(0.99985, 0.99995, to)) * sharp); // (the great pale moon, or the sun)
}
/** What one sees from a place in some direction over the sea. (The sky stands in it only twice, for whatever is called is copied there: once for the haze, once for what is seen, over the horizon or in the water.) */
vec3 overSea(vec3 from, vec3 d) {
  vec3 flat_ = normalize(vec3(d.x, 0.004, d.z)), haze = skyward(flat_, 0.0), c, n = vec3(0.0, 1.0, 0.0), look = d; float off = 0.0, t = 0.0, fine = 0.0, mid = 0.0, s = uSeconds; vec2 p = vec2(0.0); bool up = d.y > -0.0012;
  if (!up) {
    t = (from.y + ${f(LOW)}) / -d.y; off = t; p = from.xz + d.xz * t; fine = exp(-t * 0.020); mid = exp(-t * 0.0045);
    // Waves in five sizes: the farther off, the fewer of them can be told apart.
    vec2 g = 0.045 * vec2(0.31, 0.95) * cos(dot(p, vec2(0.31, 0.95)) * 0.42 + s * 0.9 + 2.0 * cloud(p * 0.06)) + 0.040 * vec2(-0.55, 0.83) * cos(dot(p, vec2(-0.55, 0.83)) * 0.93 + s * 1.35 + 3.0 * cloud(p * 0.11 + 5.0)) * mid;
    // (Their crests are longer than they are broad, and lie across the wind.)
    vec2 q = vec2(dot(p, vec2(0.92, -0.39)) * 0.42, dot(p, vec2(0.39, 0.92)) * 1.25 - s * 0.75) + 0.7 * cloud(p * 0.35); float o = cloud(q); g += ((cloud(q + vec2(0.0, 0.3)) - o) * vec2(0.39, 0.92) + (cloud(q + vec2(0.3, 0.0)) - o) * vec2(0.45, -0.19)) * 0.52 * mid; q = vec2(dot(p, vec2(0.80, 0.60)) * 1.3, dot(p, vec2(-0.60, 0.80)) * 3.6 - s * 1.5); o = cloud(q); g += (cloud(q + vec2(0.0, 0.3)) - o) * vec2(-0.60, 0.80) * 0.34 * fine;
    n = normalize(vec3(-g.x, 1.0, -g.y)); look = reflect(d, n); look.y = abs(look.y) + 0.01; look = normalize(look);
  }
  vec3 seen = skyward(look, up ? 1.0 : 0.0);
  if (up) {
    c = seen;
    // Far out some rocks stand in the water, paler than one would think.
    float a = turnOf(vec2(-d.z, d.x)); vec3 at = vec3(-0.62, 0.31, 1.02), wide = vec3(0.060, 0.034, 0.085), high = vec3(0.034, 0.023, 0.041), x = (a - at) / wide, jag = 0.5 + 0.5 * sin(a * vec3(41.0, 67.0, 33.0) + vec3(1.0, 2.6, 0.4)) * sin(a * vec3(97.0, 143.0, 71.0) + 1.0), fine3 = abs(sin(a * vec3(263.0, 391.0, 217.0)) * sin(a * vec3(611.0, 503.0, 459.0) + 2.0)), top = high * (1.0 - pow(abs(x), vec3(2.6))) * (0.36 + 0.72 * jag * jag + 0.20 * fine3); float rock = smoothstep(-0.0015, 0.0015, max(top.x, max(top.y, top.z)) - d.y);
    c = mix(c, mix(uSkyTint * vec3(0.34, 0.37, 0.42), haze, 0.52), rock);
  } else {
    float edge = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, -d), 0.0, 1.0), 5.0), rough = 0.004 + 0.034 * (1.0 - mid * 0.6 - fine * 0.3);
    vec3 deep = uSkyTint * vec3(0.040, 0.092, 0.100) + uSunTint_ * max(uSunAt.y, 0.0) * vec3(0.0010, 0.0060, 0.0062) * (0.7 + 0.6 * cloud(p * 0.05)); c = deep * (1.0 - edge) + seen * edge * 0.92;
    // The path of the sun: far out one band of light, nearer thousands of sparks.
    vec3 h = normalize(uSunAt - d); float k = max(dot(n, h), 0.02), lean = (1.0 - k * k) / (k * k), shine = exp(-lean / rough) / (rough * 22.0) * step(0.0, uSunAt.y); float spark = cloud(p * 5.0 + s * 1.7) * cloud(p * 7.3 - s * 1.3); shine *= mix(1.0, 9.0 * spark * spark * 3.0, max(fine, 0.55 * mid)); c += uSunTint_ * min(shine, 6.0) * (0.10 + 0.9 * edge);
    float crest = smoothstep(0.70, 0.86, cloud(p * vec2(0.13, 0.34) + s * 0.05) * 0.6 + cloud(p * vec2(0.9, 2.1) + s * 0.4) * 0.4) * mid; c = mix(c, uSkyTint * 0.75 + uSunTint_ * 0.05, 0.40 * crest);
    c = mix(c, haze * vec3(0.93, 0.96, 1.0), (1.0 - exp(-t * 0.0011)) * 0.92);
  }
  return c + lampOut(from, d, off);
}
/** A window of small panes. Each was blown by itself: it sits a little crooked, has waves in it and a tint of its own, and salt in its corners. (lay: where on the window; cell: how large a pane is.) Its waves bend what is behind it: which way one looks through it. */
vec3 bentBy(vec3 v, vec3 T, vec3 B, vec2 lay, vec2 cell) { vec2 q = lay / cell, i = floor(q), w = q - i; float a = die(i + 3.0), b = die(i + 17.0); vec2 wave = vec2(cloud(lay * vec2(7.0, 2.6) + a * 40.0) - 0.5, cloud(lay * vec2(3.1, 8.0) + b * 40.0) - 0.5) * 0.013 + (vec2(a, b) - 0.5) * 0.034 + (w - 0.5) * (die(i + 29.0) - 0.35) * 0.030; return normalize(-v + T * wave.x + B * wave.y); }
/** And what becomes of that (c) on its way through the pane. */
vec3 throughGlass(vec3 c, vec3 v, vec2 lay, vec2 cell, vec4 g) {
  vec2 q = lay / cell, i = floor(q), w = q - i, e2 = min(w, 1.0 - w) * cell; float a = die(i + 3.0), b = die(i + 17.0), e = min(e2.x, e2.y), o = min(e, max(e2.x, e2.y) * 0.45); c *= ${f(SEEN)};
  vec3 tint = b > 0.90 ? vec3(0.80, 1.0, 0.92) : a > 0.93 ? vec3(1.0, 0.90, 0.68) : mix(vec3(0.95, 1.0, 0.98), vec3(1.0, 0.98, 0.93), a); c *= tint * (0.86 + 0.14 * b);
  float salt = clamp(0.10 + 0.75 * exp(-o * 26.0) + 0.55 * smoothstep(0.52, 0.85, cloud(lay * 3.1 + 7.0) * 0.65 + cloud(lay * 11.0) * 0.35) + 0.35 * (g.a - 0.5), 0.0, 0.9); vec3 milk = (uSkyTint * 0.62 + uSunTint_ * 0.030 * (0.4 + 1.6 * pow(max(dot(-v, uSunAt), 0.0), 3.0))) * ${f(SEEN)}; c = mix(c, milk, salt * 0.55);
  return c * mix(0.30, 1.0, smoothstep(0.004, 0.022, e));
}
/** The net of light that moving water throws onto what is over it. */
float net(vec2 p) {
  float t = uSeconds * 0.34; vec2 w = 0.55 * vec2(cloud(p * 0.9 + vec2(t * 0.7, 3.0)), cloud(p * 0.9 + vec2(9.0, -t * 0.6))); vec2 q = p * 1.55 + w * 1.6; float a = 1.0 - abs(cloud(q + vec2(t, -t * 0.4)) * 2.0 - 1.0), b = 1.0 - abs(cloud(mat2(0.8, -0.6, 0.6, 0.8) * q * 1.35 + vec2(-t * 0.8, t * 0.5) + 17.0) * 2.0 - 1.0);
  a *= a; a *= a; b *= b; b *= b; return 0.75 * a * a + 0.55 * b * b + 2.2 * a * b * a * b;
}
vec3 bands(float x) { return clamp(vec3(1.5 - abs(x * 4.0 - 0.9), 1.5 - abs(x * 4.0 - 2.0), 1.5 - abs(x * 4.0 - 3.1)), 0.0, 1.0); }
`;
/** Once the stuff of a place is known: every plank has the paint of the ship it comes from, or what is left of it; limewash is worn off by hands and salt; pitch in the seams of the floor. */
const STUFF = /* glsl */`
#ifndef MOVES
  if (vHow.x > 9.5 && vHow.x < 10.5) {
    float row = floor(lay.y / 0.24), way = lay.x / 4.8 + 0.381 * floor(lay.y / 2.4) - fract(mod(row, 10.0) * 0.618 + 0.13), who = die(vec2(floor(way) * 3.0, row)), some = die(vec2(row, floor(way) + 7.0)), dark = step(vTint.r, 0.30);
    vec3 paint = who < 0.12 ? vec3(0.185, 0.270, 0.240) : who < 0.25 ? vec3(0.58, 0.565, 0.51) : who < 0.31 ? vec3(0.245, 0.100, 0.075) : who < 0.40 ? vec3(0.115, 0.170, 0.215) : vec3(0.40, 0.265, 0.115);
    if (who < 0.46) { float left = textureGrad(uStone, vec3(lay * vec2(0.17, 0.53) + some, 3.0), lx * vec2(0.17, 0.53), ly * vec2(0.17, 0.53)).a + (g.b - 0.62) * 0.55 + (textureGrad(uStone, vec3(lay * 0.9, 2.0), lx * 0.9, ly * 0.9).a - 0.5) * 0.6, there = smoothstep(0.44, 0.60, left + 0.30 * some - 0.14); colour = mix(colour, paint * (0.55 + 0.75 * g.a) * mix(1.0, 0.55, dark), there * mix(0.80, 0.55, dark)); }
  } else if (vHow.x > 10.5 && vHow.x < 11.5) { float pitch = smoothstep(0.24, 0.10, g.a); colour = mix(colour * vec3(1.0, 0.985, 0.95), vec3(0.018, 0.015, 0.013), pitch); smooth_ = mix(smooth_ * (0.6 + 0.8 * g.a), 0.42, pitch); shade = mix(max(shade, 0.8), 1.0, pitch); }
  else if (vHow.x > 11.5 && vHow.x < 12.5) {
    vec4 s = textureGrad(uStone, vec3(lay / vec2(4.8, 2.4) + vec2(0.381 * floor(lay.y / 2.4), 0.0), 0.0), lx / vec2(4.8, 2.4), ly / vec2(4.8, 2.4)); float high = vPos.y < ${f(HALL.under - 0.1)} && abs(n.y) < 0.6 ? vPos.y : 9.0;
    float hand = 0.17 * exp(-(high - 1.12) * (high - 1.12) * 5.0) + 0.22 * smoothstep(0.75, 0.0, high), old = textureGrad(uStone, vec3(lay * vec2(0.13, 0.37) + 0.31, 3.0), lx * vec2(0.13, 0.37), ly * vec2(0.13, 0.37)).a * 0.62 + textureGrad(uStone, vec3(lay * 0.33 + 0.11, 2.0), lx * 0.33, ly * 0.33).a * 0.50 + (s.b - 0.60) * 0.34 + (textureGrad(uStone, vec3(lay * 2.1, 3.0), lx * 2.1, ly * 2.1).a - 0.5) * 0.16, off2 = smoothstep(0.60, 0.68, old + hand);
    float st = 0.56 + (s.a - 0.56) * 0.7; vec3 bare = pow(vec3(0.335, 0.262, 0.185), vec3(1.0) + vec3(0.35, 0.80, 1.20) * (0.56 - st) * 1.3) * (0.50 + 0.90 * st); colour = mix(colour, bare, off2 * 0.93); slope = mix(slope, (s.rg - 0.5) * 3.0 * vHow.w, off2); shade = mix(shade, mix(0.42, 1.0, smoothstep(0.02, 0.62, s.b)), off2 * 0.8);
    colour += vec3(0.16, 0.165, 0.16) * smoothstep(0.52, 0.75, g.a + 0.25 * smoothstep(1.0, 0.1, high) - 0.1) * smoothstep(1.2, 0.2, high);
  }
#endif
`;
/** At the end: what is no wall at all: the open sea, water under the house, panes. */
const STILL = /* glsl */`
  // (The open sea, a clear pane and a dull one: what is seen through all three is worked out in one place.)
  if (vHow.z > 0.93 && vHow.z < 0.97) {
    bool open_ = vHow.z > 0.96, dull = !open_ && vHow.z > 0.95; vec2 cell = vHow.y < 0.36 ? vec2(0.3467, 0.4357) : vec2(0.380, 0.3833), at = vLay + vec2(20.0) * cell; vec3 tx = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0)), ty = cross(n, tx), d = open_ || dull ? -v : bentBy(v, tx, ty, at, cell);
    if (dull) c = (uSkyTint * mix(vec3(1.15, 1.02, 0.86), vec3(1.05), smoothstep(-0.10, 0.06, -v.y)) + uSunTint_ * 0.05 + lampOut(vPos, -v, 0.0)) * ${f(SEEN * 1.15)} * (0.75 + 0.5 * g.a); else { c = overSea(vPos, d); c = open_ ? c * ${f(SEEN * 1.12)} : throughGlass(c, v, at, cell, g); }
  }
  else if (vHow.z > 0.97 && vHow.z < 0.98) {
    // The water under the house: dark, but for the light that comes in between the piles from the sea.
    vec2 q = vPos.xz; float s2 = uSeconds; vec2 w2 = 0.10 * vec2(cos(q.x * 2.1 + q.y * 0.7 + s2 * 1.1), cos(q.y * 2.4 - q.x * 0.6 - s2 * 0.9)) + (vec2(cloud(q * 2.7 + vec2(s2 * 0.5, 0.3)), cloud(q * 2.7 + vec2(4.0, s2 * 0.6))) - 0.5) * 0.36; vec3 W = normalize(vec3(-w2.x, 1.0, -w2.y)), M = reflect(-v, W); float f0 = 0.03 + 0.97 * pow(1.0 - max(dot(W, v), 0.0), 4.0), side = smoothstep(0.75, 0.10, M.y), lines = net(q * 0.75);
    float day = 0.25 + 0.75 * smoothstep(0.3, 0.8, cloud(q * 0.55 + 3.0)); c = (uSkyTint * vec3(0.045, 0.115, 0.110) + uSunTint_ * max(uSunAt.y, 0.0) * vec3(0.004, 0.015, 0.014)) * (0.25 + 0.75 * lines) * day * ${f(SEEN)} + uSkyTint * vec3(0.92, 1.0, 1.0) * (0.03 + 1.15 * side * side) * f0 * ${f(SEEN)} + lamps * 0.22 * f0;
  }
`;
/** And brass, and balls of glass. */
const LAST = /* glsl */`
  if (skin == 1 && vHow.z > 0.44 && vHow.z < 0.56 && vTint.r > vTint.b * 1.6) {
    // Brass: it has hardly a colour of its own, it shows what is round it: here a window, there a flame, and else the dark.
    vec3 sw = normalize(sd + vec3(0.0, 0.25, 0.0)), all = sky + lamps + sun; float k = dot(R, sw) * 0.5 + 0.5, l2 = max(dot(R, normalize(ld + 1e-4)), 0.0), rub = 0.75 + 0.5 * g.a; float streak = 0.55 + 0.9 * smoothstep(0.35, 0.75, cloud(vPos.xy * vec2(3.0, 40.0) + vPos.z * 21.0)); vec3 metal = mix(vTint, vec3(dot(vTint, vec3(0.4, 0.4, 0.2))), 0.22) * 1.25; c = metal * rub * (all * 0.20 + (sky * 5.0 + sun * 2.6) * smoothstep(0.66, 0.97, k + 0.08 * (g.a - 0.5)) * streak + lamps * (3.4 * pow(l2, 12.0) * streak + 0.35 * l2) + sky * 0.9 * smoothstep(0.1, 0.95, R.y) + uSunTint_ * lit * (0.05 + 1.3 * pow(max(dot(R, uSunAt), 0.0), 50.0))) + (sky + lamps) * edge * 0.35;
  }
#ifndef MOVES
  else if (vHow.z > 0.605 && vHow.z < 0.62) {
    // A ball of glass: in its middle one looks through it, at its rim through a hand's breadth of it, green as the sea; and a window stands in it, small and bent.
    float rim = 1.0 - max(dot(N, v), 0.0); vec3 back = refract(-v, N, 0.72), sw = normalize(sd + vec3(1e-4, 0.12, 0.0)), sx = normalize(cross(vec3(0.0, 1.0, 0.0), sw)), sy = cross(sw, sx), glass = pow(clamp(vTint * 4.2, 0.02, 1.0), vec3(mix(0.45, 1.9, pow(rim, 1.3))));
    vec3 all = sky + lamps + sun, there = all * vec3(0.34, 0.285, 0.22) * (0.55 + 0.45 * back.y) + uSkyTint * ${f(SEEN * 0.8)} * smoothstep(0.70, 0.92, dot(back, sw)); vec2 q = vec2(dot(R, sx), dot(R, sy)) / 0.34, bars_ = abs(fract(q * 1.5) - 0.5); float win = step(0.0, dot(R, sw)) * smoothstep(1.0, 0.86, max(abs(q.x), abs(q.y))) * smoothstep(0.02, 0.09, min(bars_.x, bars_.y) );
    c = there * glass * 1.25 + glass * uSunTint_ * lit * 0.05 * (0.3 + rim) + win * (uSkyTint * ${f(SEEN * 0.34)} + all * 0.4) + lamps * 2.2 * pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 120.0) + all * 0.35 * edge + uSunTint_ * lit * 1.4 * pow(max(dot(R, uSunAt), 0.0), 260.0);
  }
#endif
`;

// --- The great room ----------------------------------------------------------------------------------------------------------------
const STEP = HALL.step, [d0, y0, d1, y1] = [shell(HALL.sill), HALL.sill, shell(heightAt(upTo(HALL.sill) + UPPER.long)), heightAt(upTo(HALL.sill) + UPPER.long)], L = Math.hypot(d1 - d0, y1 - y0), ex = (d1 - d0) / L, ey = (y1 - y0) / L;
const HALL_SUN = /* glsl */`
vec2 hole(vec3 q) { return vec2(9.0, 0.0); }
/** Bars and putty stop some of it; their shadow is soft, the softer the farther it falls. */
float barred(vec2 at, vec2 cell, float t) { vec2 q = at / cell, d = abs(q - floor(q + 0.5)) * cell; float pen = 0.012 + 0.0055 * t; vec2 k = 1.0 - 0.026 / (0.026 + pen) * (1.0 - smoothstep(0.013, 0.013 + pen * 1.6, d)); return k.x * k.y; }
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0; vec3 s = uSunAt; float sh = max(length(s.xz), 1e-3), t = 0.0;
  // The half deck, the lens with its table, the mast, and the band of steps that winds round it.
  if (p.y < ${f(HALL.under)}) { float u = (${f(HALL.under)} - p.y) / s.y; vec3 q = p + s * u; float r = length(q.xz), a = turnOf(vec2(-q.z, -q.x)); if (r < ${f(shell(HALL.under) + 0.1)} && abs(a) < ${f(Math.PI - HIGH.from)}) return 0.0; }
  float b = dot(p.xz, s.xz) / (sh * sh), near2 = dot(p.xz, p.xz) - b * b * sh * sh, clear = 1.0; if (b < 0.0) { float u = -b, y = p.y + s.y * u, d = sqrt(max(near2, 0.0)), pen = 0.02 + 0.005 * u; if (y < 5.4) clear *= smoothstep(${f(HELIX.mast)} - pen, ${f(HELIX.mast)} + pen, d); else if (y < ${f(LENS.high)}) clear *= mix(0.45, 1.0, smoothstep(${f(LENS.r)} - pen * 2.0, ${f(LENS.r)} + pen, d)); }
  if (p.y < ${f(HALL.deck)}) for (int i = 0; i < 2; i++) { float R = i == 0 ? 1.75 : 0.95, h = R * R - near2; if (h <= 0.0) continue; float w = sqrt(h) / sh; for (int j = 0; j < 2; j++) { float u = -b + (j == 0 ? w : -w); if (u < 0.12) continue; vec3 q = p + s * u; if (q.y > ${f(HALL.deck)}) continue; float a = turnOf(vec2(q.z, q.x)) - ${f(HELIX.from)}, h1 = mod(a, 6.2831853) * ${f(HALL.deck / (HELIX.to - HELIX.from))}, turn = ${f(HALL.deck * 2 * Math.PI / (HELIX.to - HELIX.from))}, e = q.y - h1; e = min(abs(e), abs(e - turn)); float thick = 0.10 + 0.45 * s.y; clear *= smoothstep(thick - 0.05, thick + 0.05, e); } }
  if (clear <= 0.0) return 0.0;
  // Out through one of the great windows, as deep as they lie in the wall ...
  { float R = ${f(HALL.r)}, c = dot(p.xz, p.xz) - R * R, o = dot(p.xz, s.xz), h = o * o - sh * sh * c; if (h > 0.0) { t = (-o + sqrt(h)) / (sh * sh); vec3 q = p + s * t; if (q.y < 4.25) { float k = floor(turnOf(vec2(q.z, q.x)) / ${f(STEP)} + 0.5); k = k < 0.0 ? k + 16.0 : k; bool land = k > 0.5 && k < 1.5; if (land || k > ${f(SEA[0] - 0.5)} && k < ${f(SEA[4] + 0.5)}) {
    vec2 out_ = vec2(sin(k * ${f(STEP)}), cos(k * ${f(STEP)})), right = vec2(-out_.y, out_.x); float go = max(dot(s.xz, out_), 1e-3), t1 = (${f(LIGHTS.glass)} - dot(p.xz, out_)) / go, t0 = (${f(shell(2) - 0.03)} - dot(p.xz, out_)) / go; vec3 q1 = p + s * t1, q0 = p + s * t0; vec4 w = land ? vec4(${f(LOOKOUT.half)}, ${f(LOOKOUT.sill)}, ${f(LOOKOUT.high)}, 0.3) : vec4(${f(LIGHTS.half)}, ${f(LIGHTS.sill)}, ${f(LIGHTS.high)}, 0.3);
    vec2 x = vec2(dot(q0.xz, right), dot(q1.xz, right)), y = vec2(q0.y, q1.y) - w.y, bow = w.z - w.x * 0.35 * x * x / (w.x * w.x); float pen = 0.010 + 0.005 * t; vec2 in_ = smoothstep(w.x + pen, w.x - pen, abs(x)) * smoothstep(-pen, pen, y) * smoothstep(bow + pen, bow - pen, y); return in_.x * in_.y * clear * (land ? 0.7 : barred(vec2(x.y + ${f(LIGHTS.half)}, y.y), vec2(0.380, 0.3833), t)) * 0.86; } return 0.0; } } }
  // ... or through one of those in the slope. (Which one: that takes two guesses, for the wall leans inwards.)
  float k = 0.0, along = -1.0, side = 9.0; { float R = 5.7, c = dot(p.xz, p.xz) - R * R, o = dot(p.xz, s.xz), h = o * o - sh * sh * c; t = h > 0.0 ? (-o + sqrt(h)) / (sh * sh) : 3.0; }
  for (int i = 0; i < 3; i++) { vec3 q = p + s * t; k = floor(turnOf(vec2(q.z, q.x)) / ${f(STEP)} + 0.5); vec2 out_ = vec2(sin(k * ${f(STEP)}), cos(k * ${f(STEP)})); vec2 a = vec2(dot(p.xz, out_), p.y), d = vec2(dot(s.xz, out_), s.y), m = vec2(${f(ey)}, ${f(-ex)}); float go = dot(d, m); if (go < 0.02) return 0.0; t = dot(vec2(${f(d0)}, ${f(y0)}) - a, m) / go; q = p + s * t; along = dot(vec2(dot(q.xz, out_), q.y) - vec2(${f(d0)}, ${f(y0)}), vec2(${f(ex)}, ${f(ey)})); side = dot(q.xz, vec2(-out_.y, out_.x)); }
  if (t < 0.05) return 0.0; float pen = 0.012 + 0.005 * t, bow = ${f(UPPER.long)} - ${f(UPPER.half * 0.5)} * side * side / ${f(UPPER.half ** 2)};
  return smoothstep(${f(UPPER.half)} + pen, ${f(UPPER.half)} - pen, abs(side)) * smoothstep(-pen, pen, along) * smoothstep(bow + pen, bow - pen, along) * barred(vec2(side + ${f(UPPER.half)}, along), vec2(0.3467, 0.4357), t) * clear * 0.86;
}
`;
/** How far down the four beams of the lens go: so that one of them falls on her who points. */
export const DIPS = (LENS.y - FIGURE.y) / FIGURE.z;
const HALL_HEAD = headOf(lampOut(0)) + /* glsl */`
/** What the lens throws onto a place that looks to N: four beams, and by day the colours of its prisms. */
vec3 fromLens(vec3 p, vec3 N) {
  vec3 q = p - vec3(0.0, ${f(LENS.y)}, 0.0); float l = max(length(q), 0.5), h = length(q.xz), slope = q.y / max(h, 0.3); vec3 w = q / l; float face = clamp(dot(N, -w) * 1.6, 0.0, 1.0); if (face <= 0.0 || h < 1.3) return vec3(0.0);
  float a = turnOf(vec2(q.z, q.x));
  // (What lies under the half deck gets none of it.)
  if (p.y < ${f(HALL.under)}) { float r = h * ${f(LENS.y - HALL.under)} / (${f(LENS.y)} - p.y), b = abs(turnOf(vec2(-q.z, -q.x))); if (b < ${f(Math.PI - HIGH.from)} && r < 7.8) return vec3(0.0); }
  float by = mod(a - uLamp.x + 0.78539816, 1.57079633) - 0.78539816, R = 0.60 + 0.030 * h; vec2 off = vec2(sin(by) * h, (q.y + ${f(DIPS)} * h * cos(by)) * 0.95) / R; float rr = length(off); vec3 c = vec3(0.0);
  if (rr < 1.25) { vec3 rim = smoothstep(vec3(1.14), vec3(0.80), rr * mix(vec3(0.955, 1.0, 1.05), vec3(0.98, 1.0, 1.02), uLamp.y)); float rings = 0.80 + 0.20 * cos(rr * 30.0) * smoothstep(0.15, 0.35, rr) + 0.45 * exp(-rr * rr * 9.0); c = rim * rings * face * (uLamp.y * vec3(1.95, 1.44, 0.84) + uSunTint_ * step(0.0, uSunAt.y) * 0.060 * (1.0 - uLamp.y)); }
  // Colours: short arcs in rows, one over the other, each from one prism. They come with the sun, and wander as the lens turns.
  if (uSunAt.y > 0.0) {
    float cell = (a - uLamp.x) / 0.3926991, row = floor(slope / 0.27); cell += 0.21 + 0.37 * row; float i = floor(cell), dice = die(vec2(mod(i, 16.0), row + 20.0)), x = (fract(cell) - 0.5) / 0.34, y = (fract(slope / 0.27) - 0.25 - 0.35 * dice - 0.10 * x * x) / (0.16 + 0.16 * dice); if (dice > 0.42 && abs(x) < 1.0 && y > 0.0 && y < 1.0) c += bands(y) * uSunTint_ * 0.024 * smoothstep(1.0, 0.55, abs(x)) * smoothstep(0.0, 0.14, y) * smoothstep(1.0, 0.86, y) * (0.35 + 0.65 * dice) * face * (0.55 + 0.45 * dot(w.xz, -normalize(uSunAt.xz + 1e-4)));
  }
  return c;
}
`;
const doorAt = inBay(2)(0, 1.18, shell(1.2)), HALL_STILL = STILL + /* glsl */`
  if (vHow.z < 0.605 || vHow.z > 0.98) {
    float r = length(vPos.xz);
    // The sea throws its light up through the windows: onto the planks under the deck, and high up where the ribs meet.
    float under = smoothstep(4.0, 4.6, vPos.y) * step(vPos.y, 4.66) * smoothstep(0.25, -0.3, n.y) * smoothstep(-0.5, -2.0, vPos.z), crown = smoothstep(7.6, 9.6, vPos.y) * 0.55, wall = smoothstep(2.4, 3.6, vPos.y) * step(vPos.y, 4.62) * step(abs(n.y), 0.5) * smoothstep(-0.8, -3.0, vPos.z) * 0.5, much = max(max(under * (0.35 + 0.65 * smoothstep(2.0, 7.6, r)), wall), crown);
    if (much > 0.01) c += colour * shade * net(vPos.xz * 0.9 + vec2(0.0, vPos.y * 0.7)) * much * (uSkyTint * 0.030 + uSunTint_ * max(uSunAt.y, 0.0) * 0.075);
    // Behind one of the two plank doors a lamp burns: it shines through a knot-hole, and along the cracks. Behind the other one there is nothing.
    if (skin == 1 && vTint.r > 0.85 && vPos.x * uLamp.w < 0.0) c = vec3(0.004, 0.003, 0.002); { vec3 e = vPos - vec3(${f(doorAt[0])} * uLamp.w, ${f(doorAt[1])}, ${f(doorAt[2])}); vec2 out_ = vec2(${f(Math.sin(2 * STEP))} * uLamp.w, ${f(Math.cos(2 * STEP))}); float deep = dot(vPos.xz, out_) - ${f(shell(1.2))}; if (deep > 0.012 && deep < 0.45 && dot(e, e) < 2.0 && dot(n.xz, out_) > -0.5) c += colour * vec3(1.0, 0.60, 0.27) * 1.1 * smoothstep(0.012, 0.04, deep) * (0.7 + 0.3 * sin(uSeconds * 7.3) * sin(uSeconds * 4.1)); }
    // From her breast one last piece of it goes down to the wall, and lies there on a door.
    if (uLamp.z > 0.0) { vec3 o = vec3(${f(doorAt[0])} * uLamp.w, ${f(doorAt[1])}, ${f(doorAt[2])}), e = vPos - o; float d = length(e * vec3(1.0, 0.62, 1.0)); if (d < 0.8 && r > 7.0) { vec3 rim = smoothstep(vec3(0.60), vec3(0.42), d * vec3(0.93, 1.0, 1.08)); c += (colour * shade + 0.02) * rim * (0.60 + 0.35 * net(vPos.xy * 1.5)) * uLamp.z * (vec3(1.0, 0.80, 0.52) * mix(0.9, 2.3, uLamp.y) + uSunTint_ * 0.05); } }
  }
`, HALL_LAST = LAST + /* glsl */`
  if (vHow.z < 0.605 || vHow.z > 0.98) c += (colour * shade + smooth_ * 0.10) * fromLens(vPos, N);
`;
const [leafL, leafR] = [2, 14].map((k) => inBay(k)(-PLANK_DOOR.half, 0, shell(1)));
export const COAST_HALL: Look = { moving: [1, 13],
  sun: HALL_SUN, within: `length(p.xz) < ${f(HALL.r + 0.6)}`, panes: "false", dust: 0.0042, ends: `smoothstep(0.0, 0.5, vW.y) * smoothstep(${f(HALL.r)}, ${f(HALL.r - 0.4)}, length(vW.xz))`, stones: "coast", clouds: true, paints: "coast",
  own: { head: HALL_HEAD, stuff: STUFF, still: HALL_STILL, last: HALL_LAST, moves: { head: "uniform vec2 uLeaf; // how far the plank door stands open (radians), and which it is\n", how: `float k = floor(free) - 5.0; if (abs(k - uLeaf.y) < 0.5) { vec2 o = k < 0.5 ? vec2(${f(leafL[0])}, ${f(leafL[2])}) : vec2(${f(leafR[0])}, ${f(leafR[2])}), d = p.xz - o; float c = cos(uLeaf.x), s = sin(uLeaf.x); p.xz = o + vec2(c * d.x + s * d.y, -s * d.x + c * d.y); }
    // (On the other side, where nothing is, it fills its frame: no line may tell of a door that is none.)
    else { vec2 side_ = k < 0.5 ? vec2(${f(-Math.cos(2 * STEP))}, ${f(Math.sin(2 * STEP))}) : vec2(${f(-Math.cos(14 * STEP))}, ${f(Math.sin(14 * STEP))}); p.xz += side_ * dot(p.xz, side_) * ${f((LEAF_GAP + 0.002) / PLANK_DOOR.half)}; if (p.y > ${f(PLANK_DOOR.high - 0.02)}) p.y += ${f(LEAF_GAP + 0.002)}; else if (p.y < 0.02) p.y -= ${f(LEAF_GAP + 0.002)}; if (aTint.r > 0.85 && aHow.x < 1.5) p.xz += normalize(p.xz) * 0.025; else if (aHow.x > 12.5) p.xz += normalize(p.xz) * 0.012; }` } },
  uniforms: () => ({ uLamp: LAMP, uLeaf: { value: new Vector4(0, 0, 0, 0) } }),
  reach: (x, y, z, t) => { const r = Math.hypot(x, z), a = Math.abs(Math.atan2(-x, -z)); return t > 1 && (y < 0 || r > shell(Math.max(0, y)) - 0.05 && y < HALL.sill || y < HALL.deck && y > HALL.deck - 0.3 && a < Math.PI - HIGH.from && r > HELIX.r1); },
};
/** An upright opening through which the sun comes into one of the smaller rooms: in the wall that lies at `at` along x or z; from u to u, from y to y; `cell`: where its panes begin and how large they are (0: it has none). */
interface Gap { along: "x" | "z"; at: number; u: readonly [number, number]; y: readonly [number, number]; cell?: readonly [number, number, number] }
/** The rooms beside it are built of the same ships, with the same sea before their windows. `eye`: an eye of glass in the deck overhead: where, and how large. */
const aside = (gaps: readonly Gap[], eye?: readonly [number, number, number, number]): Look => ({
  sun: /* glsl */`
vec2 hole(vec3 q) { return ${eye ? `vec2(distance(q, vec3(${eye.slice(0, 3).map(f).join(", ")})), ${f(eye[3])})` : "vec2(9.0, 0.0)"}; }
float gap(vec2 q, vec4 w, vec3 cell, float t) { float pen = 0.010 + 0.0055 * t, in_ = smoothstep(w.x - pen, w.x + pen, q.x) * smoothstep(w.y + pen, w.y - pen, q.x) * smoothstep(w.z - pen, w.z + pen, q.y) * smoothstep(w.w + pen, w.w - pen, q.y); if (cell.z > 0.0) { vec2 c = (q - cell.xy) / cell.z, d = abs(c - floor(c + 0.5)) * cell.z, k = 1.0 - 0.026 / (0.026 + pen) * (1.0 - smoothstep(0.013, 0.013 + pen * 1.6, d)); in_ *= k.x * k.y * 0.86; } return in_; }
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0; float lit = 0.0, t;
${eye ? `  t = (${f(eye[1])} - p.y) / uSunAt.y; if (t > 0.03) { float d = distance(p + uSunAt * t, vec3(${eye.slice(0, 3).map(f).join(", ")})), soft = 0.010 + 0.0062 * t; lit = smoothstep(${f(eye[3])} + soft, ${f(eye[3])} - soft, d) * smoothstep(0.05, 0.25, uSunAt.y) * 0.42; }\n` : ""}${gaps.map((g) => `  if (uSunAt.${g.along} * ${f(Math.sign(g.at))} > 0.02) { t = (${f(g.at)} - p.${g.along}) / uSunAt.${g.along}; if (t > 0.02) { vec3 q = p + uSunAt * t; lit = max(lit, gap(vec2(q.${g.along === "z" ? "x" : "z"}, q.y), vec4(${[...g.u, ...g.y].map(f).join(", ")}), vec3(${(g.cell ?? [0, 0, 0]).map(f).join(", ")}), t)); } }\n`).join("")}  return lit;
}
`, panes: eye ? "skin == 12 && n.y < -0.5" : "false", ends: "smoothstep(13.97, 14.03, vW.z)", dust: 0.008, stones: "coast", clouds: true, paints: "coast", own: { head: headOf(gaps.length ? lampOut(-SHIFT) : NO_LAMP), stuff: STUFF, still: STILL, last: LAST }, uniforms: () => ({ uLamp: LAMP }),
});
export const COAST_REST = aside([{ along: "z", at: REST.z1 + 0.32, u: [-1.05, 1.05], y: [0.92, 1.93], cell: [-0.95, 0.82, 0.38] }], [EYE.x, REST.wall + REST.rise * (1 - (EYE.x / REST.w) ** 2), EYE.z, EYE.r]);
export const COAST_BOATS = aside([{ along: "z", at: BOATS.z1 + 0.1, u: [-BOATS.sea.half, BOATS.sea.half], y: [BOATS.sea.sill, BOATS.sea.top] }, ...BENCH_WINDOWS.z.map((z): Gap => ({ along: "x", at: -BOATS.w - 0.3, u: [z - BENCH_WINDOWS.half, z + BENCH_WINDOWS.half], y: [BENCH_WINDOWS.sill, BENCH_WINDOWS.sill + BENCH_WINDOWS.high - 0.04], cell: [z, BENCH_WINDOWS.sill - 0.05, 0.38] }))]);
/** In the cabin the lantern over the chart swings a little, as on a ship; there is no window, only an eye of glass in the deck. */
export const COAST_HIDDEN: Look = (() => { const [x, z, r] = CABIN.eye, l = aside([], [x, CABIN.over - 0.15 * (x / CABIN.w) ** 2, z, r]); return { ...l, dust: 0.016, panes: "skin == 10 && n.y < -0.5", own: { ...l.own, moves: { head: "", how: `vec3 o = p - vec3(${f(LANTERN.at[0])}, ${f(LANTERN.top)}, ${f(LANTERN.at[2])}); float a = 0.055 * sin(uSeconds * 0.92) + 0.012 * sin(uSeconds * 2.3), b = 0.030 * sin(uSeconds * 0.71 + 1.0); p += vec3(-o.y * a, 0.0, -o.y * b);` } } }; })();
