// The lands of src/world/lands.ts once more, for the graphics card. Heights must come out the same to the centimetre:
// change both files together (dev/lands.html compares them).
import { BED, FALL, FLOOR, LANDS, LEVELLED, RIFT, SALT, SEA, STACKS, VENTS, VOLCANO, WIDE, type Land } from "../world/lands";

/** Needs `noise`, `sloped` and `hash2` (dunes.glsl.ts). `shareOf(w)`: which land there is at a place (0 none, else 1 + its number in LANDS), and how much of it. */
export const BORDERS_GLSL = /* glsl */`
float between(float outward, float aside) { return min(min(outward - 50000.0, 112000.0 - outward), (0.74 * outward - abs(aside)) * 0.8); }
// How far inside each of the four lands a place lies (m).
vec4 depths(vec2 w) {
  vec2 s = w + 5000.0 * vec2(noise(w / 23000.0, 401u), noise(w / 23000.0 + vec2(7.3, 0.0), 402u));
  return vec4(between(-s.x, s.y), between(s.x, s.y), between(-s.y, s.x), (s.y - 47000.0 - 0.92 * max(0.0, abs(s.x) - 42000.0)) * 0.735);
}
`;

/** How far the nearest vent of the black land is (m), as in `ventIn`; 1000 if there is none in this square. Needs `hash2` and `depths`. */
export const VENT_GLSL = /* glsl */`
float rand(ivec2 c, uint seed) { return float(hash2(c.x, c.y, seed)) / 4294967296.0; }
float ventFar(vec2 w) {
  ivec2 c = ivec2(floor(w / ${VENTS.toFixed(1)}));
  if (rand(c, 471u) > 0.72) return 1000.0;
  vec2 v = (vec2(c) + 0.2 + 0.6 * vec2(rand(c, 472u), rand(c, 473u))) * ${VENTS.toFixed(1)};
  float far = length(w - v);
  return far > 60.0 || depths(v).y < 3200.0 || length(v - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)})) < ${(VOLCANO.rim * 2.2).toFixed(1)} ? 1000.0 : far;
}
`;

/** The edge of the land and the stacks before it, as in `seaward`, `stackIn` and `stackFar`. Needs `noise`, `hash2` and `depths`. */
export const COAST_GLSL = /* glsl */`
float dice(ivec2 c, uint seed) { return float(hash2(c.x, c.y, seed)) / 4294967296.0; }
float seawardAt(vec2 w) { return depths(w).w - 4800.0 + 700.0 * noise(w / 2600.0, 441u) + 210.0 * noise(w / 640.0, 442u) + 34.0 * noise(w / 130.0, 443u); }
// How far outside of the top of the nearest stack a place lies (x, 1000 if there is none in this square), and how high that is (y).
vec2 stackAt(vec2 w) {
  ivec2 c = ivec2(floor(w / ${STACKS.toFixed(1)}));
  if (dice(c, 481u) > 0.62) return vec2(1000.0, 0.0);
  vec2 v = (vec2(c) + 0.2 + 0.6 * vec2(dice(c, 482u), dice(c, 483u))) * ${STACKS.toFixed(1)}, d = w - v;
  float r = 78.0 + 74.0 * dice(c, 484u), far = length(d) + 1e-3;
  if (far > r * 1.4 + 260.0) return vec2(1000.0, 0.0);
  float out_ = depths(v).w - 4800.0;
  if (out_ < 2300.0 || out_ > 15000.0) return vec2(1000.0, 0.0);
  return vec2(far - r * (1.0 + 0.24 * noise(d / far * 1.3 + 40.0 * vec2(dice(c, 489u), dice(c, 490u)), 486u)) - 7.0 * noise(w / 31.0, 487u), 62.0 + 58.0 * dice(c, 485u));
}
`;

