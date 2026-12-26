// The ground round the eye, worked out by the graphics card into textures: height, slopes, the
// nearest crest, how much sky a place sees, and how high the dunes stand before the sun.
//
// The last one is the trick behind the long soft shadows. For each place we keep how steeply one
// has to look up towards the sun's side to see over the dunes. A place is in the sun where the sun
// stands higher than that, so as the sun climbs or sinks nothing has to be worked out again, and
// the shadow's edge gets softer the further away its dune is, as it really does.
import { AddEquation, Color, CustomBlending, DataArrayTexture, HalfFloatType, OneFactor, type RawShaderMaterial, LinearFilter, RepeatWrapping, RGBAFormat, WebGLArrayRenderTarget, type Texture, type WebGLRenderer } from "three";
import { BLOCKERS_GLSL, createBlockers, HEAPS_GLSL, type Blockers } from "./blockers";
import { CELLS, cellOf, createClipmap, FINE, POINTS, RINGS, wrap, type Clipmap, type Strip } from "./clipmap";
import { DUNES, STEEP_NOISE_GLSL } from "./dunes.glsl";
import { fallsUniforms, foresee, tellFalls } from "./falls.glsl";
import { foreseeVillages, shelvesUniforms, tellVillages } from "./shelves.glsl";
import { BORDERS_GLSL, landGlsl } from "./lands.glsl";
import { BEYOND, MARGIN, REACH, ROOM, SHORT, SPAN, STRIP, THICK } from "./onto";
import { drawInto, fill } from "./passes";
import { depthOf, HOME, LANDS, SALT, STEEPEST, SUNK, WIDE, type Land } from "../world/lands";

/** Metres between two data points of a ring. */
export const pointOf = (ring: number): number => cellOf(ring) / FINE;

const SIZES = /* glsl */`
const int POINTS = ${POINTS}, RINGS = ${RINGS};
uniform ivec2 uFirst;
uniform float uPoint;
// The place in the world that this data point stands for.
vec2 place() {
  ivec2 k = ivec2(gl_FragCoord.xy);
  return vec2(uFirst + ((k - uFirst) & (POINTS - 1))) * uPoint;
}
`;

