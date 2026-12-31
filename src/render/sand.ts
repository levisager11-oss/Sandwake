// Draws the dune sea: a net of points over every ring, and the look of the sand on it.
import { BufferGeometry, Float32BufferAttribute, Frustum, GLSL3, Matrix4, Mesh, ShaderMaterial, type Object3D, Vector2, Vector3, Vector4, type IUniform, type PerspectiveCamera } from "three";
import { CELLS, cellOf, FINE, POINTS, RINGS, STEP } from "./clipmap";
import { GRIT, PEBBLES } from "./close";
import { CLAY, type Detail } from "./detail";
import { figureUniforms } from "./figure";
import type { Ground } from "./ground";
import { LEVEL, SPAN } from "./onto";
import { createCovers, createPieces, type Covers } from "./covers";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { BORDERS_GLSL } from "./lands.glsl";
import { stoneUniforms } from "./cliff.glsl";
import { fallHere } from "./falls.glsl";
import { saltUniforms } from "./salt.glsl";
import { FRAGMENT, SKIMS } from "./sand.glsl";
import { CRESTS, tideUniforms } from "./strand.glsl";
import { sunUniforms } from "./scatter/sun";
import type { Quality } from "./stage";
import { trodUniforms } from "./tracks";
import { RODS } from "./whale/shade.glsl";
import { height, slopeAt, WIND } from "../world/dunes";
import { depthOf, HOME, LANDS } from "../world/lands";
import { newSwell, SWELL_GLSL, type Swell } from "../world/swell";

const NET = /* glsl */`
const int POINTS = ${POINTS}, FINE = ${FINE}, RINGS = ${RINGS};
uniform highp sampler2DArray uSlopes, uShape;
uniform ivec4 uStart[RINGS]; // first cell drawn (xy) and how far the hole in the middle is off (zw)
uniform vec3 uAt[RINGS];     // where that cell lies in the scene, and the width of a cell
uniform vec3 uEye;
uniform float uSide, uMorph0, uMorph1, uFloor;
uniform int uInner;
in vec3 aBlock;

// A point of the net. The two points on both sides of a crest move onto it, so that it is a clean
// line whichever way it runs, and not a row of teeth. The same at the rim and the foot of a wall: or it would have
// another shape in each ring, and move while one comes nearer.
// (In another land the last answer is what is told of the place, see gTold in lands.glsl.ts.)
// (Which of them it is, is counted in data points, of which each cell has two along each side.)
bool gLand = false; // whether another land is alone at the point asked for last,
vec2 gLean = vec2(0.0); // and how the ground slopes round it
float gTall = 0.0; // in the canyon, and only far out: how high the slope of the shelf is there (m)
vec3 place(int ring, ivec2 which, vec2 at, float wide, out vec2 lay) {
  ivec3 k = ivec3(which & (POINTS - 1), ring);
  vec4 shape = texelFetch(uShape, k, 0), s = texelFetch(uSlopes, k, 0);
  gLand = shape.w < 0.0;
#ifdef LAND
  lay = s.zw; gLean = vec2(0.0);
  // (As the next coarser ring has it: so it tells of as much ground as the triangles of this one cover. Needed only far out, see "wideNet" in cliff.glsl.ts.)
  if (gLand && ring > 3) gLean = texelFetch(uSlopes, ring < RINGS - 1 ? ivec3((which >> 1) & (POINTS - 1), ring + 1) : k, 0).xy;
#if LAND == ${LANDS.indexOf("canyon")}
  // (The point beside each of the net has room for that, for it never moves: see "other" in ground.ts.)
  if (gLand && ring > 3) gTall = texelFetch(uShape, ivec3((which + ivec2(1, 0)) & (POINTS - 1), ring), 0).z;
#endif
#else
  lay = vec2(0.0);
#endif
  if (shape.w < -4000.0) return vec3(at.x, shape.x + shape.y, at.y);
  if (shape.w < 0.0) {
    float c = -shape.w - 1.0, far = floor(c * 0.0625), a = (c - 16.0 * far) * 0.19634954084936207;
    vec2 go = vec2(cos(a), sin(a)) * (far / 63.5 - 1.0) * ${SPAN.toFixed(3)} * wide;
    return vec3(at.x + go.x, shape.x + shape.y + shape.z, at.y + go.y);
  }
  // Two small numbers in one: what lies there, and how far up on its dune.
  lay.y = floor(shape.w / 32.0);
  lay = vec2((shape.w - 32.0 * lay.y) / 15.0 - 1.0, lay.y / 31.0);
  vec3 p = vec3(at.x, shape.x + shape.y, at.y);
  float jump = length(s.zw);
  if (jump > 0.03) {
    vec2 n = -s.zw / jump;
    float point = wide / float(FINE), near = shape.z * 4.0 * point;
    vec2 go = abs(n.x) > abs(n.y) ? vec2(-near / n.x, 0.0) : vec2(0.0, -near / n.y);
    if (abs(go.x) + abs(go.y) < wide) {
      // Its height there: from a little way upwind, where the sand is smooth, up to the edge.
      float back = 1.3 * point;
      vec3 uv = vec3((vec2(k.xy) + (go - n * back) / point + 0.5) / float(POINTS), float(ring));
      vec4 h = textureLod(uShape, uv, 0.0), u = textureLod(uSlopes, uv, 0.0);
      p.xz += go;
      p.y = h.x + h.y + dot(u.xy - u.zw, n) * back;
    }
  }
  return p;
}
`;

