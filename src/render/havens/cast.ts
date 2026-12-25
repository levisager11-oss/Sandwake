// The shadows of a haven: once in a while it is drawn as the light sees it, only as heights towards
// the light. Its own things go into one channel, the mountains round it, built coarsely, into the
// other: those throw soft shadows from far away, and must not shade what is cut into them.
import { BufferAttribute, BufferGeometry, Camera, CustomBlending, GLSL3, HalfFloatType, LinearFilter, MaxEquation, Mesh, OneFactor, RGBAFormat, Scene, ShaderMaterial, Vector3, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";
import { height } from "../../world/dunes";
import { reach } from "../../world/rocks";
import { drawInto, fill } from "../passes";
import type { Site } from "./site";

/** Directions and heights at which a mountain is measured. */
const ROUND = 72, UP = 18, BODIES = 10;

export interface Cast {
  uniforms: Record<string, IUniform>;
  /** The mountains round a haven, for the light only. */
  mountains(s: Site): Generator<void, BufferGeometry>;
  /** Draws the haven and whoever lives there as the light sees them now. */
  draw(renderer: WebGLRenderer, solid: BufferGeometry, rocks: BufferGeometry, living: readonly Mesh[], corners: { start: number; count: number }, s: Site, light: Vector3, at: { x: number; z: number }): void;
  /** Follows the scene's zero point. */
  follow(s: Site | null, at: { x: number; z: number }): void;
  /** How much of the shadows is seen, 0 to 1. */
  strength(share: number): void;
  setSize(size: number): void;
  readonly of: Site | null;
  dispose(): void;
}

/** Up to which height the dunes towards the light shade a place, or whatever ground there is; only what lies farther away than `from` (m). */
export function duneShade(x: number, z: number, L: Vector3, from = 70): number {
  const flat = Math.hypot(L.x, L.z), rise = L.y / Math.max(flat, 1e-3);
  if (rise > 0.75) return -1e4;
  let top = -1e4;
  for (let d = from, n = 0; n < 16; n++, d *= 1.27) top = Math.max(top, height(x + L.x / flat * d, z + L.z / flat * d) - d * Math.max(rise, 0));
  return top;
}

/** The rock on which a lighthouse stands, built coarsely round the middle of its village: it shades what hangs down its other side. */
function* rockUnder(s: Site): Generator<void, BufferGeometry> {
  const N = 36, rows = [0, 40, 70, 90, 100, 110, 120, 132, 146, 164, 190, 230], at = new Float32Array(rows.length * (N + 1) * 3), index: number[] = []; let n = 0;
  for (const [j, r] of rows.entries()) for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r, [wx, wz] = s.world(x, z); at[n++] = wx - s.x; at[n++] = s.y + s.sand(x, z); at[n++] = wz - s.z;
    if (i < N && j) { const o = j * (N + 1) + i; index.push(o - N - 1, o, o + 1, o - N - 1, o + 1, o - N); }
    if (i % 12 === 11) yield;
  }
  const g = new BufferGeometry(); g.setAttribute("aAt", new BufferAttribute(at, 3)); g.setIndex(new BufferAttribute(new Uint16Array(index), 1)); return g;
}

