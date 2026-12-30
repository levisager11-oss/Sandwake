// What one sees when one looks down the open stair beside Varrak (world/stair.ts), and the six tiles in their places: one draw. The ground is
// a net that has no holes. So over the way in lies a sheet, a hand's breadth below the edge of its frame, and what lies behind it is worked
// out for each point of it: where the way of one's look meets a step, a wall or the vault, and how much light still gets there.
import { BufferAttribute, BufferGeometry, CanvasTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, type IUniform, type Texture } from "three";
import { TILE } from "../../inside/tiles";
import { out } from "../../world/couriers";
import { FRAME, isStair, onSlab, PLACES, railAt, SLAB, SPOT, STEP } from "../../world/stair";
import { picture } from "../inside/stuff";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST, STONE } from "../rocks/skins";
import type { Inside } from "./index";
import { PAST_GLSL, TABLE } from "./past.glsl";
import { COURSE, PALE } from "./stair";

/** So far below the edge of the frame the sheet lies (m, straight down); and from so near it is drawn. */
const LOW = 0.115, SEEN = 700;
const { hole, foot, high, back } = FRAME, MID = (hole[0] + hole[1]) / 2, HALF = (hole[1] - hole[0]) / 2, LONG = foot - back, TILT = SLAB.up / SLAB.over;
/** From here on the vault of the way down is round (m over the edges of the steps), and so many steps are looked at one by one. */
const SPRING = STEP.tall - HALF, STEPS = 15;
const f = (v: number): string => v.toFixed(4), vec = (v: readonly number[]): string => `vec3(${v.map(f).join(", ")})`;