const VERTEX = NET + /* glsl */`
#ifdef LAND
out highp vec4 vClip;
centroid out vec2 vLean; // how the ground slopes round there, as far as a triangle reaches: only far out
#if LAND == ${LANDS.indexOf("canyon")}
centroid out float vTall;
#endif
#ifndef ALONE
out float vDeep; // how far inside its border the place lies (m)
#endif
#endif
#ifndef ALONE
${STEEP_NOISE_GLSL}${BORDERS_GLSL}
uniform vec2 uOrigin;
// How far the points of a place follow the rule for walls (see below). At the border of the canyon and of the coast the dunes lie under them for two and a half kilometres, and both have to be the very same surface:
// so both ask this. (One of them followed that rule and the other did not: the sand stood through the grass in jagged patches, and through a cliff in triangles as high as itself.)
float walled(vec2 at) { vec4 d = depths(at + uOrigin); return smoothstep(0.0, 300.0, max(d[${LANDS.indexOf("canyon")}], d[${LANDS.indexOf("coast")}])); }
#endif
invariant gl_Position; // where a land begins it is drawn over the dunes, in the very same places
centroid out vec3 vPos;
centroid out vec2 vRingUv;
out vec2 vGround;
centroid out float vMorph;
centroid out vec2 vLay;
flat out int vRing;
out float vRegion;
uniform vec2 uWrap[RINGS];
uniform int uReady; // the finest ring that holds anything yet
uniform sampler2D uVeil; uniform vec2 uWind, uTile[14];
uniform vec4 uTide;

// The hole in the middle follows the ring inside it, which moves in smaller steps: so now and then a ring has to lie a cell further on, and all of it does. Only its outermost row stays, two cells wide then on
// one side and nothing on the other: there every point has slid onto one of the next ring anyway. (Were only the edge of the hole moved, the squares along it would be two cells wide. In the middle of such a one
// lies a data point that knows of no edge, see \`other\` in ground.ts: a rim that passes by there would have a row of teeth, one for each square.)
#if defined(SWELLS) && !defined(LAND)
${SWELL_GLSL}#endif
int moved(int i, int off, int end) { return i == 0 || i == end ? i : clamp(i + off, 0, end); }
ivec2 fitted(ivec2 i, int ring) { return ring > uInner ? ivec2(moved(i.x, uStart[ring].z, int(uSide)), moved(i.y, uStart[ring].w, int(uSide))) : i; }

void main() {
  int ring = int(aBlock.z);
  float wide = uAt[ring].z;
  ivec2 i = fitted(ivec2(floor(position.xz + aBlock.xy)), ring);
  ivec2 cell = uStart[ring].xy + i, which = cell * FINE;
  vec2 at = uAt[ring].xy + vec2(i) * wide;
#ifdef LAND
  // Where another land is alone each square has a point in its middle as well: cliffs run every way, not only along the diagonal that suits the dunes.
  bool middle = fract(position.x) > 0.25;
  if (middle) { ivec2 to = fitted(ivec2(floor(position.xz + aBlock.xy)) + 1, ring); which = uStart[ring].xy * FINE + i + to; at = uAt[ring].xy + vec2(i + to) * 0.5 * wide; }
#endif
  vec2 off = abs(at - uEye.xz);
  float far = max(max(off.x, off.y), uFloor) / wide;
  float k = clamp((far - uMorph0) / (uMorph1 - uMorph0), 0.0, 1.0);
  vec3 p = place(ring, which, at, wide, vLay);
  vec2 lean = gLean; float tall = gTall;
  if (k > 0.0 && ring < RINGS - 1) {
    // Towards its edge a ring turns into the coarser one that follows: of four squares three shrink to nothing, and the fourth becomes one of those.
    ivec2 odd = cell & 1, from = cell - odd, next = from, or_ = from;
    if (gLand) {
      // Where another land is alone each point lies on a line of the coarser net, between two of its points, and may go to either: no gap can open. It goes to the one that is about as high as itself, or
      // the rim of a wall would sink halfway to its foot wherever a point of the one slides to a point of the other.
      or_ = from + 2 * odd;
      // The one between four of them: in a crossed net it stays, for there is a point of the coarser one as well. In the other it goes along the diagonal. (Where two pieces meet that may be crossed and not they have to agree: there it stays.)
      if (odd.x + odd.y == 2) { ivec2 part = ivec2(position.xz) % (int(uSide) / 4); if (position.y > 0.5 || part.x == 0 || part.y == 0) next = or_ = cell; else { next = from + ivec2(2, 0); or_ = from + ivec2(0, 2); } }
    }
#ifdef LAND
    if (middle) { next = from + 1; or_ = from + 2 * odd; }
#endif
    vec2 lay, lay2; vec3 q = place(ring + 1, next, uAt[ring].xy + vec2(next - uStart[ring].xy) * wide, wide * 2.0, lay);
    vec2 leans = gLean;
    if (or_ != next) { vec3 o = place(ring + 1, or_, uAt[ring].xy + vec2(or_ - uStart[ring].xy) * wide, wide * 2.0, lay2); if (abs(o.y - p.y) + 1.5 < abs(q.y - p.y)) { q = o; lay = lay2; leans = gLean; } }
    float go = k;
    // Where there are walls: first those that keep their height, then the others. For where the squares are larger a wall sends other points to each of its edges, and what is on the rim here may be at the foot of the upper wall there: were all of
    // them to go at once, the rim would lose its points before the new ones have come, and little nicks would hang along it.
#if !defined(ALONE)
    // (Only where such a border is do the dunes ask at all: whoever lists the pieces says so, with half a ring more.)
    float walls = fract(aBlock.z) > 0.25 ? walled(p.xz) : 0.0;
#elif LAND == ${LANDS.indexOf("canyon")} || LAND == ${LANDS.indexOf("coast")}
    const float walls = 1.0;
#else
    const float walls = 0.0;
#endif
    if (walls > 0.0) go = mix(k, clamp(2.0 * k - smoothstep(${LEVEL[0].toFixed(1)}, ${LEVEL[1].toFixed(1)}, abs(q.y - p.y)), 0.0, 1.0), walls);
    p = mix(p, q, go); vLay = mix(vLay, lay, go); lean = mix(lean, leans, go);
  }
#if defined(LAND) && defined(ALONE)
#if LAND == ${LANDS.indexOf("coast")}
  // The water in a bay: from afar the net lies as high as that, a little under it as long as one can see both.
  if (vLay.y < ${CRESTS.toFixed(1)} && vLay.x < 900.0) p.y += max(uTide.x - 0.12 - p.y, 0.0) * smoothstep(uTide.z, uTide.z + uTide.w, distance(p, uEye));
#endif
#endif
#if defined(SWELLS) && !defined(LAND)
  if (swells(p.xz)) p.y += swellAt(p.x, p.z);
#endif
  // It is shaded with what the next finer ring knows, which reaches as far as this one is drawn: what comes into the
  // picture anew is then twice as far away. (The finest that is ready serves two rings, and between them nothing changes.)
  int fine = max(ring - 1, uReady);
  vPos = p; vGround = p.xz; vRing = fine; vMorph = ring > uReady ? k : 0.0;
#ifndef LAND
  // The desert is not the same everywhere: red sand from old stone here, nearly white there, ten kilometres apart.
  vec2 land = vec2(p.z * uWind.x - p.x * uWind.y, dot(p.xz, uWind)) / 9700.0 + uTile[11];
  vRegion = textureLod(uVeil, land, 3.0).y * 0.7 + textureLod(uVeil, land + 0.37, 3.0).x * 0.3;
#endif
  // (No farther out than that ring reaches: beyond it the data begins again from the other side. Only the widest net has points there, where they have moved onto an edge.)
  float held = ${(CELLS / 2 - STEP / 2 - 0.5).toFixed(1)} * uAt[fine].z;
  vRingUv = (clamp(p.xz, uEye.xz - held, uEye.xz + held) + uWrap[fine]) / (uAt[fine].z / float(FINE)) / float(POINTS) + 0.5 / float(POINTS);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
#ifdef LAND
  vClip = gl_Position; vLean = lean;
#if LAND == ${LANDS.indexOf("canyon")}
  vTall = tall;
#endif
#ifndef ALONE
  vDeep = depths(p.xz + uOrigin)[LAND];
#endif
#endif
}
`;

