// What is special about the long white house for whoever draws it: panes of salt with the daylight behind them, water in its pools with all colours that brine has, and the whole house upside down in that water.
import { BASIN, FAN, PANE, POOL, POOLS, ROSE, SALT, SIDES, THROUGH } from "../../inside/salt/hall";
import { TURN_GLSL } from "../sure.glsl";
import { GARDEN } from "../../inside/salt/garden";
import { SHELLS } from "../../inside/salt/shells";
import { f, PLAIN, PLAIN_SUN, type Look } from "./room.glsl";

/** How high the water stands in each pool and in the basin, when nobody has touched the sluices. */
export const LEVELS = [...POOLS.map((p) => p.level), BASIN.level];
/** What the water of each takes out of the light on every metre: clear, turquoise, jade, rose, and deep green in the basin. */
const TAKES = [[0.80, 0.14, 0.10], [1.55, 0.27, 0.20], [0.95, 0.20, 0.36], [0.16, 0.74, 0.46], [0.70, 0.15, 0.11]], POOLED = [...POOLS, BASIN];
const v3 = (c: readonly number[]): string => `vec3(${c.map(f).join(", ")})`;
export const WATER = /* glsl */`
uniform float uWater[5], uRuns;
const vec3 TAKES[5] = vec3[5](${TAKES.map(v3).join(", ")});
/** Which pool a place lies in, or -1. */
int poolAt(vec2 p) { if (abs(p.x) > ${f(POOL + 0.06)}) return -1; ${POOLED.map((q, k) => `if (p.y > ${f(q.z0 - (k === 4 ? 0.7 : 0.06))} && p.y < ${f(q.z1 + 0.06)}) return ${k};`).join(" ")} return -1; }
float level(int k) { return k == 0 ? uWater[0] : k == 1 ? uWater[1] : k == 2 ? uWater[2] : k == 3 ? uWater[3] : uWater[4]; }
vec3 takes(int k) { return k == 0 ? TAKES[0] : k == 1 ? TAKES[1] : k == 2 ? TAKES[2] : k == 3 ? TAKES[3] : TAKES[4]; }
`;
/** The net of light that ripples throw on whatever lies under them. */
const NET = /* glsl */`
float net(vec2 p, float t) { vec2 q = p * 2.3; float a = 0.0, s = 1.0; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.3 + t * 0.7 + float(i)), cos(q.x * 1.1 - t * 0.6 + float(i) * 2.0)) * 0.55; a += s * pow(1.0 - abs(sin(q.x + 0.6 * sin(q.y))) * abs(cos(q.y + 0.5 * sin(q.x))), 5.0); q *= 1.6; s *= 0.6; } return a * 0.62; }
`;
/** Panes: thin slabs, set in courses, like windows of alabaster: in each run clouds and veins of its own, from milk to honey and rust. The lower the sun stands behind them, the deeper is what they let through; at night they are dark. */
const PANES = /* glsl */`if (vGlow.w > 1.5 && vGlow.w < 2.5) {
    vec2 s = vLay / vec2(0.62, 0.44); s.x += 0.37 * mod(floor(s.y), 3.0) + 0.05 * sin(floor(s.y) * 7.0); vec2 at = fract(s), id = floor(s), wd = (abs(lx) + abs(ly)) / vec2(0.62, 0.44) + 1e-4; vec3 of_ = diced(id + 0.5);
    vec2 edge = min(at, 1.0 - at) * vec2(0.62, 0.44); float gap = 1.0 - smoothstep(0.005, 0.012 + wd.y * 0.44, min(edge.x, edge.y)), rim = 1.0 - smoothstep(0.0, 0.09, min(edge.x, edge.y));
    float cloud = textureGrad(uStone, vec3(vLay * vec2(0.62, 1.24) + of_.xy * 9.0, 2.0), lx * vec2(0.62, 1.24), ly * vec2(0.62, 1.24)).a - 0.62, fine = textureGrad(uStone, vec3(vLay * vec2(1.9, 3.8) + of_.yz * 5.0, 2.0), lx * vec2(1.9, 3.8), ly * vec2(1.9, 3.8)).a - 0.62;
    // (Its layers lie as the slab was sawn: in some they run level, in others up and down; and they bend round every cloud.)
    float turn = (of_.z - 0.5) * 2.4, band = dot(vLay, vec2(sin(turn), cos(turn))) * 5.2 + 17.0 * cloud + 3.5 * fine + of_.x * 7.0, vein = pow(0.5 + 0.5 * sin(band * 2.1), 6.0), low_ = smoothstep(0.62, 0.10, uSunAt.y) * step(0.0, uSunAt.y), sun_ = mix(max(dot(-n, uSunAt), 0.0), max(dot(-n, uSunAt) + 0.42, 0.0) / 1.42, low_);
    float honey = clamp(0.30 + 0.9 * (of_.y - 0.5) + 3.2 * cloud + 0.30 * sin(band * 0.8), 0.0, 1.0), deep = mix(0.42, 1.0, low_ * smoothstep(0.0, 0.5, sun_)); float sets = low_ * smoothstep(0.0, 0.5, sun_); vec3 through = mix(mix(vec3(1.0, 0.985, 0.95), vec3(0.98, 0.75, 0.47), sets), mix(vec3(1.0, 0.83, 0.56), vec3(0.95, 0.52, 0.19), sets), honey * mix(0.55, 1.0, sets)); through = mix(through, vec3(0.66, 0.24, 0.08), vein * (0.25 + 0.75 * of_.z) * deep * 0.70);
    /* (Not as bright as it is: eyes that see the room as well do not take that in.) */ glows = vGlow.rgb * (uSkyTint * 0.93 + uSunTint_ * 0.42 * sun_) * through; glows *= 0.62 / (1.0 + 0.42 * dot(glows, vec3(0.3, 0.5, 0.2))); glows *= (0.74 + 0.34 * of_.x) * (1.0 + 2.0 * cloud + 0.9 * fine) * (1.0 + 0.30 * rim) * (1.0 - 0.72 * gap) * (1.0 - 0.34 * sets); c *= 0.62;
  }
`;
/** What the salt of a wall is. Every block has been sawn from another place of the lake: milky, grey from many summers, rose, amber, or as clear as old ice; whole courses come from the same bed, and go round the house. Some have been put in later and are still white and full of saw marks.
 * In places water has run down, and salt has set in long folds; at the foot of the walls it grows. Whoever has made the courses (tools/stone/salt.py: the seeds 911 and 923) says where the joints are: `edges` between the courses, `cuts` in each of them. */
