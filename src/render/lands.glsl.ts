// The lands of src/world/lands.ts once more, for the graphics card. Heights must come out the same to the centimetre:
// change both files together (dev/lands.html compares them).
import { BAR, SPIT, SURF } from "../world/bays";
import { BAYS_GLSL } from "./bays.glsl";
import { FALLS_GLSL } from "./falls.glsl";
import { FRONT_GLSL } from "./front.glsl";
import { BEHIND, BEHIND_FAR, FAR_APART } from "./onto";
import { SHELVES_GLSL } from "./shelves.glsl";
import { BED, BOW, FALL, FLOOR, GORGES, LANDS, LEVELLED, RIFT, SALT, SEA, STACKS, UNDERCLIFF, VENTS, VOLCANO, WIDE, type Land, type Shelf } from "../world/lands";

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
export const COAST_GLSL = BAYS_GLSL + /* glsl */`
float dice(ivec2 c, uint seed) { return float(hash2(c.x, c.y, seed)) / 4294967296.0; }
float seawardAt(vec2 w) { float b = 210.0 * noise(w / 640.0, 442u), c = 34.0 * noise(w / 130.0, 443u); return hollowed(w, depths(w).w - 4800.0 + 700.0 * noise(w / 2600.0, 441u) + b + c, b, c); }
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

/** What the pass that works out the ground wants to know of a land besides its height, and tells it. All of it is the same at every distance: whatever is left out farther away would move while one comes nearer.
 * gPoint: how far apart the points are that are asked for (m). Only what is low and too small for them fades out.
 * gThrough: how far through a wall a place lies, and gLines: at which values of that it has an edge, from one side to the other. There the net gets clean lines, see `place` in sand.ts.
 * gThick: how thick that wall is (m), if it has a foot, a shelf and a rim. 0: all it has is edges, and the nearest counts.
 * gPick: which of several walls is meant (-1: the nearest; which that was is said here).
 * gAt: asked for one of its edges (0 to 3 as in gLines; only if it has a thickness): then the wall is as high as on that edge, even where the place does not lie quite on it.
 * gTold: what the look of the land would have to work out again for each pixel, see `told` in sand.glsl.ts. gTall: how high the slope of its shelf is (m): only the canyon has another one everywhere. */
const ASKED_GLSL = /* glsl */`
float gPoint = 0.5, gThrough = 0.0; vec4 gLines = vec4(1e9); int gPick = -1; vec2 gTold = vec2(0.0); float gThick = 0.0, gAt = 1e9, gTall = 0.0;
float small_() { return 1.0 - smoothstep(6.0, 16.0, gPoint); }
`;
const walls = ([a, b, low, high]: Shelf): string => /* glsl */`
float ledges(float u) {
  return u <= 0.0 ? 0.0 : u >= 1.0 ? 1.0 : u < ${a.toFixed(3)} ? u * ${(low / a).toFixed(9)} : u < ${b.toFixed(3)} ? ${low.toFixed(3)} + (u - ${a.toFixed(3)}) * ${((high - low) / (b - a)).toFixed(9)} : ${high.toFixed(3)} + (u - ${b.toFixed(3)}) * ${((1 - high) / (1 - b)).toFixed(9)};
}
`;
/** The edges of such a wall that ends at `end`. */
const edges = ([a, b]: Shelf, end = "1.0"): string => `vec4(0.0, ${a.toFixed(3)}, ${b.toFixed(3)}, ${end})`;

/** The cinder cones and the lava flows of the black land, as in `black` in lands.ts. `coneAt`: how far from its middle a place lies (x, m) and how wide it is (y, 0 where there is none).
 * `coneBy`: the same, but which way its middle lies (xy, m).
 * `flows`: how far inside the two kinds of flow it lies, more than 0 on one of them; round a cone they have run, not over it. Needs `noise` and `hash2`. */
export const FLOWS_GLSL = /* glsl */`
vec3 coneBy(vec2 w) {
  vec2 cell = floor(w / 3000.0);
  uint n = hash2(int(cell.x), int(cell.y), 426u);
  if ((n & 15u) >= 9u) return vec3(1e4, 0.0, 0.0);
  float reach = 260.0 + float(n >> 4 & 255u) * 1.1, free = 1440.0 - reach;
  return vec3(w - (cell + 0.5) * 3000.0 - (vec2(n >> 12 & 1023u, n >> 22 & 1023u) / 511.5 - 1.0) * free, reach);
}
vec2 coneAt(vec2 w) { vec3 c = coneBy(w); return vec2(length(c.xy), c.z); }
vec2 flows(vec2 w) {
  vec2 c = coneAt(w);
  float dry = max(c.y > 0.0 ? 1.0 - smoothstep(c.y * 0.94, c.y * 1.06, c.x) : 0.0, 1.0 - smoothstep(1500.0, 2600.0, length(w - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)})))), frayed = noise(w / vec2(165.0, 150.0), 465u);
  return vec2(noise(w / vec2(900.0, 720.0), 423u) + 0.030 * frayed, noise(w / vec2(560.0, 660.0), 467u) + 0.040 * frayed) - dry;
}
`;

const HEIGHTS: Record<Land, string> = {
  salt: /* glsl */`
