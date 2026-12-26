// The shapes of the canyon's walls from src/world/shelves.ts once more, for the graphics card: change both together. And where the villages hang, round which these walls are what they always were.
import { ALONG, BACK, FADES, FANS, FIELD, FOOT, GULLIES, INTO, LEANS, LOW, villageAhead, villageIn, VILLAGES, WIDTH } from "../world/shelves";

/** So many squares each way with one village at most are told at once: as many as the widest ring that has to know them can touch (its points lie so far apart, m). */
const SIDE = 5, COARSEST = 64;
/** For each square: where its village hangs, and which way its wall lies. And which square is the first. */
export const shelvesUniforms = { uVillageAt: { value: new Float32Array(SIDE * SIDE * 4) }, uVillageFrom: { value: new Int32Array(2) } };
let told = "";
/** Says which of them lie in a piece of the ground whose points are `point` metres apart, or so near to it that it asks for them. */
export function tellVillages(x0: number, z0: number, x1: number, z1: number, point: number): void {
  const { uVillageAt: { value: at }, uVillageFrom: { value: from } } = shelvesUniforms, of = (v: number): number => Math.floor(v / VILLAGES), by = 8 * point;
  const a = of(x0 - by), b = of(z0 - by), c = of(x1 + by), d = of(z1 + by), key = point > COARSEST ? "" : a + "," + b + "," + c + "," + d;
  if (key && key === told) return;
  told = key; at.fill(1e9); from[0] = key ? a : 1 << 20; from[1] = b;
  if (key) for (let i = a; i <= c && i < a + SIDE; i++) for (let j = b; j <= d && j < b + SIDE; j++) { const s = villageIn(i, j), k = ((j - b) * SIDE + i - a) * 4; if (s) { at[k] = s.x; at[k + 1] = s.z; at[k + 2] = Math.sin(s.wall); at[k + 3] = -Math.cos(s.wall); } }
}
const known = new Set<string>(); let work: ReturnType<typeof villageAhead> | null = null, doing = "", rest = "";
/** Finds those that will be asked for before long, in small steps: so many milliseconds at most. */
export function foreseeVillages(x: number, z: number, ms: number): void {
  const a = Math.floor(x / VILLAGES), b = Math.floor(z / VILLAGES), here = a + "," + b; if (rest === here) return;
  const until = performance.now() + ms;
  while (performance.now() < until) {
    if (!work) {
      let least = Infinity; doing = "";
      for (let i = a - 3; i <= a + 3; i++) for (let j = b - 3; j <= b + 3; j++) { const d = Math.max(Math.abs(i - a), Math.abs(j - b)); if (d < least && !known.has(i + "," + j)) { least = d; doing = i + "," + j; work = villageAhead(i, j); } }
      if (!work) { rest = here; if (known.size > 300) known.clear(); return; }
    }
    if (work.next().done) { known.add(doing); work = null; }
  }
}
const f = (v: number): string => v.toFixed(6);
/** Needs `sloped`. First `shape` for a place, then `ledges` and `fan`. */
export const SHELVES_GLSL = /* glsl */`
uniform vec4 uVillageAt[${SIDE * SIDE}]; uniform ivec2 uVillageFrom;
// 0 by a village, 1 away from all of them.
float freeOf(vec2 w) {
  ivec2 c = ivec2(floor(w / ${VILLAGES.toFixed(1)})) - uVillageFrom;
  if (c.x < 0 || c.y < 0 || c.x >= ${SIDE} || c.y >= ${SIDE}) return 1.0;
  vec4 at = uVillageAt[c.y * ${SIDE} + c.x]; vec2 d = w - at.xy; if (max(abs(d.x), abs(d.y)) > 900.0) return 1.0;
  float into = dot(d, at.zw);
  return smoothstep(${f(FADES[0])}, ${f(FADES[1])}, length(max(vec2(abs(d.y * at.z - d.x * at.w) - ${f(ALONG)}, max(into - ${f(INTO[1])}, ${f(INTO[0])} - into)), 0.0)));
}
// How the wall is shaped at the place that was asked for last: where its foot, both edges of its shelf and its rim lie, as shares of its thickness; how high the shelf begins and ends, as shares of its height.
// And the nearest gully: how far to the side (m), how much of one, how far the foot stands back in it, and which way the tongues of its fan lie.
vec4 gShape = vec4(0.0); vec2 gShelf = vec2(0.0); vec4 gGully = vec4(0.0);
// side: on which side of a wide and of a narrow gorge. thick: how thick such a wall is on the whole (m). much: how much of all this there is.
void shape(vec2 w, vec2 side, float thick, float much) {
  vec2 o = side.x * vec2(${FIELD.wide.map(f).join(", ")}) + side.y * vec2(${FIELD.narrow.map(f).join(", ")});
  vec3 v = sloped(w / ${FIELD.size.toFixed(1)} + o, ${FIELD.seed}u), g = sloped(w / ${GULLIES.size.toFixed(1)} + o, ${GULLIES.seed}u), e = smoothstep(0.0, 1.0, 0.5 + vec3(0.85, 0.36, 0.36) * v);
  gGully = vec4(g.x * ${GULLIES.size.toFixed(1)} / (length(g.yz) + 0.25), smoothstep(0.0, 1.0, 0.5 + 0.40 * g.y + 0.30 * g.z) * much, 0.0, 2.3 * g.y); float u = gGully.x / (${f(GULLIES.wide)} * thick); u = max(0.0, 1.0 - u * u);
  float low = mix(${f(LOW.was)}, mix(${f(LOW.least)}, ${f(LOW.most)}, e.x), much);
  float wide = min((${f(BACK - LEANS[2])} + ${f(LEANS[2] - LEANS[0])} * low) * ${f(1 / (1 - LEANS[2] * LEANS[1]))}, mix(${f(WIDTH.was)}, mix(${f(WIDTH.least)} / thick, ${f(WIDTH.most)}, e.y), much)), high = low + ${f(LEANS[1])} * wide, up = ${f(LEANS[2])} * (1.0 - high);
  float back = max(0.0, 1.0 - ${f(LEANS[0])} * low - wide - up) * mix(${f(FOOT[0])}, ${f(FOOT[1])}, e.z); gGully.z = back + ${f(GULLIES.deep)} * gGully.y;
  gShape.x = back + ${f(GULLIES.deep)} * gGully.y * u * u; gShape.y = gShape.x + ${f(LEANS[0])} * low; gShape.z = gShape.y + wide; gShape.w = gShape.z + up; gShelf = vec2(low, high);
}
float ledges(float u) {
  return u <= gShape.x ? 0.0 : u >= gShape.w ? 1.0 : u < gShape.y ? (u - gShape.x) / (gShape.y - gShape.x) * gShelf.x : u < gShape.z ? gShelf.x + (u - gShape.y) / (gShape.z - gShape.y) * (gShelf.y - gShelf.x) : gShelf.y + (u - gShape.z) / (gShape.w - gShape.z) * (1.0 - gShelf.y);
}
// How high the fan of rubble in it lies over the foot (m): see \`fanAt\` in shelves.ts.
float fan(float t, float wide, float thick, float cliff) {
  float back = (gGully.z + ${f(FANS.deep)}) * thick, side = gGully.x * ${f(1 / FANS.wide)}, out_ = max(0.0, back - max(t, 0.0) * thick - min(t, 0.0) * wide), reach = min(gGully.y * (${f(FANS.reach)} * wide + back), ${f(FANS.high / (FANS.slope + FANS.more))} * cliff), far = length(vec3(side, out_, 0.14 * reach));
  if (far >= reach || reach <= 0.0) return 0.0;
  vec2 one = vec2(out_, side) / far, two = vec2(one.x * one.x - one.y * one.y, 2.0 * one.x * one.y), four = vec2(two.x * two.x - two.y * two.y, 2.0 * two.x * two.y), way = vec2(cos(gGully.w), sin(gGully.w));
  float u = max(0.0, 1.0 - far / reach * (1.0 + ${f(FANS.tongues[0])} * (1.0 - dot(four, way)) + ${f(FANS.tongues[1])} * (1.0 - (four.x * four.x - four.y * four.y) * way.y + 2.0 * four.x * four.y * way.x)));
  return reach * u * (${f(FANS.slope)} + ${f(FANS.more)} * u);
}
`;