const RELIEF = SIZES + DUNES + BORDERS_GLSL + HEAPS_GLSL + /* glsl */`
uniform float uFades; // whether another land begins here, and the dunes run out
// What is there of a dune, and how much of it. (The salt stands between the last of them like water, see "meet" in lands.ts. The others are added later.)
float fading(float h, vec2 w, out float share) {
  vec4 d = depths(w);
  share = 1.0 - smoothstep(0.0, ${WIDE.toFixed(1)}, max(max(d.x, d.y), max(d.z, d.w)));
  return d.x > 0.0 ? max(${SALT.toFixed(1)}, mix(${(SALT - SUNK).toFixed(1)}, h, share)) : h * share;
}
layout(location = 0) out vec4 oSlopes;
layout(location = 1) out vec4 oShape;

// How far to both sides a slope is taken: as far as the next point, so that nothing between two of them is missed.
#define REACH max(0.5, uPoint)
void main() {
  vec2 p = place();
  // (Small dunes and crescents end where they are hardly wider than two or three points. The farther out that is, the less
  // one sees them grow out of the sand ahead.)
  vec2 fine = 1.0 - smoothstep(vec2(8.0, 16.0), vec2(20.0, 40.0), vec2(uPoint));
  // "sand" is by far the largest function there is, and browsers on Windows put a copy of it wherever it is called: with
  // seventeen calls building this took minutes. So it stands here once, and what it is asked for goes round and round:
  // first the height; then, four at a time, the slopes upwind and on the slip face, and those of the ground as it is.
  Crest c = Crest(1e5, 0, 1e5);
  vec2 lay = vec2(0.0), part[3];
  part[0] = part[1] = part[2] = vec2(0.0);
  float h = 0.0, w = 0.0, e = REACH, s = 1.0, left = 1.0;
  int first = 2, last = 3;
  for (int round = -1; round < last; round++) {
    if (round == 0 && first > 0) round = first;
    int side = round == 0 ? -1 : round == 1 ? 1 : 0, which = side == 0 ? 0 : c.which;
    vec2 slope = vec2(0.0);
    for (int k = 0; k < (round < 0 ? 1 : 4); k++) {
      vec2 off = round < 0 ? vec2(0.0) : k == 0 ? vec2(e, 0) : k == 1 ? vec2(-e, 0) : k == 2 ? vec2(0, e) : vec2(0, -e);
      Crest seen;
      float up = sand(p + off, which, side, fine.x, fine.y, seen);
      if (uFades > 0.0) up = fading(up, p + off, left);
      if (round < 0) { h = up; c = seen; lay = gLay; }
      else if (k < 2) slope.x += k == 0 ? up : -up;
      else slope.y += k == 2 ? up : -up;
    }
    if (round >= 0) { part[round] = slope / (2.0 * e); continue; }
    // Close to a crest keep the slopes of both sides, as their middle and half their difference.
    float reach = min(3.0 * uPoint, c.which == 3 ? 10.0 : c.which == 4 ? 18.0 : c.which == 2 ? 40.0 : 130.0);
    // (Halfway between two crests neither of them counts, or an edge would show where there is none.)
    w = (1.0 - smoothstep(0.66 * reach, reach, abs(c.near))) * smoothstep(0.3, 1.8, (abs(c.next) - abs(c.near)) / uPoint);
    s = c.near > 0.0 ? 1.0 : -1.0;
    if (w > 0.0) { first = 0; if (abs(c.near) <= 1.3 * REACH) last = 2; }
  }
  if (w > 0.0) {
    vec2 jump = (part[1] - part[0]) * 0.5 * w;
    vec2 own = last == 3 ? part[2] : s > 0.0 ? part[1] : part[0];
    oSlopes = vec4(own - s * jump, jump);
  } else {
    oSlopes = vec4(part[2], 0.0, 0.0);
  }
  lay.x *= left;
  // Sand that the wind has blown up against rock lies on top of it, clean and pale.
  e = max(1.0, uPoint * 0.5);
  float heap = 0.0;
  for (int k = 0; k < 5; k++) {
    vec2 off = k == 0 ? vec2(0.0) : k == 1 ? vec2(e, 0) : k == 2 ? vec2(-e, 0) : k == 3 ? vec2(0, e) : vec2(0, -e);
    float up = heaped(p + off) / (2.0 * e);
    if (k == 0) heap = up * 2.0 * e;
    else if (k < 3) oSlopes.x += k == 1 ? up : -up;
    else oSlopes.y += k == 3 ? up : -up;
  }
  h += heap; lay = mix(lay, vec2(0.0, 0.62), smoothstep(0.0, 4.0, heap));
  // (The last value holds two small numbers, see "gLay". Only the net of points reads it, unfiltered.)
  // Whole metres and the rest apart: together they are exact to half a millimetre, and both can be
  // read between two points on every phone.
  // Where no dune is left the last two are nothing: they belong to the other land then.
  oShape = vec4(floor(h), h - floor(h), left > 0.0 ? clamp(c.near / (4.0 * uPoint), -1.0, 1.0) : 0.0, left > 0.0 ? floor(lay.x * 15.0 + 15.5) + 32.0 * floor(lay.y * 31.0 + 0.5) : 0.0);
}
`;

/** The ground of one land. Where dunes are left it is added to them: so nothing but sums is written, and nothing in the last value, which belongs to them there.
 * Where the land is alone the last two values say how a point of the net moves onto the rim, the foot or another edge of a wall, if one passes close by: see `place` in sand.ts. */
