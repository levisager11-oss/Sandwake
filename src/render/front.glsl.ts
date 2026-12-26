// The front of the lava on the sand, as in src/world/front.ts: change both together.
import { BANK, ENDS, FRONT, LOBES, RAMP } from "../world/front";

/** `frontAt(w, depth)`: how far inside the front a place lies (x, m), how much sand has come over it (y, 0 to 1), and how much higher the ground lies for it (z, m). Needs `noise` and `sloped`. */
export const FRONT_GLSL = /* glsl */`
vec3 frontAt(vec2 w, float depth) {
  if (depth < 500.0 || depth >= ${ENDS.toFixed(1)}) return vec3(depth < 500.0 ? -1e3 : 1e3, 0.0, 0.0);
  float e = depth - ${FRONT.toFixed(1)}, thick = 0.0, g = 1.0;
  for (int i = 0; i < 3; i++) {
    vec3 o = i == 0 ? vec3(${LOBES[0][0].toFixed(1)}, ${LOBES[0][2].toFixed(1)}, ${LOBES[0][1]}.0) : i == 1 ? vec3(${LOBES[1][0].toFixed(1)}, ${LOBES[1][2].toFixed(1)}, ${LOBES[1][1]}.0) : vec3(${LOBES[2][0].toFixed(1)}, ${LOBES[2][2].toFixed(1)}, ${LOBES[2][1]}.0);
    vec3 n = sloped(w / o.x, uint(o.z)); float r = sqrt(n.x * n.x + 0.0036);
    if (i == 0) thick = 6.5 + 9.0 * r;
    e += o.y * (r - 0.06); g += o.y * o.y / (o.x * o.x) * dot(n.yz, n.yz);
  }
  float far = e / sqrt(g), sand = smoothstep(0.06, 0.34, noise(w / vec2(620.0, 540.0), 494u)), t = clamp(far / mix(${BANK.toFixed(1)}, ${RAMP.toFixed(1)}, sand), 0.0, 1.0);
  return vec3(far, sand, thick * (1.0 - pow(1.0 - t, 2.4)) * (1.0 - smoothstep(${(0.55 * ENDS).toFixed(1)}, ${ENDS.toFixed(1)}, depth)));
}
`;