const COURSED = (name: string, edges: readonly number[], cuts: readonly (readonly number[])[]): string => {
  const rows = cuts.length, wide = Math.ceil(Math.max(...cuts.map((c) => c.length)) / 4), pick = (g: (k: number) => string): string => cuts.map((_, k) => k < rows - 1 ? `r < ${f(k + 0.5)} ? ${g(k)} : ` : g(k)).join("");
  return `vec2 ${name}(vec2 q) { float u = fract(q.x), v = fract(q.y), r = ${edges.map((e) => `step(${f(e)}, v)`).join(" + ")}, i = 0.0, n = ${pick((k) => f(cuts[k].length))};
${Array.from({ length: wide }, (_, w) => `  i += dot(step(${pick((k) => `vec4(${[0, 1, 2, 3].map((j) => f(cuts[k][w * 4 + j] ?? 9)).join(", ")})`)}, vec4(u)), vec4(1.0));
`).join("")}  float x = floor(q.x); if (i < 0.5) { x -= 1.0; i = n; } return vec2(x * 16.0 + i, floor(q.y) * ${f(rows)} + r); }
`;
};
const SALTED_HEAD = /* glsl */`
vec3 diced(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
` + COURSED("blockAt", [0.1965, 0.3729, 0.5779, 0.7833], [[0.0826, 0.2167, 0.341, 0.5023, 0.6223, 0.7523, 0.8953], [0.1884, 0.3805, 0.5391, 0.7786, 0.9607], [0.0652, 0.2212, 0.4248, 0.5705, 0.7486, 0.8955], [0.1326, 0.3387, 0.4923, 0.6301, 0.8089, 0.9401], [0.0596, 0.2412, 0.3945, 0.5714, 0.6949, 0.8881]])
  + COURSED("smallAt", [0.1445, 0.2837, 0.4, 0.5039, 0.6433, 0.7854, 0.8822], [[0.0243, 0.1191, 0.2172, 0.3636, 0.4598, 0.5465, 0.6222, 0.6969, 0.8354, 0.9492], [0.0689, 0.1956, 0.327, 0.3947, 0.4994, 0.5746, 0.6822, 0.7858, 0.8816, 0.9899], [0.0451, 0.1716, 0.2843, 0.3642, 0.4474, 0.548, 0.6429, 0.7063, 0.823, 0.9271], [0.1137, 0.2555, 0.397, 0.4721, 0.595, 0.7266, 0.8715, 0.9752], [0.0198, 0.1504, 0.2343, 0.3385, 0.422, 0.5405, 0.6111, 0.6907, 0.7574, 0.8894], [0.036, 0.119, 0.2073, 0.3098, 0.3915, 0.4572, 0.5868, 0.6544, 0.7322, 0.869, 0.9685], [0.0018, 0.0838, 0.2265, 0.3352, 0.4168, 0.553, 0.6993, 0.7769, 0.9238], [0.104, 0.1769, 0.2679, 0.3869, 0.4665, 0.6018, 0.747, 0.8728, 0.9812]]);
