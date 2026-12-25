// Fallen blocks, half sunk in the ramps of sand before the great walls, in heaps where a slab came
// down. They are what tells the eye how large everything else is. Out on the ramps none stands out more
// than about two metres, because nothing stops an aircraft there. A few as large as houses lean right
// against the wall, where nobody can fly anyway.
import { BoxGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, Vector3, type IUniform, type Texture } from "three";
import { height, slopeAt } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { driftAt, rampAt, type Drift } from "../../world/rocks";
import { rowAt } from "../../world/rockforms";
import { SPAN, ROWS, KINDS, type Sheet } from "./forms";
import { LIT_GLSL } from "./lit.glsl";
import { FACE, FACE_M, GRAIN, TILE } from "./skins";
import { RANGES } from "./walls";
import { OTHERS_GLSL, STANDS_GLSL, type Stand, type Stands } from "./stands";

const SIZE = 12, MOST = 288;
/** Blocks round each cliff. */
export const EACH = 96;
/** From this one on they are great ones at the foot of the wall, and what has broken off them. */
const GREAT = 80;
/** Seen from here on (m): great ones; a small one is gone long before, it would only be a crumb of a few pixels. */
export const BLOCKS = 1200;
const endOf = (size: number): number => Math.min(60 + size * 190, BLOCKS);
/** So much farther off they are taken up (m): what one flies until they are chosen again, and more. */
const AHEAD = 90;

const drift: Drift = { from: 0, high: 0, wide: 0 };
/** Strews some more blocks round a mountain, a quarter of a millisecond's work. True when all lie there.
 * Each: place from its axis and height, size; slot, turn, place on the sheet; slope of the sand. */
export function strew(s: Stand, sheet: Sheet, clock: number): boolean {
  const k = s.rock, out = s.blocks ??= new Float32Array(EACH * SIZE), id = Math.floor(k.seed * 1000), spin = (k.seed % 1) * Math.PI * 2;
  const slope = { x: 0, z: 0 }, shape = sheet.forms[s.layer]!.shape;
  for (const end = Math.min(EACH, s.strewn + 20); s.strewn < end; s.strewn++) {
    // They have fallen in heaps, each heap from one place of the wall: large ones have rolled farthest.
    const i = s.strewn, great = i >= GREAT, heap = great ? 7 + ((i - GREAT) >> 2) : Math.floor(i / 16), d = (n: number): number => rand2(i, n, id), first = great && (i & 3) === 0;
    const a = (rand2(heap, 9, id) + (d(1) + d(7) - 1) * (great ? first ? 0 : 0.045 : 0.055)) * Math.PI * 2, size = first ? 5 + 4.5 * d(2) : great ? 1.6 + 2.8 * d(2) : 0.7 + 6.5 * d(2) ** 3.4;
    const w = driftAt(k, a, drift), off = great ? size * (first ? 0.15 : 0.9 * d(4)) : d(4) < 0.86 ? w.wide * (0.02 + 0.50 * d(5) ** 1.6 * (0.45 + size / 9)) : w.wide * d(5), r = w.from + off, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = height(k.x + x, k.z + z) + rampAt(w, off);
    slopeAt(k.x + x, k.z + z, slope, 2);
    const fall = -2 * w.high * Math.max(0, 1 - off / w.wide) / w.wide;
    // The place in the bare form, for the shadow of the wall.
    const c = Math.cos(a - k.turn) / k.long, q = Math.sin(a - k.turn), round = (Math.atan2(q, c) - spin) / (Math.PI * 2);
    out.set([x, great ? y - size * 0.12 : y - Math.max(size * 0.30, size * 0.8 - 2), z, size, s.slot, d(6) * 6.28, round - Math.floor(round), rowAt(shape, Math.max(0.02, (y - k.foot) / s.tall)) / ROWS, slope.x + fall * Math.cos(a), slope.z + fall * Math.sin(a), 0, 0], i * SIZE);
  }
  if (s.strewn === EACH) s.scattered = clock;
  return s.strewn === EACH;
}