const other = (land: Land): string => SIZES + STEEP_NOISE_GLSL + landGlsl(land) + /* glsl */`
${land === "salt" ? "uniform float uWhole; // (between dunes its height is already in theirs: see `fading`)" : "const float uWhole = 1.0;"}
const int uLand = ${LANDS.indexOf(land)};
layout(location = 0) out vec4 oSlopes;
layout(location = 1) out vec4 oShape;
void main() {
  vec2 p = place();
  float e = max(0.5, uPoint), h = 0.0, wide = uPoint * ${FINE.toFixed(1)}, line = 0.0, go = 0.0, rate = 0.0, there = 0.0, thick = 0.0, was = 0.0, from = 0.0, most = ${SHORT.toFixed(3)};
  vec2 slope = vec2(0.0), through = vec2(0.0), along = vec2(0.0); float turn = 0.0;
  float here = 0.0, tall = 0.0; vec4 lines = vec4(1e9); int edge = -1; // (which edge of a wall it goes to, 0 to 3)
  gPoint = uPoint; vec2 told = vec2(0.0);
  bool alone = depths(p)[uLand] >= ${WIDE.toFixed(1)};
  // (Only the corners and the middles of squares are points of the net.)
  ivec2 which = ivec2(gl_FragCoord.xy) & ${FINE - 1};
  int last = alone && which.x == which.y ? 8 : 5;
  for (int k = 0; k < last; k++) {
    vec2 off = k == 0 ? vec2(0.0) : k == 1 ? vec2(e, 0) : k == 2 ? vec2(-e, 0) : k == 3 ? vec2(0, e) : k == 4 ? vec2(0, -e) : along * go;
    float up = shared(p + off) * uWhole;
    if (k == 0) { h = up; here = gThrough; lines = gLines; told = gTold; thick = gThick; tall = gTall; }
    else if (k < 3) { slope.x += k == 1 ? up : -up; through.x += k == 1 ? gThrough : -gThrough; }
    else if (k < 5) { slope.y += k == 3 ? up : -up; through.y += k == 3 ? gThrough : -gThrough; }
    // Looked at twice more, as a wall is not straight, and is not shaped there as it is here: how fast one gets through it is learned on the way. And once for how high it is there: on a wall as high as that edge is, for a few metres beside it are a hundred in height.
    else if (k < 7) { if (edge >= 0) line = gLines[edge]; float r = (gThrough - line - was) / (abs(go - from) < 1e-3 ? 1e-3 : go - from); if (r * rate < 0.35 * rate * rate) r = rate; was = gThrough - line; from = go; go = clamp(go - was / r, -(most + 0.35) * wide, (most + 0.35) * wide); if (k == 6 && thick > 0.0) gAt = float(edge); }
    else there = up;
    if (k == 4 && last == 8) {
      // Straight towards an edge: in one of sixteen directions, which is near enough.
      through /= 2.0 * e; turn = 0.0; rate = 0.0;
      for (int n = 0; n < 16; n++) { float a = float(n) * 0.19634954084936207; vec2 way = vec2(cos(a), sin(a)); float r = dot(through, way); if (abs(r) > abs(rate)) { rate = r; along = way; turn = float(n); } }
      vec4 d = abs(lines - here); float m = min(min(d.x, d.y), min(d.z, d.w));
      // The nearest: unless the wall has a foot, a shelf and a rim. Then each of them gets a strip wide enough for an unbroken row of points (see onto.ts), or there would be teeth and gaps.
      // And where a wall has no room for four such strips all leave out the shelf (it is painted there, see \`shelved\` in cliff.glsl.ts).
      if (thick > 0.0) {
        float half_ = 0.5 * (lines.y + lines.z), strip = ${STRIP.toFixed(3)} * wide * abs(rate) * max(abs(along.x), abs(along.y));
        vec2 ends = thick >= ${THICK.toFixed(3)} * wide && min(half_ - lines.x, lines.w - half_) / (lines.w - lines.x) * thick >= ${ROOM.toFixed(3)} * wide
          ? vec2(min(0.5 * (lines.x + lines.y), max(half_ - strip, lines.x - ${BEYOND.toFixed(4)} * thick)), max(0.5 * (lines.z + lines.w), min(half_ + strip, lines.w + ${BEYOND.toFixed(4)} * thick))) : vec2(0.5 * (lines.x + lines.w));
        edge = here < ends.x ? 0 : here >= ends.y ? 3 : here < half_ ? 1 : 2; line = lines[edge];
        m = abs(line - here);
        // (To the foot and the rim they come from as far as such a strip reaches, and no farther than they have to: what lies on the level stays there, or the banks of a river before a wall would come out in teeth.)
        most = clamp(${MARGIN.toFixed(3)} * (strip + max(lines.x - ends.x, ends.y - lines.w)) / max(abs(rate) * wide, 1e-6), ${SHORT.toFixed(3)}, ${REACH.toFixed(3)});
      } else line = m == d.x ? lines.x : m == d.w ? lines.w : m == d.y ? lines.y : lines.z;
      if (m > abs(rate) * wide * (most + 0.25) || abs(rate) < 1e-6) { rate = 0.0; last = 5; }
      else { go = (line - here) / rate; was = here - line; }
    }
  }
  // Between points that lie farther apart than a wall is thick its slope is a leap, and seems to run along the axes or right between them. Which way a wall really faces is known better: straight through it.
  if (alone && thick > 0.0 && uPoint > 7.0 && here * thick > -uPoint && (here - 1.0) * thick < uPoint) slope = through * (length(slope) / max(length(through), 1e-9) * (dot(through, slope) < 0.0 ? -1.0 : 1.0));
  // (Where dunes are left the last two belong to their crests.)
  oSlopes = vec4(slope / (2.0 * e), alone ? told : vec2(0.0));
  bool moves = rate != 0.0 && abs(go) < wide * most;
  // How much higher the edge is, which way it lies (1), and how far, in 128 steps from one end to the other of what can be told (16).
  // (A point that stays has room there for how high the shelf is.)
  oShape = vec4(floor(h), h - floor(h), moves ? there - h : alone ? tall : 0.0, !alone ? 0.0 : moves ? -1.0 - turn - 16.0 * floor((go / (wide * ${SPAN.toFixed(3)}) + 1.0) * 63.5 + 0.5) : -5000.0);
}
`;

