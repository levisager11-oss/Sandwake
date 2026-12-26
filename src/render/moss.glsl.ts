// What grows by a waterfall: strands that hang from the ledges of its wall, cushions in the spray, and the meadow round its pool and
// along its brook. Whether something grows somewhere changes only over metres, its edge is torn into clumps and strands, and nothing of
// it is ever finer than a few pixels: else it would look like spray from a can.

/** Needs FALL_WALL_GLSL, `hash2`, `noise` and `uVeil`. */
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
// The meadow on the level. It thins out over metres into single tufts, and never ends in a line: whether something grows in a place is told by grains as wide as a tuft, a stool of grass and a blade. They are worked out and
// not read from a picture: one as small as that would come back every few steps, and the meadow be a field in rows. x: how much of the place it covers, y: how far inside of it that lies.
float grain(vec2 p, float wide, float foot, uint seed) { float there = 1.0 - smoothstep(0.22, 0.70, foot / wide); return there > 0.0 ? there * noise(p / wide, seed) : 0.0; }
vec2 meadow(float many, vec4 t, vec2 p, float foot) {
  if (many < 0.0) return vec2(0.0);
  const mat2 A = mat2(0.80, 0.60, -0.60, 0.80), B = mat2(0.28, -0.96, 0.96, 0.28);
  float stool = grain(p, 2.6, foot, 494u), tuft = grain(A * p, 0.74, foot, 495u), blade = grain(B * p, 0.17, foot, 496u);
  float in_ = many + 0.5 * t.y + 0.7 * t.z + 0.5 * t.w + 0.34 * stool + 0.30 * tuft + 0.16 * blade - 0.5;
  return vec2(smoothstep(-0.12, 0.40, in_) * smoothstep(0.0, 0.25, many), clamp(0.45 * in_ + 0.42 + 0.20 * stool + 0.30 * tuft + 0.34 * blade, 0.0, 1.0));
}
// Its colour: straw at the rim and in dry patches, a dull green in the middle, never a strong one.
vec3 turf(vec2 it, float many, vec4 t) { return mix(mix(vec3(0.200, 0.158, 0.095), vec3(0.430, 0.345, 0.205), it.y), mix(vec3(0.078, 0.086, 0.038), vec3(0.242, 0.232, 0.132), it.y), smoothstep(0.25, 0.95, many + 1.3 * t.x + 0.8 * t.y)); }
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
  float down = (row == 3 ? 207.0 : row == 2 ? 178.0 : row == 1 ? 116.0 : 50.0) * high - q.y + 2.4 * t.z + 1.6 * t.w, much = near * smoothstep(0.0, 0.22, 0.9 * t.x + 0.5 * t.y + (row == 1 ? -0.02 : 0.06)), long_ = (4.0 + 34.0 * smoothstep(-0.10, 0.20, t.x + 0.5 * t.y)) * (0.30 + 0.70 * much);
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
