// Everything small that lies on the sand round the eye: stones, dry shrubs, dead trees, ruins. A draw call
// for each, and one more for what they leave on the sand: their shadows and the sand blown up against them.
//
// The land is filled square by square ahead of the flight, one square a picture. Things grow out of the
// sand at the edge of sight, where they are smaller than one can see.
import { BufferAttribute, DoubleSide, DynamicDrawUsage, Frustum, GLSL3, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferGeometry, Matrix4, Mesh, ShaderMaterial, Sphere, Vector2, type IUniform, type PerspectiveCamera, type WebGLRenderer } from "three";
import { boulder, stone, tree, type Shape } from "./forms";
import { markMaterial, markShape } from "./marks";
import { placesNear } from "../../world/places";
import { REACH as BONES } from "../../world/bones";
import { MIDDLE as YARD } from "../../world/bones-form";
import { fillPatch, KINDS, newPatch, PATCH, RUINS, ruinIn, STRIDE, type Kind, type Patch, type Ruin } from "./place";
import { INDEX_MOST, newHeap, POINTS_MOST, raise, settle, type Heap } from "./ruins";
import { twigPictures } from "./shrub";
import type { PerLevel, Quality } from "../stage";
import { createRuinSun, sunUniforms } from "./sun";
import { FRAGMENT, RUIN, RUIN_FAR, THING } from "./things.glsl";

/** How far away things are seen (m), and the share of them that is drawn, for each level of quality. */
export const FAR: PerLevel = [360, 460, 600, 620, 1000], SHARE: PerLevel = [0.35, 0.5, 0.85, 1, 1];
/** Trees are the finest things here: on the lower levels only the near ones are drawn. */
export const TREES: PerLevel = [200, 250, 480, 620, 1000];
/** Squares along each side of the field that is kept: it has to reach as far as one sees, wherever in the middle square the eye is. */
const ACROSS: PerLevel = [12, 12, 12, 12, 18];
/** The most of each kind in one picture, and of what they leave on the sand. The highest level has room for all there is, also in the canyon, where most grows. */
const DRAWN: Record<Kind | "marks", number> = { stones: 420, shrubs: 520, trees: 40, marks: 760 }, ALL: typeof DRAWN = { stones: 1400, shrubs: 2200, trees: 360, marks: 2300 };
/** Stones as near as this (m) are drawn finely for somebody on foot, so many at the most. */
const CLOSE = 36, FINE = 18;
/** Things keep away from the landing tables (m). */
const CLEAR = 80;

export interface Scatter {
  group: Group;
  /** Triangles sent for the last picture, and draw calls. */
  triangles: number;
  calls: number;
  setLevel(level: Quality): void;
  /** `all`: fill everything now, behind the loading screen or after a leap. */
  update(camera: PerspectiveCamera, origin: { x: number; z: number }, tables: readonly { x: number; z: number }[], all: boolean): void;
  dispose(): void;
}

function solid(s: Shape): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(s.at), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(s.normal), 3));
  g.setIndex(s.index);
  return g;
}
/** Sheets that cross each other, upright and leaning, with the shrub's picture on them. */
function sheets(): InstancedBufferGeometry {
  const at: number[] = [], normal: number[] = [], read: number[] = [], index: number[] = [];
  const sheet = (turn: number, lean: number): void => {
    const c = Math.cos(turn), s = Math.sin(turn), first = at.length / 3;
    for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      const out = lean * v, y = v * Math.sqrt(1 - lean * lean) * 0.95 - 0.03;
      at.push(c * u * 0.62 - s * out, y, s * u * 0.62 + c * out); normal.push(0, 1, 0); read.push(u * 0.4999 + 0.5, v);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  };
  for (const a of [0.2, 1.25, 2.3]) sheet(a, 0);
  for (const a of [0.7, 2.8, 4.9]) sheet(a, 0.42);
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute("aRead", new BufferAttribute(new Float32Array(read), 2));
  g.setIndex(index);
  return g;
}

/** Nothing grows or lies where a cave stands, neither in its rooms nor in its walls; and none of it in the old ring beside Varrak. (Places are known long before anybody is so near.) Among the bones of the whales nothing grows at all. */
function clear(p: Patch): void {
  if (Math.hypot((p.i + 0.5) * PATCH - YARD.x, (p.j + 0.5) * PATCH - YARD.z) < BONES) p.count.shrubs = p.count.trees = 0;
  for (const c of placesNear((p.i + 0.5) * PATCH, (p.j + 0.5) * PATCH, PATCH * 0.71 + 24, true)) if (c.kind === "cave" || c.kind === "stair") for (const kind of KINDS) {
    const d = p.data[kind];
    for (let n = p.count[kind] - 1; n >= 0; n--) if (Math.hypot(d[n * STRIDE] - c.x, d[n * STRIDE + 2] - c.z) < (c.kind === "cave" ? 24 : 7)) { const last = --p.count[kind]; d.copyWithin(n * STRIDE, last * STRIDE, (last + 1) * STRIDE); }
  }
}