/** The wave that goes through the sand (src/world/swell.ts), in the scene's own metres. */
export const swellUniforms = { uSwellA: { value: new Vector4() }, uSwellB: { value: new Vector2() }, uDentA: { value: [new Vector4(), new Vector4()] }, uDentB: { value: [new Vector4(), new Vector4()] },
  /** And its body, as rods: see whale/shade.glsl.ts. */ uRodA: { value: Array.from({ length: RODS }, () => new Vector4()) }, uRodB: { value: Array.from({ length: RODS }, () => new Vector4()) }, uRodG: { value: Array.from({ length: RODS / 4 }, () => new Vector4()) }, uWhaleAt: { value: new Vector4() } };
/** For the measurement alone: what of the whale the sand is not told, to learn what it costs. */
export const left = { wave: false, rods: false }; const CALM = newSwell();
/** Tells the sand how the wave stands now, `origin`: the middle of the scene in the world. */
export function tellSwell(s0: Swell, origin: { x: number; z: number }): void {
  const s = left.wave ? CALM : s0;
  const u = swellUniforms; u.uSwellA.value.set(s.x - origin.x, s.z - origin.z, Math.sin(s.way), Math.cos(s.way)); u.uSwellB.value.set(s.bend, s.high); s.dents.forEach((d, k) => { u.uDentA.value[k].set(d.x - origin.x, d.z - origin.z, Math.sin(d.way), Math.cos(d.way)); u.uDentB.value[k].set(d.long, d.wide, d.deep, d.rim); });
}