const LIGHT = SIZES + BLOCKERS_GLSL + /* glsl */`
uniform sampler2DArray uShape, uSlopes;
uniform int uRing;
uniform vec4 uHeld[RINGS]; // middle of what each ring holds, half its width, metres per point
uniform vec2 uSunA, uSunB; // directions of the light ...
uniform float uRiseA, uRiseB; // ... and how steeply one looks up to it there
layout(location = 0) out vec4 oLight;

float height(vec2 p, float t) {
  int m = min(uRing + max(0, int(log2(t / (uPoint * 24.0)))), RINGS - 1);
  for (int k = 0; k < 3; k++) {
    vec2 d = abs(p - uHeld[m].xy);
    if (max(d.x, d.y) < uHeld[m].z || m == RINGS - 1) break;
    m++;
  }
  vec2 h = textureLod(uShape, vec3((p / uHeld[m].w + 0.5) / float(POINTS), float(m)), 0.0).xy;
  return h.x + h.y;
}

// The same with the edges of crests kept sharp: seen from both sides, the lower one counts.
float sharp(vec2 p, float t) {
  if (uRing > 2 || t > uPoint * 70.0) return height(p, t);
  vec2 g = p / uPoint, f = floor(g);
  if (max(abs(p.x - uHeld[uRing].x), abs(p.y - uHeld[uRing].y)) > uHeld[uRing].z) return height(p, t);
  vec2 up = vec2(0.0), lee = vec2(0.0);
  g -= f;
  for (int i = 0; i < 4; i++) {
    ivec2 c = ivec2(i & 1, i >> 1);
    ivec3 k = ivec3((ivec2(f) + c) & (POINTS - 1), uRing);
    vec4 shape = texelFetch(uShape, k, 0), s = texelFetch(uSlopes, k, 0);
    vec2 w = mix(1.0 - g, g, vec2(c));
    if (shape.w < 0.0) s.zw = vec2(0.0); // (another land: no crest)
    bool behind = shape.z > 0.0 && dot(s.zw, s.zw) > 1e-3;
    float a = w.x * w.y + 1e-4, h = shape.x + shape.y + dot(behind ? s.xy + s.zw : s.xy - s.zw, (g - vec2(c)) * uPoint);
    if (behind) lee += vec2(h, 1.0) * a; else up += vec2(h, 1.0) * a;
  }
  if (up.y == 0.0) return lee.x / lee.y;
  if (lee.y == 0.0) return up.x / up.y;
  return min(up.x / up.y, lee.x / lee.y);
}

float gAway = 1e6; // how far away that is what stands before the light
float horizon(vec2 p, float h, vec2 d) {
  float best = -1.0, at = uPoint, t = uPoint;
  for (int i = 0; i < 38 && t < 7000.0; i++) {
    float s = (height(p + d * t, t) - h) / t;
    if (s > best) { best = s; at = t; }
    t = t * 1.24 + uPoint * 0.5;
  }
  // Look closer round the highest point, or the edges of far shadows would come out in steps.
  float a = max(uPoint, (at - uPoint * 0.5) / 1.24), b = at * 1.24 + uPoint * 0.5;
  for (int i = 0; i < 6; i++) {
    float u = mix(a, b, 0.382), v = mix(a, b, 0.618);
    float su = (sharp(p + d * u, at) - h) / u, sv = (sharp(p + d * v, at) - h) / v;
    if (su > sv) b = v; else a = u;
    best = max(best, max(su, sv));
  }
  gAway = at;
  return best;
}

void main() {
  vec2 p = place();
  ivec3 k = ivec3(ivec2(gl_FragCoord.xy), uRing);
  vec4 shape = texelFetch(uShape, k, 0);
  float h = shape.x + shape.y;
  float sky = 0.0;
#if defined(WHOLE) || defined(SKY)
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.5) * 0.7853981633974483;
    vec2 d = vec2(cos(a), sin(a));
    float s = 0.0, t = uPoint * 2.0;
    for (int j = 0; j < 7; j++) { s = max(s, (height(p + d * t, t * 4.0) - h) / t); t *= 2.6; }
    sky += 0.125 * (1.0 - s / sqrt(1.0 + s * s));
  }
  sky *= under(uRocksNow, p, h);
#endif
#ifdef WHOLE
  oLight = vec4(rocks(uRocksA, p, h, uSunA, uRiseA, horizon(p, h, uSunA)), rocks(uRocksB, p, h, uSunB, uRiseB, horizon(p, h, uSunB)), sky, shape.w < 0.0 ? (gAway > 45.0 ? 1.0 / gAway : 0.0) : shape.z);
#else
  // Only one of the four values is written, see "aim" and "renew".
#ifdef SKY
  oLight = vec4(sky);
#else
  oLight = vec4(rocks(uRocksA, p, h, uSunA, uRiseA, horizon(p, h, uSunA)));
#endif
#endif
}
`;

