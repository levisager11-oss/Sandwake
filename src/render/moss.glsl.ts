// What grows by a waterfall: strands that hang from the ledges of its wall, cushions in the spray, and the meadow round its pool and
// along its brook. Whether something grows somewhere changes only over metres, its edge is torn into clumps and strands, and nothing of
// it is ever finer than a few pixels: else it would look like spray from a can.

/** Needs FALL_WALL_GLSL, `hash2` and `uVeil`. */
export const MOSS_GLSL = /* glsl */`
// Soft clouds for it at a place p (m), each larger ones the less the finer: tens of metres (x, y), some metres (z) and a hand (w). dx, dy: how far a pixel reaches there: nothing is much finer than two of them.
// (Of the veil never its last value: that is grains, and they would make dots of every edge.)
vec4 tangle(vec2 p, vec2 wide, vec2 dx, vec2 dy) {
  dx *= 1.7; dy *= 1.7;
  // (Each finer one is turned, and bent by the one before: or it would come back every few metres, in rows like a field.)
  const mat2 ONE = mat2(0.80, 0.60, -0.60, 0.80) / 10.7, TWO = mat2(0.42, -0.91, 0.91, 0.42) / 3.3;
  vec2 far = textureGrad(uVeil, p / wide, dx / wide, dy / wide).yz - 0.5; float mid = textureGrad(uVeil, ONE * p + 0.6 * far, ONE * dx, ONE * dy).z - 0.5;
  return vec4(far, mid, textureGrad(uVeil, TWO * p + 0.55 * vec2(mid, far.y - mid), TWO * dx, TWO * dy).z - 0.5);
}
// Clumps where so much grows ("many", 0 to 1), with a torn edge. x: how much of the place they cover, y: how far inside of them it lies.
vec2 clumps(float many, vec4 t) { float in_ = many + 0.6 * t.y + 1.1 * t.z + 0.45 * t.w - 0.5; return vec2(smoothstep(-0.03, 0.04, in_) * smoothstep(0.02, 0.12, many), clamp(in_ * 2.2, 0.0, 1.0)); }
// Strands that hang down, one in each "wide" metres at most: p.x along the wall, p.y down from the ledge, row: which ledge. Up to "long_" metres long, in so many of the places. As above.
// Where they get smaller than a pixel only their share is left.
vec2 strands(vec2 p, float wide, float long_, float many, float foot, float torn, int row, uint seed) {
  float c = floor(p.x / wide); uint n = hash2(int(c), row, seed); vec4 d = vec4(n & 255u, n >> 8 & 255u, n >> 16 & 255u, n >> 24) / 255.0;
  float l = long_ * (0.35 + 0.65 * d.y), t = p.y / l, soft = max(foot * 0.8, wide * 0.08), far = smoothstep(0.30, 0.90, foot / wide);
  // It sways a little, swells and narrows on its way, and ends in a tip.
  float mid = (c + 0.5 + 0.20 * (d.z - 0.5)) * wide + 0.08 * wide * sin(p.y * 0.5 + d.w * 40.0), half_ = wide * (0.32 + 0.14 * d.w) * (1.0 + 0.20 * sin(p.y * 1.3 / wide + d.x * 40.0)) * (1.0 - t * t * (0.35 + 0.65 * t));
  float off = abs(p.x - mid) - half_ + torn, on = t < 1.0 ? (1.0 - smoothstep(-soft, soft, off)) * smoothstep(d.x - 0.02, d.x + 0.10, many) : 0.0;
  return vec2(mix(on, many * 0.70 * (1.0 - smoothstep(0.30, 0.95, p.y / long_)), far), mix(clamp(-off / (wide * 0.35), 0.0, 1.0), 0.5, far));
}
vec2 over(vec2 a, vec2 b) { return a.x > b.x ? a : b; }
// All that grows on the wall at a place q in the space of the fall.
vec2 mossed(vec3 q, vec4 t, float foot) {
  float side = abs(q.x), high = uFallSun.w, near = smoothstep(84.0, 40.0, side), y = q.y / high, up = 1.6 / high, torn = 0.4 * t.z + 0.7 * t.w;
  // From the ledge over it, or the edge of the plateau: long here, short there, and in places nothing at all.
  int row = y > 178.0 + up ? 3 : y > 116.0 + up ? 2 : y > 50.0 + up ? 1 : 0;
  float down = (row == 3 ? 207.0 : row == 2 ? 178.0 : row == 1 ? 116.0 : 50.0) * high - q.y + 2.4 * t.z + 1.6 * t.w, much = near * smoothstep(0.0, 0.16, 0.6 * t.x + 0.4 * t.y + (row == 1 ? 0.02 : 0.18)), long_ = (9.0 + 24.0 * smoothstep(-0.18, 0.12, t.x)) * (0.40 + 0.60 * much);
  vec2 o = vec2(0.0);
  if (much > 0.01 && down < long_ && down > -1.0) {
    // (On the ledge itself a cushion, under it the strands.)
    float thick = much * (3.0 + 3.4 * t.x) - 0.4, soft = max(foot, 0.25); o = vec2((1.0 - smoothstep(-soft, soft, down - thick + 1.8 * t.z + 1.2 * t.w)) * smoothstep(-0.9, -0.1, down + t.w) * smoothstep(0.0, 0.25, much), 0.75);
    o = over(o, strands(vec2(q.x, down), 1.15, long_ * 0.60, much * 1.1, foot, torn, row, 491u)); o = over(o, strands(vec2(q.x + 0.7, down), 2.30, long_ * 0.85, much, foot, torn, row, 492u)); o = over(o, strands(vec2(q.x + 1.9, down), 4.40, long_, much * 0.75, foot, torn * 1.6, row, 493u));
  }
  // In the spray at its foot cushions, close together and then fewer.
  float wet = smoothstep(32.0, 6.0, q.y + 0.35 * side) * smoothstep(56.0, 24.0, length(vec2(q.x, q.z + 16.0)));
  return wet > 0.01 ? over(o, clumps(0.95 * wet + 1.0 * t.x, t)) : o;
}
// Its colour: dry at its edges, else green, dark in its depths and light where it stands out.
vec3 greens(vec2 it, vec4 t) { return mix(vec3(0.200, 0.160, 0.086), mix(vec3(0.050, 0.057, 0.024), vec3(0.158, 0.158, 0.070), clamp(0.16 + 0.42 * it.y + 0.9 * t.z + 1.2 * t.w, 0.0, 1.0)), smoothstep(0.0, 0.30, it.y)); }
`;
