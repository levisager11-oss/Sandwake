// What the sea does to all that stands in it: up to the highest water every wall, post and boat is dark, black along its uppermost edge, white with barnacles below that and green and
// brown with weed at its foot; and how what lives there moves. For the places' own shader; where no tide is it changes nothing.
import { Vector3, Vector4, type IUniform } from "three";
import { GRAIN, RUST, STONE } from "../rocks/skins";
import { CRAB, GULL, HAND, STAR, WEED } from "./mould";

/** What the walls of blocks are made of, the darkest and the palest stone, if nobody says otherwise: lava. */
export const LAVA = [[0.046, 0.043, 0.043], [0.118, 0.107, 0.098]] as const, PALE = [[0.300, 0.262, 0.212], [0.560, 0.510, 0.425]] as const;
export const seaUniforms: Record<string, IUniform> = {
  // How high the water stands, how high everything still drips, how high it comes at most (all in the scene, m); and whether there is a tide here at all.
  uSea: { value: new Vector4(0, 0, 0, 0) },
  // How many of the gulls are in the air, 0 to 1; where the hand of the clock stands (radians from the top).
  uSeaHow: { value: new Vector4(0, 0, 0, 0) },
  uStoneA: { value: new Vector3(...LAVA[0]) }, uStoneB: { value: new Vector3(...LAVA[1]) },
};

/** For the vertex shader, among its questions what a point belongs to (BIRD and WOOL as there). */
export const moves = (bird: number, wool: number): string => /* glsl */`
  } else if (vStuff.x == ${bird} && vStuff.y == ${CRAB}) {
    // It runs a hand's breadth or a metre to its side, and waits. (aOn: where in the crab, and its die.)
    float dice = aOn.w * 6.2832, own = uTime * (0.23 + 0.17 * fract(aOn.w * 7.7)) + aOn.w * 90.0, f = floor(own), q = smoothstep(0.80, 1.0, own - f), a = sin(f * 12.9898 + dice), b = sin((f + 1.0) * 12.9898 + dice);
    vec2 way = vec2(cos(dice), sin(dice)), run = way * mix(a, b, q) * 0.55; float trips = step(0.001, q) * step(q, 0.999) * 0.012 * abs(sin(uTime * 26.0 + aOn.z * 90.0)) * step(0.07, abs(aOn.x));
    p += vec3(run.x + way.x * aOn.x - way.y * aOn.z, aOn.y + trips, run.y + way.y * aOn.x + way.x * aOn.z); n = normalize(vec3(way.x * aOn.x, 0.06, way.y * aOn.x));
  } else if (vStuff.x == ${bird} && vStuff.y == ${HAND}) {
    // The hand of the clock turns about its axis. (aOn: across and up from there. Its right is found from where the dial looks, so it goes the right way round in a mirrored village too.)
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n)); float a = uSeaHow.y; vec2 q = vec2(aOn.x * cos(a) + aOn.y * sin(a), aOn.y * cos(a) - aOn.x * sin(a));
    p += side * q.x + vec3(0.0, q.y, 0.0);
  } else if (vStuff.x == ${bird} && vStuff.y == ${GULL}) {
    // It sits on a wall (told in place of its normal, whole metres and the rest), or it is on its way up, or it circles over the bay: as fast, with as few beats and, from some way off, as large as those that live along the cliffs (colony.ts).
    vec3 sits = floor(aNormal.xyz * 127.0 + 0.5) + aHow.yzw; float dice = aOn.x * 6.2832, up = smoothstep(aOn.x * 0.62, aOn.x * 0.62 + 0.38, uSeaHow.x), wing = smoothstep(0.0, 0.10, up), own = uTime * (8.5 + 4.0 * fract(aOn.x * 7.3)) / aOn.y + dice, r = aOn.y * (1.0 + 0.2 * sin(own * 0.37 + dice)), w = abs(p.x);
    float beat = max(smoothstep(0.80, 0.97, sin(uTime * 0.5 + dice * 8.0)), smoothstep(0.0, 0.1, up) * smoothstep(1.0, 0.7, up)) * sin(uTime * (10.0 + 3.0 * fract(aOn.x * 7.3)) + dice * 1.5), far = distance((modelMatrix * vec4(sits, 1.0)).xyz, uEye);
    p.x *= mix(0.12, 1.0, wing); p.y += w * w * (0.12 + 0.50 * beat) * wing; p *= aOn.w * mix(max(1.0, far * 0.0013), 2.3 + min(far, 1500.0) / 143.0, wing * smoothstep(15.0, 110.0, far)); p.xy = spin(p.xy, 0.35 * wing);
    float nods = (1.0 - wing) * 0.10 * smoothstep(0.7, 1.0, sin(uTime * 0.9 + dice * 5.0)); p.yz = spin(p.yz, (1.0 - wing) * 0.20 + nods); p.xz = spin(p.xz, mix(dice * 2.0, own + 3.1416, wing));
    p += mix(sits, vec3(cos(own) * r, aOn.z + 4.0 * sin(own * 0.6 + dice), sin(own) * r), up); n = normalize(vec3(p.x - sits.x, 0.8, p.z - sits.z) * vec3(1.0 - up, 1.0, 1.0 - up)); vHow = vec3(1.0, 0.0, 0.0);
  } else if (vStuff.x == ${wool} && vStuff.y == ${WEED}) {
    // Weed lies where it fell, and stands up as soon as there is water over it. (aOn: how far along, side, -, how much higher it floats.)
    float y = (modelMatrix * vec4(p, 1.0)).y, under = smoothstep(0.0, max(0.12, aOn.w * 0.8), uSea.x - y), high = min(aOn.w, max(uSea.x - y - 0.02, 0.0));
    p.y += high * under; p.xz += vec2(sin(uTime * 0.83 + aAt.x * 1.7 + aOn.x * 3.1), cos(uTime * 0.67 + aAt.z * 1.9 + aOn.x * 2.7)) * aOn.x * 0.30 * under;`;

