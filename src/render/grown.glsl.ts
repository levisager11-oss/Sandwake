// What the wide levels of other lands are painted with: patterns that never come back however far one sees, and all the bushes and
// tufts that stand on them, each in a place of its own and with a shadow.

/** Needs GROUND_GLSL and `hash2`. */
export const GROWN_GLSL = /* glsl */`
// A painted pattern is only some tens of metres wide, and from high up one sees kilometres of it: laid out like tiles it makes a grid. So
// it is laid out in patches, each from another part of it, and never comes back. r: which two patches lie here, and how much of the second.
vec2 patches(vec2 at) { float p = textureLod(uVeil, at / 2870.0, 1.0).y * 37.0; return vec2(floor(p), smoothstep(0.32, 0.68, fract(p))); }
vec2 part(float n) { return fract(sin(n * vec2(12.9898, 78.233)) * 437.585); }
// (Where two of them meet both show: mixed so that it is as lively there as elsewhere, or one would see the seams. Mostly only one lies there, then only that one is read.)
vec4 mixed(vec4 u, vec4 v, float k) { return 0.5 + (u * (1.0 - k) + v * k) / sqrt((1.0 - k) * (1.0 - k) + k * k); }
// So many times in 1024 m; never finer than a pixel (foot, m), nor than the step "least" of its sizes: grain is what makes water look like a raster.
vec4 anew(vec2 p, float times, float least, float foot, vec2 r, float seed) {
  float lod = max(log2(foot * times / 1024.0 * float(textureSize(uVeil, 0).x)) + 0.3, least);
  vec4 u = vec4(0.0), v = vec4(0.0);
  if (r.y < 1.0) u = textureLod(uVeil, p * (times / 1024.0) + part(r.x + seed), lod) - 0.5;
  if (r.y > 0.0) v = textureLod(uVeil, p * (times / 1024.0) + part(r.x + 1.0 + seed), lod) - 0.5;
  return mixed(u, v, r.y);
}
vec4 anew(sampler2D s, vec2 uv, vec2 dx, vec2 dy, vec2 r, float seed) {
  vec4 u = vec4(0.0), v = vec4(0.0);
  if (r.y < 1.0) u = textureGrad(s, uv + part(r.x + seed), dx, dy) - 0.5;
  if (r.y > 0.0) v = textureGrad(s, uv + part(r.x + 1.0 + seed), dx, dy) - 0.5;
  return mixed(u, v, r.y);
}

// Bushes, tufts or boulders: in each square of "wide" metres stands one at most, up to "size" metres from its middle to its edge, and in so many of the squares ("many", 0 to 1).
// ("many" may change from place to place, but only over more than such a square: or a bush would be there in one pixel and gone in the next.)
// x: how much of the pixel it covers, y: how much its shadow does, z: a die for its colour. Where they get smaller than a pixel only their share is left.
vec3 grown(vec2 at, float wide, float many, float size, float foot, uint seed) {
  if (many < 0.004) return vec3(0.0);
  if (foot > size * 1.3) { float all = many * 1.85 * size * size / (wide * wide); return vec3(all, all * 1.3, 0.5); }
  // (The squares are turned, each kind's another way: rows along the axes would be seen at once.)
  float turn = float(seed) * 2.4; mat2 turned = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
  at = turned * at;
  vec2 c = floor(at / wide), q = at - c * wide;
  uint n = hash2(int(c.x), int(c.y), seed);
  vec4 d = vec4(n & 255u, n >> 8 & 255u, n >> 16 & 255u, n >> 24) / 255.0;
  float r = size * (0.36 + 0.64 * d.y * d.y + 0.12 * d.z), far = smoothstep(0.35, 1.3, foot / size), all = many * 1.85 * size * size / (wide * wide);
  vec2 lies = turned * -uLamp.xz / max(uLamp.y, 0.34) * r * 0.85; lies *= min(1.0, (wide * 0.45) / max(length(lies), 1e-3));
  // (So that nothing of it is cut off by the edge of its square.)
  vec2 low = r * 1.15 + max(vec2(0.0), -lies), high = vec2(wide - r * 1.15) - max(vec2(0.0), lies);
  vec2 v = q - mix(low, max(low, high), d.zw);
  float soft = max(foot * 0.75, r * 0.12), ragged = r * (0.20 * sin(dot(v / max(length(v), 1e-3), vec2(3.1, -2.3) * (1.0 + d.w)) + d.y * 40.0) + 0.12 * sin(dot(v / max(length(v), 1e-3), vec2(-5.3, 6.1)) + d.x * 30.0)), there = smoothstep(d.x - 0.01, d.x + 0.05, many);
  float on = 1.0 - smoothstep(r - soft, r + soft, length(v) + ragged);
  float along = clamp(dot(v, lies) / max(dot(lies, lies), 1e-3), 0.0, 1.0), dark = 1.0 - smoothstep(r * 0.9 - soft, r * 0.9 + soft, length(v - lies * along));
  // (Towards its tip a shadow frays out: with a low sun it would lie there like a stick.)
  dark *= 1.0 - 0.72 * along;
  return vec3(mix(there * on, all, far), mix(there * dark, all * (1.0 + 0.36 * length(lies) / size), far), fract(d.x * 17.0 + d.y * 5.0));
}
`;