export interface Ground {
  map: Clipmap;
  /** Slopes: middle of both sides of the nearest crest (xy), half their difference (zw). */
  slopes: Texture;
  /** Height in whole metres and the rest (xy), distance to the nearest crest (z), what lies there (w). */
  shape: Texture;
  /** Horizon towards the two sun directions (xy), open sky (z), distance to the crest (w). */
  light: Texture;
  /** Which horizon counts: 0 the first, 1 the second. */
  blend: number;
  /** The finest ring that is ready. */
  finest: number;
  follow(eyeX: number, eyeZ: number, most: number): number;
  /** The light comes from this direction now: its angle in the ground's plane, how steeply one looks
   * up to it, and how that changes with the angle. `hurried`: the picture is covered, so all of it at
   * once. True while still at work. */
  aim(angle: number, rise: number, climb: number, hurried?: boolean): boolean;
  /** What throws shadows besides the dunes. */
  blockers: Blockers;
  /** The blockers have changed: their shadows fade in and out with the next look at the light. */
  renew(): void;
  /** The eye has jumped: start with the light as it is now. */
  restart(): void;
  /** Everything was lost: start again. */
  lost(): void;
  heights(ring: number): Float32Array;
  dispose(): void;
}

/** How far the sun moves on before the next horizon is worked out. */
const SUN_STEP = 1.5 * Math.PI / 180;
/** A ring's horizon is worked out again in this many slices, one a frame. Thin ones: a thick one takes a phone
 * milliseconds, and as this comes back every few seconds the flight would stutter in time with it. */
const SLICES = 16;