const VERTEX = /* glsl */`
in vec3 aAt, aNormal; in vec3 aOn; uniform vec3 uEye;
out vec3 vPos, vNormal, vOn;
void main() {
  vPos = (modelMatrix * vec4(aAt, 1.0)).xyz; vNormal = aNormal; vOn = aOn;
  // (From afar a little nearer than it is, but only for what hides it: there it is too close to the dark that lies under it.)
  float d = distance(vPos, uEye); vec3 seen = mix(vPos, uEye, 0.0016 * max(d - 20.0, 0.0) / max(d, 1.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(seen, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + PAST_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform sampler2D uTiles;
uniform vec3 uAt; uniform vec2 uTurned; // where the middle of the ring lies in the scene, at the height of its sand; cosine and sine of its turn
uniform float uTime, uTrickles;
in vec3 vPos, vNormal, vOn; out vec4 oColour;
const float HALF = ${f(HALF)}, LONG = ${f(LONG)}, HIGH = ${f(high)}, FOOT = ${f(foot)}, FALL = ${f(STEP.rise / STEP.run)}, RISE = ${f(STEP.rise)}, RUN = ${f(STEP.run)}, SPRING = ${f(SPRING)}, TILT = ${f(TILT)};

vec3 own(vec3 d) { return vec3(uTurned.x * d.x + uTurned.y * d.z, d.y, uTurned.x * d.z - uTurned.y * d.x); }
vec3 world(vec3 d) { return vec3(uTurned.x * d.x - uTurned.y * d.z, d.y, uTurned.x * d.z + uTurned.y * d.x); }
float pip(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
/** Down here everything is told by how far it lies from the middle (x), its height (y) and how far one has gone in (z). */
/** As sunPast, but from twenty-five places of the table, not four: one stands right beside these edges, and what throws them is two or three metres away. */
float sunSoft(vec3 p) {
  float dune = smoothstep(-1.0, 1.0, (p.y - uPastHow.z) / uPastHow.w); vec4 q = vec4(p, 1.0);
  vec2 at = vec2(dot(q, uPastX), dot(q, uPastY)) * ${TABLE}.0, f = fract(at); ivec2 i = ivec2(floor(at));
  if (uPastHow.x <= 0.0 || min(at.x, at.y) < 4.0 || max(at.x, at.y) > ${TABLE - 4}.0) return dune;
  float d = max(dot(q, uPastZ) + 0.05 * uPastHow.y, 0.0001), dark = 0.0, all = 0.0;
  for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) { vec2 r = (vec2(float(x), float(y)) + 0.5 - f) / 2.7; float k = max(1.0 - dot(r, r), 0.0); k *= k; all += k; dark += k * step(d, nearerThere(i + ivec2(x, y))); }
  return dune * (1.0 - dark / all * uPastHow.x);
}
/** Whether what sets out from p along d gets out through the way in, and where that is. */
float leaves(vec3 p, vec3 d, out vec3 q) {
  float under = HIGH - ${f(LOW)} + p.z * TILT - p.y, climbs = d.y - d.z * TILT, s = climbs > 1e-4 ? max(under, 0.0) / climbs : 1e4;
  q = p + d * s; float soft = 0.006 + 0.010 * s;
  return climbs > 1e-4 ? smoothstep(-soft, soft, HALF - abs(q.x)) * smoothstep(-soft, soft, q.z) * smoothstep(-soft, soft, LONG - q.z) : 0.0;
}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist;
  vec4 pic = texture(uTiles, vOn.xy); float pixel = max(length(dFdx(V)), length(dFdy(V)));
  if (vOn.z > 0.5) {
    // A tile: coloured glass on clay, thicker here and thinner there, as many hands old as the slab itself.
    vec2 e = vec2(0.0035 / 3.0, 0.0035 / 2.0); const vec3 W = vec3(0.3, 0.5, 0.2);
    vec2 d = vec2(dot(textureLod(uTiles, vOn.xy + vec2(e.x, 0.0), 1.0).rgb, W) - dot(textureLod(uTiles, vOn.xy - vec2(e.x, 0.0), 1.0).rgb, W), dot(textureLod(uTiles, vOn.xy + vec2(0.0, e.y), 1.0).rgb, W) - dot(textureLod(uTiles, vOn.xy - vec2(0.0, e.y), 1.0).rgb, W));
    vec2 at = fract(vOn.xy * vec2(3.0, 2.0)), b = min(at, 1.0 - at); vec4 grit = textureLod(uSkins, vec3(vOn.xy * vec2(1.4, 0.95), ${GRAIN}.0), 1.0);
    vec3 N = normalize(vNormal), X = normalize(cross(vec3(0.0, 1.0, 0.0), N)), Y = cross(N, X); N = normalize(N - (X * (d.x * 0.9 + (grit.x - 0.5) * 0.10) + Y * (d.y * 0.9 + (grit.y - 0.5) * 0.10)) * (1.0 - smoothstep(6.0, 22.0, dist)));
    // Sand has stayed along its lower edge and in its corners.
    float dust = smoothstep(0.10, 0.0, min(min(b.x, b.y) * 1.6, at.y) + (grit.a - 0.5) * 0.16) * 0.75, sunny = reaches(vPos) * sunPast(vPos, N, 0.0) * shaded(vPos);
    vec3 sun = uSunLight * sunny, colour = mix(pic.rgb * smoothstep(-0.004, 0.022, min(b.x, b.y)), SAND * (0.8 + 0.4 * grit.a), dust);
    colour *= sun * rough(N, V) + around(N, 1.0);
    vec3 R = reflect(-V, N); float glass = 1.0 - dust, fresnel = 0.045 + 0.955 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    colour += glass * fresnel * (max(uSky0 + R.x * uSkyX + R.y * uSkyY + R.z * uSkyZ, 0.0) * 0.9 + sun * pow(max(dot(R, uLamp), 0.0), 420.0) * 60.0);
    oColour = vec4(through(colour, vPos, V, dist), 1.0); return;
  }
  vec3 p = own(vPos - uAt), d = own(-V); p = vec3(clamp(p.x - ${f(MID)}, 0.002 - HALF, HALF - 0.002), p.y, clamp(FOOT - p.z, 0.002, LONG - 0.002)); d.z = -d.z;
  // The edges of the steps lie on a slope: h is how high one is over it.
  float h0 = p.y - HIGH + FALL * p.z, dh = d.y + FALL * d.z;
  float t = 40.0; int what = 0; float n = 0.0; // 0 the dark, 1 a step, 2 the front of one, 3 a wall, 4 the wall over the way down, 5 its vault
  float side = d.x < 0.0 ? -1.0 : 1.0; { float s = abs(d.x) > 1e-4 ? (side * HALF - p.x) / d.x : 1e4; if (s > 0.0 && s < t) { t = s; what = 3; } }
  for (int k = 0; k < ${STEPS}; k++) {
    float i = float(k), y = HIGH - (i + 1.0) * RISE, s = d.y < -1e-4 ? (y - p.y) / d.y : 1e4, z = p.z + d.z * s;
    if (s > 0.0 && s < t && z >= i * RUN && z <= (i + 1.0) * RUN) { t = s; what = 1; n = i; }
    s = d.z < -1e-4 ? (i * RUN - p.z) / d.z : 1e4; y = p.y + d.y * s;
    if (s > 0.0 && s < t && y >= HIGH - (i + 1.0) * RISE && y <= HIGH - i * RISE) { t = s; what = 2; n = i; }
  }
  // (Farther down than anybody can make out a step there is only the slope.)
  { float s = dh < -1e-4 ? (-0.5 * RISE - h0) / dh : 1e4; if (s > 0.0 && s < t && p.z + d.z * s > ${f(STEPS * STEP.run)}) { t = s; what = 1; n = 90.0; } }
  if (d.z > 1e-4) {
    float s = (LONG - p.z) / d.z, x = p.x + d.x * s, h = h0 + dh * s, over = SPRING + sqrt(max(HALF * HALF - x * x, 0.0));
    if (s >= 0.0 && s < t) {
      if (h > over) { t = s; what = 4; }
      else { float a = d.x * d.x + dh * dh, b = p.x * d.x + (h0 - SPRING) * dh, c = p.x * p.x + (h0 - SPRING) * (h0 - SPRING) - HALF * HALF, q = b * b - a * c, r = q > 0.0 && a > 1e-6 ? (-b + sqrt(q)) / a : 1e4; if (r > s && r < t && h0 + dh * r > SPRING) { t = r; what = 5; } }
    }
  }
  vec3 at = p + d * t; float h = h0 + dh * t; bool wall = what == 3 || what == 4;
  vec3 N = what == 1 ? vec3(0.0, 1.0, 0.0) : what == 2 ? vec3(0.0, 0.0, 1.0) : what == 3 ? vec3(-side, 0.0, 0.0) : what == 4 ? vec3(0.0, 0.0, -1.0) : normalize(vec3(-at.x, -(h - SPRING), -(h - SPRING) * FALL));
  vec3 A = what == 3 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), B = what == 1 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  // Metres along it and up; the rows of the walls run on from those outside.
  vec2 on = what == 3 ? vec2(at.z + side * 3.7 + 9.0, at.y + 3.0) : what == 1 ? vec2(at.x + n * 1.7, at.z) : vec2(at.x + 5.0, at.y + 3.0 + n * 0.7);
  float wide = (dist + t) * pixel / max(abs(dot(N, d)), 0.12), lod = log2(max(wide * 512.0, 1e-3)); vec2 q = on;
  vec4 coarse = textureLod(uSkins, vec3(q / 2.3 + 0.17, ${RUST}.0), lod - 1.2), fine = textureLod(uSkins, vec3(q / 0.61 + 0.4, ${GRAIN}.0), lod + 0.7), broad = textureLod(uSkins, vec3(on / 5.7 + 0.21, ${RUST}.0), lod - 2.5);
  float mottle = coarse.a - 0.44, grit = fine.a - 0.5;
  // Squared stone in rows; each step in one piece, hollowed by feet in its middle.
  float j = floor(on.y / ${f(COURSE)}), long_ = (1.55 + 1.05 * pip(vec2(j, 3.0))) * ${f(COURSE)}, along = on.x / long_ + pip(vec2(j, 7.0)), i = floor(along), dice = wall ? pip(vec2(i, j)) : pip(vec2(n, 5.0)), near = 1.0 - smoothstep(0.02, 0.16, wide);
  vec2 g = vec2(fract(along), fract(on.y / ${f(COURSE)})), edge = (0.5 - abs(g - 0.5)) * vec2(long_, ${f(COURSE)}); float seam = min(edge.x, edge.y) + mottle * 0.035 + grit * 0.012, joint = wall ? smoothstep(0.030, 0.008, seam) * near : 0.0;
  const vec3 LO = ${vec(PALE[0])}, HI = ${vec(PALE[1])};
  vec3 stone = mix(LO, HI, clamp(0.40 + (dice - 0.5) * 0.5 + mottle * 0.8 + grit * 0.45, 0.0, 1.0)); stone = mix(stone, (vec3(0.128, 0.120, 0.108) + 0.5 * LO) * (0.7 + 0.8 * fine.a), joint * 0.7);
  float shine = 0.0, gloss = 0.0;
  // Sand has blown in: over the first steps, less on each, and most in their corners.
  float inner = what == 1 ? at.z - n * RUN : 1.0, corner = min(HALF - abs(at.x), 0.6);
  float blown = what == 1 ? smoothstep(-0.10, 0.16, 0.50 - n * 0.125 - inner * 0.55 - corner * 0.40 + (broad.a - 0.44) * 0.9 + mottle * 0.35 + grit * 0.06) : what == 3 ? smoothstep(0.05, 0.0, h + RISE * 0.5 - 0.16 + at.z * 0.12 + mottle * 0.2) * 0.8 : 0.0;
  // Where it runs from the edge (see below) it has made small heaps.
  const vec2 FROM = vec2(-0.47, 0.30); const float OVER = LONG - 0.05;
  if (what == 1 && uTrickles > 0.0) blown = max(blown, max(smoothstep(0.24, 0.08, length(vec2(at.x - FROM.x, at.z - OVER)) + mottle * 0.2), smoothstep(0.18, 0.05, length(vec2(at.x - FROM.y, at.z - OVER)) + mottle * 0.2)) * uTrickles);
  vec3 sand = mix(vec3(0.70, 0.602, 0.478), vec3(0.455, 0.355, 0.255), clamp(0.40 + mottle * 0.9 + grit * 0.6, 0.0, 1.0));
  vec3 colour = mix(stone, sand, blown);
  vec2 bump = ((coarse.xy - 0.5) * 0.5 + (fine.xy - 0.5) * 0.7) * 0.62 * (1.0 - blown * 0.7) + (wall ? sign(g - 0.5) * smoothstep(0.075, 0.015, edge) * 0.4 * near : vec2(0.0)); bump *= smoothstep(3.0, 0.0, lod - 3.0);
  // A line of blue glaze at the height of a hand, small tiles one beside the other, as old as the stair.
  float line = what == 3 ? h - 1.07 + 0.006 * sin(at.z * 2.1) : 9.0, blue = smoothstep(0.004 + wide, -0.002, abs(line) - 0.062 + 0.02 * mottle);
  if (blue > 0.0) {
    float k = floor(on.x / 0.13), tone = pip(vec2(k, 11.0)), gap = smoothstep(0.001, 0.007 + wide, min(fract(on.x / 0.13), 1.0 - fract(on.x / 0.13)) * 0.13), gone = step(0.90, pip(vec2(k, 23.0)));
    vec3 glaze = mix(vec3(0.010, 0.040, 0.120), vec3(0.030, 0.100, 0.240), tone) * (0.55 + 0.9 * fine.a); blue *= (1.0 - gone * 0.85) * (1.0 - 0.35 * smoothstep(0.06, 0.24, mottle));
    colour = mix(colour, glaze * mix(0.35, 1.0, gap), blue); shine = blue * gap; gloss = blue; bump = mix(bump, (vec2(tone, pip(vec2(k, 31.0))) - 0.5) * 0.16, blue);
  }
  vec3 n0 = N; N = normalize(N - A * bump.x - B * bump.y);
  // The light: what of the sky is seen through the way in, the sun itself, and what both have lit throws a little of it farther down.
  const float AREA = ${f(2 * HALF * SLAB.long)}; vec3 mouth = vec3(0.0, ${f((railAt(foot) + railAt(back)) / 2 - LOW)}, ${f(LONG / 2)}) - at; float far = dot(mouth, mouth), l = inversesqrt(far);
  float sees = AREA * max(dot(vec3(0.0, ${f(SLAB.over)}, ${f(-SLAB.up)}), mouth) * l + 0.10, 0.0) / (3.1416 * far + AREA), faces = 0.30 + 0.70 * max(dot(N, mouth) * l + 0.15, 0.0) / 1.15;
  // (Under the vault less and less of it: there one looks out through a hole that grows small.)
  float deep = max(at.z - LONG, 0.0), down = max(HIGH - at.y, 0.0), shut = exp(-0.62 * deep - 0.10 * down), nook = (what == 1 ? mix(0.55, 1.0, smoothstep(0.0, 0.14, inner)) : 1.0) * mix(0.70, 1.0, smoothstep(0.0, 0.30, what == 3 ? h + 0.12 : HALF - abs(at.x))) * (1.0 - 0.45 * joint);
  vec3 sky = max(uSky0 + uSkyY, 0.0) * 0.50, L = own(uLamp), gone; L.z = -L.z;
  vec3 K = vec3(N.x, N.y, N.z); float lights = leaves(at + n0 * 0.004, L, gone), sunny = 0.0, all = reaches(vPos);
  if (lights > 0.0 && dot(K, L) > 0.0) { vec3 w = uAt + world(vec3(gone.x + ${f(MID)}, gone.y, FOOT - gone.z)); sunny = lights * all * sunSoft(w) * shaded(w); }
  vec3 comes = uSunLight * all * max(L.y * ${f(SLAB.over)} - L.z * ${f(SLAB.up)}, 0.0) * sunPast(uAt + world(vec3(${f(MID)}, ${f((railAt(foot) + railAt(back)) / 2)}, ${f(foot - LONG / 2)})), vec3(0.0, 1.0, 0.0), 0.0);
  vec3 lit = uSunLight * sunny * max(dot(K, L), 0.0) * 0.9 + (sky * sees * faces * 1.25 + (comes * vec3(1.0, 0.84, 0.64) * 0.085 + sky * 0.05) * exp(-0.75 * down)) * shut * nook;
  vec3 seen = colour * lit;
  if (shine > 0.0) {
    // The glaze holds the light longer than the stone does: in it one sees the day behind one's back.
    vec3 R = reflect(d, N), w; float open = leaves(at, R, w), fresnel = 0.05 + 0.95 * pow(1.0 - max(-dot(N, d), 0.0), 5.0);
    seen += shine * (fresnel * open * sky * 2.0 + sky * sees * 0.05 * exp(-0.12 * deep) + uSunLight * sunny * pow(max(dot(R, L), 0.0), 220.0) * 12.0);
  }
  seen *= what == 0 ? 0.0 : 1.0;
  // Sand still runs from the edge over the way down, in two threads no thicker than string that break off and come again: before the dark one notices them rather than sees them.
  if (uTrickles > 0.0 && d.z > 1e-3) {
    // (How thick they are has nothing to do with what lies behind them; where the picture is too coarse for them they get fainter, not broader. Grains that fall too fast to be seen one by one: streaks.)
    float s = (OVER - p.z) / d.z, dot_ = (dist + max(s, 0.0)) * pixel; vec3 w = p + d * s; float low = smoothstep(1.8, -1.2, w.y), lod_ = max(log2(max(dot_ * 0.30 * 512.0, 1e-3)), 0.5);
    vec2 own_ = vec2(0.0052, 0.0036) * (1.0 + 0.8 * low), wide_ = max(own_, vec2(0.8 * dot_)), off = (w.x - FROM + 0.004 * sin(w.y * 3.0 + uTime * 0.9)) / wide_, run = vec2(textureLod(uSkins, vec3(0.31, w.y * 0.30 + uTime * 1.31, ${GRAIN}.0), lod_).a, textureLod(uSkins, vec3(0.77, w.y * 0.30 + uTime * 1.42, ${GRAIN}.0), lod_).a);
    vec2 stops = vec2(textureLod(uSkins, vec3(0.13, w.y * 0.045 + uTime * 0.105, ${RUST}.0), 2.0).a, textureLod(uSkins, vec3(0.71, w.y * 0.045 + uTime * 0.110, ${RUST}.0), 2.0).a);
    vec2 much = exp(-off * off) * min(vec2(1.0), own_ / wide_ * 1.4) * mix(vec2(0.8), smoothstep(0.36, 0.66, run), 0.55) * smoothstep(0.34, 0.50, stops + 0.10 * uTrickles) * step(0.0, s) * step(s, t) * step(w.y, ${f(railAt(back) - 0.05)});
    seen = mix(seen, sand * (sky * 0.75 + comes * 0.45) * mix(1.0, 0.30, low), clamp(much.x + much.y * 0.8, 0.0, 1.0) * mix(0.62, 0.22, low) * smoothstep(0.0, 0.25, uTrickles));
  }
  oColour = vec4(through(seen, vPos, V, dist), 1.0);
}
`;

