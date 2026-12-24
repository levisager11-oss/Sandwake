// What a phone's graphics card does with sums that have no answer. By the rules of the language it may
// do anything, and it does: `atan(0, 0)` is no number there, everything worked out from it is none either,
// and in the end the pixel is black. On a computer the same shader looks fine.

/** The direction of a point in the plane (radians), 0 for the middle, which has none. Use it in place of `atan(y, x)`. */
export const TURN_GLSL = /* glsl */`
#ifndef TURN_OF
#define TURN_OF
float turnOf(vec2 d) { if (d.x == 0.0 && d.y == 0.0) d.x = 1.0; return atan(d.y, d.x); }
#endif
`;
/** Whether a colour is no number any more, or without end. (Asked of its bits: `isnan` may be left out as "impossible".) */
export const BROKEN_GLSL = /* glsl */`
bool broken(vec3 c) { return any(equal(floatBitsToUint(c) & 0x7f800000u, uvec3(0x7f800000u))); }
`;