function target(count: number): WebGLArrayRenderTarget {
  const t = new WebGLArrayRenderTarget(POINTS, POINTS, RINGS, { count, depthBuffer: false, type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: false });
  // Three.js makes only the first of several textures a layered one.
  for (let i = 1; i < count; i++) {
    const layered = new DataArrayTexture(null, POINTS, POINTS, RINGS);
    layered.type = HalfFloatType; layered.format = RGBAFormat;
    layered.minFilter = layered.magFilter = LinearFilter;
    layered.wrapS = layered.wrapT = RepeatWrapping;
    layered.isRenderTargetTexture = true;
    (layered as unknown as { renderTarget: unknown }).renderTarget = t;
    t.textures[i] = layered;
  }
  t.scissorTest = true;
  return t;
}

export function createGround(renderer: WebGLRenderer): Ground {
  const map = createClipmap(), blockers = createBlockers();
  const relief = target(2), lit = target(1);
  const first = { value: [0, 0] as number[] }, point = { value: 1 }, ring = { value: 0 };
  const held = { value: new Float32Array(RINGS * 4) };
  const sunA = { value: [1, 0] }, sunB = { value: [1, 0] };
  const riseA = { value: 0 }, riseB = { value: 0 }, rocksA = { value: blockers.tables[0] };
  const shape = { value: relief.textures[1] };
  const fades = { value: 0 }, alone = { value: 1 }, nothing = new Color(0, 0, 0), was = new Color();
  const reliefPass = fill(RELIEF, { uFirst: first, uPoint: point, uHeaps: { value: blockers.heaps }, uFades: fades });
  // The other lands, each with a shader of its own. (What does not lie far from it is all that is ever drawn with it.)
  const others = new Map<Land, RawShaderMaterial>(LANDS.map((land) => { const m = fill(other(land), { uFirst: first, uPoint: point, uWhole: alone, ...(land === "canyon" ? { ...fallsUniforms, ...shelvesUniforms } : {}) }); m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendSrc = m.blendDst = m.blendSrcAlpha = m.blendDstAlpha = OneFactor; return [land, m]; }));
  const lightUniforms = { uFirst: first, uPoint: point, uShape: shape, uSlopes: { value: relief.textures[0] }, uRing: ring, uHeld: held, uSunA: sunA, uSunB: sunB, uRiseA: riseA, uRiseB: riseB, uRocksA: rocksA, uRocksB: { value: blockers.tables[1] }, uRocksNow: blockers.newest };
  const wholePass = fill(LIGHT, lightUniforms, { WHOLE: 1 }), horizonPass = fill(LIGHT, lightUniforms), skyPass = fill(LIGHT, lightUniforms, { SKY: 1 });

  // The two horizons belong to these angles. The sun is between them, or just past the newer one.
  const angles = [0, 0], rises = [0, 0];
  let newer = 1, aimed = false, job = -1, stale = false, built = false;

  const setSun = (u: { value: number[] }, a: number): void => { u.value = [Math.cos(a), Math.sin(a)]; };

  function prepare(s: Strip, t: WebGLArrayRenderTarget): void {
    const r = map.rings[s.ring];
    first.value = [r.x * FINE, r.z * FINE];
    point.value = pointOf(s.ring);
    ring.value = s.ring;
    t.scissor.set(s.x, s.z, s.w, s.h);
  }

  /** The relief of a strip. Over the dunes that is one draw, as ever; where another land begins, the dunes run out and that land is added on top. */
  function raise(s: Strip): void {
    const r = map.rings[s.ring], p = pointOf(s.ring), from = (v: number, start: number, long: number): number => (start * FINE + (long === POINTS ? 0 : wrap(v - start * FINE, POINTS))) * p;
    // (A strip never wraps, so it lies in one piece in the world as well; and one that goes all the way across begins where its ring does.)
    const x0 = from(s.x, r.x, s.w), z0 = from(s.z, r.z, s.h), x1 = x0 + s.w * p, z1 = z0 + s.h * p, x = (x0 + x1) / 2, z = (z0 + z1) / 2, reach = Math.hypot(x1 - x0, z1 - z0) / 2 * STEEPEST;
    prepare(s, relief);
    const here = Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) < HOME ? [] : LANDS.filter((l) => depthOf(l, x, z) + reach > 0);
    const whole = here.length === 1 && depthOf(here[0], x, z) - reach > WIDE;
    fades.value = here.length && !whole ? 1 : 0; alone.value = whole ? 1 : 0;
    if (!whole) drawInto(renderer, relief, reliefPass, s.ring);
    else { renderer.getClearColor(was); const a = renderer.getClearAlpha(); renderer.setClearColor(nothing, 0); renderer.setRenderTarget(relief, s.ring); renderer.clear(true, false, false); renderer.setClearColor(was, a); }
    if (here.includes("canyon")) { tellFalls(x0, z0, x1, z1, p); tellVillages(x0, z0, x1, z1, p); }
    for (const l of here) drawInto(renderer, relief, others.get(l)!, s.ring);
  }

  function hold(): void {
    map.rings.forEach((r, i) => {
      const c = cellOf(i);
      held.value.set([(r.x + CELLS / 2) * c, (r.z + CELLS / 2) * c, r.empty ? -1 : (CELLS / 2 - 1.5) * c, pointOf(i)], i * 4);
    });
  }

  /** Works one of the two horizons out again for a slice of a ring. */
  function horizon(slot: number, s: Strip): void {
    const gl = renderer.getContext();
    setSun(sunA, angles[slot]); riseA.value = rises[slot]; rocksA.value = blockers.tables[slot];
    prepare(s, lit);
    renderer.state.buffers.color.setMask(true);
    gl.colorMask(slot === 0, slot === 1, false, false);
    drawInto(renderer, lit, horizonPass, s.ring);
    gl.colorMask(true, true, true, true);
  }

  /** The open sky of a strip alone. */
  function open(s: Strip): void {
    const gl = renderer.getContext();
    prepare(s, lit);
    renderer.state.buffers.color.setMask(true);
    gl.colorMask(false, false, true, false);
    drawInto(renderer, lit, skyPass, s.ring);
    gl.colorMask(true, true, true, true);
  }

  /** Works something out again round a place, in all rings and all at once: its open sky, or its relief. (What comes into range is far away and
   * lies only in coarse rings, so these are small pieces.) */
  function round(x: number, z: number, r: number, work: (s: Strip) => void): void {
    map.rings.forEach((ring, i) => {
      if (ring.empty) return;
      const p = pointOf(i), x0 = Math.max(ring.x * FINE, Math.floor((x - r) / p)), x1 = Math.min(ring.x * FINE + POINTS, Math.ceil((x + r) / p)), z0 = Math.max(ring.z * FINE, Math.floor((z - r) / p)), z1 = Math.min(ring.z * FINE + POINTS, Math.ceil((z + r) / p));
      // Cut where the layer wraps round.
      for (let a = x0; a < x1;) {
        const w = Math.min(x1 - a, POINTS - wrap(a, POINTS));
        for (let b = z0; b < z1;) { const h = Math.min(z1 - b, POINTS - wrap(b, POINTS)); work({ ring: i, x: wrap(a, POINTS), z: wrap(b, POINTS), w, h }); b += h; }
        a += w;
      }
    });
  }

  /** The whole light of a strip: both horizons and the open sky. */
  function whole(s: Strip): void {
    setSun(sunA, angles[0]); setSun(sunB, angles[1]);
    riseA.value = rises[0]; riseB.value = rises[1]; rocksA.value = blockers.tables[0];
    prepare(s, lit); drawInto(renderer, lit, wholePass, s.ring);
  }

  const ground: Ground = {
    map, blockers, slopes: relief.textures[0], shape: relief.textures[1], light: lit.texture, blend: 1, finest: RINGS - 1,
    follow(eyeX, eyeZ, most) {
      const strips = map.follow(eyeX, eyeZ, most);
      if (depthOf("canyon", eyeX, eyeZ) > -30000) { foresee(eyeX, eyeZ, 0.3); foreseeVillages(eyeX, eyeZ, 0.3); }
      if (strips.length) {
        // The relief of all strips first: the light looks across several rings.
        for (const s of strips) raise(s);
        hold();
        for (const s of strips) whole(s);
        // One point with the shader that follows the sun, once for each of the two channels it writes:
        // the graphics card builds both now, and not in flight.
        if (!built) { built = true; for (const slot of [0, 1]) horizon(slot, { ring: strips[0].ring, x: 0, z: 0, w: 1, h: 1 }); open({ ring: strips[0].ring, x: 0, z: 0, w: 1, h: 1 }); }
      }
      ground.finest = Math.max(0, map.rings.findIndex((r) => !r.empty));
      return strips.length;
    },
    restart() { aimed = false; },
    renew() {
      stale = true;
      // Sand blown up against rock is part of the ground.
      for (const [x, z, r] of blockers.heaped()) round(x, z, r, raise);
    },
    aim(angle, rise, climb, hurried = false) {
      const past = (a: number, b: number): number => { const d = (a - b) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
      const off = past(angle, angles[newer]);
      if (!aimed) {
        angles[0] = angles[1] = angle; rises[0] = rises[1] = rise;
        blockers.turn(0, angle); blockers.turn(1, angle);
        // (Coarse rings that outlast a jump still hold the old light: they get theirs with the next look.)
        stale = map.rings.some((r) => !r.empty);
        if (!stale) blockers.changed();
        aimed = true; job = -1; ground.blend = newer;
        return false;
      }
      if (hurried && job >= 0 && Math.abs(off) > 4 * SUN_STEP) { angles[newer] = angle; rises[newer] = rise; blockers.turn(newer, angle); job = 0; }
      const settled = Math.abs(ground.blend - newer) < 1e-3;
      if (job < 0 && (settled || Math.abs(off) > 4 * SUN_STEP) && (stale || Math.abs(off) > 0.02 * SUN_STEP)) {
        // The light has reached the newer horizon. The older one is not seen now: aim it ahead. If
        // the light has jumped somewhere else, aim it right there and fade over once it is ready.
        const older = 1 - newer;
        // Rocks that have come or gone are only ever written there, so nobody sees half of a shadow.
        angles[older] = Math.abs(off) > 4 * SUN_STEP ? angle : Math.abs(off) > 0.02 * SUN_STEP ? angles[newer] + Math.sign(off) * SUN_STEP : angles[newer];
        rises[older] = rise + climb * past(angles[older], angle);
        blockers.turn(older, angles[older]);
        if (stale) { stale = false; for (const [x, z, r] of blockers.changed()) round(x, z, r, open); }
        ground.blend = newer;
        newer = older; job = 0;
      }
      if (job >= 0 && job < RINGS * SLICES) {
        for (let n = hurried ? RINGS * SLICES / 4 : 1; n > 0 && job < RINGS * SLICES; n--, job++) {
          const i = Math.floor(job / SLICES), h = POINTS / SLICES;
          if (!map.rings[i].empty) horizon(newer, { ring: i, x: 0, z: (job % SLICES) * h, w: POINTS, h });
        }
        if (job < RINGS * SLICES) return true;
        job = -1;
      }
      const older = 1 - newer, span = past(angles[newer], angles[older]);
      const want = Math.abs(span) < 1e-6 ? 1 : Math.min(1, Math.max(0, past(angle, angles[older]) / span));
      const share = newer === 1 ? want : 1 - want, most = hurried ? 1 : Math.abs(span) > 2 * SUN_STEP ? 0.05 : 0.02;
      ground.blend += Math.max(-most, Math.min(most, share - ground.blend));
      return false;
    },
    lost() { map.clear(); job = -1; built = false; ground.finest = RINGS - 1; },
    heights(i) {
      // Only for checking: reads one ring's heights back, in the order of its layer.
      const gl = renderer.getContext() as WebGL2RenderingContext;
      renderer.setRenderTarget(relief, i);
      gl.readBuffer(gl.COLOR_ATTACHMENT1);
      const raw = new Float32Array(POINTS * POINTS * 4), out = new Float32Array(POINTS * POINTS);
      gl.readPixels(0, 0, POINTS, POINTS, gl.RGBA, gl.FLOAT, raw);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      renderer.setRenderTarget(null);
      for (let k = 0; k < out.length; k++) out[k] = raw[k * 4] + raw[k * 4 + 1];
      return out;
    },
    dispose() { blockers.dispose(); relief.dispose(); lit.dispose(); reliefPass.dispose(); others.forEach((m) => m.dispose()); wholePass.dispose(); horizonPass.dispose(); skyPass.dispose(); },
  };
  return ground;
}