const SALTED = /* glsl */`  vec3 passes = vec3(0.0);
  if (skin == 10 || skin == 11) {
    bool large = skin == 10; vec2 q = lay / (large ? vec2(4.8, 2.4) : vec2(3.2, 1.6)); q.x += 0.381 * floor(q.y); vec2 id = large ? blockAt(q) : smallAt(q); vec3 d = diced(id + 0.5), bed = diced(vec2(id.y + 5.0, large ? 1.5 : 7.5));
    float far_ = textureGrad(uStone, vec3(lay * vec2(0.046, 0.020) + 0.3, 2.0), lx * vec2(0.046, 0.020), ly * vec2(0.046, 0.020)).a - 0.62, cloud = textureGrad(uStone, vec3(lay * vec2(0.30, 0.60) + d.yz * 5.0, 2.0), lx * vec2(0.30, 0.60), ly * vec2(0.30, 0.60)).a - 0.62, much = clamp(0.75 + 5.0 * far_, 0.25, 1.35) * (large ? 1.0 : 0.62);
    // (All of it is white, more or less; what colour there is lies in clouds and along the years of a block. Two or three courses are of rose salt, all round the house.)
    float rosy = (large ? step(0.60, bed.x) : 0.45 * step(0.72, bed.x)) * (0.35 + 0.75 * d.x) + 0.55 * step(0.90, d.x), years = 1.0 - smoothstep(0.42, 0.66, g.a), rose = clamp((rosy * (0.62 + 3.6 * cloud) + 0.30 * rosy * years) * much, 0.0, 1.0), amber = clamp(((d.y - 0.62) * 1.5 + 3.0 * cloud + 0.35 * years) * much, 0.0, 1.0) * (1.0 - rose) * step(0.5, d.y), clear = smoothstep(0.86, 0.90, d.z) * (1.0 - 0.7 * rose), fresh = step(d.z, 0.055);
    vec3 is = mix(vec3(1.075, 1.08, 1.085), vec3(1.0, 0.985, 0.95), d.y); is *= mix(vec3(1.0), vec3(1.0, 0.86, 0.80), rose); is *= mix(vec3(1.0), vec3(1.0, 0.93, 0.80), amber * 0.8); is *= mix(1.0, 0.86, clear); colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.5, 0.2))) * vec3(0.99, 1.0, 1.02), 0.62) * is; smooth_ = mix(smooth_, 0.28, clear); slope *= 1.0 - 0.45 * clear;
    float thin = (0.50 + 0.95 * d.x * d.x + 0.45 * clear) * clamp(1.0 + 3.6 * cloud - 0.35 * years, 0.25, 1.9) * smoothstep(0.16, 0.66, g.b); passes = mix(mix(vec3(0.118, 0.066, 0.031), vec3(0.128, 0.076, 0.026), amber), vec3(0.120, 0.048, 0.028), rose) * thin * (large ? 1.0 : 0.85);
    // (White salt has grown in the joints: they are no dark lines, as between stones.)
    float joint = 1.0 - smoothstep(0.05, 0.30, g.b); shade = mix(shade, 1.0, 0.58); colour = mix(colour, vec3(0.84, 0.835, 0.82) * (0.80 + 0.4 * d.y), joint * 0.55);
    if (large) {
      float saw = sin((lay.x * (d.y - 0.5) * 0.7 + lay.y) * 260.0) * clamp(0.012 / max(length(vec2(ly.y, lx.y)), 1e-5) - 0.4, 0.0, 1.0); slope.y += saw * fresh * 0.35; colour = mix(colour, vec3(0.90, 0.90, 0.89) * (0.94 + 0.05 * saw), fresh * 0.6);
      // Where water has run down.
      float here = 0.5 + 0.5 * sin(lay.x * 0.61 + 2.0 * sin(lay.x * 0.23)); vec4 run = textureGrad(uStone, vec3(lay * vec2(0.50, 0.105) + 0.17, 2.0), lx * vec2(0.50, 0.105), ly * vec2(0.50, 0.105)), sheet = textureGrad(uStone, vec3(lay * vec2(0.115, 0.050) + 0.61, 2.0), lx * vec2(0.115, 0.050), ly * vec2(0.115, 0.050));
      float edge_ = sheet.b * 0.62 + here * 0.44 + 0.8 * far_ - 0.86 + (run.b - 0.5) * 0.55 + 0.035 * vPos.y, fold = smoothstep(0.0, 0.16, edge_) * 0.62;
      colour = mix(colour, vec3(0.915, 0.91, 0.895) * (0.70 + 0.40 * run.b), fold); slope = mix(slope, (run.rg - 0.5) * vec2(4.0, 1.2), fold * 0.8); shade = mix(shade, 1.0, fold * 0.8); passes *= 1.0 - 0.6 * fold;
      // At the foot it grows: small crystals, higher here than there.
      vec4 grown = textureGrad(uStone, vec3(lay * vec2(0.42, 0.83) + 0.5, 3.0), lx * vec2(0.42, 0.83), ly * vec2(0.42, 0.83)); float crust_ = smoothstep(-0.04, 0.10, (0.10 + 0.34 * here * here + 1.6 * far_ - vPos.y) * 0.5 + (grown.b - 0.5) * 0.28) * step(-0.2, vPos.y); colour = mix(colour, vec3(0.93, 0.925, 0.91) * (0.66 + 0.5 * grown.b), crust_ * 0.8); slope = mix(slope, (grown.rg - 0.5) * 3.6, crust_ * 0.85); shade = mix(shade, 0.7 + 0.4 * grown.b, crust_ * 0.7); passes *= 1.0 - 0.7 * crust_;
    }
  }
  // (Salt that has run down and set is the whitest there is, and thin.)
  if (skin == 13 && vHow.z > 0.23 && vHow.z < 0.24) { colour = mix(vec3(0.95, 0.945, 0.93) * (0.62 + 0.62 * g.a), colour, 0.25); passes = vec3(0.150, 0.088, 0.042) * (0.35 + 1.1 * g.a) * smoothstep(-0.1, 0.9, 1.0 - 0.8 * abs(n.z)); }
  if (skin == 12) shade = mix(shade, 1.0, 0.45);
#ifdef GLOWS
  if (vGlow.w > 1.5 && vGlow.w < 2.5) { colour = vTint * (0.70 + 0.4 * g.a); slope *= 0.2; shade = 1.0; smooth_ = 0.22; }
#endif
`;
/** When the sun stands low behind them, the blocks themselves begin to glow, each as its salt is: rose, amber, or pale; and a little even where it only glances along the wall, for then all the haze out there is full of it. `where`: what of the room is an outer wall. */
const LOW_SUN = (where: string): string => /* glsl */`  if (uSunAt.y > 0.0 && (${where})) { float low_ = smoothstep(0.55, 0.12, uSunAt.y), behind_ = max(dot(-n, uSunAt) + 0.42, 0.0) / 1.42; c += passes * (uSunTint_ * 0.60 * behind_ * low_ + uSkyTint * 0.30); }
`;
/** The crust of a salt lake breaks into plates as wide as a stride, and along every crack white salt grows up into a ridge. `plates`: how near a place is to a ridge (x), and which way that lies (yz). */
const PLATES = /* glsl */`
vec3 plates(vec2 p) {
  vec2 i = floor(p), f0 = fract(p), a = vec2(0.0), b = vec2(0.0); float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), k = i + g, r = g + 0.5 + 0.40 * sin(vec2(dot(k, vec2(127.1, 311.7)), dot(k, vec2(269.5, 183.3)))) - f0; float d = dot(r, r); if (d < d1) { d2 = d1; b = a; d1 = d; a = r; } else if (d < d2) { d2 = d; b = r; } }
  vec2 way = normalize(b - a + 1e-5); return vec3(dot(0.5 * (a + b), way), way);
}
`;
/** The floor: white and rough at the edges, smooth where people walk; there the ridges are worn down. */
const FLOOR = /* glsl */`  if (n.y > 0.9 && vPos.y > -0.02 && vPos.y < 0.004 && skin == 13) {
    vec4 far_ = textureGrad(uStone, vec3(vLay * 0.13 + 0.31, 3.0), lx * 0.13, ly * 0.13); float x = abs(vPos.x), way = smoothstep(1.35, 0.30, abs(x - 3.75) + (far_.a - 0.6) * 2.2), cross_ = vPos.z > 12.9 || vPos.z < -15.4 ? smoothstep(4.4, 2.8, x) : 0.0; way = max(way, cross_);
    vec3 e = plates(vPos.xz * 1.15 + (far_.rg - 0.5) * 0.35); float wide = 0.055 + 0.05 * far_.a + 0.6 * length(vec2(lx.x, ly.y)), ridge = (1.0 - smoothstep(0.0, wide, e.x + 0.030 * (g.b - 0.5))) * mix(1.0, 0.62, way), fade = clamp(1.4 - dist / 16.0, 0.0, 1.0);
    colour *= mix(1.0, 0.90, way) * (1.0 + 0.24 * ridge) * (1.0 - 0.16 * exp(-e.x * 6.0) * (1.0 - ridge)); slope = slope * mix(1.1, 0.5, way) - e.yz * vec2(1.0, -1.0) * ridge * smoothstep(0.0, 0.03, e.x) * 0.95 * fade; smooth_ = mix(0.05, 0.16, way) * (1.0 - 0.7 * ridge);
  }
`;
/** Crystals: every face is flat and flashes when it stands right to a lamp; a little light goes through them. Shells: ribs from the hinge outwards, and the rings of their years. */
const GROWN = /* glsl */`  if (skin == 13 && vHow.z > 0.55) { vec3 face = normalize(cross(px, py) + 1e-9); face *= sign(dot(face, v) + 1e-6); tilt += (face - n) * (vHow.z < 0.585 ? 0.40 : 0.92); slope *= 0.2; colour *= 0.92 + 0.22 * fract(sin(dot(floor(face * 7.0), vec3(12.9, 78.2, 37.7))) * 4375.5); }
  else if (skin == 13 && vHow.z > 0.33 && vHow.z < 0.35) { float rib_ = vLay.x * 15.0, wr = abs(lx.x) * 15.0 + abs(ly.x) * 15.0, fine_ = clamp(0.8 / max(wr, 1e-3) - 0.4, 0.0, 1.0), years = vLay.y * 9.0 + 0.4 * sin(vLay.y * 31.0); slope = vec2(cos(rib_ * 6.2832) * 0.75, 0.0) * fine_; colour *= (1.0 - 0.20 * fine_ * (0.5 + 0.5 * sin(rib_ * 6.2832))) * (1.0 - 0.16 * smoothstep(0.6, 1.0, abs(fract(years) - 0.5) * 2.0)) * mix(0.72, 1.08, smoothstep(0.0, 0.55, vLay.y)); }
`;
/** A lump of rose salt with a lamp in it: honey where that is near, deep rose where the salt is thick; clouds in it, layers, and here and there a crack that catches the light. (How near the lamp is stands in its tint: rest.ts.) */
const ROSE_SALT = /* glsl */`if (vGlow.w > 0.5 && vGlow.w < 1.5) { vec2 q = vLay * 1.9; float a = textureGrad(uStone, vec3(q * vec2(0.5, 1.0), 2.0), lx * vec2(0.95, 1.9), ly * vec2(0.95, 1.9)).a - 0.62, b = textureGrad(uStone, vec3(q * vec2(0.35, 1.1) + 0.3, 0.0), lx * vec2(0.665, 2.09), ly * vec2(0.665, 2.09)).a - 0.62, fine = textureGrad(uStone, vec3(q * vec2(1.7, 3.4), 3.0), lx * vec2(3.23, 6.46), ly * vec2(3.23, 6.46)).a - 0.60, core = vTint.r / 0.80, near = clamp(core * (0.62 + 0.52 * max(dot(N, v), 0.0)) * (1.0 + 1.9 * a + 0.9 * b + 0.5 * fine), 0.0, 1.0);
    glows = mix(mix(vec3(0.115, 0.022, 0.007), vec3(0.42, 0.125, 0.040), smoothstep(0.05, 0.45, near)), vec3(0.78, 0.37, 0.145), smoothstep(0.38, 0.95, near)) * dot(vGlow.rgb, vec3(0.2)) * dot(uLampTint, vec3(0.94)); c = c * 0.10 + (lamps + sky) * 0.05 * pow(1.0 - max(dot(N, v), 0.0), 3.0); }
`;
const FLASHES = /* glsl */`  if (skin == 13 && vHow.z > 0.55) { c += colour * light * 0.22; float f1 = pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 40.0), f2 = pow(max(dot(R, normalize(sd + 1e-4)), 0.0), 26.0); c += (lamps * f1 * 5.0 + sky * f2 * 3.0) * 1.1; }
`;
/** The crust of the lake over the hidden room: thin in the middle, thick towards its edge, cracked into plates; and over it water moves in the sun. */
const CRUST_LIGHT = /* glsl */`if (vGlow.w > 1.5 && vGlow.w < 2.5) { vec2 q = vPos.xz - vec2(0.0, ${f(SHELLS.z)}); vec4 a = textureGrad(uStone, vec3(vLay * vec2(0.21, 0.42), 2.0), lx * vec2(0.21, 0.42), ly * vec2(0.21, 0.42)), b = textureGrad(uStone, vec3(vLay * vec2(0.42, 0.84) + 0.4, 3.0), lx * vec2(0.42, 0.84), ly * vec2(0.42, 0.84)); float r = length(q) + 2.6 * (a.a - 0.6) + 1.1 * (b.a - 0.6), thin = smoothstep(1.85, 0.25, r); glows = vGlow.rgb * (uSkyTint + uSunTint_ * 0.30 * max(uSunAt.y, 0.0)) * (0.10 + 1.55 * thin * thin) * (0.72 + 0.75 * net(q * 0.8, uSeconds * 0.8)) * (0.55 + 0.8 * b.b); }
`;
/** In the evening most of the light is that of the sun behind the panes. By night the moon is only seen, and hardly lights anything: that is left to the lamps and to the water. */
const comes = (up: number, night: number): [number, number, number] => { const low = Math.max(0, Math.min(1, (0.45 - up) / 0.33)) * (1 - night); return [(1 - 0.74 * low) * (1 - 0.62 * night), (1 - 0.54 * low) * (1 - 0.72 * night), 0.5 * night]; };
/** Right beside a lump of salt with a lamp in it the wall is far brighter than anything a film can show: it would only be a patch with a hard edge. So what is bright there grows more and more slowly, and its light runs out softly; and far from all lamps it is darker than it is. */
const DUSKY = 0.36, dusky = (l: number): number => 1.05 * l * l / (l * l + DUSKY) + 0.40;
const SOFTLY = /* glsl */`  { float hot = dot(lamps, vec3(0.45, 0.45, 0.10)), l = lamps.g / max(uLampTint.g, 0.01); vec3 gold = vec3(min(lamps.r, lamps.g * 2.05), lamps.g, max(lamps.b, lamps.g * 0.40)); c += colour * shade * (gold * (1.05 * l * l / (l * l + ${f(DUSKY)}) + 0.40) / (1.0 + 2.8 * hot) - lamps); }
`;
/** By night the great room is dark between its lamps, and round the pools it stands in the light that comes up through the water: that runs over walls, ribs and vault as the water moves. */
const DEEP = 0.17, deepens = (l: number, night: number): number => 1 + (1.12 * l * l / (l * l + DEEP) + 0.05 - 1) * night;
const NIGHTLY = /* glsl */`  { float night_ = smoothstep(0.10, 0.30, uLampTint.g); if (night_ > 0.0) { float l = lamps.g / uLampTint.g, green = max(lamps.g - 0.71 * lamps.r, 0.0) * step(0.0, vPos.y); vec3 warm = lamps - green * vec3(0.25, 1.0, 0.85); warm *= 1.12 * l * l / (l * l + ${f(DEEP)}) + 0.05;
    float runs2 = green > 0.002 ? net(vPos.xz * 0.62 + vPos.y * vec2(0.35, 0.22) * step(abs(n.y), 0.9), uSeconds * 0.8) : 0.0; vec3 water = green * vec3(0.22, 1.0, 0.82) * (0.22 + 2.1 * runs2); c += colour * shade * night_ * (warm + water - lamps); } }
`;
/** The rooms beside it by night: the same, without the water. */
const DIM = 0.45, dims = (l: number, night: number): number => 1 + (1.22 * l * l / (l * l + DIM) + 0.06 - 1) * night;
const DIMLY = /* glsl */`  { float night_ = smoothstep(0.14, 0.32, uLampTint.g), l = lamps.g / max(uLampTint.g, 0.01); c += colour * shade * lamps * night_ * (1.22 * l * l / (l * l + ${f(DIM)}) - 0.94); }
`;
const ASIDE = LOW_SUN("n.z < 0.5 && vPos.z > 14.05");
/** All other rooms of the house. */
export const SALT_ROOM: Look = { ...PLAIN, stones: "salt", foot: "vec3(0.86, 0.84, 0.81)", comes, own: { head: SALTED_HEAD, stuff: SALTED + GROWN, glows: ROSE_SALT, last: ASIDE + FLASHES } };
export const SALT_REST: Look = { ...SALT_ROOM, deepens: dusky, own: { ...SALT_ROOM.own, glows: SOFTLY + ROSE_SALT } };
export const SALT_SHELLS: Look = { ...SALT_ROOM, own: { head: NET + SALTED_HEAD, stuff: SALTED + GROWN, glows: CRUST_LIGHT, last: FLASHES } };
/** The crust round a bough is no smooth thing: near by one sees that it is all small crystals, and some of them flash. */
const FROSTED = /* glsl */`  if (skin == 13 && vHow.z > 0.55 && vGlow.w > 2.5) {
    float near = smoothstep(5.0, 1.2, dist); vec2 q1 = vLay * 5.0, q2 = vLay * vec2(3.0, 6.0); vec4 s1 = textureGrad(uSkins, vec3(q1, 1.0), lx * 5.0, ly * 5.0), s2 = textureGrad(uStone, vec3(q2, 3.0), lx * vec2(3.0, 6.0), ly * vec2(3.0, 6.0)); slope += (s1.rg - 0.5) * 3.0 * near + (s2.rg - 0.5) * 2.2;
    colour *= 0.70 + 0.55 * s2.a + 0.5 * (s1.a - 0.5) * near;
    // (Most of the light comes from the pane, and salt hands it on: what looks away from it is only a little darker.)
    vec3 pane = normalize(vec3(0.0, 1.8, ${f(GARDEN.z1 + 0.37)}) - vPos), face_ = normalize(n + tilt); shade *= 1.30 + 0.75 * max(dot(face_, pane), 0.0) + 0.25 * face_.y; }
`;
/** What has grown on the boughs is as clear as the pane they hang before: whoever looks towards the light sees it shine through them. */
const BACKLIT = /* glsl */`  if (skin == 13 && vHow.z > 0.55 && vGlow.w > 2.5) { vec3 pane = vec3(0.0, 1.62, ${f(GARDEN.z1 + 0.37)}) - vPos; float far = length(pane), through = pow(max(dot(-v, pane / far), 0.0), 5.0); c += vTint * uSkyTint * through * 0.38 * (0.45 + 0.9 * edge + 0.5 * (1.0 - abs(dot(N, v)))) / (0.6 + 0.16 * far); }
`;
/** The brine in the troughs: dark and green, hardly ever still, and the bright pane stands in it upside down. */
const BRINE = /* glsl */`  if (vHow.z > 0.99) { vec2 w = vPos.xz; float t = uSeconds; vec3 W = normalize(vec3(0.012 * sin(w.x * 9.0 + t * 0.9) + 0.008 * sin(w.y * 17.0 - t * 1.3 + w.x * 5.0), 1.0, 0.012 * sin(w.y * 8.0 - t * 0.8) + 0.008 * sin(w.x * 15.0 + t * 1.1))), M = reflect(-v, W), all = sky + lamps; float f0 = 0.03 + 0.97 * pow(1.0 - max(dot(W, v), 0.0), 5.0); vec3 seen = all * vec3(0.50, 0.49, 0.46);
    if (M.z > 0.02) { vec3 q = vPos + M * ((${f(GARDEN.z1 + 0.37)} - vPos.z) / M.z); float in_ = smoothstep(1.38, 1.26, abs(q.x)) * smoothstep(0.60, 0.70, q.y) * smoothstep(2.70, 2.56, q.y + 0.42 * q.x * q.x); seen = mix(seen, uSkyTint * 0.62 + uSunTint_ * 0.05, in_); }
    c = all * vec3(0.030, 0.092, 0.076) * (0.8 + 0.5 * g.a) + seen * f0; }
`;
/** The garden has a pane like those of the hall. */
export const SALT_GARDEN: Look = { ...SALT_ROOM, deepens: dims, own: { head: SALTED_HEAD, stuff: SALTED + GROWN + FROSTED, glows: DIMLY + PANES, last: ASIDE + FLASHES + BACKLIT + BRINE } };
/** Everything that lies in the water. */
const UNDER = /* glsl */`  int pool = vPos.y < 0.06 ? poolAt(vPos.xz) : -1;
  if (pool >= 0) {
    float top = level(pool), was = pool == 4 ? ${f(BASIN.level)} : top, d = top - vPos.y;
    // (At its edge grows a crust, whiter than all else.)
    float line = exp(-pow((vPos.y - was) / 0.035, 2.0)) * step(abs(n.y), 0.6); c = mix(c, vec3(0.93, 0.92, 0.89) * light, line * 0.75);
    if (d > 0.0) {
      vec3 w = normalize(vec3(v.x, v.y * 1.333 + 0.45, v.z)); float path = d * (1.0 + 1.0 / max(w.y, 0.42)); vec3 open_ = sky + lamps + sun, takes_ = takes(pool);
      float runs_ = net(vPos.xz + 0.4 * vPos.y, uSeconds); c *= 1.0 + 1.1 * runs_ * exp(-0.5 * d) * clamp(dot(uSkyTint, vec3(0.3)) * 0.5 + 0.1, 0.0, 1.0); c *= mix(1.0, 0.42 + 1.15 * runs_, smoothstep(0.10, 0.28, uLampTint.g)); c *= exp(-takes_ * path); c += open_ * (1.0 - exp(-0.16 * path)) * exp(-takes_ * d * 0.8) * 0.55;
    } else if (vPos.y < was) { float wet = smoothstep(0.0, 0.45, was - vPos.y + 0.12 * (g.a - 0.6)); c *= mix(1.0, 0.66, wet); c += wet * ((sky + lamps) * 0.16 * pow(1.0 - max(dot(N, v), 0.0), 3.0) + lamps * pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 40.0) * 0.8); }
  }
`;
export const SALT_HALL: Look = {
  sun: PLAIN_SUN, within: `abs(p.x) < ${f(SALT.w + 0.1)}`, stones: "salt", foot: "vec3(0.86, 0.84, 0.81)", windows: true, dust: 0.0042, ends: `smoothstep(${f(SALT.w + 0.02)}, ${f(SALT.w - 0.1)}, abs(vW.x))`, panes: `skin == 11 && vPos.y > ${f(SALT.wall + 0.3)}`,
  reach: (x, y, _z, t) => t > 0.6 && Math.abs(x) > SALT.w || y > SALT.wall && t > 1 && (x / SALT.w) ** 2 + ((y - SALT.wall) / SALT.rise) ** 2 > 1.02,
  comes, deepens, own: { head: WATER + NET + PLATES + SALTED_HEAD, stuff: SALTED + FLOOR, glows: NIGHTLY + PANES, last: LOW_SUN(`abs(vPos.x) > ${f(SALT.w - 0.12)} || vPos.y > ${f(SALT.wall)} || abs(vPos.z) > ${f(SALT.z1 - 0.1)}`) + `#ifndef GLOWS\n${NIGHTLY}#endif\n` + UNDER }, uniforms: () => ({ uWater: { value: Float32Array.from(LEVELS) }, uRuns: { value: 0 } }),
};

