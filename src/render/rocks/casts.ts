// The shadow of a wreck on the sand: thin lines that the ground's own shadows cannot know. Every beam
// is followed along the light down to the sand, a few points a picture, and what comes out is laid
// there as a soft dark band. Only the nearest wreck has one; it fades in as one comes closer.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, InterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type IUniform } from "three";
import { height } from "../../world/dunes";
import { heapAt, moundOf, type Bone, type Wreck } from "../../world/rocks";
import { LIT_GLSL } from "./lit.glsl";

/** Seen from here on (m), points at once, points worked out in one picture, numbers per corner. */
export const CASTS = 1500;
const MOST = 700, EACH = 10, SIZE = 6;

const VERTEX = /* glsl */`
uniform vec3 uFrom, uEye;
in vec3 aAt; in vec3 aHow; // across (-1 to 1), how soft its edge is (share of its width), how much light it takes away
out vec3 vPos; out vec3 vHow;
void main() {
  vPos = uFrom + aAt; vHow = aHow;
  // A little towards the eye: the sand is drawn more coarsely far away.
  float d = distance(vPos, uEye);
  vPos += (uEye - vPos) / d * min(0.25 + d * 0.004, 4.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform float uStrong;
in vec3 vPos; in vec3 vHow;
out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to);
  // The share of the light here that comes straight from the sun or the moon.
  vec3 sun = uSunLight * max(uLamp.y, 0.0) * 0.85 * reaches(vPos), sky = max(uSky0 + uSkyY, 0.0) * 0.36;
  float share = (sun.r + sun.g + sun.b) / max(sun.r + sun.g + sun.b + sky.r + sky.g + sky.b, 1e-6);
  float dark = (1.0 - smoothstep(1.0 - 2.0 * vHow.y, 1.0, abs(vHow.x))) * vHow.z * share * uStrong * smoothstep(0.03, 0.12, uLamp.y);
  dark *= exp(-0.6 * stormMurk(-to / dist, dist));
  oColour = vec4(airLight(-to / dist) * (1.0 - left(vPos, dist)) * dark, dark);
}
`;

export interface Casts {
  mesh: Mesh;
  /** The nearest wreck (or none), how far it is, and the light. `shade`: height up to which dunes shade a place. */
  update(w: Wreck | null, far: number, origin: { x: number; z: number }, light: Vector3, shade: () => number, dt: number): void;
  dispose(): void;
}
interface Point { x: number; y: number; z: number; r: number; last: number; next: number }