/** Needs uSkins, `turned` and the two skins every material has read already (`coarse`, `fine`). */
export const DROWNED_GLSL = /* glsl */`
uniform vec4 uSea;
// q: the place on the side it faces most; at: how high; faces: how much it looks up; bears: how well lichen grows on it. Changes colour and grain, and says how wet it is.
float drowned(vec2 q, float at, float faces, vec4 coarse, vec4 fine, float dist, float bears, inout vec3 colour, inout vec2 bump) {
  vec4 broad = texture(uSkins, vec3(q / 4.3 + 0.37, ${RUST}.0)), runs = texture(uSkins, vec3(q.x * 0.37, q.y * 0.05 + 0.2, ${STONE}.0));
  float mottle = coarse.a - 0.44, grit = fine.a - 0.5, h = at + (broad.a - 0.44) * 1.5 + mottle * 0.55, near = 1.0 - smoothstep(5.0, 19.0, dist), top = uSea.z;
  // Bleached above, with rust-red and yellow lichen where rain runs.
  float dry = smoothstep(top + 0.2, top + 0.9, h), lichen = dry * smoothstep(0.60, 0.70, broad.a * 0.55 + runs.a * 0.45 + 0.16 * faces + grit * 0.12);
  // (Salt that dries on it twice a day makes it pale as bone: so the walls stand out from the bed of the bay, and one sees them from far off.)
  colour = mix(colour, vec3(0.730, 0.700, 0.625) * (0.74 + 0.42 * runs.a + 0.25 * mottle), dry * (0.62 - 0.25 * faces));
  colour = mix(colour, mix(vec3(0.430, 0.270, 0.075), vec3(0.500, 0.450, 0.270), smoothstep(-0.1, 0.15, mottle)) * (0.8 + 0.4 * fine.a), lichen * bears);
  float under = smoothstep(top + 0.40, top - 0.10, h), trodden = 1.0 - 0.80 * smoothstep(0.55, 0.90, faces); // (what lies flat the sand keeps clean)
  if (under <= 0.0) return 0.0;
  // Below: brown and grey from the water, then its zones.
  colour = mix(colour, colour * mix(vec3(0.82, 0.78, 0.70), vec3(0.66, 0.63, 0.57), trodden), under);
  float black = under * smoothstep(top - 1.45, top - 0.65, h);
  colour = mix(colour, vec3(0.036, 0.036, 0.034) * (0.8 + 0.5 * fine.a), black * (0.38 + 0.40 * smoothstep(0.35, 0.62, runs.a * 0.7 + broad.a * 0.3)));
  float zone = smoothstep(top - 0.55, top - 1.25, h) * smoothstep(1.15, 1.95, h), many = zone * (bears > 0.5 ? 1.0 : 0.45) * smoothstep(0.30, 0.52, broad.a * 0.6 + coarse.a * 0.4 + 0.05);
  if (many > 0.0) {
    // Barnacles: small white craters side by side; from afar only a pale crust.
    vec4 crowd = texture(uSkins, vec3(q / 0.23, ${GRAIN}.0)); float each = mix(0.86, smoothstep(0.42, 0.60, crowd.a) * smoothstep(0.86, 0.70, crowd.a), near);
    colour = mix(colour, vec3(0.585, 0.565, 0.510) * (0.72 + 0.5 * crowd.a), many * each * 0.80 * trodden); bump += (crowd.xy - 0.5) * 2.2 * many * near;
  }
  float weed = under * smoothstep(2.15, 1.05, h + 0.5 * grit), film = weed * smoothstep(0.26, 0.50, runs.a * 0.55 + coarse.a * 0.45 + 0.35 * weed - 0.10);
  colour = mix(colour, mix(vec3(0.096, 0.104, 0.044), vec3(0.086, 0.062, 0.030), smoothstep(0.42, 0.62, broad.a + mottle * 0.3)) * (0.6 + 0.9 * fine.a), film * 0.88 * trodden);
  // Mussels sit in the lowest cracks.
  float shells = smoothstep(0.75, 0.15, h) * smoothstep(0.52, 0.66, texture(uSkins, vec3(q / 0.55 + 0.2, ${GRAIN}.0)).a * 0.7 + broad.a * 0.35); colour = mix(colour, vec3(0.030, 0.034, 0.050), shells * 0.75 * trodden);
  float wet = smoothstep(uSea.y + 0.35, uSea.y - 0.25, at + mottle * 0.7);
  colour *= mix(1.0 - 0.22 * under, 0.56, wet);
  return max(wet, 0.25 * under);
}
// Strands of weed, cut out of a sheet of it: each its own length, wavy, pointed. on: metres along and across; how.y: half as long as the longest one is. x: whether there is one, y: its die, z: which side of it.
vec3 strand(vec4 on, vec3 how) {
  vec4 warp = texture(uSkins, vec3(on.yx * vec2(1.3, 0.55) + how.z * 7.0, ${RUST}.0)), knots = texture(uSkins, vec3(on.yx * vec2(3.1, 1.9) + how.z * 3.0, ${RUST}.0));
  float s = on.y * 27.0 + (warp.x - 0.5) * 9.0 + (warp.a - 0.44) * 5.0 + (knots.x - 0.5) * 2.6, c = floor(s), die = fract(sin(c * 12.9898 + floor(how.z * 255.0) * 7.233) * 43758.5453), t = on.x / (how.y * 2.0 * (0.30 + 0.70 * die)), f = (s - c - 0.5) * 2.0;
  return vec3(step(abs(f), 0.94 * sqrt(max(1.0 - t, 0.0)) * smoothstep(-0.05, 0.12, t)), die, f);
}
vec3 creature(int sheet, vec4 on, vec3 own, vec3 how, float age, vec4 fine, bool wool) {
  if (wool && sheet == ${WEED}) { vec3 s = strand(on, how); return mix(mix(vec3(0.185, 0.190, 0.055), vec3(0.150, 0.092, 0.032), smoothstep(0.30, 0.70, how.z * 0.6 + s.y * 0.4)), vec3(0.075, 0.055, 0.026), smoothstep(0.15, 0.0, on.x)) * (0.40 + 0.9 * s.y * s.y + 0.35 * fine.a) * (1.0 - 0.55 * s.z * s.z); }
  if (wool && sheet == ${STAR}) return mix(age < 0.6 ? vec3(0.400, 0.165, 0.065) : age < 0.85 ? vec3(0.330, 0.110, 0.130) : vec3(0.500, 0.330, 0.150), vec3(0.560, 0.360, 0.220), 0.5 * smoothstep(0.55, 0.70, fine.a)) * (0.75 + 0.35 * on.x);
  if (sheet == ${CRAB}) return mix(vec3(0.200, 0.074, 0.036), vec3(0.120, 0.095, 0.050), step(0.5, fract(on.w * 13.0)));
  if (sheet == ${HAND}) return vec3(0.520, 0.385, 0.170) * (0.7 + 0.5 * fine.a);
  // A gull: white, a little grey over its wings, black at their tips (as in colony.ts).
  float x = abs(own.x); return mix(vec3(0.80, 0.80, 0.79), vec3(0.05), smoothstep(0.91, 1.02, x)) * mix(1.0, 0.72, smoothstep(0.12, 0.41, x));
}
`;
