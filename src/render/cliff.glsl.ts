// Bare rock as wind and water have cut it: layers of many colours, broken into blocks along its joints, with dark streaks where
// rain has run down. For the walls of the canyon and the cliffs of the coast.

/** `layers`: four colours from the bottom of a layer to its top, as shader code. Needs GROUND_GLSL and uOrigin. */
export const CLIFF_GLSL = /* glsl */`
// The rock at a place with the normal G. Gives its colour, and its roughness as a bent normal in N. foot: how wide a pixel is (m).
vec3 cliff(vec3 p, vec2 at, vec3 G, float foot, vec3 deep, vec3 mid_, vec3 pale, vec3 dark, inout vec3 N, out float crack) {
  vec3 side = normalize(vec3(-G.z, 0.0, G.x) + vec3(1e-5, 0.0, 0.0)), up = cross(G, side);
  float aside = abs(G.x) > abs(G.z) ? at.y : at.x, wall = smoothstep(0.45, 0.80, 1.0 - G.y);
  // Layers lie nearly level: they rise and fall over kilometres, and every one is thicker here and thinner there.
  float lies = p.y + 9.0 * sin(at.x * 0.00061 + 1.3) * cos(at.y * 0.00047) + 3.2 * sin((at.x + at.y) * 0.0043);
  vec2 q1 = vec2(aside * 0.00098, lies / 118.0), q2 = vec2(aside * 0.0039 + 0.4, lies / 31.0);
  vec4 broad = texture(uVeil, q1), thin = texture(uVeil, q2);
  float k = broad.y * 0.62 + thin.z * 0.38;
  vec3 c = mix(dark, deep, smoothstep(0.30, 0.42, k));
  c = mix(c, mid_, smoothstep(0.44, 0.53, k)); c = mix(c, pale, smoothstep(0.58, 0.68, k + 0.10 * (thin.y - 0.5)));
  float fine = 1.0 - smoothstep(0.12, 1.1, foot), near = 1.0 - smoothstep(0.02, 0.16, foot);
  // Hard layers stand out, soft ones have worn back: it shows as thin shadows between them.
  float beds = texture(uVeil, vec2(aside * 0.0021, lies / 9.3)).z;
  c *= 1.0 + (beds - 0.5) * 0.55 * fine;
  // Joints: large blocks, and smaller ones in them.
  vec4 blocks = texture(uCrust, vec2(aside, lies * 0.72) / 74.0), bits = texture(uCrust, vec2(lies * 0.8, aside) / 17.0);
  crack = max(blocks.z * smoothstep(3.0, 0.5, foot), bits.z * 0.6 * fine) * wall;
  vec2 b = ((blocks.xy - 0.5) * 1.5 * smoothstep(4.0, 0.6, foot) + (bits.xy - 0.5) * 1.1 * fine) * wall;
  b.y += (beds - 0.5) * 1.6 * fine * wall;
  if (near > 0.0) { vec4 grit = texture(uVeil, vec2(aside, lies) / 1.9); b += (grit.zw - 0.5) * 0.8 * near; c *= 1.0 + (grit.w - 0.5) * 0.35 * near; }
  N = normalize(G + side * b.x + up * b.y);
  // Varnish: black and rust streaks that begin at a ledge and run down.
  vec4 run = texture(uVeil, vec2(aside / 41.0, lies / 760.0 + 0.2)), wide = texture(uVeil, vec2(aside / 290.0, lies / 1900.0));
  float streak = smoothstep(0.50, 0.70, run.y * 0.6 + wide.z * 0.4) * wall;
  c *= 1.0 - 0.52 * streak; c *= 1.0 - 0.55 * crack;
  return c;
}
`;