export function createCasts(shared: Record<string, IUniform>): Casts {
  const data = new Float32Array(MOST * 2 * SIZE), buffer = new InterleavedBuffer(data, SIZE), geometry = new BufferGeometry(), index = new BufferAttribute(new Uint16Array(MOST * 6), 1);
  buffer.setUsage(DynamicDrawUsage); index.setUsage(DynamicDrawUsage); geometry.setIndex(index);
  geometry.setAttribute("aAt", new InterleavedBufferAttribute(buffer, 3, 0)); geometry.setAttribute("aHow", new InterleavedBufferAttribute(buffer, 3, 3));
  const uStrong = { value: 0 }, uFrom = { value: [0, 0, 0] };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uStrong, uFrom }, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1.5; mesh.visible = false;
  let now: Wreck | null = null, points: Point[] = [], at = 0, whole = false, strong = 0, last = 0, top = -1e4;
  const from = new Vector3();
  /** Where each point falls, from the middle of the wreck. */
  const falls = new Float32Array(MOST * 4);

  /** Takes up a wreck: its beams as chains of points, so that a rib throws one band and not six. */
  function take(w: Wreck): void {
    points = []; at = 0; whole = false; strong = 0;
    let before: Bone | null = null;
    const list: number[] = [];
    for (const b of w.bones) {
      if (points.length + 3 > MOST) break;
      const on = before && before.bx === b.ax && before.by === b.ay && before.bz === b.az && before.part === b.part;
      if (!on) points.push({ x: b.ax, y: b.ay, z: b.az, r: b.r, last: -1, next: -1 });
      for (const t of b.part === "strake" ? [1] : [0.5, 1]) {
        const i = points.length;
        points.push({ x: b.ax + (b.bx - b.ax) * t, y: b.ay + (b.by - b.ay) * t, z: b.az + (b.bz - b.az) * t, r: b.r, last: i - 1, next: -1 });
        points[i - 1].next = i;
        const p = (i - 1) * 2, q = i * 2;
        list.push(p, q, p + 1, p + 1, q, q + 1);
      }
      before = b;
    }
    (index.array as Uint16Array).set(list); index.needsUpdate = true;
    geometry.setDrawRange(0, list.length);
  }

  return {
    mesh,
    update(w, far, origin, L, shade, dt) {
      // Another one is nearer now: the shadow of the last one fades before that of the new one appears.
      if (w !== now && now && w && strong > 0 && far < CASTS) { strong = Math.max(0, strong - dt * 2); uStrong.value = strong * last; uFrom.value = [now.x - origin.x, now.y, now.z - origin.z]; if (strong > 0) return; }
      if (w !== now) { now = w; if (w) take(w); }
      // The light has leapt to another place in the sky: what lies there is no longer true.
      if (L.dot(from) < 0.99) { at = 0; whole = false; strong = 0; }
      from.copy(L);
      if (!w) { mesh.visible = false; return; }
      uFrom.value = [w.x - origin.x, w.y, w.z - origin.z];
      strong = Math.min(1, strong + (whole ? dt * 1.2 : 0));
      last = Math.min(1, Math.max(0, (CASTS - far) / 400)); uStrong.value = strong * last;
      mesh.visible = uStrong.value > 0 && L.y > 0.03;
      if (L.y < 0.03) return;
      const m = moundOf(w), ground = (x: number, z: number): number => height(x, z) + heapAt(w, x - m.x, z - m.z);
      let round = false;
      for (let n = 0; n < EACH; n++) {
        if (at === 0) top = shade();
        const p = points[at], o = at * 4;
        // Down along the light until it meets the sand.
        let s = Math.max(0, (p.y - ground(p.x, p.z)) / L.y);
        if (s > 0) for (let k = 0; k < 4; k++) s = Math.max(0, 0.35 * s + 0.65 * (p.y - ground(p.x - L.x * s, p.z - L.z * s)) / L.y);
        s = Math.min(s, 260);
        const x = p.x - L.x * s, z = p.z - L.z * s, y = ground(x, z);
        falls[o] = x - w.x; falls[o + 1] = y - w.y; falls[o + 2] = z - w.z; falls[o + 3] = s;
        if (++at === points.length) { at = 0; whole = round = true; }
      }
      // The bands between the points, once all of them have been followed again.
      if (!round) return;
      for (let i = 0; i < points.length; i++) {
        const p = points[i], a = (p.last < 0 ? i : p.last) * 4, b = (p.next < 0 ? i : p.next) * 4, o = i * 4, dx = falls[b] - falls[a], dz = falls[b + 2] - falls[a + 2], l = Math.hypot(dx, dz) || 1;
        // The farther it falls the softer its edge.
        const soft = 0.25 + falls[o + 3] * 0.006, half = p.r * 0.9 + soft, lit = Math.min(1, Math.max(0, (falls[o + 1] + w.y - top) / 10 + 0.5)) * Math.min(1, p.r * 1.8 / half);
        for (let e = 0; e < 2; e++) {
          const v = (i * 2 + e) * SIZE, side = e ? 1 : -1;
          data[v] = falls[o] - dz / l * half * side; data[v + 1] = falls[o + 1]; data[v + 2] = falls[o + 2] + dx / l * half * side;
          data[v + 3] = side; data[v + 4] = Math.min(0.5, soft / half); data[v + 5] = lit;
        }
      }
      buffer.clearUpdateRanges(); buffer.addUpdateRange(0, points.length * 2 * SIZE); buffer.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
