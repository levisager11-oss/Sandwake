// What is special about the belly of the whale for whoever draws it: no lamp burns in it but one's own, daylight comes through its skin and goes when it dives, its walls breathe and give way to its heart, and one's own aircraft throws a shadow in it.
import { BEAT_GLSL } from "../../inside/whale/shape";
import { UNDER_GLSL, underUniforms } from "./guests.glsl";
import { CAGE_GLSL, lanternUniforms } from "./lantern.glsl";
import { PLAIN, type Look } from "./room.glsl";

/** How much daylight there is in it just now, 0 to 1 and a little more with every beat; and its heart (`beatAt`). Set by works/whale.ts. */
export const belly = { day: 1 }, beatUniforms = { uBeat: { value: { x: 0, y: 9 } } };
const NO_SUN = /* glsl */`
vec2 hole(vec3 q) { return vec2(9.0, 0.0); }
float sunlit(vec3 p) { return 0.0; }
`;
/** One's own lamp, as in an abandoned haven: what its light meets lies in it, what is turned away gets what the walls throw back (that has been worked out for lamps that stand everywhere, `lamps`). And the shadow of the aircraft, on either of the two lights. */
const LAST = /* glsl */`  { vec2 open2 = beside(vPos); vec3 to_ = transpose(mat3(uRoom)) * (uLantern.xyz - uRoom[3].xyz) - vPos; float q = dot(to_, to_); to_ /= max(sqrt(q), 1e-3);
    vec3 own_ = LAMP * uLampTint * uLantern.w * cage(-to_) / (0.62 + 0.80 * exp(-0.55 * q) + pow(q, 0.88)); float open_ = smoothstep(-0.04, 0.14, dot(n, to_));
    c += colour * shade * lamps * (LAMP * uLantern.w * 0.55 / (1.0 + 0.10 * q) - 1.0); c *= open2.x;
    c += own_ * open_ * (colour * max(dot(N, to_), 0.0) * mix(0.55, 1.0, shade) + smooth_ * pow(max(dot(R, to_), 0.0), 22.0) * 1.2) * open2.y; }
`;
export const WHALE_HALL: Look = {
  ...PLAIN, sun: NO_SUN, unlit: true, panes: "false", ends: "0.0", dust: 0, foot: "vec3(0.70, 0.60, 0.56)", stones: "none", paints: "none",
  // (All that comes in has gone through sand and skin: it has no direction any more, and only their colour.)
  comes: () => [belly.day, 0, 1],
  own: { head: CAGE_GLSL + UNDER_GLSL, last: LAST, moves: { head: BEAT_GLSL, how: "return p + beats(p);" } },
  uniforms: () => ({ ...lanternUniforms, ...underUniforms, ...beatUniforms }),
};