/** So many lamps stand in the water upside down, and so many people. */
export const LIGHTS = 16, SHADES = 5;
export const MIRROR_VERTEX = /* glsl */`precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform float uWater[5];
in vec3 position; in float aPool; out vec3 vP; flat out float vPool;
void main() { int k = int(aPool + 0.5); vP = vec3(position.x, k == 0 ? uWater[0] : k == 1 ? uWater[1] : k == 2 ? uWater[2] : k == 3 ? uWater[3] : uWater[4], position.z); vPool = aPool; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vP, 1.0); }
`;
/** The surface of the water: what it throws back is not drawn a second time but looked for: a ray from there up to the walls, the panes, the vault with its ribs. It always goes to the right place, whatever pool it starts from. */
export const MIRROR_FRAGMENT = /* glsl */`precision highp float; precision highp sampler2DArray;
uniform vec3 uEyeAt, uSunAt, uSunTint_, uSkyTint, uLampTint; uniform float uSeconds, uFlames; uniform sampler2DArray uStone; uniform sampler2D uAround; uniform vec4 uLights[${LIGHTS}], uShades[${SHADES}], uFalls[5];
in vec3 vP; flat in float vPool; out vec4 oColour;
${WATER.replace("float uWater[5], uRuns", "float uRuns").replace(/float level[^\n]*\n/, "")}
${TURN_GLSL}const float W = ${f(SALT.w)}, WALL = ${f(SALT.wall)}, RISE = ${f(SALT.rise)}, Z0 = ${f(SALT.z0)}, Z1 = ${f(SALT.z1)}, BAY = ${f(SALT.bay)};
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), g.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), g.x), g.y); }
/** The light on the walls: along the house, and from one foot over the vault to the other. */
vec3 lit(vec3 q) { float up = q.y < WALL ? q.y / WALL * 0.30 : 0.30 + 0.20 * clamp(turnOf(vec2(abs(q.x) / W + 1e-4, (q.y - WALL) / RISE)) / 1.5708, 0.0, 1.0); return texture(uAround, vec2((q.z - Z0) / (Z1 - Z0), q.x < 0.0 ? up : 1.0 - up)).rgb; }
vec3 day(vec3 out_, float k) { vec3 l = ${v3(THROUGH)} * (uSkyTint * 0.93 + uSunTint_ * 0.42 * max(dot(out_, uSunAt), 0.0)); return l * 0.62 * k / (1.0 + 0.50 * dot(l, vec3(0.3, 0.5, 0.2))); }
vec3 house(vec3 p, vec3 d, float far) {
  float dx = abs(d.x) < 1e-4 ? 1e-4 : d.x, dz = abs(d.z) < 1e-4 ? 1e-4 : d.z, t = ((dx > 0.0 ? W : -W) - p.x) / dx; vec3 q = p + d * t; bool vault = q.y > WALL;
  if (vault) { vec2 o = vec2(p.x / W, (p.y - WALL) / RISE), e = vec2(d.x / W, d.y / RISE); float a = dot(e, e), b = dot(o, e), k = dot(o, o) - 1.0; t = (-b + sqrt(max(b * b - a * k, 0.0))) / a; q = p + d * t; }
  float tz = ((dz > 0.0 ? Z1 : Z0) - p.z) / dz; bool end_ = tz < t; if (end_) { t = tz; q = p + d * t; }
  float soft = 0.02 + 0.012 * t + far; vec3 light = lit(q); vec2 lay = end_ ? vec2(q.x, q.y) : vec2(q.z, q.y < WALL ? q.y : WALL + 8.05 * turnOf(vec2(abs(q.x), q.y - WALL)) / 1.5708); float tone = textureLod(uStone, vec3(lay / (vault && !end_ ? vec2(3.2, 1.6) : vec2(4.8, 2.4)), vault && !end_ ? 1.0 : 0.0), 2.5 + far * 20.0).a;
  vec3 c = vec3(0.84, 0.83, 0.79) * light * (0.5 + 0.9 * tone);
  if (end_) { vec2 m = q.xy - vec2(0.0, dz > 0.0 ? ${f(FAN.y)} : ${f(ROSE.y)}); float r = length(m), R = dz > 0.0 ? ${f(FAN.r)} : ${f(ROSE.r)}; c = mix(c, day(vec3(0.0, 0.0, sign(dz)), 0.85 + 0.3 * dice(floor(m / vec2(0.62, 0.44)))), smoothstep(R + soft, R - soft, r)); if (dz > 0.0) c *= 1.0 - 0.75 * smoothstep(${f(SALT.gate)} + soft, ${f(SALT.gate)} - soft, abs(q.x)) * step(q.y, ${f(SALT.tall)}); }
  else if (!vault) {
    float s = (q.z - Z0) / BAY, k = floor(s), x = abs(fract(s) - 0.5) * BAY, y = q.y; bool door = ${SIDES.map((s) => `(${s.side > 0 ? "dx > 0.0" : "dx < 0.0"} && k == ${f(Math.floor((s.z - SALT.z0) / SALT.bay))})`).join(" || ")};
    float h = door ? 1.31 : ${f(PANE.high - PANE.half * 0.95)}, w = door ? 0.85 : ${f(PANE.half)}, foot = door ? 0.0 : ${f(PANE.sill)}, bow = door ? 0.89 : ${f(PANE.half * 0.95)}, top = foot + h + bow * sqrt(max(0.0, 1.0 - x * x / (w * w))), in_ = smoothstep(w + soft, w - soft, x) * smoothstep(foot - soft, foot + soft, y) * smoothstep(top + soft, top - soft, y);
    c = mix(c, door ? light * 0.10 : day(vec3(sign(dx), 0.0, 0.0), 0.72 + 0.46 * dice(floor(vec2(q.z, y) / vec2(0.62, 0.44)) + k)), in_);
  }
  // The ribs stand a little before the walls, the backbone hangs under the vault.
  if (!end_) { vec3 e = p + d * t * 0.87; float r = abs(fract((e.z - Z0) / BAY + 0.5) - 0.5) * BAY; c = mix(c, vec3(0.74, 0.68, 0.565) * light * 0.95, smoothstep(0.20 + soft, 0.20 - soft, r) * step(0.4, e.y)); }
  { float k = (8.30 - p.y) / max(d.y, 1e-3); vec3 e = p + d * k; if (k < t) { float bone = 0.16 + 0.42 * pow(max(0.0, cos((fract(e.z / 0.68) - 0.5) * 3.9)), 1.6); c = mix(c, vec3(0.70, 0.64, 0.53) * lit(vec3(e.x, 8.2, clamp(e.z, Z0, Z1))) * 0.8, smoothstep(bone + soft, bone - soft, abs(e.x))); } }
  // Whoever stands beside the water.
  for (int i = 0; i < ${SHADES}; i++) { vec4 s = uShades[i]; if (s.w <= 0.0) continue; vec2 g = normalize(d.xz + 1e-5), o = s.xy - p.xz; float along = dot(o, g); if (along < 0.0) continue; float off = abs(o.x * g.y - o.y * g.x), y = p.y + d.y * along / max(length(d.xz), 1e-3) - s.z, wide = 0.27 * smoothstep(1.72, 1.45, y) * (0.75 + 0.35 * smoothstep(1.5, 0.2, y)); if (y > 0.0 && along / max(length(d.xz), 1e-3) < t) c = mix(c, vec3(0.16, 0.13, 0.11) * lit(vec3(s.x, 1.2, s.y)), smoothstep(wide + soft, wide - soft, off)); }
  for (int i = 0; i < ${LIGHTS}; i++) { vec4 l = uLights[i]; if (l.w <= 0.0) continue; vec3 o = l.xyz - p; float along = dot(o, d); if (along < 0.0) continue; float off = length(o - d * along); c += (vec3(1.0, 0.62, 0.26) * 7.0 * smoothstep(0.045 + 0.4 * soft, 0.0, off) / (1.0 + 60.0 * soft * soft) + vec3(1.0, 0.50, 0.19) * 0.30 * exp(-9.0 * off)) * uFlames * l.w; }
  return c;
}
void main() {
  vec3 to = uEyeAt - vP; float dist = length(to); vec3 v = to / dist; vec2 p = vP.xz; float t = uSeconds; int k = int(vPool + 0.5);
  // Hardly a breath of wind goes over it; where water falls into it rings run outwards, and it is white.
  float fine = clamp(1.0 - dist / 22.0, 0.0, 1.0), foam = 0.0; vec2 g = vec2(cos(p.x * 5.1 + 0.9 * t + sin(p.y * 2.3)) + 0.7 * cos(p.x * 11.0 - 1.3 * t + p.y * 7.0), cos(p.y * 4.3 - 0.8 * t + sin(p.x * 2.9 + 1.0)) + 0.7 * cos(p.y * 12.0 + 1.1 * t + p.x * 5.0)) * 0.0022;
  for (int i = 0; i < 5; i++) { vec4 q = uFalls[i]; if (abs(q.w - vPool) > 0.5) continue; vec2 o = p - q.xy; o.x = sign(o.x) * max(abs(o.x) - q.z, 0.0); float r = length(o) + 1e-3; g += o / r * cos(r * 17.0 - t * 9.0 + 2.0 * grain(p * 3.0)) * 0.085 * uRuns * exp(-1.1 * r); foam += uRuns * smoothstep(0.62, 0.0, r + 0.42 * grain(vec2(p.x * 9.0, p.y * 9.0) + vec2(0.0, -t * 2.2)) - 0.10) * (0.55 + 0.6 * grain(p * 23.0 + t * 3.0)); }
  if (k == 4 && uRuns > 0.0) g += vec2(0.0, 0.03 * cos(p.y * 9.0 + t * 5.0 + 3.0 * grain(p * 2.0 + t))) * uRuns;
  vec3 N = normalize(vec3(-g.x * (0.35 + 0.65 * fine), 1.0, -g.y * (0.35 + 0.65 * fine))); vec3 M = reflect(-v, N); M.y = max(M.y, 0.02); float edge = 1.0 - max(dot(N, v), 0.0), throws = 0.028 + 0.972 * edge * edge * edge * edge * edge; vec3 around = lit(vec3(p.x, 0.6, clamp(vP.z, Z0, Z1)));
  vec3 c = house(vec3(vP.x, vP.y, vP.z), normalize(M), 0.0); foam = clamp(foam, 0.0, 0.9); oColour = vec4(c * throws * (1.0 - foam) + vec3(0.95) * around * foam, throws + (1.0 - throws) * foam);
}
`;
