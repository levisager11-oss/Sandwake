// What is special about the last sea for whoever draws it: a shaft whose stone is damp, and a cave so large that air gets a colour in it.
import { Vector4 } from "three";
import { LAKE, SHAFT, WAY } from "../../inside/sea/plan";
import { PLAIN, type Look } from "./room.glsl";

const f = (v: number): string => v.toFixed(3);

/** Damp stone: the lower down the wetter; a film of water that shines at a flat angle. */
const DAMP = /* glsl */`  { float wet = smoothstep(26.0, 6.0, vPos.y) * smoothstep(0.35, 0.75, g.a + 0.25 * sin(vPos.y * 0.9 + vPos.x * 1.7)); smooth_ = max(smooth_, 0.20 * wet * step(float(skin), 11.5)); colour *= 1.0 - 0.30 * wet; }
`;
/** The blue line: tiles that somebody has cut, glazed and set by hand, one like the other and none quite the same. A wave has been drawn through all of them. Many a one is cracked or has lost a corner, and here and there only the mortar is left in which one lay. (`lay`: how far along the band, and 0 to 0.2 across it, m.) */
const GLAZE = /* glsl */`  if (skin == 1 && vHow.z > 0.91 && vHow.z < 0.93) {
    const float P = 0.19; float id = floor(lay.x / P), w = fwidth(lay.x) + fwidth(lay.y) + 1e-4; vec4 dice = fract(sin(vec4(id * 12.99, id * 39.35 + 4.0, id * 73.16 + 9.0, id * 94.67 + 2.0)) * 43758.5453); vec2 at = vec2(lay.x - (id + 0.5) * P, lay.y - 0.1), e = vec2(0.5 * P, 0.1) - abs(at) - 0.0022; float edge = min(e.x, e.y);
    vec4 a = textureGrad(uSkins, vec3(lay * 1.1 + dice.x * 5.0, 1.0), lx * 1.1, ly * 1.1), b = textureGrad(uSkins, vec3(lay * 3.7 + dice.y * 3.0, 1.0), lx * 3.7, ly * 3.7);
    // A corner that is off, and a crack across: where, that says the dice.
    vec2 c = at * vec2(dice.x < 0.5 ? 1.0 : -1.0, dice.y < 0.5 ? 1.0 : -1.0); float chip = (dice.z < 0.42 ? 0.018 + 0.060 * dice.w : 0.006) + 0.020 * (a.a - 0.5) - (0.5 * P + 0.1 - c.x - c.y) * 0.71, turn = dice.w * 3.1416, crack = dice.y > 0.30 && dice.y < 0.62 ? dot(at - (dice.xz - 0.5) * 0.07, vec2(cos(turn), sin(turn))) + 0.010 * sin(dot(at, vec2(-sin(turn), cos(turn))) * 60.0 + dice.x * 9.0) + 0.012 * (a.a - 0.5) : 1.0;
    float gone_ = dice.x > 0.915 || dice.x < 0.03 && dice.w > 0.3 ? 1.0 : 0.0, off = max(gone_, max(smoothstep(-w, w, chip), smoothstep(w, -w, edge + 0.004 * (b.a - 0.5))));
    // The glaze: it has run down a little and is thin along the edges, where the pale clay shows through; and it is full of the finest cracks.
    vec2 k = lay * 95.0 + 5.0 * (a.rg - 0.5) + 2.2 * sin(lay.yx * 61.0 + dice.xy * 6.0); float net = min(abs(sin(k.x + 0.6 * sin(k.y * 0.7))), abs(sin(k.y * 1.13 + 0.7 * sin(k.x * 0.6)))), fine = smoothstep(0.0040, 0.0012, w), thin = smoothstep(0.014, 0.0, edge) * 0.55 + 0.35 * smoothstep(0.45, 0.75, a.a + 0.25 * (dice.z - 0.5));
    vec3 blue = mix(vec3(0.020, 0.072, 0.250), vec3(0.050, 0.185, 0.430), clamp(0.40 + 0.75 * (dice.z - 0.5) + 1.5 * (a.a - 0.5) - 1.2 * at.y, 0.0, 1.0)) * (0.80 + 0.45 * dice.y); blue = mix(blue, vec3(0.115, 0.270, 0.400), clamp(thin, 0.0, 0.8)); blue *= 1.0 - 0.30 * fine * smoothstep(0.16, 0.02, net);
    float wave = at.y + 0.006 - 0.026 * sin(lay.x * 16.5347) , drawn = max(smoothstep(0.0052 + w, 0.0052 - w, abs(wave)), 0.7 * smoothstep(0.0026 + w, 0.0026 - w, abs(wave + 0.018))) * smoothstep(0.24, 0.48, a.a + 0.35 * (b.a - 0.5) + 0.12); blue = mix(blue, vec3(0.52, 0.60, 0.64), 0.72 * drawn);
    float split = smoothstep(0.0014 + w, 0.0004, abs(crack)); blue *= 1.0 - 0.75 * split;
    vec3 clay = mix(vec3(0.42, 0.285, 0.20), vec3(0.35, 0.30, 0.245), gone_) * (0.55 + 0.9 * b.a) * (gone_ > 0.5 ? 0.72 + 0.28 * smoothstep(-0.2, 0.5, sin(at.y * 420.0 + 4.0 * a.a)) : 1.0) * mix(1.0, smoothstep(-0.002, 0.016, edge), 0.65 * gone_ + 0.3);
    colour = mix(blue, clay, off); smooth_ = mix(0.42 - 0.25 * split, 0.03, off); shade = 1.0 - 0.45 * off * smoothstep(0.03, 0.0, 0.1 - at.y) - 0.35 * split;
    slope = mix((a.rg - 0.5) * 0.22 + (vec2(dice.z, dice.w) - 0.5) * 0.10 + step(0.0, crack) * step(crack, 0.5) * (dice.yx - 0.5) * 0.14, (b.rg - 0.5) * 1.6, off) + (1.0 - off) * vec2(sign(at.x) * smoothstep(0.007, 0.0, e.x), sign(at.y) * smoothstep(0.007, 0.0, e.y)) * 0.8; }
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
/** The one beam of daylight falls straight down (works/sea.ts). The sun itself, that stands aslant, would throw a small bright patch on some pillar far from it, and nobody would know what hangs there in the dark. */
const NO_SUN = "vec2 hole(vec3 q) { return vec2(9.0, 0.0); }\nfloat sunlit(vec3 p) { return 0.0; }\n";
export const SEA_CAVE: Look = { ...PLAIN, moving: [1, 2, 3, 12], sun: NO_SUN, stones: "sea", grown: true, paints: "sea", ends: "0.0", dust: 0.0110, panes: "false", uniforms: () => ({ uLantern: { value: new Vector4(0, -50, 0, 0) } }), own: { head: "uniform vec4 uLantern; // the lamp in the stem of one's boat: where, how bright\n", stuff: WIDE + GLAZE, last: AIR }, reach: (_x, y) => y < LAKE.water };
export const SEA_STAIR: Look = { ...PLAIN, stones: "sea", grown: true, ends: "0.0", dust: 0.0075, own: { stuff: DAMP + GLAZE, last: DOWN }, reach: (x, y, z) => y < 0.02 || Math.hypot(x, z) > SHAFT.r - 0.02 && !(y < WAY.tall && z < 0) };
