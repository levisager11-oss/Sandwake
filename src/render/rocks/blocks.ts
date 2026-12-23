// Fallen blocks, half sunk, on the skirts of the great cliffs and in the sand before them. They are
// what tells the eye how large everything else is. None stands out more than about two metres.
import { BoxGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, Vector3, type IUniform, type Texture } from "three";
import { height, slopeAt } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { reach } from "../../world/rocks";
import { SPAN, WALL, ROWS, KINDS, type Sheet } from "./forms";
import { LIT_GLSL } from "./lit.glsl";
import { STANDS_GLSL, type Stand, type Stands } from "./stands";

const SIZE = 12, MOST = 360;
/** Blocks round each cliff. */
export const EACH = 180;
/** Seen from here on (m). */
export const BLOCKS = 1100;

/** Strews some more blocks round a cliff, a quarter of a millisecond's work. True when all lie there.
 * Each: place from its axis and height, size; slot, turn, place on the sheet; slope of the sand. */
export function strew(s: Stand): boolean {
  const k = s.rock, out = s.blocks ??= new Float32Array(EACH * SIZE), id = Math.floor(k.seed * 1000), spin = (k.seed % 1) * Math.PI * 2;
  const slope = { x: 0, z: 0 };
  for (const end = Math.min(EACH, s.strewn + 30); s.strewn < end; s.strewn++) {
    const i = s.strewn, d = (n: number): number => rand2(i, n, id), a = d(1) * Math.PI * 2, size = 0.9 + 5.2 * d(2) ** 2.4;
    // Most lie on the skirt, some have rolled out into the sand.
    const u = 0.02 + 0.2 * d(3), r = reach(k, a, u), rolled = d(4) < 0.35 ? d(5) ** 2 * 45 : 0, x = Math.cos(a) * (r + rolled), z = Math.sin(a) * (r + rolled);
    const sand = height(k.x + x, k.z + z), y = Math.max(rolled ? -1e9 : k.foot + u * s.tall, sand);
    // On the steep side of a dune a block lies in the same shadow as the sand.
    if (y === sand) slopeAt(k.x + x, k.z + z, slope, 2); else slope.x = slope.z = 0;
    // The place in the bare form, for the shadow of the wall.
    const c = Math.cos(a - k.turn) / k.long, q = Math.sin(a - k.turn), round = (Math.atan2(q, c) - spin) / (Math.PI * 2);
    out.set([x, y - Math.max(size * 0.25, size * 0.75 - 2), z, size, s.slot, d(6) * 6.28, round - Math.floor(round), u * WALL / ROWS, slope.x, slope.z, 0, 0], i * SIZE);
  }
  return s.strewn === EACH;
}

const VERTEX = STANDS_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uWindow;
uniform vec3 uEye, uLamp;
uniform vec2 uKind;
in vec4 aAt, aHow, aLie;
out vec3 vPos, vNormal, vOwn;
flat out vec2 vSun; // how much of the light arrives, dice
void main() {
  int slot = int(aHow.x);
  vec4 s0 = stand(slot, 0), m = stand(slot, 1), s3 = stand(slot, 3);
  float c = cos(aHow.y), s = sin(aHow.y), flat_ = 0.62 + 0.3 * fract(aHow.y * 7.3), far = distance(vec3(s0.x + aAt.x, aAt.y, s0.y + aAt.z), uEye);
  float size = aAt.w * (1.0 - smoothstep(${(BLOCKS * 0.7).toFixed(1)}, ${BLOCKS.toFixed(1)}, far));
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
  float to = atan(ray.y, ray.x) - aHow.z * 6.283185307; to -= 6.283185307 * floor(to / 6.283185307 + 0.5);
  vSun = vec2(smoothstep(-0.05, 0.05, to - free.x) * smoothstep(-0.05, 0.05, free.y - to) * smoothstep(-9.0, 9.0, aAt.y - s3.x) * smoothstep(-0.02, 0.06, dot(normalize(vec3(-aLie.x, 1.0, -aLie.y)), uLamp)), fract(aHow.y * 5.7));
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform sampler2D uGrain; uniform int uLevel;
in vec3 vPos, vNormal, vOwn;
flat in vec2 vSun;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal), a = abs(G);
  vec4 g = texture(uGrain, (a.y > max(a.x, a.z) ? vOwn.xz : a.x > a.z ? vOwn.zy : vOwn.xy) / 9.0);
  vec3 N = normalize(G - vec3(g.x - 0.5, (g.y - 0.5) * 0.7, g.x - 0.5) * 0.8);
  vec3 colour = mix(vec3(0.120, 0.110, 0.102), vec3(0.420, 0.370, 0.318), clamp(0.55 + (g.a - 0.5) * 1.2 + (vSun.y - 0.5) * 0.5, 0.0, 1.0)) * mix(0.55, 1.0, clamp(g.b * 1.35, 0.0, 1.0));
  colour = mix(colour, SAND, smoothstep(0.72, 0.95, G.y + (g.a - 0.5) * 0.7) * 0.75);
  float sunny = vSun.x * smoothstep(-0.02, 0.01, uLamp.y) * (uLevel > 0 ? shaded(vPos) : 1.0);
  colour *= uSunLight * sunny * rough(N, V) + around(N, 0.55 + 0.35 * G.y);
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