/** The gorge in which a haven hangs, as folds from edge to edge: both walls, their shelves, and the plateau behind them. Where a great hollow is, its wall lies as deep as that. */
function* gorgeAbout(s: Site): Generator<void, BufferGeometry> {
  const v = s.hanging!, { lie } = v, o = v.hollow, rows = 18, XS = [-440, -330, -250, -190, -140, -104]; for (let x = -76; x <= 76; x += 8) XS.push(x); XS.push(104, 140, 190, 250, 330, 440);
  const at = new Float32Array(XS.length * rows * 3), index: number[] = []; let n = 0;
  const put = (x: number, y: number, z: number): void => { const [wx, wz] = s.world(x, z); at[n++] = wx - s.x; at[n++] = s.y + y; at[n++] = wz - s.z; };
  /** Outwards from the middle of the gorge at a place along it: where the ground reaches a height. (The measured part ends at 76 m.) */
  const seek = (x: number, side: number, y: number, from: number): number => { let d = from; while (d < 300 && lie.ground(x, 90 - side * d) < y) d += 6; return 90 - side * d; };
  for (const [i, x] of XS.entries()) {
    for (const side of [1, -1] as const) {
      const near = Math.abs(x) <= 76, list: [number, number][] = [];
      for (const y of [-88, -50, -14, 6, 24, 44, 70, 104]) list.push([near ? lie.face(side, x, y) : seek(x, side, y, 10), y]);
      if (near && side > 0 && o && x > o.x0 && x < o.x1) for (const p of list) if (p[1] > o.y - 1 && p[1] < o.y + o.high + 6) p[0] -= o.deep;
      const last = list[list.length - 1]; if (side < 0) put(x, last[1] + 6, last[0] + 160); for (const [z, y] of side > 0 ? list : [...list].reverse()) put(x, y, z); if (side > 0) put(x, last[1] + 6, last[0] - 160);
    }
    // (On both sides from the river up, and there is nothing between: the first of a side is not joined to the last of the other.)
    if (i) for (let j = 0; j + 1 < rows; j++) { if (j === 8) continue; const a = (i - 1) * rows + j; index.push(a, a + rows, a + rows + 1, a, a + rows + 1, a + 1); }
    yield;
  }
  const g = new BufferGeometry(); g.setAttribute("aAt", new BufferAttribute(at, 3)); g.setIndex(new BufferAttribute(new Uint16Array(index), 1)); return g;
}