export interface Sand {
  mesh: Mesh;
  /** The other lands. */
  covers: Covers;
  material: ShaderMaterial;
  uniforms: Record<string, IUniform>;
  /** Triangles sent to the graphics card for the last picture. */
  triangles: number;
  /** Cells along each side of the net: how fine the shape is drawn. */
  setSide(side: number): void;
  /** How much close-up detail: 0 none, 1 and more all of it. */
  setLevel(level: Quality): void;
  /** Something flies at this world place. Where it passes low over a slip face, sand breaks loose. */
  skim(x: number, y: number, z: number, origin: { x: number; z: number }, t: number): void;
  /** Chooses what to draw for this picture. `floor` is the height of the sand under the eye. */
  /** `close`: how much one is to see of what only a walker sees, 0 to 1. */
  update(ground: Ground, camera: PerspectiveCamera, origin: { x: number; z: number }, floor: number, t: number, close: number): void;
  dispose(): void;
}

/** A square of cells with x and z from 0 to `n`, cut along the diagonal most crests follow; or crossed, with a point in the middle of each (then y is 1: so the shader knows). */
function block(n: number, middles = false): BufferGeometry {
  const g = new BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) at.push(x, middles ? 1 : 0, z);
  if (middles) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) at.push(x + 0.5, 1, z + 0.5);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const a = z * (n + 1) + x, b = a + n + 1, m = (n + 1) * (n + 1) + z * n + x;
    if (middles) index.push(a, m, a + 1, a + 1, m, b + 1, b + 1, m, b, b, m, a);
    else index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