/** Takes the sand's own uniforms, so light, air and the ground's maps are the same for both. The shadow of
 * the nearest ruin goes back to the sand through them. (Without a renderer, for tests, there is none.) */
export function createScatter(sand: Record<string, IUniform>, renderer: WebGLRenderer | null = null): Scatter {
  const tr = tree(), group = new Group(), origin2 = { value: new Vector2() }, fade = { value: 600 }, trees = { value: 600 }, twigs = twigPictures(tr);
  const uniforms: Record<string, IUniform> = { ...sunUniforms(), ...sand, uOrigin: origin2, uTwigs: { value: twigs } };
  const make = (what: string): ShaderMaterial => new ShaderMaterial({
    // (Only the shrubs and the heaped sand of the ruins have edges that fray out. On the others it would cost and do nothing.)
    glslVersion: GLSL3, uniforms: { ...uniforms, uFade: what === "TREE" ? trees : fade }, side: DoubleSide, alphaToCoverage: what === "SHRUB" || what === "RUIN", defines: { [what]: 1 },
    vertexShader: what === "RUIN" ? RUIN : THING, fragmentShader: FRAGMENT,
  });
  const forms: Record<Kind, InstancedBufferGeometry> = { stones: solid(stone()), shrubs: sheets(), trees: solid(tr) };
  const names: Record<Kind, string> = { stones: "STONE", shrubs: "SHRUB", trees: "TREE" };
  const buffers = {} as Record<Kind, InstancedInterleavedBuffer>, meshes = {} as Record<Kind, Mesh>;
  // The marks right after the sand, and then the things over them.
  const add = (mesh: Mesh, order: number): void => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = false; mesh.renderOrder = order; group.add(mesh); };
  for (const k of KINDS) {
    const b = buffers[k] = new InstancedInterleavedBuffer(new Float32Array(ALL[k] * STRIDE), STRIDE);
    b.setUsage(DynamicDrawUsage);
    forms[k].setAttribute("aPlace", new InterleavedBufferAttribute(b, 4, 0)); forms[k].setAttribute("aMore", new InterleavedBufferAttribute(b, 4, 4));
    forms[k].instanceCount = 0;
    add(meshes[k] = new Mesh(forms[k], make(names[k])), 0.4);
  }
  // (The same shader, and a form that bears being looked at.)
  const fine = new InstancedInterleavedBuffer(new Float32Array(FINE * STRIDE), STRIDE), fineShape = solid(boulder()), fineMesh = new Mesh(fineShape, meshes.stones.material);
  fine.setUsage(DynamicDrawUsage);
  fineShape.setAttribute("aPlace", new InterleavedBufferAttribute(fine, 4, 0)); fineShape.setAttribute("aMore", new InterleavedBufferAttribute(fine, 4, 4));
  fineShape.instanceCount = 0;
  add(fineMesh, 0.4);
  const markShapes = markShape(), marks = new InstancedInterleavedBuffer(new Float32Array(ALL.marks * STRIDE), STRIDE), markMesh = new Mesh(markShapes, markMaterial({ ...uniforms, uFade: fade, uTreeFade: trees }));
  marks.setUsage(DynamicDrawUsage);
  markShapes.setAttribute("aPlace", new InterleavedBufferAttribute(marks, 4, 0)); markShapes.setAttribute("aMore", new InterleavedBufferAttribute(marks, 4, 4));
  markShapes.instanceCount = 0;
  add(markMesh, 0.2);

  // Two ruins at the most are in sight at the same time. Each has its own half of one mesh.
  const HALVES = 2, heap = newHeap(), ruinShape = new BufferGeometry();
  const ruinAt = new BufferAttribute(new Float32Array(POINTS_MOST * HALVES * 3), 3), ruinNormal = new BufferAttribute(new Float32Array(POINTS_MOST * HALVES * 3), 3), ruinBase = new BufferAttribute(new Float32Array(POINTS_MOST * HALVES * 4), 4), ruinIndex = new BufferAttribute(new Uint16Array(INDEX_MOST * HALVES), 1);
  for (const a of [ruinAt, ruinNormal, ruinBase, ruinIndex]) a.setUsage(DynamicDrawUsage);
  ruinShape.setAttribute("position", ruinAt); ruinShape.setAttribute("normal", ruinNormal); ruinShape.setAttribute("aBase", ruinBase); ruinShape.setIndex(ruinIndex);
  const ruinMesh = new Mesh(ruinShape, make("RUIN"));
  add(ruinMesh, 0.4);
  const halves = Array.from({ length: HALVES }, () => ({ ruin: null as Ruin | null, count: 0, about: null as Heap | null }));
  const sunlit = createRuinSun(renderer, ruinShape, uniforms);
  /** What stands in the squares round about; looked up once each. */
  const known = new Map<string, Ruin | null>();
  /** The ruin that lies ready in the heap. */
  let built: Ruin | null = null, loose = false;

  let level: Quality = 2, across = ACROSS[level], seenI = NaN, seenJ = NaN;
  let patches: Patch[] = Array.from({ length: across * across }, newPatch);
  const frustum = new Frustum(), m = new Matrix4(), ball = new Sphere(), wrap = (a: number): number => ((a % across) + across) % across;

  /** Fills missing squares, the nearest first. True if there was one. */
  function fill(ci: number, cj: number): boolean {
    let best: Patch | null = null, bi = 0, bj = 0, least = Infinity;
    for (let j = cj - across / 2; j < cj + across / 2; j++) for (let i = ci - across / 2; i < ci + across / 2; i++) {
      const p = patches[wrap(j) * across + wrap(i)];
      if (p.ready && p.i === i && p.j === j) continue;
      const d = (i + 0.5 - ci) ** 2 + (j + 0.5 - cj) ** 2;
      if (d < least) { least = d; best = p; bi = i; bj = j; }
    }
    if (!best) return false;
    fillPatch(best, bi, bj);
    clear(best);
    return true;
  }

  /** Puts the nearest ruins into the mesh when they change. Far away, before one can see them. */
  function ruins(x: number, z: number, origin: { x: number; z: number }): void {
    const i0 = Math.floor(x / RUINS), j0 = Math.floor(z / RUINS);
    if (i0 !== seenI || j0 !== seenJ) { seenI = i0; seenJ = j0; if (known.size > 60) known.clear(); }
    let looked = 0, first: Ruin | null = null, second: Ruin | null = null, d1 = RUIN_FAR + 90, d2 = d1;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const key = i + "," + j;
      let r = known.get(key);
      if (r === undefined) { if (looked++ > 0 && !filling) continue; r = ruinIn(i, j); /* (Beside the whales nobody has ever built. And the picture of its shadow is needed there: see render/bones/cast.ts.) */ if (r && Math.hypot(r.x - YARD.x, r.z - YARD.z) < BONES + 500) r = null; known.set(key, r); }
      if (!r) continue;
      const d = Math.hypot(r.x - x, r.z - z);
      if (d < d1) { second = first; d2 = d1; first = r; d1 = d; } else if (d < d2) { second = r; d2 = d; }
    }
    if (level < 2) second = null;
    for (const want of [first, second]) {
      if (!want || halves.some((h) => h.ruin === want)) continue;
      const k = halves.findIndex((h) => !h.ruin || (h.ruin !== first && h.ruin !== second)), half = halves[k];
      // Built in two pictures and handed to the graphics card in the third.
      if (built !== want) { raise(want, heap); built = want; loose = true; if (!filling) break; }
      if (loose) { settle(); loose = false; if (!filling) break; }
      const p = k * POINTS_MOST, q = k * INDEX_MOST;
      (ruinAt.array as Float32Array).set(heap.at, p * 3); (ruinNormal.array as Float32Array).set(heap.normal, p * 3); (ruinBase.array as Float32Array).set(heap.base, p * 4);
      const index = ruinIndex.array as Uint16Array;
      for (let n = 0; n < INDEX_MOST; n++) index[q + n] = n < heap.indices ? heap.index[n] + p : p;
      for (const [a, from, size] of [[ruinAt, p, POINTS_MOST], [ruinNormal, p, POINTS_MOST], [ruinBase, p, POINTS_MOST], [ruinIndex, q, INDEX_MOST]] as const) { a.addUpdateRange(from * a.itemSize, size * a.itemSize); a.needsUpdate = true; }
      half.ruin = want; half.count = heap.indices; half.about = { ...heap };
      if (!filling) break; // one a picture
    }
    let from = Infinity, to = 0;
    scatter.triangles = 0;
    halves.forEach((h, k) => {
      if (!h.ruin || (h.ruin !== first && h.ruin !== second)) return;
      ball.center.set(h.ruin.x - origin2.value.x, 80, h.ruin.z - origin2.value.y); ball.radius = 190;
      if (!frustum.intersectsSphere(ball)) return;
      from = Math.min(from, k * INDEX_MOST); to = Math.max(to, k * INDEX_MOST + h.count); scatter.triangles += h.count / 3;
    });
    ruinMesh.visible = to > 0;
    if (to > 0) ruinShape.setDrawRange(from, to - from);
    const k = halves.findIndex((h) => h.ruin !== null && h.ruin === first);
    sunlit.update(k < 0 ? null : halves[k].about, k * INDEX_MOST, k < 0 ? 0 : halves[k].about!.stone, x, z, origin);
  }
  let filling = false;

  const scatter: Scatter = {
    group, triangles: 0, calls: 0,
    setLevel(l) {
      level = l; fade.value = FAR[l]; trees.value = TREES[l];
      if (across === ACROSS[l]) return;
      // Another field: what lies in the old one already moves over.
      const had = patches; across = ACROSS[l]; patches = Array.from({ length: across * across }, newPatch);
      for (const p of had) if (p.ready) patches[wrap(p.j) * across + wrap(p.i)] = p;
    },
    update(camera, origin, tables, all) {
      const x = camera.position.x + origin.x, z = camera.position.z + origin.z, ci = Math.round(x / PATCH), cj = Math.round(z / PATCH);
      origin2.value.set(origin.x, origin.z);
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      filling = all;
      if (all) { while (fill(ci, cj)); } else fill(ci, cj);
      ruins(x, z, origin);
      const far = FAR[level], share = SHARE[level], room = level > 3 ? ALL : DRAWN;
      scatter.calls = ruinMesh.visible ? 1 : 0;
      const count = { stones: 0, shrubs: 0, trees: 0 }, paint = marks.array as Float32Array;
      const low = (sand.uNear?.value ?? 0) > 0;
      let painted = 0, close = 0;
      for (const p of patches) {
        if (!p.ready) continue;
        const px = (p.i + 0.5) * PATCH, pz = (p.j + 0.5) * PATCH;
        if (Math.hypot(px - x, pz - z) > far + PATCH * 0.75 || p.low > p.high) continue;
        ball.center.set(px - origin.x, (p.low + p.high) / 2, pz - origin.z); ball.radius = PATCH * 0.9 + (p.high - p.low) / 2;
        if (!frustum.intersectsSphere(ball)) continue;
        let near = false;
        for (const t of tables) near ||= Math.hypot(t.x - px, t.z - pz) < CLEAR + PATCH;
        for (let kind = 0; kind < KINDS.length; kind++) {
          const k = KINDS[kind], from = p.data[k], to = buffers[k].array as Float32Array;
          for (let n = 0; n < p.count[k]; n++) {
            const o = n * STRIDE, ix = from[o], iz = from[o + 2], size = from[o + 3], dx = ix - x, dz = iz - z, reach = Math.min(k === "trees" ? TREES[level] : far, 160 + size * 700);
            if (dx * dx + dz * dz > reach * reach || from[o + 5] % 1 > share && k !== "trees" || count[k] >= room[k]) continue;
            if (near && tables.some((t) => Math.hypot(t.x - ix, t.z - iz) < CLEAR)) continue;
            const finely = low && k === "stones" && close < FINE && dx * dx + dz * dz < CLOSE * CLOSE, into = finely ? fine.array as Float32Array : to, at = (finely ? close++ : count[k]++) * STRIDE;
            for (let e = 0; e < STRIDE; e++) into[at + e] = from[o + e];
            if (painted >= room.marks || dx * dx + dz * dz > reach * reach * 0.62) continue;
            const on = painted++ * STRIDE;
            for (let e = 0; e < STRIDE; e++) paint[on + e] = from[o + e];
            paint[on + 5] = kind + 4 * Math.floor(from[o + 5]) + from[o + 5] % 1;
          }
        }
      }
      for (const k of KINDS) {
        const g = forms[k], b = buffers[k];
        g.instanceCount = count[k]; meshes[k].visible = count[k] > 0;
        if (!count[k]) continue;
        b.clearUpdateRanges(); b.addUpdateRange(0, count[k] * STRIDE); b.needsUpdate = true;
        scatter.triangles += count[k] * g.index!.count / 3; scatter.calls++;
      }
      fineShape.instanceCount = close; fineMesh.visible = close > 0;
      if (close) { fine.clearUpdateRanges(); fine.addUpdateRange(0, close * STRIDE); fine.needsUpdate = true; scatter.triangles += close * fineShape.index!.count / 3; scatter.calls++; }
      markShapes.instanceCount = painted; markMesh.visible = painted > 0;
      if (painted) { marks.clearUpdateRanges(); marks.addUpdateRange(0, painted * STRIDE); marks.needsUpdate = true; scatter.triangles += painted * markShapes.index!.count / 3; scatter.calls++; }
    },
    dispose() {
      for (const k of KINDS) { forms[k].dispose(); (meshes[k].material as ShaderMaterial).dispose(); }
      fineShape.dispose(); markShapes.dispose(); (markMesh.material as ShaderMaterial).dispose();
      ruinShape.dispose(); (ruinMesh.material as ShaderMaterial).dispose(); sunlit.dispose(); twigs.dispose();
    },
  };
  scatter.setLevel(2);
  return scatter;
}