export function createCast(solidCaster: ShaderMaterial, crowdCaster: ShaderMaterial, eye: IUniform): Cast {
  const make = (size: number): WebGLRenderTarget => new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
  let size = 1024, target: WebGLRenderTarget | null = null;
  const X = [0, 0, 0, 0], Y = [0, 0, 0, 0], Z = [0, 0, 0, 0];
  const uniforms: Record<string, IUniform> = { uCast: { value: null }, uCastX: { value: [0, 0, 0, 0] }, uCastY: { value: [0, 0, 0, 0] }, uCastZ: { value: [0, 0, 0, 0] }, uCastSize: { value: [size, 0] }, uDune: { value: -1e4 }, uBeyond: { value: -1e4 } };
  const uFrom = { value: [0, 0, 0] };
  const rockCaster = new ShaderMaterial({
    glslVersion: GLSL3, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
    uniforms: { uCastX: uniforms.uCastX, uCastY: uniforms.uCastY, uCastZ: uniforms.uCastZ, uFrom },
    vertexShader: /* glsl */`
uniform vec4 uCastX, uCastY, uCastZ; uniform vec3 uFrom;
in vec3 aAt; out float vNear;
void main() { vec4 q = vec4(uFrom + aAt, 1.0); vNear = dot(q, uCastZ); gl_Position = vec4(dot(q, uCastX), dot(q, uCastY), 0.0, 1.0); }
`,
    fragmentShader: /* glsl */`
in float vNear; out vec4 oOut;
void main() { oOut = vec4(-1e4, vNear, 0.0, 1.0); }
`,
  });
  const empty = fill("out vec4 oOut; void main() { oOut = vec4(-1e4); }", {});
  const scene = new Scene(), camera = new Camera(), things = new Mesh(new BufferGeometry(), solidCaster), bodies = new Mesh(new BufferGeometry(), rockCaster), crowds = [0, 1].map(() => new Mesh(new BufferGeometry(), crowdCaster));
  for (const m of [things, bodies, ...crowds]) { m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); }
  scene.matrixWorldAutoUpdate = false;
  const ax = new Vector3(), ay = new Vector3(), v = new Vector3(), keptEye = new Vector3(), UPWARD = new Vector3(0, 1, 0);
  let of: Site | null = null;
  const shift = (u: number[], o: readonly number[], x: number, z: number): void => { u[0] = o[0]; u[1] = o[1]; u[2] = o[2]; u[3] = o[3] - o[0] * x - o[2] * z; };

  const cast: Cast = {
    uniforms, get of() { return of; },
    *mountains(s) {
      if (s.light) return yield* rockUnder(s);
      if (s.hanging) return yield* gorgeAbout(s);
      const rocks = (s.haven.rock?.rocks ?? []).filter((k) => Math.hypot(k.x - s.x, k.z - s.z) < 900).sort((a, b) => b.r - a.r).slice(0, BODIES);
      const at = new Float32Array(rocks.length * (ROUND + 1) * (UP + 2) * 3), index: number[] = [];
      let n = 0;
      for (const k of rocks) {
        const first = n / 3, tall = k.top - k.foot;
        for (let j = 0; j <= UP + 1; j++) for (let i = 0; i <= ROUND; i++) {
          const a = i / ROUND * Math.PI * 2, u = Math.min(1, j / UP), r = j > UP ? 0 : reach(k, a, u);
          at[n++] = k.x - s.x + k.leanX * u * u + Math.cos(a) * r; at[n++] = k.foot + tall * u; at[n++] = k.z - s.z + k.leanZ * u * u + Math.sin(a) * r;
          if (i < ROUND && j <= UP) { const o = first + j * (ROUND + 1) + i; index.push(o, o + 1, o + ROUND + 2, o, o + ROUND + 2, o + ROUND + 1); }
          if (i % 24 === 23) yield;
        }
      }
      const g = new BufferGeometry();
      g.setAttribute("aAt", new BufferAttribute(at, 3)); g.setIndex(new BufferAttribute(new Uint16Array(index), 1));
      return g;
    },
    draw(renderer, solid, rocks, living, corners, s, L, at) {
      target ??= make(size);
      ax.crossVectors(UPWARD, L).normalize(); ay.crossVectors(L, ax);
      // As narrow as it can be round the haven, its table and the way between them.
      const c = Math.cos(s.face), q = Math.sin(s.face), low = [1e9, 1e9], high = [-1e9, -1e9];
      for (let k = 0; k < 8; k++) {
        const x = k & 1 ? s.wide : -s.wide, y = k & 2 ? s.high : Math.min(s.low, s.deck - 30), z = k & 4 ? s.far + 40 : s.back;
        v.set(x * c - z * q, s.y + y, x * q + z * c);
        const a = v.dot(ax), b = v.dot(ay);
        low[0] = Math.min(low[0], a); high[0] = Math.max(high[0], a); low[1] = Math.min(low[1], b); high[1] = Math.max(high[1], b);
      }
      const hx = (high[0] - low[0]) / 2, hy = (high[1] - low[1]) / 2, put = (o: number[], d: Vector3, by: number, off: number): void => { o[0] = d.x / by; o[1] = d.y / by; o[2] = d.z / by; o[3] = off; };
      put(X, ax, hx, -(low[0] + hx) / hx); put(Y, ay, hy, -(low[1] + hy) / hy);
      put(Z, L, 1, -s.y * L.y);
      of = s;
      cast.follow(s, at);
      uFrom.value = [s.x - at.x, 0, s.z - at.z];
      solid.setDrawRange(corners.start, corners.count);
      things.geometry = solid; bodies.geometry = rocks; crowds.forEach((c, i) => { c.visible = i < living.length; if (c.visible) c.geometry = living[i].geometry; });
      // Ropes turn towards whoever looks, and here that is the light.
      keptEye.copy(eye.value as Vector3);
      (eye.value as Vector3).set(s.x - at.x, s.y, s.z - at.z).addScaledVector(L, 260);
      const before = renderer.getRenderTarget(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
      drawInto(renderer, target, empty);
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
      renderer.setRenderTarget(before);
      (eye.value as Vector3).copy(keptEye);
      uniforms.uCast.value = target.texture; (uniforms.uCastSize.value as number[])[0] = size;
    },
    follow(s, at) {
      if (!s) { of = null; (uniforms.uCastSize.value as number[])[1] = 0; return; }
      const x = s.x - at.x, z = s.z - at.z;
      shift(uniforms.uCastX.value as number[], X, x, z); shift(uniforms.uCastY.value as number[], Y, x, z); shift(uniforms.uCastZ.value as number[], Z, x, z);
    },
    strength(share) { (uniforms.uCastSize.value as number[])[1] = of ? share : 0; },
    setSize(next) { if (next !== size) { size = next; target?.dispose(); target = null; of = null; uniforms.uCastSize.value = [size, 0]; } },
    dispose() { target?.dispose(); rockCaster.dispose(); empty.dispose(); },
  };
  return cast;
}
