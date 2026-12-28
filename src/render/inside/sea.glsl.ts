// What is special about the last sea for whoever draws it: a shaft whose stone is damp, and a cave so large that air gets a colour in it.
import { Vector4 } from "three";
import { LAKE, SHAFT, WAY } from "../../inside/sea/plan";
import { PLAIN, type Look } from "./room.glsl";

const f = (v: number): string => v.toFixed(3);

/** Damp stone: the lower down the wetter; a film of water that shines at a flat angle. */
const DAMP = /* glsl */`  { float wet = smoothstep(26.0, 6.0, vPos.y) * smoothstep(0.35, 0.75, g.a + 0.25 * sin(vPos.y * 0.9 + vPos.x * 1.7)); smooth_ = max(smooth_, 0.20 * wet * step(float(skin), 11.5)); colour *= 1.0 - 0.30 * wet; }
`;
/** Daylight that sinks down the shaft: so little arrives below that no map holds it, and yet it is what one sees by between two lamps. */
const DOWN = /* glsl */`  { vec3 d = vec3(0.0, ${f(SHAFT.top + SHAFT.vault + 4.6)}, 0.0) - vPos; float q = dot(d, d), up = d.y / sqrt(q), open_ = smoothstep(4.9, 2.9, length(vPos.xz) + 0.35 * max(0.0, dot(N, vec3(0.0, -1.0, 0.0)))); c += colour * shade * (uSkyTint + 0.10 * uSunTint_) * 16.0 * up * (0.30 + 0.70 * max(dot(N, d) / sqrt(q), 0.0)) * (0.25 + 0.75 * open_) / (22.0 + q) * smoothstep(5.2, 4.4, vPos.z); }
`;
/** The cave: whatever is far off lies behind air that has a little of the glow of the ceiling in it. */
const AIR = /* glsl */`  { vec3 l = uLantern.xyz - vPos; float q = dot(l, l); c += colour * shade * vec3(1.0, 0.60, 0.29) * uLampTint * uLantern.w * (0.18 + 0.82 * max(dot(N, l) / sqrt(q), 0.0)) / (0.10 + q); }
  { float d = distance(vPos, uEyeAt), up = smoothstep(4.0, 30.0, vPos.y); c += colour * shade * vec3(0.0120, 0.0330, 0.0430) * (0.30 + 0.70 * up); c = mix(c, vec3(0.0016, 0.0046, 0.0064), 1.0 - exp(-d * 0.0050)); }
`;
/** One stuff on a wall as high as a tower would repeat itself: the same once more, very large, and a third time larger still, so that no two places are alike. */
const WIDE = /* glsl */`  { vec2 a = lay * vec2(0.0431, 0.0913) + 0.31, b = lay.yx * vec2(0.0117, 0.0207) + 0.67; vec2 ax = dFdx(a), ay = dFdy(a), bx = dFdx(b), by = dFdy(b); if (skin == 11) { vec4 p = textureGrad(uStone, vec3(a, 1.0), ax, ay), q = textureGrad(uStone, vec3(b, 1.0), bx, by); float far_ = smoothstep(4.0, 24.0, distance(vPos, uEyeAt)); colour = mix(colour, vTint * 0.92, 0.94 * far_) * clamp(1.0 + 3.4 * (p.a - 0.53) + 3.0 * (q.a - 0.53) + 0.7 * (p.b - 0.5), 0.30, 1.9); shade = mix(shade, 1.0, 0.85 * far_); slope = slope * (1.0 - 0.88 * far_) + (p.rg - 0.5) * 1.3 + (q.rg - 0.5) * 1.1; } }
`;
export const SEA_CAVE: Look = { ...PLAIN, stones: "sea", paints: "sea", ends: "0.0", dust: 0.0110, panes: "false", uniforms: () => ({ uLantern: { value: new Vector4(0, -50, 0, 0) } }), own: { head: "uniform vec4 uLantern; // the lamp in the stem of one's boat: where, how bright\n", stuff: WIDE, last: AIR }, reach: (_x, y) => y < LAKE.water };
export const SEA_STAIR: Look = { ...PLAIN, stones: "sea", ends: "0.0", dust: 0.0075, own: { stuff: DAMP, last: DOWN }, reach: (x, y, z) => y < 0.02 || Math.hypot(x, z) > SHAFT.r - 0.02 && !(y < WAY.tall && z < 0) };
