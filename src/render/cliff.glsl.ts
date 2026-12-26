// Bare rock as wind and water have cut it, for the walls of the canyon and the cliffs of the coast: the same painted skins as on the
// rock islands (rocks/skins.ts), over layers of many colours that run on through a whole land.
import type { IUniform } from "three";
import { FACE, FACE_M, GRAIN, TILE, WALL, WALL_M } from "./rocks/skins";
import { RANGES } from "./rocks/walls";

/** The skins, once somebody has painted them. */
export const stoneUniforms: Record<string, IUniform> = { uSkins: { value: null } };

const range = (r: { low: number; high: number; steep: number }): string => `vec3(${r.low.toFixed(2)}, ${(r.high - r.low).toFixed(2)}, ${r.steep.toFixed(3)})`;
/** The rock alone. Needs GROUND_GLSL and `wideNet`: whoever is not part of the ground's net takes FREE_CLIFF_GLSL. (So nothing in here may ask for anything that only the ground's own shaders are given.) */
export const CLIFF_GLSL = /* glsl */`
uniform sampler2DArray uSkins;
// Every hundred metres or so a joint runs down the wall, and behind it another piece of the skin goes on, a little higher or lower: so nobody sees it repeat.
vec3 course(float s, float y) {
  float c = (s + 5.0 * sin(y * 0.031 + s * 0.0007) + 1.7 * sin(y * 0.11)) / ${(0.82 * WALL_M).toFixed(1)}, id = floor(c), f = c - id;
  vec2 other = fract(sin(vec2(id * 12.9898, id * 39.425)) * 4375.85);
  return vec3(s / ${WALL_M.toFixed(1)} + other.x, y / ${WALL_M.toFixed(1)} + (other.y - 0.5) * 0.10, min(f, 1.0 - f) * ${(0.82 * WALL_M).toFixed(1)});
}
// (How far along it a place lies on a wall that bends right round, as in a bay, for whoever knows that: laid out along x or z its cracks would lie aslant for a long way, between two seams.)
float gAlong = -1e9;
// (And how far a wall leads aside with every metre down, for whoever knows which way it faces: laid out along x or z what runs straight down a leaning wall would slant, in every bend another way, like the beams of searchlights.)
vec2 gDown = vec2(0.0);
// The rock at a place that faces along G. Gives its colour, bends N, and says how deep in a crack or under a ledge it lies. foot: how wide a pixel is (m).
vec3 cliff(vec3 p, vec2 at, vec3 G, vec3 dPx, vec3 dPy, float foot, float dist, vec3 deep, vec3 mid_, vec3 pale, vec3 dark, inout vec3 N, out float shut) {
  // (From the side it faces most: its walls are never far from upright. Where that changes another piece of the skins begins, as behind a joint: along one line down the wall.)
  // (And far out from the side its triangle faces: the light goes by the lie of the land there, see \`steepened\`, and laid on that way the skins would be drawn out long.)
  vec3 side = wideNet() > 0.5 ? cross(dPx, dPy) : G; bool x = abs(side.x) > abs(side.z);
  bool bent = gAlong > -1e8; vec2 goes = bent ? normalize(vec2(-G.z, G.x) + 1e-5) : x ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  float down = bent ? 0.0 : dot(gDown, goes), s = bent ? gAlong : dot(at, goes) + down * (p.y - 110.0); vec3 across = vec3(goes.x, 0.0, goes.y), up = vec3(0.0, 1.0, 0.0);
  vec2 dx = vec2(dot(dPx.xz, goes) + down * dPx.y, dPx.y), dy = vec2(dot(dPy.xz, goes) + down * dPy.y, dPy.y);
  // Layers lie nearly level: they rise and fall over kilometres, and each is thicker here and thinner there. They know nothing of sides, and run on round every corner.
  const vec2 WAY = vec2(0.87, 0.71); float w = dot(at, WAY); vec2 wx = vec2(dot(dPx.xz, WAY), dPx.y), wy = vec2(dot(dPy.xz, WAY), dPy.y);
  float lies = p.y + 9.0 * sin(at.x * 0.00061 + 1.3) * cos(at.y * 0.00047) + 3.2 * sin((at.x + at.y) * 0.0043);
  vec3 c0 = course(s, p.y);
  vec4 big = textureGrad(uSkins, vec3(c0.xy, ${WALL}.0), dx / ${WALL_M.toFixed(1)}, dy / ${WALL_M.toFixed(1)});
  vec4 broad = textureGrad(uVeil, vec2(w * 0.00098, lies / 118.0), wx * vec2(0.00098, 1.0 / 118.0), wy * vec2(0.00098, 1.0 / 118.0)), thin = textureGrad(uVeil, vec2(w * 0.0039 + 0.4, lies / 31.0), wx * vec2(0.0039, 1.0 / 31.0), wy * vec2(0.0039, 1.0 / 31.0));
  float k = broad.y * 0.60 + thin.z * 0.34 + (big.w - 0.535) * 0.16 + 0.03;
  vec3 c = mix(dark, deep, smoothstep(0.30, 0.42, k));
  c = mix(c, mid_, smoothstep(0.43, 0.54, k)); c = mix(c, pale, smoothstep(0.58, 0.70, k + 0.10 * (thin.y - 0.5)));
  const vec3 WALLS = ${range(RANGES.wall)}, FACES = ${range(RANGES.face)};
  vec3 push = (across * (big.x - 0.498) + up * (big.y - 0.498)) / WALLS.z;
  float tone = (big.w - 0.535) * 1.15, joint = (1.0 - smoothstep(0.0, 0.9 + foot, c0.z)) * min(1.0, 1.4 / (1.0 + foot));
  shut = clamp(-(WALLS.x + WALLS.y * big.z) / 5.0, 0.0, 1.0) * 0.6 + 0.5 * joint;
  float close = 1.0 - smoothstep(60.0, 190.0, dist);
  if (close > 0.0) { vec4 face = textureGrad(uSkins, vec3(vec2(s, p.y) / ${FACE_M.toFixed(1)}, ${FACE}.0), dx / ${FACE_M.toFixed(1)}, dy / ${FACE_M.toFixed(1)}); push += close * (across * (face.x - 0.498) + up * (face.y - 0.498)) / FACES.z; tone += close * (face.w - 0.52) * 0.8; }
  float hand = 1.0 - smoothstep(9.0, 34.0, dist);
  if (hand > 0.0) { vec4 grain = textureGrad(uSkins, vec3(vec2(s, p.y) / ${TILE[1].toFixed(1)}, ${GRAIN}.0), dx / ${TILE[1].toFixed(1)}, dy / ${TILE[1].toFixed(1)}); push += hand * (across * (grain.x - 0.5) + up * (grain.y - 0.5)) * 1.4; tone += hand * (grain.w - 0.5) * 0.7; }
  // (The skins push along the wall's own two ways, whichever side of the gorge it stands on.)
  N = normalize(G - push * 0.9);
  // Varnish: black and rust curtains that begin at a ledge and run down.
  vec4 run = textureGrad(uVeil, vec2(s / 41.0, lies / 760.0 + 0.2), dx / vec2(41.0, 760.0), dy / vec2(41.0, 760.0)), wide = textureGrad(uVeil, vec2(w / 290.0, lies / 1900.0), wx / vec2(290.0, 1900.0), wy / vec2(290.0, 1900.0));
  c *= 1.0 - 0.45 * smoothstep(0.50, 0.70, run.y * 0.6 + wide.z * 0.4);
  return c * clamp(1.0 + tone * 1.5, 0.3, 1.7) * (1.0 - 0.45 * joint);
}
`;
/** For rock that stands free, as the bridges in the canyon do. */
export const FREE_CLIFF_GLSL = "float wideNet() { return 0.0; }\n" + CLIFF_GLSL;
/** What the net of the ground says about its walls. Goes before CLIFF_GLSL. */
export const NET_GLSL = /* glsl */`
centroid in vec2 vLean;
// Whether the net is so wide there that single triangles of it say little: from cells of 32 m on, and before that as far as it has turned into such a one.
float wideNet() { return vRing > 3 ? 1.0 : vRing == 3 ? vMorph : 0.0; }
// Whether the edge of a wall is so close to a place that the slopes kept with the ground still have some of that wall in them (they do for two data points): to be set before \`steepened\` is asked.
float gBrink = 0.0;
// What is a wall is said by the net itself, whose edges lie where those of the walls are. The slopes that are kept with the ground know them only to some metres: beyond an edge they would still paint rock
// onto the level, in teeth. So where the two do not agree the place faces the way the net does.
float steepened(inout vec3 G, vec3 dPx, vec3 dPy, inout float steep) {
  vec3 F = cross(dPx, dPy); F /= max(length(F), 1e-6); F *= F.y < 0.0 ? -1.0 : 1.0;
  // (Far out a triangle is as large as a whole bay of the cliff, and one that happens to turn towards the sun would flash. So there the net only tells how steep it is, and which way the wall runs is told by the ground
  // round its points.)
  float far = wideNet() * smoothstep(0.15, 0.45, length(vLean));
  if (far > 0.0) { vec2 way = normalize(-vLean) * length(F.xz); F = normalize(mix(F, vec3(way.x, F.y, way.y), far)); }
  float w = smoothstep(0.80, 0.62, F.y), said = smoothstep(0.80, 0.62, G.y);
  // (And on the level beside an edge the wall's slope is still in what is kept, less and less of it: no wall any more, but a dark line all along behind the rim, and seen from high up a string of beads. Far out its triangles are wide, and only what is much too steep for them is doubted.)
  float leaks = gBrink > 0.0 ? gBrink * smoothstep(0.16 + 0.01 * uPoint[vRing], 0.40 + 0.01 * uPoint[vRing], length(G.xz / max(G.y, 0.2) - F.xz / max(F.y, 0.2))) * (1.0 - w) : 0.0;
  G = normalize(mix(G, F, max(max(clamp(abs(w - said) * 1.5, 0.0, 1.0), leaks), far * w)));
  steep = length(G.xz) / max(G.y, 0.05);
  return w;
}
// Very far out a triangle that reaches from the rim to the foot may lie so flat that it would count as open land: but what is lower than the rim and higher than the foot, and leans, is wall. much: how sure that is.
void sheer(float much, vec3 dPx, vec3 dPy, inout vec3 G, inout float steep, inout float wall) {
  if (much <= wall || length(vLean) < 0.05) return;
  vec3 F = cross(dPx, dPy); much *= smoothstep(0.22, 0.40, length(F.xz) / max(abs(F.y), 1e-6));
  if (much <= wall) return;
  G = normalize(mix(G, normalize(vec3(-vLean / length(vLean), 0.35).xzy), (much - wall) / max(1.0 - wall, 1e-3))); wall = much; steep = max(steep, 2.8 * much);
}
// The shelf of rubble halfway up every wall. Far out the net is too wide to have it, or has it in pieces: but how high it lies is known, all along the wall, and so it is there as far as one can see it.
// low: where it begins, tall: how much it rises (m), slope: how steeply. much: how much of it is to be painted, see \`wideNet\`.
void shelved(float much, float y, float low, float tall, float slope, vec3 dPx, vec3 dPy, inout vec3 G, inout float steep, inout float wall) {
  float soft = 1.0 / (1.0 + abs(dPx.y) + abs(dPy.y)), on = much * wall * clamp((y - low) * soft + 0.5, 0.0, 1.0) * clamp((low + tall - y) * soft + 0.5, 0.0, 1.0);
  if (on < 0.004) return;
  vec3 F = normalize(vec3(G.xz / max(length(G.xz), 1e-3) * slope, 1.0).xzy);
  G = normalize(mix(G, F, on)); steep = mix(steep, slope, on); wall = mix(wall, smoothstep(0.80, 0.62, F.y), on);
}
`;
