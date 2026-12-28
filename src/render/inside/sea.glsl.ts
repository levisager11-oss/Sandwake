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
  { float d = distance(vPos, uEyeAt), up = smoothstep(4.0, 30.0, vPos.y); c += colour * shade * vec3(0.0045, 0.0125, 0.0165) * (0.35 + 0.65 * up); c = mix(c, vec3(0.0011, 0.0030, 0.0042), 1.0 - exp(-d * 0.0052)); }
`;
export const SEA_CAVE: Look = { ...PLAIN, stones: "sea", paints: "sea", ends: "0.0", dust: 0.0030, panes: "false", uniforms: () => ({ uLantern: { value: new Vector4(0, -50, 0, 0) } }), own: { head: "uniform vec4 uLantern; // the lamp in the stem of one's boat: where, how bright\n", last: AIR }, reach: (_x, y) => y < LAKE.water };
export const SEA_STAIR: Look = { ...PLAIN, stones: "sea", ends: "0.0", dust: 0.0075, own: { stuff: DAMP, last: DOWN }, reach: (x, y, z) => y < 0.02 || Math.hypot(x, z) > SHAFT.r - 0.02 && !(y < WAY.tall && z < 0) };
