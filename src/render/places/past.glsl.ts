// Whether the sun or the moon reaches a point of a place past the place itself (the table comes from past.ts).
export const TABLE = 512;
export const PAST_GLSL = /* glsl */`
uniform highp sampler2D uPast;
uniform vec4 uPastX, uPastY, uPastZ; // from the scene into the table: across it (0 to 1, twice), and how near to the light (0 to 1)
uniform vec4 uPastHow;               // how much of the shadows is seen, one metre towards the light, up to which height the dunes shade it, and over what way that fades
float nearerThere(ivec2 i) { vec2 r = texelFetch(uPast, i, 0).rg; return (r.x + r.y * 256.0) / 257.0; }
float sunPast(vec3 p, vec3 n, float loose) {
  // (What is large has a coarse table: the slack has to be as wide as one texel of it.)
  float texel = 1.0 / (${TABLE}.0 * max(uPastHow.y, 1e-5));
  vec4 q = vec4(p + n * (0.010 + 0.8 * texel), 1.0);
  vec2 at = vec2(dot(q, uPastX), dot(q, uPastY));
  // (Another place, far from the one all this is known of, just lies in the sun.)
  float dune = max(abs(at.x - 0.5), abs(at.y - 0.5)) > 2.0 ? 1.0 : smoothstep(-1.0, 1.0, (p.y - uPastHow.z) / uPastHow.w);
  if (uPastHow.x <= 0.0) return dune;
  if (abs(at.x - 0.5) > 0.495 || abs(at.y - 0.5) > 0.495) return dune;
  float d = max(dot(q, uPastZ) + (0.015 + texel + loose) * uPastHow.y, 0.0001); // (0: nothing is there)
  at = at * ${TABLE}.0 - 0.5; ivec2 i = ivec2(floor(at)); vec2 f = at - vec2(i);
  // (An edge is as wide as a hand: so much the sun blurs it by the time it is there.)
  vec4 r = step(d, vec4(nearerThere(i), nearerThere(i + ivec2(1, 0)), nearerThere(i + ivec2(0, 1)), nearerThere(i + ivec2(1, 1))));
  float dark = mix(mix(r.x, r.y, f.x), mix(r.z, r.w, f.x), f.y);
  return dune * (1.0 - dark * uPastHow.x);
}
`;
