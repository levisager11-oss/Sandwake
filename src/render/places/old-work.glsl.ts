// What the observatory on the volcano is built of, for the places' own shader: walls of lava blocks with what is left of their plaster,
// plates of copper gone brown and green, charts of the sky that somebody painted on the walls. And the light of the lava below.
import { Vector4, type IUniform } from "three";
import { GRAIN, RUST, STONE } from "../rocks/skins";
import { TURN_GLSL } from "../sure.glsl";
import { BLOCKWORK, COPPER } from "./mould";

export const workUniforms: Record<string, IUniform> = {
  // The middle of the lake of lava in the scene, and how bright it burns (0: there is none near).
  uLava: { value: new Vector4(0, 0, 0, 0) },
  // The colour of what lies on everything that faces up, and how much of their light the ground throws back, compared with sand.
  uDust: { value: new Vector4(0.60, 0.50, 0.385, 1) },
  // How high a row of blocks is (m), and how unevenly they lie.
  uRow: { value: [0.40, 0] },
};

/** What lies indoors has no height over the ground to tell: in its place stands how much of the fire's light gets there, 10 + 10 times the root of it.
 * Needs uSkins, `turned`, and the two skins every material has read already (`coarse`, `fine`). */
export const WORK_GLSL = /* glsl */`${TURN_GLSL}
uniform vec4 uLava, uDust; uniform vec3 uStoneA, uStoneB; uniform vec2 uRow;
float pip(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
struct Work { vec3 colour; vec3 n; float shine, gloss, metal, dusty, open; };
/** on: metres along and up; on a chart from its middle, 1 at its rim. */
Work worked(int sheet, vec2 on, vec3 G, vec4 coarse, vec4 fine, float worn, float age, float dist, bool indoors) {
  float mottle = coarse.a - 0.44, grit = fine.a - 0.5, px = max(length(dFdx(on)), length(dFdy(on)));
  Work o = Work(vec3(0.0), G, 0.0, 0.3, 0.0, 0.8, 1.0);
  vec4 broad = texture(uSkins, vec3(on / 5.7 + 0.21, ${RUST}.0));
  if (sheet == ${BLOCKWORK}) {
    // Rows of blocks, none as long as the next one; ash and lime have washed out between them.
    on += (broad.xy - 0.5) * uRow.y;
    float j = floor(on.y / uRow.x), wide = (1.55 + 1.05 * pip(vec2(j, 3.0))) * uRow.x, along = on.x / wide + pip(vec2(j, 7.0)), i = floor(along), dice = pip(vec2(i, j));
    vec2 f = vec2(fract(along), fract(on.y / uRow.x)), to = (0.5 - abs(f - 0.5)) * vec2(wide, uRow.x); float seam = min(to.x, to.y) + mottle * 0.035 + grit * 0.012, near = 1.0 - smoothstep(0.02, 0.16, px);
    vec3 stone = mix(uStoneA, uStoneB, clamp(0.40 + (dice - 0.5) * 0.5 + mottle * 0.8 + grit * 0.45, 0.0, 1.0));
    if (dice > 0.86) stone = mix(stone, uStoneB * vec3(0.93, 0.69, 0.61), 0.40);
    float joint = smoothstep(0.030, 0.008, seam) * near; stone = mix(stone, (vec3(0.128, 0.120, 0.108) + 0.5 * uStoneA) * (0.7 + 0.8 * fine.a), joint * 0.55);
    // (A stone in one piece has none of that: an age of 1 tells.)
    if (age > 0.99) { joint = 0.0; dice = 0.45; seam = 1.0; near = 0.0; stone = mix(0.95 * uStoneA, 0.92 * uStoneB, clamp(0.38 + mottle * 1.0 + grit * 0.5 + (broad.a - 0.44) * 0.8, 0.0, 1.0)); }
    vec2 lean = sign(f - 0.5) * smoothstep(0.075, 0.015, to) * 0.65 + (vec2(dice, pip(vec2(j, i))) - 0.5) * 0.22;
    // Plaster, once white: in maps, with an edge as thick as a finger, brown from lamps and wet.
    float holds = worn * 1.55 - 0.62 + (broad.a - 0.44) * 2.4 + mottle * 0.20 + grit * 0.05, plaster = worn > 0.0 ? smoothstep(-0.012, 0.025, holds) : 0.0, rim = plaster * smoothstep(0.085, 0.0, holds);
    vec3 lime = mix(vec3(0.640, 0.590, 0.505), vec3(0.355, 0.292, 0.222), clamp(age * 0.35 + mottle * 0.35 + (texture(uSkins, vec3(on.x * 0.31, on.y * 0.055, ${STONE}.0)).a - 0.45) * 1.1, 0.0, 1.0)) * (0.90 + 0.20 * fine.a);
    o.n = turned(G, lean * near * (1.0 - plaster), on); o.colour = mix(stone, lime * mix(1.0, 0.72, rim), plaster); o.open = 1.0 - 0.35 * joint * (1.0 - plaster); o.dusty = indoors ? 0.45 : 0.9;
  } else if (sheet == ${COPPER}) {
    // Brown where it is young, then nearly black, then green, in runs down from every seam; bright only where something still rubs on it.
    float run = texture(uSkins, vec3(on.x * 0.55 + age * 3.0, on.y * 0.07 + age, ${STONE}.0)).a, green = smoothstep(0.34, 0.72, run * 0.62 + broad.a * 0.34 + mottle * 0.25 + age * 0.26 - worn * 0.40 + 0.02);
    vec3 brown = mix(vec3(0.060, 0.041, 0.034), vec3(0.205, 0.108, 0.066), clamp(0.12 + worn * 0.75 + mottle * 0.35 + (broad.a - 0.44) * 0.6, 0.0, 1.0));
    o.colour = mix(brown, mix(vec3(0.100, 0.165, 0.140), vec3(0.205, 0.315, 0.262), clamp(0.4 + mottle * 0.7 + grit * 0.6, 0.0, 1.0)), green * (indoors ? 0.55 : 0.9)) * (0.85 + 0.3 * fine.a);
    // (Beaten by hand.)
    o.n = turned(G, (broad.xy - 0.5) * 0.55 + (texture(uSkins, vec3(on * 0.62, ${GRAIN}.0)).xy - 0.5) * 0.30, on);
    o.metal = 1.0 - 0.7 * green; o.shine = mix(0.34, 0.05, green); o.gloss = mix(0.60, 0.3, green); o.dusty = indoors ? 0.2 : 0.35;
  } else {
    // Dark blue, the lines laid in with gold: the rim with its degrees, the hours, the paths of the two moons, and stars.
    float r = length(on), a = turnOf(on.yx), e = max(px * 0.75, 0.0011), gold = 0.0;
    #define LINE(d, w) smoothstep((w) + e, (w) - e, abs(d)) * min(1.0, ((w) + 0.0004) / e)
    gold = max(gold, max(LINE(r - 0.985, 0.0055), max(LINE(r - 0.925, 0.0022), LINE(r - 0.885, 0.0032))));
    float tick = abs(fract(a * 11.459156 + 0.5) - 0.5) / 11.459156 * r; if (r > 0.925 && r < 0.985) gold = max(gold, LINE(tick, 0.0018)); // (72 of them)
    if (r < 0.885) {
      float hour = abs(fract(a * 1.909859 + 0.5) - 0.5) / 1.909859 * r; gold = max(gold, LINE(hour, 0.0012) * 0.55 * step(0.12, r));
      gold = max(gold, max(LINE(length(on - vec2(0.13, 0.10)) - 0.66, 0.0050), LINE(length(on + vec2(0.17, 0.05)) - 0.47, 0.0036)));
      gold = max(gold, max(LINE(r - 0.30, 0.0014), LINE(r - 0.60, 0.0014)) * 0.7);
      gold = max(gold, max(smoothstep(0.034, 0.034 - 2.0 * e, length(on - vec2(0.13, 0.10) - 0.66 * vec2(-0.809, 0.588))), smoothstep(0.018, 0.018 - 2.0 * e, length(on + vec2(0.17, 0.05) - 0.47 * vec2(0.629, -0.777)))));
      // In every square one star, and here and there a line to the next one.
      vec2 q = on * 8.0 + worn * 37.0, c = floor(q); 
      for (int k = -1; k < 1; k++) {
        vec2 g = c + vec2(k, 0.0), s = g + 0.18 + 0.64 * vec2(pip(g), pip(g + 31.0)), t = g + vec2(1.0, 0.0); t += 0.18 + 0.64 * vec2(pip(t), pip(t + 31.0));
        float big = pip(g + 17.0); vec2 d = q - s, w = t - s; float u = clamp(dot(d, w) / dot(w, w), 0.0, 1.0);
        gold = max(gold, smoothstep(1.0, 0.4, length(d) / (0.035 + 0.085 * big * big * big + 6.0 * e)) * min(1.0, 0.2 + 0.05 / (0.02 + 8.0 * e)));
        if (pip(g + 53.0) > 0.52) gold = max(gold, LINE(length(d - w * u) / 8.0, 0.0011) * 0.6 * step(0.09, u) * step(u, 0.91));
        d = q - t; big = pip(g + vec2(18.0, 17.0)); gold = max(gold, smoothstep(1.0, 0.4, length(d) / (0.035 + 0.085 * big * big * big + 6.0 * e)) * min(1.0, 0.2 + 0.05 / (0.02 + 8.0 * e)));
      }
    }
    float off = smoothstep(0.02, -0.03, 0.30 - age * 0.36 + (broad.a - 0.44) * 0.9 + mottle * 0.6 + grit * 0.1) * 0.94, fades = smoothstep(-0.16, 0.20, mottle + grit * 0.6);
    vec3 blue = mix(vec3(0.020, 0.033, 0.058), vec3(0.052, 0.085, 0.118), clamp(0.4 + mottle * 1.6 + (broad.b - 0.7), 0.0, 1.0));
    if (r > 0.995) blue = mix(vec3(0.115, 0.060, 0.040), vec3(0.165, 0.092, 0.058), 0.5 + mottle);
    o.colour = mix(mix(blue, vec3(0.560, 0.405, 0.185) * (0.85 + 0.3 * fine.a), gold * (0.45 + 0.55 * fades)), vec3(0.430, 0.380, 0.312) * (0.8 + 0.4 * fine.a), off);
    o.metal = 1.0; o.shine = 0.10 * gold * (1.0 - off); o.gloss = 0.5; o.dusty = 0.12;
  }
  return o;
}
// The lake lies far below and lights everything from there. It never burns evenly: its skin tears here and closes there. on: how much of it a place sees.
vec3 ember(vec3 p, float on) { return vec3(1.0, 0.315, 0.062) * uLava.w * on * (0.80 + 0.13 * sin(uTime * 0.83 + p.y * 0.55 + 1.7 * sin(uTime * 0.21 + p.x * 0.31)) + 0.09 * sin(uTime * 2.3 + p.z * 0.4 + p.y * 1.1)); }
`;
