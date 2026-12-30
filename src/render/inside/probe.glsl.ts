// The light at a place in a room, for whatever moves in it: twelve numbers, worked out beforehand on a grid (tools/bake) and mixed for the places between.

/** 0 to 2: daylight that comes there from all sides (red, green, blue); 3 to 5: where it mostly comes from (not longer than 1: the longer, the more it comes from there alone); 6 to 8: the light of lamps and fires; 9 to 11: where that comes from. */
export const PROBE = 12;
/** `shone(n, light, way)`: how much of it falls on a surface that looks to n. As in the light of the walls, 1 on white looks white. */
export const PROBE_GLSL = /* glsl */`
#ifndef PROBE_LIGHT
#define PROBE_LIGHT
vec3 shone(vec3 n, vec3 light, vec3 way) { return light * max(0.12, 1.0 + 1.7 * dot(n, way)); }
#endif
`;
