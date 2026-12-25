// The open sea: its waves one by one (see swell.ts), how the sky and the sun stand in it, and what is white on it.
import { SWELLS, UNEVEN, WAVES } from "./swell";

/** Needs GROUND_GLSL (or its light and air) and GROWN_GLSL. */
export const SEA_GLSL = /* glsl */`
uniform vec4 uWave[${WAVES.length}], uAgo[${WAVES.length}];
uniform sampler2D uChop;
// lean: how the water slopes; high: how high it stands (m); piled: how much of it the waves push together there, which is where they break, and the same a moment ago and longer ago; rest: how uneven it is by all that is too fine to be told apart.
struct Sea { vec2 lean; float high, piled, rest; vec2 before; };
// Each wave is worked out, and not looked up: so it is known exactly how much of it is left in a pixel, which is long and narrow far out. Nothing flickers then, and nothing turns to mush.
// (gusts: where each of them is high just now and where low: else a few waves of one height would weave a cloth. bent: no crest is straight for long.)
Sea seaAt(vec2 p, vec2 px, vec2 py, vec4 gusts, vec2 bent) {
  Sea o = Sea(vec2(0.0), 0.0, 0.0, ${UNEVEN.toFixed(6)}, vec2(0.0));
  float a = dot(px, px), b = dot(py, py), c = dot(px, py), thin = max(0.5 * (a + b - sqrt((a - b) * (a - b) + 4.0 * c * c)), 0.0);
  p += bent;
  for (int i = 0; i < ${WAVES.length}; i++) {
    vec4 w = uWave[i]; float k2 = dot(w.xy, w.xy);
    if (k2 * thin > 8.3) break; // (the others are shorter still)
    float x = dot(w.xy, px), y = dot(w.xy, py), left = 1.0 - 0.12 * (x * x + y * y);
    if (left <= 0.0) continue;
    left *= left * gusts.x; gusts = gusts.yzwx;
    float at = dot(w.xy, p) - w.z, s = sin(at), c = cos(at), steep = w.w * left, inv = inversesqrt(k2);
    // (Crests are narrower than troughs. And the water itself goes to and fro with every wave: the shorter ones ride on the longer, close together on their crests.)
    vec2 way = w.xy * inv;
    o.lean += way * steep * c * (1.0 + 0.7 * s); o.high += steep * inv * s; p -= way * (steep * inv * c * 1.3);
    vec4 ago = uAgo[i]; o.piled += steep * s; o.before += steep * vec2(s * ago.x + c * ago.y, s * ago.z + c * ago.w);
    o.rest -= 0.5 * steep * steep;
  }
  return o;
}
// The small ones: two sheets of them that run across each other, each as fast as such waves do. (turned: so many times in 1024 m along x and z, and with that turned as well.)
void chop(inout Sea o, vec2 p, float foot, vec2 turned, float runs, float much) {
  float size = length(turned); vec2 u = turned / size, v = vec2(-u.y, u.x);
  vec4 t = textureLod(uChop, vec2(dot(turned, p), dot(vec2(-turned.y, turned.x), p)) / 1024.0 - vec2(0.0, uTime * runs), max(log2(foot * size * 0.5), 0.0));
  vec2 lean = t.xy - 0.5;
  o.lean += (u * lean.x + v * lean.y) * much; o.high += (t.z - 0.5) * 30.0 * much / size; o.rest += max(t.w * 0.25 - dot(lean, lean), 0.0) * much * much; o.piled += (t.z - 0.5) * 0.12 * much;
}
`;
export { SWELLS };