/** No dune is higher than this, and nothing in the other lands than that (m). */
const TALLEST = 480, TALLER = 960;
const MAX_BLOCKS = 16 + 12 * RINGS;
const TILES = [7.9, 83, 790, 1370];


export function createSand(ground: Ground, detail: Detail, shared: Record<string, IUniform>, build: (things: Object3D) => Promise<unknown> = async () => {}, sees: Record<string, IUniform> = {}): Sand {
  const start = new Int32Array(RINGS * 4), at = new Float32Array(RINGS * 3), wrapAt = new Float32Array(RINGS * 2), up = new Float32Array(RINGS * 2);
  const tiles = new Float32Array(28);
  const uniforms: Record<string, IUniform> = {
    ...shared, ...sees, ...saltUniforms, ...stoneUniforms, ...fallHere, ...tideUniforms, ...sunUniforms(), ...figureUniforms, ...trodUniforms,
    uSlopes: { value: ground.slopes }, uShape: { value: ground.shape }, uLight: { value: ground.light },
    uRipples: { value: detail.ripples }, uVeil: { value: detail.veil }, uCrust: { value: detail.crust }, uSlides: { value: detail.slides }, uWaves: { value: detail.waves }, uGrit: { value: detail.grit }, uPebbles: { value: detail.pebbles }, uNear: { value: 0 },
    uStart: { value: start }, uAt: { value: at }, uWrap: { value: wrapAt }, uUp: { value: up },
    uPoint: { value: Array.from({ length: RINGS }, (_, i) => cellOf(i) / FINE) },
    uEye: { value: new Vector3() }, uSide: { value: 0 }, uMorph0: { value: 0 }, uMorph1: { value: 1 }, uFloor: { value: 0 }, uInner: { value: 0 }, uReady: { value: 0 },
    uOrigin: { value: [0, 0] }, uBlend: { value: 0 }, uTime: { value: 0 }, uFar: { value: 1 }, uWind: { value: [WIND.x, WIND.z] }, uTile: { value: tiles },
    uLevel: { value: 2 }, uSkim: { value: Array.from({ length: SKIMS }, () => new Vector4(0, 0, 0, 0)) }, uSkimming: { value: 0 },
  };
  // Two of them: one for flying, and one that also knows what sand is like from a walker's eyes. Behind mere questions all
  // that would still make the first one longer, and some cards work out both sides of a question.
  // (Both know of the whale; the other lands do not, for it never swims there.)
  Object.assign(uniforms, swellUniforms);
  const make = (defines: Record<string, string>): ShaderMaterial => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { SWELLS: "", ...defines } });
  const material = make({}), fine = make({ CLOSE_BY: "" });
  const own = createPieces(material, MAX_BLOCKS), { mesh } = own, covers = createCovers(VERTEX, uniforms, MAX_BLOCKS, RINGS - 1, build);
  let side = 0;
  mesh.add(covers.group);
  // (Never seen: it is there so that the second one is built with the scene. Built apart from it, it would lack the lights' part and be built again when one first sets down.)
  const ghost = new Mesh(new BufferGeometry().setAttribute("position", new Float32BufferAttribute([0, 0, 0], 3)), fine);
  ghost.visible = false; mesh.add(ghost);
  mesh.renderOrder = 0.1; // after all that stands before it: what they cover is not worked out
  const frustum = new Frustum(), m = new Matrix4(), slope = { x: 0, z: 0 };
  const skims = Array.from({ length: SKIMS }, () => ({ x: 0, z: 0, t: 0, strong: 0 }));
  // Rings start on even cells: they stand still while the eye moves, and jump by two.
  const startOf = (eye: number, ring: number): number => 2 * Math.round((eye / cellOf(ring) - side / 2) / 2);

  /** Whether a box can be in the picture. */
  function seen(x0: number, z0: number, w: number, y1: number): boolean {
    for (const p of frustum.planes) {
      const n = p.normal;
      if (n.x * (n.x > 0 ? x0 + w : x0) + n.y * (n.y > 0 ? y1 : 0) + n.z * (n.z > 0 ? z0 + w : z0) + p.constant < 0) return false;
    }
    return true;
  }

  const sand: Sand = {
    mesh, covers, material, uniforms, triangles: 0,
    setSide(n) {
      if (n === side) return;
      side = n;
      const b = block(side / 4);
      own.shape(b); covers.shape(b, block(side / 4, true));
      uniforms.uSide.value = side;
      uniforms.uMorph1.value = side / 2 - 3;
      uniforms.uMorph0.value = side / 2 * 0.66;
    },
    setLevel(level) { uniforms.uLevel.value = level; },
    skim(x, y, z, origin, t) {
      const low = Math.max(0, 1 - (y - height(x, z)) / 16);
      if (low > 0 && (t < skims[0].t || t - skims[0].t > 0.16 || skims[0].strong === 0)) {
        slopeAt(x, z, slope);
        const steep = Math.hypot(slope.x, slope.z);
        if (steep > 0.45) { const s = skims.pop()!; s.x = x; s.z = z; s.t = t; s.strong = Math.min(1, low * 1.6); skims.unshift(s); }
      }
      let any = 0;
      skims.forEach((s, i) => {
        const age = t - s.t, on = age < 0 ? 0 : s.strong * Math.min(1, age * 5) * Math.max(0, 1 - age / 4.5);
        if (on === 0 && age > 0.2) s.strong = 0;
        (uniforms.uSkim.value as Vector4[])[i].set(s.x - origin.x, s.z - origin.z, Math.max(0, age), on);
        any = Math.max(any, on);
      });
      uniforms.uSkimming.value = any;
    },
    update(ground, camera, origin, floor, t, close) {
      const eye = camera.position, ex = eye.x + origin.x, ez = eye.z + origin.z, q = side / 4;
      (uniforms.uEye.value as Vector3).copy(eye);
      uniforms.uTime.value = t % 3000;
      uniforms.uBlend.value = ground.blend;
      // From high up the finest rings are not needed.
      const above = Math.max(0, eye.y - floor) * 0.8;
      uniforms.uFloor.value = above;
      const low = Math.min(1, Math.max(0, (6 - eye.y + floor) / 3));
      uniforms.uNear.value = low * low * (3 - 2 * low) * close;
      mesh.material = uniforms.uNear.value > 0 ? fine : material;
      let inner = ground.finest;
      uniforms.uReady.value = inner;
      while (inner < RINGS - 3 && above / cellOf(inner) >= side / 2 - 3) inner++;
      uniforms.uInner.value = inner;
      let last = RINGS - 1;
      while (last > 0 && side / 2 * cellOf(last - 1) > 15000) last--;
      uniforms.uFar.value = Math.min(side / 2 * cellOf(last), 16500);

      for (let i = 0; i < RINGS; i++) {
        const c = cellOf(i), x = startOf(ex, i), z = startOf(ez, i), span = POINTS / FINE * c;
        start[i * 4] = x; start[i * 4 + 1] = z;
        if (i > 0) {
          start[i * 4 + 2] = start[i * 4 - 4] / 2 - x - q;
          start[i * 4 + 3] = start[i * 4 - 3] / 2 - z - q;
        }
        at[i * 3] = x * c - origin.x; at[i * 3 + 1] = z * c - origin.z; at[i * 3 + 2] = c;
        const wx = origin.x - Math.floor(origin.x / span) * span, wz = origin.z - Math.floor(origin.z / span) * span;
        wrapAt[i * 2] = wx; wrapAt[i * 2 + 1] = wz;
      }
      // From a ring's texture into the next one: half the scale, and moved by where each begins.
      for (let i = 0; i < RINGS - 1; i++) for (const k of [0, 1]) {
        const c = cellOf(i), a = wrapAt[i * 2 + k] / (CELL_SPAN * c), b = wrapAt[i * 2 + 2 + k] / (CELL_SPAN * c * 2);
        up[i * 2 + k] = b - a * 0.5 + 0.25 / POINTS;
      }
      const s0 = origin.x * WIND.x + origin.z * WIND.z, c0 = origin.z * WIND.x - origin.x * WIND.z;
      TILES.forEach((size, i) => {
        // The third size of ripples lies a little askew.
        const a = i === 2 ? 0.97815 * c0 - 0.20791 * s0 : c0, b = i === 2 ? 0.20791 * c0 + 0.97815 * s0 : s0;
        tiles[i * 2] = a / size - Math.floor(a / size); tiles[i * 2 + 1] = b / size - Math.floor(b / size);
      });
      // (The broad clouds are moved so that the first flight begins over sand that changes.)
      tiles[6] += 0.5; tiles[7] += 0.3;
      const part = (a: number): number => a - Math.floor(a);
      tiles[8] = part(c0 / 47); tiles[9] = part(s0 / 260); tiles[10] = part(c0 / 2.1); tiles[11] = part(s0 / 2.1);
      tiles[12] = part(c0 / 11); tiles[13] = part(s0 / 11); tiles[14] = part(s0 / 118); tiles[15] = part(c0 / 118); tiles[16] = part(c0 / CLAY); tiles[17] = part(s0 / CLAY);
      tiles[18] = part(c0 / 44); tiles[19] = part(s0 / 62); tiles[20] = part(c0 / 139); tiles[21] = part(s0 / 205); tiles[22] = part(c0 / 9700); tiles[23] = part(s0 / 9700);
      tiles[24] = part(c0 / GRIT); tiles[25] = part(s0 / GRIT); tiles[26] = part(c0 / PEBBLES); tiles[27] = part(s0 / PEBBLES);

      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      uniforms.uOrigin.value = [origin.x, origin.z];
      // Dunes are only looked for in the mirror where there are any near by.
      const deep = depthOf("salt", ex, ez);
      saltUniforms.uShores.value = Math.min(1, Math.max(0, (9500 - deep) / 2500));
      saltUniforms.uDeep.value = [deep, (depthOf("salt", ex + 1500, ez) - depthOf("salt", ex - 1500, ez)) / 3000, (depthOf("salt", ex, ez + 1500) - depthOf("salt", ex, ez - 1500)) / 3000];
      covers.follow(ex, ez);
      const tall = Math.max(Math.abs(ex), Math.abs(ez)) + 17000 < HOME ? TALLEST : TALLER;
      const fall = fallHere.uFallHere.value, mouth = fall.w > 0 && fallHere.uFallWay.value.w > 0.5;
      covers.hole = mouth ? { x: fall.x + origin.x, z: fall.z + origin.z, r: 26 } : null;
      own.begin(); covers.begin();
      for (let i = inner; i <= last; i++) {
        const c = cellOf(i);
        for (let bz = 0; bz < 4; bz++) for (let bx = 0; bx < 4; bx++) {
          if (i > inner && bx > 0 && bx < 3 && bz > 0 && bz < 3) continue;
          // (Points may lie outside of their piece: the ring is a cell further on now and then, and onto the rim of a wall they come from up to 1.6 cells away.)
          if (!seen(at[i * 3] + (bx * q - 3) * c, at[i * 3 + 1] + (bz * q - 3) * c, (q + 6) * c, tall)) continue;
          if (covers.sort((start[i * 4] + bx * q - 2) * c, (start[i * 4 + 1] + bz * q - 2) * c, (q + 4) * c, bx * q, bz * q, i)) own.add(bx * q, bz * q, covers.walled ? i + 0.5 : i);
        }
      }
      own.end(); covers.end();
      sand.triangles = (own.count + covers.drawn) * q * q * 2;
    },
    dispose() { own.dispose(); covers.dispose(); material.dispose(); fine.dispose(); },
  };
  return sand;
}

const CELL_SPAN = POINTS / FINE;