float other(vec2 w) {
  gTold = vec2(noise(w / 3700.0, 411u) + 0.42 * noise(w / 1150.0, 412u) + 0.12 * noise(w / 230.0, 413u), noise(w / 410.0, 414u));
  return ${SALT.toFixed(1)};
}`,
  black: VENT_GLSL + FLOWS_GLSL + FRONT_GLSL + /* glsl */`
float gShare = 1.0; // how much of the land there is: where there is still sand nothing glows
float cone(float h, float r, float reach, float top, float hole) {
  float side = r > hole ? top * (1.0 - r / reach) : top * (1.0 - hole / reach) - (hole - r) * 0.55;
  return h + (side < 10.0 ? side * side / 20.0 : side - 5.0);
}
float other(vec2 w) {
  float h = 60.0 + 22.0 * noise(w / 3100.0, 421u);
  vec2 f = flows(w);
  float big = smoothstep(0.0, 0.024, f.x), low = smoothstep(0.0, 0.030, f.y), ridge = (1.0 - min(1.0, 2.6 * abs(noise(w / vec2(150.0, 126.0), 466u)))) * sqrt(small_()), bumps = small_() * noise(w / 46.0, 425u), summit = 1.0 - smoothstep(1500.0, 2600.0, length(w - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)})));
  float flat_ = 13.0 * big + 7.0 * low + (1.2 + 1.4 * max(big, low)) * bumps + 3.4 * max(big, low) * ridge * ridge;
  if (summit > 0.0) flat_ = mix(flat_, 13.0 * smoothstep(-0.10, 0.06, noise(w / vec2(900.0, 720.0), 423u)) + 7.0 * smoothstep(-0.05, 0.06, noise(w / vec2(330.0, 400.0), 424u)) + 2.2 * bumps, summit);
  h += flat_;
  // (Their fronts are edges for the net. Which of the two is nearer is only roughly known.)
  vec2 inside = f / vec2(0.024, 0.030), off = abs(inside - 0.5) * vec2(11.0, 10.0);
  if (gPick < 0) gPick = off.x < off.y ? 0 : 1;
  gThrough = gPick == 0 ? inside.x : inside.y; gLines = vec4(0.0, 1.0, 0.0, 1.0);
  vec2 c0 = coneAt(w);
  if (c0.x < c0.y) h = cone(h, c0.x, c0.y, 0.56 * c0.y, 0.21 * c0.y);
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
  float way = c.x * 820.0 / (length(c.yz) + 0.25), far = abs(way), hot = smoothstep(0.02, 0.20, noise(w / 2700.0, 452u) + 0.30 * (1.0 - smoothstep(2800.0, 7500.0, r))) * smoothstep(0.97, 1.0, gShare);
  gTold = vec2(clamp(max(f.x, 0.70 * f.y), -0.4, 0.4), clamp(way, -90.0, 90.0));
  if (hot > 0.0 && far < ${(RIFT * 4).toFixed(1)}) h += hot * (0.7 * (1.0 - smoothstep(${(RIFT * 1.3).toFixed(3)}, ${(RIFT * 4).toFixed(3)}, far)) - 3.4 * (1.0 - smoothstep(${(RIFT * 0.6).toFixed(3)}, ${(RIFT * 1.15).toFixed(3)}, far)));
  return h;
}`,
  canyon: SHELVES_GLSL + FALLS_GLSL + /* glsl */`
