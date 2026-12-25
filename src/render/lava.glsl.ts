// Smooth lava as it froze, painted once at the start into a texture that repeats: toe upon toe, each with a round front and with
// its skin pushed together into ropes that bow the way it ran; clefts along the backs of some; and here and there a crust that broke
// up while it still floated, its plates tilted and pushed over one another. Read at several sizes. And rough lava, a heap of broken pieces.
// (Needs COMMON of detail.ts. How many pieces there are is told from outside: Microsoft's compiler lays out every loop whose length it knows, and that takes it half a second.)

/** How often each of them goes round. */
export const TOES = 200, PIECES = 330, WAVES = 24;
// Two clouds at once, for the price of one loop.
const CLOUDS = /* glsl */`
uniform int uMany, uWaves;
vec2 clouds(vec2 p, float top, float seed) {
  vec2 s = vec2(0.0); float w = 0.0;
  for (int i = 0; i < uWaves; i++) {
    float n = float(i) + seed, len = pow(top, rnd(n)), a = rnd(n + 50.0) * 6.2832; vec2 k = floor(vec2(cos(a), sin(a)) * len + 0.5); float amp = 1.0 / max(1.0, length(k)), t = 6.2831853 * (dot(k, p) + rnd(n + 90.0));
    s += vec2(cos(t), cos(t + 6.2832 * rnd(n + 130.0))) * amp; w += amp * amp * 0.5;
  }
  return s / sqrt(w);
}
`;
/** Height in x, and in y a tone of its own for each toe and each plate. */
export const LAVA_SHAPE = (size: number): string => CLOUDS + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${size}.0;
  vec2 wide = clouds(p, 5.0, 3000.0), mid_ = clouds(p, 19.0, 3080.0), fine = clouds(p, 70.0, 3160.0);
  vec2 bent = p + wide * 0.016 + mid_ * 0.0125 + fine * 0.0021;
  // (deep: without the ropes, so that those of one toe do not show through the next.)
  float deep = 0.25 + 0.05 * wide.x, h = deep, tone = 0.4;
  for (int i = 0; i < uMany; i++) {
    // (What lies far away is left out before anything is worked out: that is by far the most.)
    bool slab = i >= 130; vec2 c = vec2(mod(float(i * 6), 13.0), mod(float(i * 3) + floor(float(i) / 13.0) * 7.0, 10.0)), away = abs(fract((slab ? p - vec2(0.42, 0.55) : bent - (c + 0.5) / vec2(13.0, 10.0)) + 0.5) - 0.5);
    if (max(away.x, away.y) > 0.32) { if (slab) break; continue; }
    float n = float(i) * 9.0 + 3300.0, late = float(i) / 130.0, big = rnd(n + 1.0), own, over, ropes, r;
    if (slab) { float t = rnd(n + 2.0) * 6.2832; c = vec2(0.42, 0.55) + vec2(cos(t), 0.8 * sin(t)) * sqrt(rnd(n + 3.0)) * 0.21; r = mix(0.022, 0.060, big); }
    // Laid out over a grid, each somewhere in its square, so that no place stays empty.
    else { c = (c + vec2(rnd(n + 2.0), rnd(n + 3.0))) / vec2(13.0, 10.0); r = mix(0.055, 0.180, big * big) * (1.10 - 0.42 * late); }
    vec2 d = fract((slab ? p + mid_ * 0.0040 + fine * 0.0016 : bent) - c + 0.5) - 0.5;
    if (dot(d, d) > r * r * 1.9) continue;
    float a = (rnd(n + 4.0) - 0.5) * (slab ? 6.2 : 2.1), sn = sin(a), cs = cos(a), waver = mid_.x * 0.55 + wide.y * 0.6 + fine.y * 0.10;
    d = vec2(d.x * cs + d.y * sn, d.y * cs - d.x * sn) / r;
    if (slab) {
      // A plate of crust: tilted, one pushed over the next.
      float q = max(max(d.x + 0.2 * d.y, -d.x * mix(1.0, 1.5, rnd(n + 5.0)) - 0.35 * d.y), max(d.y * 1.2 + 0.4 * d.x, -d.y * mix(1.0, 1.4, rnd(n + 7.0)) + 0.3 * d.x));
      if (q >= 1.0) continue;
      ropes = 0.5 * abs(sin(d.y * 9.0 + d.x * 2.0 + 3.0 * waver)) * step(0.5, rnd(n + 8.0)); over = smoothstep(1.0, 0.95, q);
      own = 0.42 + 0.30 * rnd(n + 7.7) + 0.50 * dot(vec2(rnd(n + 6.0), rnd(n + 6.7)) - 0.5, d);
    } else {
      float thin = mix(0.55, 1.0, rnd(n + 5.0)), across = d.x / (thin * (0.88 + 0.26 * d.y)), q = length(vec2(across, d.y));
      if (q >= 1.0) continue;
      // Ropes, wide where the skin was thick, closest together behind the front; here they have been pushed up, and there they are smoothed away.
      float from = length(vec2(d.x * (0.7 + 0.6 * rnd(n + 6.0)), d.y + 1.15)), many = mix(3.0, 7.5, rnd(n + 7.0)) * (0.5 + 5.0 * r), phase = many * from * (0.62 + 0.26 * from) + waver * 0.75, wave = abs(sin(3.14159 * phase + n));
      ropes = (1.0 - (1.0 - wave) * (1.0 - wave)) * (0.65 + 0.35 * sin(phase * 2.3 + n * 1.7)) * smoothstep(0.25, 0.95, rnd(n + 8.0) + 0.24 * wide.x + 0.30 * mid_.y) * smoothstep(1.0, 0.70, abs(across)) * smoothstep(-0.95, 0.0, d.y);
      // Some have burst along their backs.
      float cleft = step(0.72, fract(big * 17.0)) * step(rnd(n + 8.0), 0.45) * (1.0 - smoothstep(0.012, 0.055, abs(across + 0.22 * waver))) * smoothstep(0.75, 0.40, abs(d.y));
      over = smoothstep(1.0, 0.93, q); own = pow(1.0 - q * q, 0.45) * mix(0.45, 0.80, big) - 0.35 * cleft;
    }
    deep = mix(deep, own + 0.06 * deep, over); h = mix(h, deep + (slab ? 0.06 : 0.17 * (0.6 + 3.0 * r)) * ropes, over); tone = mix(tone, rnd(n + 6.5), over);
  }
  // (Its skin is not smooth either.)
  oOut = vec4(h + 0.020 * mid_.x + 0.015 * fine.x, tone, 0.0, 1.0);
}
`;
/** Rough lava: a heap of broken pieces, from a fist to a cart, angular and lying anyhow. All in parts of the tile: height in x, a tone of its own for each in y. */
export const RUBBLE_SHAPE = (size: number): string => CLOUDS + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${size}.0; if (max(p.x, p.y) > 1.0) discard; // (what it is painted on may be larger)
  vec2 waver = clouds(p, 60.0, 4000.0);
  float h = 0.004 + 0.002 * waver.y, tone = 0.98, square = 0.0; // (what lies between them counts as the last to be there)
  for (int i = 0; i < uMany; i++) {
    square = square > ${PIECES - 37 - 1}.5 ? square - ${PIECES - 37}.0 : square + 37.0; vec2 c = vec2(0.0, floor(square / 22.0)); c.x = square - 22.0 * c.y; vec2 away = abs(fract(p - (c + 0.5) / vec2(22.0, 15.0) + 0.5) - 0.5);
    if (max(away.x, away.y) < 0.115) {
    float n = float(i) * 7.0 + 4100.0, r = mix(0.060, 0.0085, pow(float(i) / ${PIECES}.0, 0.42)); vec2 d = fract(p + waver * 0.0011 - (c + vec2(rnd(n), rnd(n + 1.0))) / vec2(22.0, 15.0) + 0.5) - 0.5;
    if (dot(d, d) < r * r * 1.6) {
    d /= r; float q = 0.0;
    for (int k = 0; k < 5; k++) { float a = (float(k) + 0.55 * rnd(n + 20.0 + float(k))) * 1.2566 + n; q = max(q, dot(d, vec2(cos(a), sin(a))) * (0.95 + 0.45 * rnd(n + 30.0 + float(k)))); }
    // Tilted, its edges broken off.
    float top = r * (0.62 + 0.55 * rnd(n + 3.0) + 0.95 * dot(vec2(rnd(n + 4.0), rnd(n + 5.0)) - 0.5, d) * 1.2 - 1.15 * smoothstep(0.66, 1.0, q)) + 0.006 * rnd(n + 6.0);
    if (q < 1.0 && top > h) { h = top; tone = rnd(n + 6.5); }
    } }
  }
  oOut = vec4(h + 0.0008 * waver.x, tone, 0.0, 1.0);
}
`;
/** As both are read: slope in xy (0.5 is level; times `steep` it is heights to a tile), the height times `high` in z, the tone in w. */
export const LAVA = (size: number, steep: number, high: number): string => /* glsl */`
uniform sampler2D uShape;
vec2 shape(ivec2 p) { return texelFetch(uShape, p & ${size - 1}, 0).xy; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec2 here = shape(p);
  vec2 g = vec2(shape(p + ivec2(1, 0)).x - shape(p - ivec2(1, 0)).x, shape(p + ivec2(0, 1)).x - shape(p - ivec2(0, 1)).x) * ${size / 2}.0;
  oOut = vec4(clamp(g / ${steep.toFixed(1)} + 0.5, 0.0, 1.0), clamp(here.x * ${high.toFixed(2)}, 0.0, 1.0), here.y);
}
`;