/** Something in it moves, or may: whether sand still runs from its edge (1: as if it had just been opened, 0: not any more). */
export interface Down extends Inside { trickles: number }
export function createDown(shared: Record<string, IUniform>, past: Record<string, IUniform>, eye: Vector3, skins: Texture): Down {
  const geometry = new BufferGeometry(), blank = document.createElement("canvas"); blank.width = 768; blank.height = 512;
  { const g = blank.getContext("2d")!; g.fillStyle = "#123c7c"; g.fillRect(0, 0, 768, 512); }
  const tiles = new CanvasTexture(blank); tiles.flipY = false; tiles.colorSpace = SRGBColorSpace; tiles.magFilter = LinearFilter; tiles.minFilter = LinearMipmapLinearFilter; tiles.anisotropy = 4;
  const time = { value: 0 }, trickles = { value: 0 }, where = new Vector3(), turned = new Vector2(Math.cos(SPOT.turn), Math.sin(SPOT.turn));
  const material = new ShaderMaterial({ name: "down the stair", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, blending: NoBlending, uniforms: { ...shared, ...past, uEye: { value: eye }, uSkins: { value: skins }, uTiles: { value: tiles }, uAt: { value: where }, uTurned: { value: turned }, uTime: time, uTrickles: trickles } });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.15; // (after the stones)
  let asked = false, over = false;
  /** The pictures of the tiles, once somebody comes near: side by side as they lie in the slab. (Their files have the lowest row first, as the graphics card wants them.) */
  async function fetchTiles(): Promise<void> {
    const g = blank.getContext("2d")!;
    for (let k = 0; k < 6; k++) { const image = await picture("tile-" + k + ".webp"); if (over) return; g.drawImage(image, k % 3 * 256, k < 3 ? 256 : 0, 256, 256); image.close(); }
    tiles.needsUpdate = true;
  }
  // (There is only the one stair: so its sheet and its tiles are there from the start, and a graphics card can use the shader once before anybody comes near.)
  {
    const at: number[] = [], normal: number[] = [], on: number[] = [], index: number[] = [], seat = { x: 0, z: 0, turn: SPOT.turn, mirror: false }, N = [0, SLAB.over, SLAB.up], h = TILE.side / 2;
    const put = ([x, y, z]: readonly number[], u: number, v: number, kind: number): void => { const w = out(seat, x, z), d = out(seat, N[0], N[2]); at.push(w.x, y, w.z); normal.push(d.x, N[1], d.z); on.push(u, v, kind); }, quad = (): void => { const o = at.length / 3 - 4; index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
    for (const [x, z] of [[hole[0] - 0.04, foot + 0.02], [hole[1] + 0.04, foot + 0.02], [hole[0] - 0.04, back - 0.02], [hole[1] + 0.04, back - 0.02]]) put([x, railAt(z) - LOW, z], 0, 0, 0); quad();
    PLACES.forEach(({ u, t }, k) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(onSlab(true, u + a * h, t + b * h, SLAB.thick - 0.014), (k % 3 + (a + 1) / 2) / 3, (k < 3 ? 0.5 : 0) + (b + 1) / 4, 1); quad(); });
    geometry.setAttribute("aAt", new BufferAttribute(new Float32Array(at), 3)); geometry.setAttribute("aNormal", new BufferAttribute(new Float32Array(normal), 3)); geometry.setAttribute("aOn", new BufferAttribute(new Float32Array(on), 3)); geometry.setIndex(index);
  }
  return {
    mesh, get trickles() { return trickles.value; }, set trickles(v) { trickles.value = v; },
    show(place, far, _zero, _caster, _again, _light, origin, t, dt, drawn) {
      const p = place && isStair(place) && place.stair.open ? place : null;
      mesh.visible = !!p && !!drawn && far < SEEN; if (!p || !mesh.visible) return;
      if (!asked) { asked = true; void fetchTiles().catch((e) => { console.error(e); asked = false; }); }
      where.set(p.x - origin.x, p.stair.level, p.z - origin.z); mesh.position.copy(where); time.value = t % 600;
      if (trickles.value > 0 && far < 40) trickles.value = Math.max(0, trickles.value - dt / 80);
    },
    dispose() { over = true; geometry.dispose(); material.dispose(); tiles.dispose(); },
  };
}
