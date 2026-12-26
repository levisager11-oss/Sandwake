// The dunes of src/world/dunes.ts once more, for the graphics card. Heights must come out the same
// to the centimetre (dev/landscape.html?check compares them), so change both files together.
//
// On top of the height this version knows where the nearest crest runs. A crest is a sharp edge:
// if the picture only knew the slope every half metre, edges would look frayed. With the distance
// to the edge and the slopes on both sides of it, every pixel lands on the right side.

import { TURN_GLSL } from "./sure.glsl";

/** cos and sin of an angle in degrees, as a vec2 in shader language. */
const dir = (deg: number) => `vec2(${Math.cos(deg * Math.PI / 180).toFixed(9)}, ${Math.sin(deg * Math.PI / 180).toFixed(9)})`;

const noiseGlsl = (directions: string): string => /* glsl */`
uint hash2(int i, int j, uint seed) {
  uint h = uint(i) * 0x27d4eb2du ^ uint(j) * 0x165667b1u ^ seed * 0x9e3779b1u;
  h = (h ^ (h >> 15)) * 0x85ebca6bu;
  h = (h ^ (h >> 13)) * 0xc2b2ae35u;
  return h ^ (h >> 16);
}

${directions}
// Value in x, slope in yz.
vec3 sloped(vec2 p, uint seed) {
  vec2 c = floor(p), f = p - c;
  int i = int(c.x), j = int(c.y);
  vec2 ga = grad(i, j, seed), gb = grad(i + 1, j, seed), gc = grad(i, j + 1, seed), gd = grad(i + 1, j + 1, seed);
  float na = dot(ga, f), nb = dot(gb, f - vec2(1, 0)), nc = dot(gc, f - vec2(0, 1)), nd = dot(gd, f - vec2(1, 1));
  vec2 s = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), t = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float top = mix(na, nb, s.x), low = mix(nc, nd, s.x);
  vec2 g = mix(mix(ga, gb, s.x), mix(gc, gd, s.x), s.y);
  g.x += mix(nb - na, nd - nc, s.y) * t.x;
  g.y += (low - top) * t.y;
  return vec3(mix(top, low, s.y), g) * 1.45;
}
float noise(vec2 p, uint seed) { return sloped(p, seed).x; }
`;

/** The noise everything is made of, as in src/world/noise.ts. */
export const NOISE_GLSL = noiseGlsl(/* glsl */`vec2 grad(int i, int j, uint seed) {
  float a = (float(hash2(i, j, seed) & 15u) + 0.37) * 0.39269908169872414;
  return vec2(cos(a), sin(a));
}
`);
/** The same for steep ground. A graphics card may be a little off with every "cos": on a dune that is a centimetre, on a wall it is metres. */
export const STEEP_NOISE_GLSL = noiseGlsl(/* glsl */`const vec2 DIRECTIONS[16] = vec2[16](${Array.from({ length: 16 }, (_, i) => { const a = (i + 0.37) * Math.PI / 8; return `vec2(${Math.cos(a).toFixed(10)}, ${Math.sin(a).toFixed(10)})`; }).join(", ")});
vec2 grad(int i, int j, uint seed) { return DIRECTIONS[hash2(i, j, seed) & 15u]; }
`);