const VERTEX = STANDS_GLSL + OTHERS_GLSL + /* glsl */`
precision highp sampler2DArray; precision highp sampler2D;
uniform sampler2DArray uWindow;
uniform vec3 uEye, uLamp;
uniform vec2 uKind; uniform float uClock;
in vec4 aAt, aHow, aLie;
out vec3 vPos, vNormal, vOwn;
flat out vec3 vSun; // how much of the light arrives, dice, size (m)
void main() {
  int slot = int(aHow.x);
  vec4 s0 = stand(slot, 0), m = stand(slot, 1), s3 = stand(slot, 3);
  float c = cos(aHow.y), s = sin(aHow.y), flat_ = 0.62 + 0.3 * fract(aHow.y * 7.3), far = distance(vec3(s0.x + aAt.x, aAt.y, s0.y + aAt.z), uEye);
  // (The same distance as endOf above. Those that were strewn late grow out of the sand.)
  float end = min(60.0 + aAt.w * 190.0, ${BLOCKS.toFixed(1)}), size = aAt.w * (1.0 - smoothstep(end * 0.55, end, far)) * clamp((uClock - aLie.z) * 0.4, 0.0, 1.0);
  vec3 p = position * vec3(1.0 + 0.4 * fract(aHow.y * 3.1), flat_, 1.0), n = normalize(normal / vec3(1.0, flat_, 1.0));
  p = vec3(c * p.x - s * p.z, p.y + 0.2 * p.x, s * p.x + c * p.z); n = vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z);
  vOwn = p * aAt.w + aHow.y * 9.0; vNormal = n;
  vPos = vec3(s0.x + aAt.x, aAt.y - (1.0 - s3.y) * s0.w, s0.y + aAt.z) + p * size;
  // Whether the wall behind it lets the light through.
  float det = m.x * m.w - m.y * m.z;
  vec2 ray = vec2(m.w * uLamp.x - m.y * uLamp.z, m.x * uLamp.z - m.z * uLamp.x) / det;
  float rise = clamp((uLamp.y / s0.w / max(length(ray), 1e-6) - uKind.x) / (uKind.y - uKind.x), 0.0, 1.35);
  vec4 w = (textureLod(uWindow, vec3(aHow.zw, stand(slot, 2).z), 0.0) * 2.0 - 1.0) * ${SPAN.toFixed(5)};
  vec2 free = mix(w.xy, w.zw, rise);
  float to = turnOf(ray) - aHow.z * 6.283185307; to -= 6.283185307 * floor(to / 6.283185307 + 0.5);
  vSun = vec3(smoothstep(-0.05, 0.05, to - free.x) * smoothstep(-0.05, 0.05, free.y - to) * smoothstep(-9.0, 9.0, aAt.y - s3.x) * smoothstep(-0.02, 0.06, dot(normalize(vec3(-aLie.x, 1.0, -aLie.y)), uLamp)) * others(aAt.xz, aAt.y, stand(slot, 4), aHow.x), fract(aHow.y * 5.7), aAt.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform int uLevel;
in vec3 vPos, vNormal, vOwn;
flat in vec3 vSun;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal), a = abs(G);
  // Small ones show the grain of the stone, great ones its layers and hollows.
  bool top = a.y > max(a.x, a.z), aside = a.x > a.z, big = vSun.z > 2.2; vec2 q = top ? vOwn.xz : aside ? vOwn.zy : vOwn.xy;
  vec4 g = texture(uSkins, vec3(q / (big ? ${(FACE_M * 0.7).toFixed(1)} : ${TILE[1].toFixed(1)}), big ? ${FACE}.0 : ${GRAIN}.0));
  vec2 push = (g.xy - 0.498) * (big ? ${(0.9 / RANGES.face.steep).toFixed(3)} : 0.8); float pits = clamp(big ? 0.25 + g.b * 1.15 : g.b * 1.35, 0.0, 1.0), pale = big ? g.a + 0.012 : g.a;
  vec3 N = normalize(G - (top ? vec3(push.x, 0.0, push.y) : aside ? vec3(0.0, push.y, push.x) : vec3(push.x, push.y, 0.0)));
  vec3 colour = mix(vec3(0.158, 0.118, 0.094), vec3(0.440, 0.352, 0.272), clamp(0.52 + (pale - 0.5) * 1.4 + (vSun.y - 0.5) * 0.7, 0.0, 1.0)) * mix(0.55, 1.0, pits);
  colour = mix(colour, SAND, smoothstep(0.72, 0.95, G.y + (g.a - 0.5) * 0.7) * 0.75);
  float sunny = vSun.x * reaches(vPos) * (uLevel > 0 ? shaded(vPos) : 1.0);
  // (In the shade it takes a little of the colour of the sunlit sand all round, or it would lie there grey.)
  colour *= mix(vec3(1.10, 1.01, 0.90), vec3(1.0), clamp(sunny, 0.0, 1.0));
  colour *= uSunLight * sunny * rough(N, V) + around(N, 0.55 + 0.35 * G.y);
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

/** A cube broken along flat faces and then worn round by sand: soft edges, a lump here and there. */
function worn(): { at: Float32BufferAttribute; normal: Float32BufferAttribute; count: number } {
  const box = new BoxGeometry(2, 2, 2, 2, 2, 2).toNonIndexed(), p = box.getAttribute("position"), v = new Vector3(), e = new Vector3();
  const planes = Array.from({ length: 9 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 9, a = i * 2.4 + 0.9 * rand2(i, 1, 311), r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r, 0.66 + 0.30 * rand2(i, 2, 311)]; });
  const reach = (d: Vector3): number => {
    // The least of the distances to all faces, worn a little round.
    let sum = 0;
    for (const q of planes) { const c = d.x * q[0] + d.y * q[1] + d.z * q[2]; if (c > 0.05) sum += (c / q[3]) ** 13; }
    return Math.min(1.25, sum ** (-1 / 13)) + 0.035 * Math.sin(d.x * 7 + 1) * Math.sin(d.y * 6) * Math.sin(d.z * 8 + 2);
  };
  const at: number[] = [], normal: number[] = [], a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    a.copy(v).multiplyScalar(reach(v)); at.push(a.x, a.y, a.z);
    // The way it faces, from two neighbours.
    e.set(Math.abs(v.y) < 0.9 ? 0 : 1, Math.abs(v.y) < 0.9 ? 1 : 0, 0).cross(v).normalize(); b.copy(v).addScaledVector(e, 0.12).normalize(); b.multiplyScalar(reach(b)).sub(a);
    e.cross(v).normalize(); c.copy(v).addScaledVector(e, 0.12).normalize(); c.multiplyScalar(reach(c)).sub(a);
    b.cross(c).normalize(); if (b.dot(v) < 0) b.negate();
    normal.push(b.x, b.y, b.z);
  }
  box.dispose();
  return { at: new Float32BufferAttribute(at, 3), normal: new Float32BufferAttribute(normal, 3), count: at.length / 9 };
}

export interface Blocks {
  mesh: Mesh; triangles: number;
  /** Takes up those near a place in the world, and lets go of others: each long before one can see it, when it
   * has no size yet (see `endOf`). */
  choose(rocks: readonly Stand[], x: number, z: number): void;
  dispose(): void;
}

export function createBlocks(sheet: Sheet, stands: Stands, skins: Texture, shared: Record<string, IUniform>): Blocks {
  const shape = worn(), geometry = new InstancedBufferGeometry(), data = new Float32Array(MOST * SIZE), buffer = new InstancedInterleavedBuffer(data, SIZE);
  buffer.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", shape.at); geometry.setAttribute("normal", shape.normal);
  geometry.setAttribute("aAt", new InterleavedBufferAttribute(buffer, 4, 0)); geometry.setAttribute("aHow", new InterleavedBufferAttribute(buffer, 4, 4)); geometry.setAttribute("aLie", new InterleavedBufferAttribute(buffer, 4, 8));
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uSkins: { value: skins }, uOthers: { value: stands.veils }, uWindow: { value: sheet.window }, uStands: { value: stands.table }, uFeet: { value: stands.feet }, uKind: { value: [KINDS.cliff.low, KINDS.cliff.high] } } });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1; mesh.visible = false;
  const picked = new Int32Array(MOST), shown = new Int32Array(MOST);
  let count = 0;
  const self: Blocks = {
    mesh, triangles: 0,
    choose(rocks, x, z) {
      let n = 0, same = true;
      // If there are too many, the small ones have to wait until one is closer.
      for (let least = 0, tries = 0; tries < 4; tries++, least += 0.8) {
        n = 0;
        for (const s of rocks) {
          const far = Math.hypot(s.rock.x - x, s.rock.z - z);
          if (s.strewn < EACH || !s.ready || far > BLOCKS + s.wide * 1.6 + AHEAD) continue;
          for (let i = 0; i < EACH; i++) {
            const o = i * SIZE, b = s.blocks!, size = b[o + 3];
            if (size < least || Math.hypot(s.rock.x + b[o] - x, s.rock.z + b[o + 2] - z) > endOf(size) + AHEAD) continue;
            if (n < MOST) picked[n] = s.slot * EACH + i;
            n++;
          }
        }
        if (n <= MOST) break;
      }
      n = Math.min(n, MOST);
      if (n === count) for (let i = 0; i < n && same; i++) same = picked[i] === shown[i]; else same = false;
      if (same) return;
      const by = new Map(rocks.map((s) => [s.slot, s]));
      for (let i = 0; i < n; i++) { const s = by.get(Math.floor(picked[i] / EACH))!, o = picked[i] % EACH * SIZE; for (let k = 0; k < SIZE; k++) data[i * SIZE + k] = s.blocks![o + k]; data[i * SIZE + 10] = s.scattered; }
      shown.set(picked); count = n;
      if (n) { buffer.clearUpdateRanges(); buffer.addUpdateRange(0, n * SIZE); buffer.needsUpdate = true; }
      geometry.instanceCount = n; mesh.visible = n > 0; self.triangles = n * shape.count;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
  return self;
}