const HEIGHTS: Record<Land, string> = {
  salt: /* glsl */`float other(vec2 w) { return ${SALT.toFixed(1)}; }`,
  black: VENT_GLSL + /* glsl */`
float cone(float h, float r, float reach, float top, float hole) {
  float side = r > hole ? top * (1.0 - r / reach) : top * (1.0 - hole / reach) - (hole - r) * 0.55;
  return h + (side < 10.0 ? side * side / 20.0 : side - 5.0);
}
float other(vec2 w) {
  float h = 60.0 + 22.0 * noise(w / 3100.0, 421u);
  h += 13.0 * smoothstep(-0.10, 0.06, noise(w / vec2(900.0, 720.0), 423u)) + 7.0 * smoothstep(-0.05, 0.06, noise(w / vec2(330.0, 400.0), 424u)) + 2.2 * noise(w / 46.0, 425u);
  vec2 cell = floor(w / 3000.0);
  uint n = hash2(int(cell.x), int(cell.y), 426u);
  if ((n & 15u) < 9u) {
    float reach = 260.0 + float(n >> 4 & 255u) * 1.1, free = 1440.0 - reach;
    float r = length(w - (cell + 0.5) * 3000.0 - (vec2(n >> 12 & 1023u, n >> 22 & 1023u) / 511.5 - 1.0) * free);
    if (r < reach) h = cone(h, r, reach, 0.56 * reach, 0.21 * reach);
  }
  vec2 v = w - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)});
  float r = length(v);
  if (r < ${VOLCANO.reach.toFixed(1)}) {
    float up = 1.0 - r / ${VOLCANO.reach.toFixed(1)}, rise = ${VOLCANO.high.toFixed(1)} * up * up * (0.35 + 0.65 * up);
    vec2 q = v / (r + 1.0) * 9.0;
    float gully = 1.0 - 0.09 * smoothstep(0.2, 0.7, up) * (1.0 - up) * 4.0 * (0.5 + 0.5 * noise(vec2(q.x, q.y + r / 2600.0), 427u));
    float edge = ${VOLCANO.rim.toFixed(1)} * (1.0 + 0.16 * noise(v / 300.0, 428u));
    h += rise * gully - 210.0 * (1.0 - smoothstep(edge * 0.35, edge, r));
    if (r < ${(VOLCANO.rim * 1.3).toFixed(1)}) {${LEVELLED.map((l) => `
      h = mix(${l.y.toFixed(1)}, h, smoothstep(${l.r.toFixed(1)}, ${(l.r + l.soft).toFixed(1)}, length(w - vec2(${l.x.toFixed(1)}, ${l.z.toFixed(1)}))));`).join("")}
    }
  }
  float d = ventFar(w);
  if (d < 44.0) h += 7.5 * (1.0 - smoothstep(10.0, 44.0, d)) - 15.0 * (1.0 - smoothstep(4.0, 10.0, d));
  vec2 a = w + 13.0 * vec2(noise(w / 71.0, 453u), noise(w / 71.0, 454u));
  vec3 c = sloped(a / 820.0, 451u);
  float far = abs(c.x) * 820.0 / (length(c.yz) + 0.25), hot = smoothstep(0.02, 0.20, noise(w / 2700.0, 452u) + 0.30 * (1.0 - smoothstep(2800.0, 7500.0, r)));
  if (hot > 0.0 && far < ${(RIFT * 4).toFixed(1)}) h += hot * (0.7 * (1.0 - smoothstep(${(RIFT * 1.3).toFixed(3)}, ${(RIFT * 4).toFixed(3)}, far)) - 3.4 * (1.0 - smoothstep(${(RIFT * 0.6).toFixed(3)}, ${(RIFT * 1.15).toFixed(3)}, far)));
  return h;
}`,
  canyon: /* glsl */`
float gorge(vec2 w, float size, uint seed, float halfway, float more) {
  vec3 n = sloped(w / size, seed);
  float off = abs(n.x) * size / (length(n.yz) + 0.25), wide = halfway + more * noise(w / (size * 0.31), seed + 1u);
  return off < wide ? off / wide : 1.0 + (off - wide) / 58.0;
}
float ledges(float u) { return u <= 0.0 ? 0.0 : u >= 1.0 ? 1.0 : u + 0.075 * sin(u * 18.849555921538759) * (1.0 - u * u); }
float other(vec2 w) {
  float top = 236.0 + 13.0 * noise(w / 2700.0, 431u) + 4.0 * noise(w / 640.0, 434u);
  float one = gorge(w, 6800.0, 432u, 92.0, 38.0), two = gorge(w + vec2(900.0, -400.0), 2900.0, 436u, 36.0, 12.0);
  float p = smoothstep(${BED.toFixed(2)}, 1.15, one), q = min(1.0, two), a = ${FLOOR.toFixed(1)} + 5.0 * p * sqrt(p), b = ${(FLOOR + 14).toFixed(1)} + 4.0 * q * q * q * q;
  return min(a + (top - a) * ledges(one - 1.0), b + (top - b) * ledges(two - 1.0));
}`,
  coast: COAST_GLSL + /* glsl */`
float ledges(float u) { return u <= 0.0 ? 0.0 : u >= 1.0 ? 1.0 : u + 0.075 * sin(u * 18.849555921538759) * (1.0 - u * u); }
float other(vec2 w) {
  float seaward = seawardAt(w), top = 170.0 + 26.0 * noise(w / 3300.0, 444u) + 5.0 * noise(w / 420.0, 445u);
  if (seaward <= 0.0) return top;
  float heap = 11.0 * (0.35 + noise(w / 260.0, 446u)) * (1.0 - smoothstep(${FALL.toFixed(1)}, ${(FALL + 85).toFixed(1)}, seaward));
  float h = max(max(${SEA.toFixed(1)}, top * (1.0 - ledges(seaward / ${FALL.toFixed(1)}))), heap);
  if (seaward > 1500.0) {
    vec2 s = stackAt(w);
    if (s.x < ${(FALL + 30).toFixed(1)}) h = max(h, max(s.x <= 0.0 ? s.y + 3.0 * noise(w / 70.0, 488u) * smoothstep(0.0, 30.0, -s.x) : s.y * (1.0 - ledges(s.x / ${FALL.toFixed(1)})), 5.0 * (1.0 - smoothstep(${(FALL - 4).toFixed(1)}, ${(FALL + 30).toFixed(1)}, s.x)) - 1.0));
  }
  return h;
}`,
};

/** The ground of one land with its share of every place, to be added to what the dunes leave of theirs. */
export const landGlsl = (land: Land): string => BORDERS_GLSL + HEIGHTS[land] + /* glsl */`
float shared(vec2 w) { float s = smoothstep(0.0, ${WIDE.toFixed(1)}, depths(w)[${LANDS.indexOf(land)}]); return s > 0.0 ? s * other(w) : 0.0; }
`;