/** Needs `uPoint`, the metres between two points of the picture's data. */
export const DUNES = /* glsl */`${TURN_GLSL}
const vec2 WIND = ${dir(28)};
const float REPOSE = 0.61;

${NOISE_GLSL}
float ramp(float a, float b, float x) { return smoothstep(a, b, x); }

float join(float a, float b, float k) {
  float d = abs(a - b), m = max(a, b);
  k = min(k, min(a, b));
  if (d >= k) return m;
  return m + (k - d) * (k - d) / (4.0 * k);
}

// The crest nearest to a place, as far as it is known yet.
// near: metres to it, positive behind it (on the slip face side). which: the system it belongs to.
// next: the same to the second nearest.
struct Crest { float near; int which; float next; };

// side: -1 goes on as if there were no crest and the upwind slope rose on, 1 the same for the slip
// face, 0 is the real thing. (Used on both sides of a crest to know its two slopes.)
float dune(float t, float lee, float h, int side) {
  float crest = 1.0 - lee;
  if (side != 0 && t < 0.4) t += 1.0;
  if (side < 0 || (side == 0 && t < crest)) {
    float u = t / crest;
    return h * u * u * (2.32 - 1.32 * u);
  }
  float u = (t - crest) / lee;
  return h * (u < 0.86 ? 1.0 - u * 1.075 : u < 1.0 ? (1.0 - u) * (1.0 - u) * 3.8418 : 0.0);
}

// How far along a dune the nearest crest is: the one ahead, or the one just passed.
float ahead(float t, float lee) {
  float d = t - 1.0 + lee;
  return d < -0.5 ? d + 1.0 : d;
}

float soft(float share, float least) { return sqrt(share * share + least * least); }

void offer(inout Crest c, float near, int which, bool stands) {
  if (!stands) return;
  if (abs(near) < abs(c.near)) { c.next = c.near; c.near = near; c.which = which; }
  else if (abs(near) < abs(c.next)) c.next = near;
}

const float L1 = 1040.0, L2 = 360.0, L3 = 58.0, L4 = 172.0, SPLIT = 5200.0, GREAT = 6600.0;
const vec2 R2 = ${dir(66)}, R3 = ${dir(41)}, R4 = ${dir(12)};

vec2 turnInto(vec2 p, vec2 d) { return vec2(p.y * d.x - p.x * d.y, dot(p, d)); } // (across, along)

float great(vec2 p, float r, float top, float reach, int turned, uint dice, int which, int side, inout Crest crest) {
  float twist = (float(dice & 15u) / 7.5 - 1.0) * 0.8 / reach;
  vec3 n = sloped(vec2(p.x / 820.0 + float(dice & 255u), p.y / 820.0), 63u);
  float curl = twist * r + 0.4 * n.x;
  vec2 g = twist * p / (r + 1.0) + 0.4 / 820.0 * n.yz;
  float q = curl * curl, cc = 1.0 - q * (0.5 - q / 24.0), cs = curl * (1.0 - q * (1.0 / 6.0 - q / 120.0));
  vec2 u = vec2(p.x * cc - p.y * cs, p.x * cs + p.y * cc), v = vec2(g.x * cc - g.y * cs, g.x * cs + g.y * cc);
  int arms = 3 + int(dice >> 8 & 1u);
  float gap = 64.0 / float(arms), h = 0.0, best = 0.0;
  float bestNear = 1e5; int bestArm = 0;
  for (int a = 0; a < arms; a++) {
    int d = (turned + int(floor(float(a) * gap + (float(dice >> (a * 2) & 3u) - 1.5) * 2.6 + 64.0))) & 63;
    vec2 e = vec2(cos(float(d) * 0.09817477042468103), sin(float(d) * 0.09817477042468103));
    float along = dot(u, e), beside = u.y * e.x - u.x * e.y;
    float root = sqrt(along * along + 14400.0), away = along > 0.0 ? root - 120.0 : 0.0, ease = along > 0.0 ? along / root : 0.0;
    float len = reach * (a == 0 ? 1.0 : 0.72 + float(dice >> (a + 2) & 3u) * 0.09), f = 1.0 - away / len;
    if (f <= 0.0) continue;
    float snake = away / (away + 260.0), phase = away / 118.0 + float(a) * 2.1 + float(dice & 63u);
    float across = beside + 30.0 * snake * sin(phase), tops = 1.0 + 0.07 * snake * sin(phase * 0.61 + 1.7);
    float ridge = top * f * (0.3 + 0.7 * f) * tops, w, squeeze = 1.0;
    if (along > 0.0) {
      bool lee = side != 0 && which == 10 + a ? side > 0 : across > 0.0;
      float wind = ease * 30.0 * (260.0 * sin(phase) / ((away + 260.0) * (away + 260.0)) + snake * cos(phase) / 118.0);
      vec2 off = along * v + vec2(-e.y, e.x) + wind * e;
      float fall = ease * top / len * (0.3 + 1.4 * f) * tops, holds = lee ? 0.62 : 0.46;
      float near = 1.0 / (1.0 + across * across * 5e-5), q2 = dot(off, off), both = dot(e, off) * (lee ? -fall : fall) * near;
      float drop = clamp((both + sqrt(max(0.0, both * both + q2 * (holds * holds - fall * fall * near)))) / q2, 0.25, 1.1);
      w = across * (lee ? drop : -drop) / ridge;
      squeeze = sqrt(q2);
    } else {
      float holds = beside > 0.0 ? 0.62 : 0.46;
      w = r * mix(holds, 0.7, -along / (r + 0.01)) / ridge;
    }
    float flank = w < 0.6 ? ridge * (1.0 - w) : w < 1.4 ? ridge * (1.4 - w) * (1.4 - w) * 0.625 : 0.0;
    if (flank > best) { best = flank; bestNear = along > 0.0 ? across / squeeze : 1e5; bestArm = a; }
    h = join(h, flank, 5.0);
  }
  // Right at the peak all arms meet, and no single edge would do it justice.
  offer(crest, bestNear, 10 + bestArm, r > 3.0 * uPoint && best > 0.5 && best > h - 1.5);
  return h;
}

// What the last call of "sand" found out besides: bare floor between the dunes (1 dried clay, -1 stones,
// 0 none), and how far up on its dune a place lies (1 the crest).
vec2 gLay;

// Height of the sand. (which, side) bends one system's crest as told above. fine, middling: 1 with the
// small dunes and with the crescents, 0 without them (far away they are smaller than a point of the picture).
float sand(vec2 w, int which, int side, float fine, float middling, out Crest crest) {
  crest = Crest(1e5, 0, 1e5);
  vec2 cs = turnInto(w, WIND);
  float land = 38.0 + 26.0 * noise(w / 6100.0, 11u) + 7.0 * noise(w / 1900.0, 12u) + 8.0 * noise(cs / vec2(1500.0, 390.0), 13u);

  float p = cs.y / L1;
  vec2 g = vec2(0.0, 1.0 / L1);
  vec3 n = sloped(cs / vec2(2700.0, 4400.0), 21u);
  p += 0.95 * n.x; g += 0.95 * n.yz / vec2(2700.0, 4400.0);
  n = sloped(cs / vec2(310.0, 900.0), 26u);
  p += 0.035 * n.x; g += 0.035 * n.yz / vec2(310.0, 900.0);
  float whole = 1.0;
  {
    vec2 cell = floor(cs / SPLIT);
    uint h = hash2(int(cell.x), int(cell.y), 51u);
    float halfway = 380.0 + float(h & 255u) * 2.1;
    vec2 d = cs - (cell + 0.5 + (vec2(h >> 8 & 255u, h >> 16 & 255u) / 255.0 - 0.5) * 0.12) * SPLIT;
    float x1 = d.x + halfway, x2 = d.x - halfway, y = d.y, r = length(d);
    if (r < SPLIT * 0.43) {
      float w0 = halfway * 1.05, wide = SPLIT * 0.43 - w0;
      float win = 1.0 - ramp(w0, SPLIT * 0.43, r);
      float turn = ((h >> 24 & 1u) == 1u ? 1.0 : -1.0) / 6.283185307179586;
      float a = (turnOf(vec2(-x1, y)) - turnOf(vec2(-x2, y))) * turn;
      p += a * win;
      float q1 = 1.0 / (x1 * x1 + y * y + 360.0), q2 = 1.0 / (x2 * x2 + y * y + 360.0);
      float t = (r - w0) / wide;
      float dw = t > 0.0 && t < 1.0 ? -6.0 * t * (1.0 - t) / wide / r : 0.0;
      g += vec2(y * q1 - y * q2, -x1 * q1 + x2 * q2) * turn * win + a * dw * d;
      whole = ramp(35.0, 520.0, sqrt(min(x1 * x1, x2 * x2) + y * y));
    }
  }
  float far = 1.0 / sqrt(dot(g, g) + 0.4 / (L1 * L1));
  n = sloped(cs / vec2(860.0, 2400.0), 22u);
  float horns = 0.52 + 0.4 * noise(cs / vec2(4300.0, 5000.0), 25u);
  p += horns * sqrt(n.x * n.x + 0.05);
  vec2 ga = horns * n.yz / vec2(860.0, 2400.0);
  float run = sqrt(max(dot(g, g) + dot(ga, ga) + dot(g, ga) * 2.0 * n.x / sqrt(n.x * n.x + 0.12), 1e-12));
  float plenty = noise(w / 3800.0, 23u), wave = noise(cs / vec2(760.0, 880.0), 24u);
  float steep = 0.144 * ramp(-0.72, 0.05, plenty + 0.3 * wave) * (0.8 + 0.28 * wave) * whole;
  float h1 = steep * far;
  float lee1 = min(0.6, soft(h1 * run / REPOSE, 0.02)), t1 = fract(p);
  float h = dune(t1, lee1, h1, which == 1 ? side : 0);
  float up = mix(0.5, h / max(h1, 1.0), ramp(8.0, 40.0, h1));
  // True distance to the crest: here the horns count for what they are.
  vec2 gt = g + ga * n.x / sqrt(n.x * n.x + 0.05);
  offer(crest, ahead(t1, lee1) / max(length(gt), 0.2 / L1), 1, h1 > 1.0);
  float big = ramp(12.0, 45.0, h1);
  float calm = 1.0 - big * (1.0 - ramp(0.08, 0.24, t1) * (1.0 - ramp(1.0 - lee1 - 0.15, 1.0 - lee1 - 0.03, t1)));
  float ride = 1.0 - ramp(6.0, 24.0, h1) * (1.0 - ramp(0.07, 0.22, t1) * (1.0 - 0.6 * ramp(1.0 - lee1 - 0.2, 1.0 - lee1 - 0.07, t1)) * (1.0 - ramp(1.0 - lee1 - 0.05, 1.0 - lee1 - 0.006, t1)));

  float cross = calm * ramp(-0.02, 0.26, noise(w / 1500.0, 31u) + 0.2 * (1.0 - big)) - 0.004;
  if (cross > 0.0) {
    vec2 c2 = turnInto(w, R2);
    n = sloped(c2 / vec2(540.0, 1200.0), 32u);
    vec2 g2 = vec2(0.0, 1.0 / L2) + 0.8 * n.yz / vec2(540.0, 1200.0);
    float run2 = length(g2);
    float h2 = cross * (0.094 + 0.03 * noise(c2 / vec2(340.0, 420.0), 33u)) / sqrt(run2 * run2 + 0.4 / (L2 * L2));
    float lee2 = soft(h2 * run2 / 0.55, 0.03), t2 = fract(c2.y / L2 + 0.8 * n.x);
    h += dune(t2, lee2, h2, which == 2 ? side : 0);
    offer(crest, ahead(t2, lee2) / run2, 2, h2 > 0.8);
    float slope = 1.0 - ramp(1.0, 6.0, h2) * (1.0 - ramp(0.02, 0.2, t2) * (1.0 - ramp(1.0 - lee2 - 0.3, 1.0 - lee2 - 0.06, t2)));
    calm *= slope; ride *= slope;
  }

  vec2 cell = floor(w / GREAT);
  uint r1 = hash2(int(cell.x), int(cell.y), 61u);
  if ((r1 & 7u) < 7u) {
    uint r2 = hash2(int(cell.x), int(cell.y), 62u);
    float top = 250.0 + float(r1 >> 3 & 255u) * 0.41, reach = top * (4.5 + float(r1 >> 11 & 255u) * 0.004);
    float free = GREAT / 2.0 - reach - 250.0;
    vec2 d = w - (cell + 0.5) * GREAT - (vec2(r2 & 1023u, r2 >> 10 & 1023u) / 511.5 - 1.0) * free;
    float r = length(d);
    if (r < reach + 250.0) {
      Crest arm = Crest(1e5, 0, 1e5);
      float star = great(d, r, top, reach, int(r1 >> 19 & 63u), r2 >> 20, which, side, arm) * (1.0 - ramp(reach, reach + 240.0, r));
      float under = 1.0 - ramp(0.0, 4.0, star) * ramp(-12.0, 0.0, star - h);
      calm *= under; ride *= under;
      // Only the crests of what stands out count.
      if (star > h + 1.5) crest = arm; else if (star > h - 1.5) offer(crest, arm.near, arm.which, true);
      h = join(h, star, 14.0);
    }
  }

  ride = middling * (ride * (0.24 + 0.76 * ramp(-0.4, 0.25, noise(w / 1230.0, 71u))) - 0.02);
  if (ride > 0.0) {
    vec2 c4 = turnInto(w, R4);
    n = sloped(c4 / vec2(540.0, 760.0), 72u);
    p = c4.y / L4 + 0.9 * n.x;
    g = vec2(0.0, 1.0 / L4) + 0.9 * n.yz / vec2(540.0, 760.0);
    n = sloped(c4 / vec2(128.0, 240.0), 73u);
    float bow = sqrt(n.x * n.x + 0.012);
    p += 0.62 * bow;
    ga = 0.62 * n.yz / vec2(128.0, 240.0);
    float run4 = sqrt(max(dot(g, g) + dot(ga, ga) + dot(g, ga) * 2.0 * n.x / sqrt(n.x * n.x + 0.05), 1e-10));
    float h4 = ride * (0.012 + 0.070 * ramp(0.04, 0.5, bow)) / sqrt(dot(g, g) + 0.3 / (L4 * L4));
    float lee4 = min(0.5, soft(h4 * run4 / 0.6, 0.07)), t4 = fract(p);
    float own = dune(t4, lee4, h4, which == 4 ? side : 0);
    h += own;
    up += (own / h4 - 0.42) * ramp(0.8, 5.0, h4) * 0.8;
    offer(crest, ahead(t4, lee4) / max(length(g + ga * n.x / bow), 0.2 / L4), 4, h4 > 0.4);
    calm *= 1.0 - ramp(0.5, 3.0, h4) * (1.0 - ramp(0.02, 0.2, t4) * (1.0 - ramp(1.0 - lee4 - 0.25, 1.0 - lee4 - 0.05, t4)));
  }

  float bare = 1.0 - ramp(2.0, 9.0, h);

  vec2 c3 = turnInto(w, R3);
  float little = fine * (calm * (0.016 + 0.066 * ramp(-0.2, 0.5, noise(c3 / vec2(170.0, 120.0), 41u))) * (1.0 - 0.6 * bare) - 0.009);
  if (little > 0.0) {
    n = sloped(c3 / vec2(95.0, 230.0), 42u);
    vec2 g3 = vec2(0.0, 1.0 / L3) + 0.8 * n.yz / vec2(95.0, 230.0);
    float run3 = length(g3), h3 = little / sqrt(run3 * run3 + 1.0 / (4.0 * L3 * L3));
    float lee3 = soft(h3 * run3 / REPOSE, 0.08), t3 = fract(c3.y / L3 + 0.8 * n.x);
    float own = dune(t3, lee3, h3, which == 3 ? side : 0);
    h += own;
    up += (own / h3 - 0.42) * ramp(0.2, 1.6, h3) * 0.8;
    offer(crest, ahead(t3, lee3) / run3, 3, h3 > 0.25);
  }
  gLay = vec2(bare > 0.0 ? bare * (2.0 * ramp(-0.02, 0.16, noise(w / 2100.0, 75u)) - 1.0) : 0.0, clamp(up, 0.0, 1.0));
  return land + h;
}
`;