// is_: on which side of it a place lies, and half the width of its floor there (m).
float gorge(vec2 w, float size, uint seed, float halfway, float more, uint bays, float rough, float wall, out vec2 is_) {
  vec3 n = sloped(w / size, seed);
  float off = abs(n.x) * size / (length(n.yz) + 0.25), wide = halfway + more * noise(w / (size * 0.31), seed + 1u) + rough * (noise(w / 210.0, bays) + 0.35 * noise(w / 118.0, bays + 2u)); is_ = vec2(n.x < 0.0 ? -1.0 : 1.0, wide);
  return off < wide ? off / wide : 1.0 + (off - wide) / wall;
}
float benches(vec2 w, out float t) {
  t = 3.6 * noise(w / 1900.0, 455u) + 1.3 * noise(w / 780.0, 456u) + 0.05 * noise(w / 190.0, 462u);
  // (Kilometres away they are narrower than the net can show: there it only rises.)
  float f = floor(t), far = smoothstep(24.0, 60.0, gPoint);
  return 11.0 * mix(f + smoothstep(0.90, 0.94, t - f), t - 0.42, far) + 5.0 * noise(w / 700.0, 457u) + 0.9 * small_() * noise(w / 60.0, 458u);
}
float other(vec2 w) {
  float top = 236.0 + 13.0 * noise(w / 2700.0, 431u) + 4.0 * noise(w / 640.0, 434u), heap = 0.6 + noise(w / 140.0, 440u);
  vec2 is0, is1; float one = gorge(w, 6800.0, 432u, 92.0, 38.0, 447u, ${GORGES[0].rough.toFixed(1)}, ${GORGES[0].wall.toFixed(1)}, is0), two = gorge(w + vec2(900.0, -400.0), 2900.0, 436u, 36.0, 12.0, 448u, ${GORGES[1].rough.toFixed(1)}, ${GORGES[1].wall.toFixed(1)}, is1);
  float p = smoothstep(${BED.toFixed(2)}, 1.0, one), q = min(1.0, two), u = one - 1.0, v = two - 1.0;
  fallAt(w);
  // (Where both have a wall it goes round the corner in a bow, see \`throughBoth\` in lands.ts. wide_: how much of the wide one it has.)
  vec2 left = ${BOW.toFixed(3)} - vec2(u, v); bool both = min(left.x, left.y) > 0.0; float through = both ? mix(min(u, v), ${BOW.toFixed(3)} - length(left), fallRough()) : min(u, v), wide_ = both ? left.x / max(1e-6, left.x + left.y * max(u, 0.0)) : u < v ? 1.0 : 0.0, at = through;
  float away = min(one, two), thick = mix(${GORGES[1].wall.toFixed(1)}, ${GORGES[0].wall.toFixed(1)}, wide_); shape(w, vec2(is0.x, is1.x), thick, fallRough() * freeOf(w));
  if (gAt < 9.0 && gPick == 0) { at = gShape[int(gAt)]; if (at > 0.0) p = q = 1.0; }
  float p2 = p * p, a = ${FLOOR.toFixed(1)} + 1.5 * p + (2.5 + ${GORGES[0].rubble.toFixed(1)} * heap) * p2 * p2 * p, b = ${(FLOOR + 14).toFixed(1)} + (4.0 + ${GORGES[1].rubble.toFixed(1)} * heap) * q * q * q * q;
  float low = mix(b, a, wide_), h = low + max((top - low) * ledges(at), at < gShape.y ? fan(at, mix(is1.y, is0.y, wide_), thick, (top - low) * gShelf.x) : 0.0);
  // (0: the wall of a gorge. Away from both, the front of the next bench. And by a waterfall the wall over which it comes.)
  if (gPick < 0) gPick = fallNearest(one, two);
  if (gPick < 0) gPick = away > (gPoint > ${FAR_APART.toFixed(1)} ? ${BEHIND_FAR.toFixed(3)} : ${BEHIND.toFixed(3)}) ? 2 : 0;
  float t = 0.0, up = away > 2.0 || gPick == 2 ? benches(w, t) * smoothstep(2.0, 5.0, away) * fallRough() : 0.0;
  gThrough = gPick == 0 ? through : fract(t - 0.42); gLines = gPick == 2 ? vec4(0.48, 0.52, 0.48, 0.52) : gShape; gThick = gPick == 0 ? thick * (gShape.w - gShape.x) : 0.0;
  // (Those of the fall are looked for a little beyond where they are: so a point surely comes to lie on the level. And what stands on top of it well behind the rim stays there: others are nearer.)
  if (gPick > 2) { gThrough = gPick == 3 ? gEdges.x : gEdges.y; gLines = vec4(gPick == 3 ? -0.7 : gEdges.y < min(gPoint, 40.0) ? 0.7 : 1e9, vec3(1e9)); } else if (gPick < 2) fallLeaves(gLines);
  // (And how high the shelf of the nearest wall lies: see \`shelved\` in cliff.glsl.ts.)
  // (The first tells whether the river runs there; and from the foot of the walls on, where that matters to nobody, 2 and how far behind the nearest rim a place lies, in hundreds of metres, less on the wall itself: see BEHIND_RIM there.)
  float behind = both ? (through - gShape.w) * thick : min((one - 1.0 - gShape.w) * ${GORGES[0].wall.toFixed(1)}, (two - 1.0 - gShape.w) * ${GORGES[1].wall.toFixed(1)}); if (gFall.x < 9e3) behind = min(behind, gEdges.y);
  gTold = vec2(away > 1.0 ? 2.0 + clamp(behind * 0.01, -0.9, 9.0) : noise(w / 5200.0, 439u), mix(mix(${(FLOOR + 18).toFixed(1)} + ${GORGES[1].rubble.toFixed(1)} * heap, ${(FLOOR + 4).toFixed(1)} + ${GORGES[0].rubble.toFixed(1)} * heap, wide_), top, gShelf.x));
  gTall = (top - low) * (gShelf.y - gShelf.x);
  return falls(h + up, top + up, w);
}`,
  coast: COAST_GLSL + walls(UNDERCLIFF) + /* glsl */`