/** A cube worn down to an uneven block with flat faces. */
function worn(): { at: Float32BufferAttribute; normal: Float32BufferAttribute; count: number } {
  const box = new BoxGeometry(2, 2, 2, 2, 2, 2).toNonIndexed(), p = box.getAttribute("position"), v = new Vector3(), n = new Vector3(), e = new Vector3();
  const planes = Array.from({ length: 11 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 11, a = i * 2.4 + 0.7 * rand2(i, 1, 311), r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r, 0.74 + 0.24 * rand2(i, 2, 311)]; });
  const at: number[] = [], normal: number[] = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1.25;
    for (const q of planes) { const d = v.x * q[0] + v.y * q[1] + v.z * q[2]; if (d > 0.1) r = Math.min(r, q[3] / d); }
    at.push(v.x * r, v.y * r, v.z * r);
  }
  for (let i = 0; i < at.length; i += 9) {
    v.set(at[i + 3] - at[i], at[i + 4] - at[i + 1], at[i + 5] - at[i + 2]); e.set(at[i + 6] - at[i], at[i + 7] - at[i + 1], at[i + 8] - at[i + 2]);
    n.crossVectors(v, e).normalize();
    for (let k = 0; k < 3; k++) normal.push(n.x, n.y, n.z);
  }
  box.dispose();
  return { at: new Float32BufferAttribute(at, 3), normal: new Float32BufferAttribute(normal, 3), count: at.length / 9 };
}

export interface Blocks {
  mesh: Mesh; triangles: number;
  begin(): void;
  /** Shows those of one cliff, if they are all there. */
  add(s: Stand): void;
  end(): void;
  dispose(): void;
}

export function createBlocks(sheet: Sheet, stands: Stands, grain: Texture, shared: Record<string, IUniform>): Blocks {
  const shape = worn(), geometry = new InstancedBufferGeometry(), data = new Float32Array(MOST * SIZE), buffer = new InstancedInterleavedBuffer(data, SIZE);
  buffer.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", shape.at); geometry.setAttribute("normal", shape.normal);
  geometry.setAttribute("aAt", new InterleavedBufferAttribute(buffer, 4, 0)); geometry.setAttribute("aHow", new InterleavedBufferAttribute(buffer, 4, 4)); geometry.setAttribute("aLie", new InterleavedBufferAttribute(buffer, 4, 8));
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uGrain: { value: grain }, uWindow: { value: sheet.window }, uStands: { value: stands.table }, uFeet: { value: stands.feet }, uKind: { value: [KINDS.cliff.low, KINDS.cliff.high] } } });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1; mesh.visible = false;
  const now: (Stand | null)[] = [null, null], wanted: (Stand | null)[] = [null, null];
  let n = 0;
  const self: Blocks = {
    mesh, triangles: 0,
    begin() { n = 0; wanted.fill(null); },
    add(s) { if (s.strewn === EACH && n < wanted.length) wanted[n++] = s; },
    end() {
      if (wanted.every((w, i) => w === now[i])) return;
      let count = 0;
      wanted.forEach((w, i) => { now[i] = w; if (w) { data.set(w.blocks!, count * SIZE); count += EACH; } });
      buffer.clearUpdateRanges(); buffer.addUpdateRange(0, count * SIZE); buffer.needsUpdate = true;
      geometry.instanceCount = count; mesh.visible = count > 0; self.triangles = count * shape.count;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
  return self;
}