float other(vec2 w) {
  float seaward = seawardAt(w), top = 170.0 + 26.0 * noise(w / 3300.0, 444u) + 5.0 * noise(w / 420.0, 445u);
  if (gPick < 0) gPick = seaward > 1500.0 ? 1 : 0;
  gThrough = seaward / ${FALL.toFixed(1)}; gLines = ${edges(UNDERCLIFF)}; gThick = ${FALL.toFixed(1)};
  // (Before the cliffs the second tells how high their shelf lies, and 2000 more: see \`shelved\` in cliff.glsl.ts. Far out how far the nearest stack is.)
  gTold = vec2(clamp(seaward, -900.0, 2500.0), seaward < 1000.0 ? 2000.0 + top * ${(1 - UNDERCLIFF[3]).toFixed(3)} : 1000.0);
  // (Near a bay: how far outside of the surf round its bar a place lies, as with a stack. Far less than that is its floor.)
  vec3 bay = bayBy(w); float away = length(w - bay.xy); bool near = away < 1300.0;
  if (near) { away = bayFar(w, bay); float surf = away > ${BAR.toFixed(1)} ? ${FALL.toFixed(1)} - ashore(away, seaward) : away + ${(FALL - SURF).toFixed(1)}; if (surf < 260.0) gTold.y = surf; } // (beyond that no surf of it is seen)
  bool on = gAt < 9.0; float at = on ? vec4(0.0, ${UNDERCLIFF[0].toFixed(3)}, ${UNDERCLIFF[1].toFixed(3)}, 1.0)[int(gAt)] : 0.0; // (at its foot it is as high as the rubble there)
  if (seaward <= 0.0 && !on) return top + 5.0 * smoothstep(0.0, 45.0, -seaward) + (seaward < -40.0 ? (30.0 * noise(w / 900.0, 459u) + 13.0 * noise(w / 270.0, 460u) + 1.5 * noise(w / 52.0, 461u)) * smoothstep(40.0, 420.0, -seaward) : 0.0);
  float heap = 11.0 * (0.35 + noise(w / 260.0, 446u)) * (1.0 - smoothstep(${FALL.toFixed(1)}, ${(FALL + 85).toFixed(1)}, seaward));
  float h = max(max(${SEA.toFixed(1)}, top * (1.0 - ledges(on && gPick == 0 ? at : seaward / ${FALL.toFixed(1)}))), heap);
  if (near && away < ${SPIT.toFixed(1)}) {
    float low = bed(w, bay, away, seaward, small_()); heap -= 7.0 * smoothstep(${FALL.toFixed(1)}, ${(FALL + 85).toFixed(1)}, seaward) * (1.0 - smoothstep(${BAR.toFixed(1)}, ${(BAR + 60).toFixed(1)}, away));
    h = max(max(away > ${BAR.toFixed(1)} ? ${SEA.toFixed(1)} : -99.0, low), max(seaward < ${FALL.toFixed(1)} || on ? h : (${FALL.toFixed(1)} - seaward) * 3.0, heap)); heap = max(heap, low);
  }
  gLines.w = 1.0 - max(heap, 0.0) / top * ${((1 - UNDERCLIFF[1]) / (1 - UNDERCLIFF[3])).toFixed(4)};
  if (gPick == 1) {
    vec2 s = stackAt(w); gTold.y = min(s.x, 1000.0); if (s.x < 500.0) gTold.x = 3000.0 + s.y * ${(1 - UNDERCLIFF[3]).toFixed(3)}; // (how high the shelf of the stack lies: nobody has to know out there how far away the land is)
    gThrough = s.x / ${FALL.toFixed(1)}; gLines = s.x < 500.0 ? ${edges(UNDERCLIFF, "1.0 - 4.3 / max(s.y, 40.0)")} : vec4(1e9);
    if (s.x < ${(FALL + 30).toFixed(1)}) h = max(h, max(on ? s.y * (1.0 - ledges(at)) : s.x <= 0.0 ? s.y + 3.0 * noise(w / 70.0, 488u) * smoothstep(0.0, 30.0, -s.x) : s.y * (1.0 - ledges(s.x / ${FALL.toFixed(1)})), 5.0 * (1.0 - smoothstep(${(FALL - 4).toFixed(1)}, ${(FALL + 30).toFixed(1)}, s.x)) - 1.0));
  }
  gThick *= min(gLines.w, 1.0);
  return h;
}`,
};

/** The ground of one land with its share of every place, to be added to what the dunes leave of theirs. (On the sand before the black land lies the front of its lava as well.) */
export const landGlsl = (land: Land): string => BORDERS_GLSL + ASKED_GLSL + HEIGHTS[land] + (land === "black" ? /* glsl */`
float shared(vec2 w) { float d = depths(w).y; gShare = smoothstep(0.0, ${WIDE.toFixed(1)}, d); return gShare > 0.0 ? gShare * other(w) + frontAt(w, d).z : 0.0; }
` : /* glsl */`
float shared(vec2 w) { float s = smoothstep(0.0, ${WIDE.toFixed(1)}, depths(w)[${LANDS.indexOf(land)}]); return s > 0.0 ? s * other(w) : 0.0; }
`);
