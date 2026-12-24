// Everything small that lies on the sand round the eye: stones, dry shrubs, dead trees, ruins. Four draw
// calls. Each thing draws its own shadow too, thrown flat onto the ground, so nothing seems to float.
//
// The land is filled square by square ahead of the flight, one square a picture. Things grow out of the
// sand at the edge of sight, where they are smaller than one can see.
import { BufferAttribute, DoubleSide, DynamicDrawUsage, Frustum, GLSL3, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferGeometry, Matrix4, Mesh, ShaderMaterial, Sphere, Vector2, type IUniform, type PerspectiveCamera } from "three";
import { stone, tree, type Shape } from "./forms";
import { LIT_GLSL, PLACE_GLSL } from "./lit.glsl";
import { fillPatch, KINDS, newPatch, PATCH, RUINS, ruinIn, STRIDE, type Kind, type Patch, type Ruin } from "./place";
import { CAST, INDEX_MOST, newHeap, pieces, POINTS_MOST, raise } from "./ruins";
import { shrubTexture } from "./shrub";

/** How far away things are seen (m), and the share of them that is drawn, for each level of quality. */
const FAR = [360, 460, 600, 620] as const, SHARE = [0.35, 0.5, 0.85, 1] as const;
/** Trees are the finest things here: on the lower levels only the near ones are drawn. */
const TREES = [200, 250, 480, 620] as const;
/** Ruins are seen from farther away. */
const RUIN_FAR = 1500;
/** Squares along each side of the field that is kept. */
const ACROSS = 12;
/** The most of each kind in one picture. */
const DRAWN: Record<Kind, number> = { stones: 420, shrubs: 520, trees: 40 };
/** Things keep away from the landing tables (m). */
const CLEAR = 80;

const HEAD = PLACE_GLSL + /* glsl */`
out vec3 vPos; out vec3 vNormal; out vec2 vLit; out vec4 vMore;
`;
const THING = HEAD + /* glsl */`
in float aCast; // 1 for the copy that is the shadow
in vec4 aPlace, aMore; // world place and size; turn, dice, slope of the ground
#ifdef SHRUB
in vec2 aRead;
out vec2 vRead;
#endif
void main() {
  vec3 at = vec3(aPlace.x - uOrigin.x, aPlace.y, aPlace.z - uOrigin.y);
  vec2 slope = aMore.zw;
  float dist = distance(at, uEye), c = cos(aMore.x), s = sin(aMore.x), dice = aMore.y, size = aPlace.w;
  size *= 1.0 - smoothstep(0.80, 0.98, dist / min(uFade, 160.0 + aPlace.w * 700.0));
  vec3 p = position, n = normal;
#ifdef STONE
  vec3 wide = vec3(0.8 + 0.7 * fract(dice * 7.0), 0.7 + 0.7 * fract(dice * 13.0), 0.8 + 0.4 * fract(dice * 29.0));
  p *= wide; n = normalize(n / wide);
#endif
#ifdef TREE
  // No two alike: one form, wound and bent in its own way. Some have fallen.
  float w = (dice - 0.5) * 2.6 * p.y, cw = cos(w), sw = sin(w);
  p.xz = mat2(cw, sw, -sw, cw) * p.xz; n.xz = mat2(cw, sw, -sw, cw) * n.xz;
  p.x += (fract(dice * 17.0) - 0.5) * 0.5 * p.y * p.y;
  if (dice > 0.86) { p = vec3(p.y, 0.10 + p.x * 0.6, p.z); n = vec3(n.y, n.x, n.z); }
#endif
  p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz;
  vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
#ifndef TREE
  p.y += dot(slope, p.xz);
#endif
  p = at + p * size;
  vLit = reached(at + vec3(0.0, 1.0, 0.0));
  vMore = vec4(aCast, dice, clamp(1.0 - (p.y - at.y) / max(aPlace.w * 0.5, 0.1), 0.0, 1.0), 0.0);
#ifdef SHRUB
  // A shrub is lit as a loose ball of twigs, not as the sheets it is made of.
  n = normalize(up * 0.9 + (p - at) / max(size, 0.01));
  vMore.w = aRead.y; vRead = vec2((aRead.x + (dice > 0.62 ? 1.0 : 0.0)) * 0.5, aRead.y);
#endif
  bool gone = size < 0.02;
  if (aCast > 0.5) {
    gone = gone || vLit.x < 0.25 || dist > uFade * 0.75;
    p = fallen(p, at, slope); n = up;
    gl_Position = onGround(p);
  } else gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  if (gone) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vPos = p; vNormal = n;
}
`;
const RUIN = HEAD + /* glsl */`
in vec4 aBase; // the ground under this piece as a plane (height at the world's zero point, slopes); what it is
void main() {
  vec3 p = vec3(position.x - uOrigin.x, position.y, position.z - uOrigin.y);
  bool shade = aBase.w > ${(CAST - 0.5).toFixed(1)};
  float zero = aBase.x + aBase.y * position.x + aBase.z * position.z, dist = distance(p.xz, uEye.xz);
  vec3 at = vec3(p.x, zero, p.z);
  vLit = reached(at + vec3(0.0, 1.0, 0.0));
  // Far away it sinks into the sand and is gone.
  float sunk = smoothstep(0.86, 0.99, dist / ${RUIN_FAR.toFixed(1)});
  p.y -= sunk * max(p.y - zero + 0.3, 0.0);
  vMore = vec4(shade ? 1.0 : 0.0, aBase.w - (shade ? ${CAST.toFixed(1)} : 0.0), exp(-max(p.y - zero, 0.0) * 0.9), 0.0);
  vNormal = normal;
  if (shade) {
    p = fallen(p, at, aBase.yz); vNormal = normalize(vec3(-aBase.y, 1.0, -aBase.z));
    gl_Position = vLit.x < 0.25 || sunk > 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : onGround(p);
  } else gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vPos = p;
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
in vec3 vPos; in vec3 vNormal; in vec2 vLit; in vec4 vMore;
#ifdef SHRUB
in vec2 vRead;
uniform sampler2D uTwigs;
#endif
uniform vec2 uOrigin;
out vec4 oColour;
const vec3 GROUND = vec3(0.585, 0.490, 0.375);
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 v = toEye / dist, n = normalize(vNormal), colour;
  float alpha = 1.0;
#ifdef SHRUB
  vec4 twig = texture(uTwigs, vRead);
  // Thin twigs grow faint in the distance: what is left of them must still cover as much.
  float bush = 1.0 - smoothstep(0.72, 1.0, length(vec2(fract(vRead.x * 2.0) * 2.0 - 1.0, vRead.y)));
  alpha = clamp(twig.a * bush * (1.0 + 0.30 * clamp(log2(max(length(dFdx(vRead)), length(dFdy(vRead))) * 200.0), 0.0, 4.0)), 0.0, 1.0);
  if (alpha < 0.12) discard;
#endif
  if (vMore.x > 0.5) {
    colour = shaded(GROUND, vPos);
    alpha *= 0.86 * smoothstep(0.25, 0.9, vLit.x);
  } else {
#ifdef SHRUB
    vec3 straw = mix(vec3(0.37, 0.305, 0.225), vec3(0.275, 0.255, 0.18), twig.g * 1.2) * (0.45 + 1.0 * twig.r) * (0.8 + 0.4 * vMore.y);
    // Light gets through from the other side as well.
    n = normalize(n + 0.35 * uLamp);
    colour = lit(straw, n, v, vPos, vLit.x * (0.55 + 0.45 * vMore.w), vLit.y, vMore.z * 0.8);
#else
    if (!gl_FrontFacing) n = -n;
    vec2 q = abs(n.y) > 0.6 ? vPos.xz + mod(uOrigin, 512.0) : vec2((abs(n.x) > abs(n.z) ? vPos.z + mod(uOrigin.y, 512.0) : vPos.x + mod(uOrigin.x, 512.0)), vPos.y * 1.6);
    vec4 a = texture(uVeil, q * 0.125), b = texture(uVeil, q * 0.55 + 0.3);
  #ifdef STONE
    vec3 own = mix(vec3(0.42, 0.335, 0.26), vec3(0.24, 0.185, 0.15), fract(vMore.y * 5.3)) * (0.78 + 0.5 * b.y);
    // Dust lies on top of it.
    own = mix(own, vec3(0.56, 0.465, 0.355), 0.55 * smoothstep(0.75, 1.0, n.y) + 0.35 * vMore.z * vMore.z);
    n = normalize(n + (b.zyw - 0.5) * 0.55);
  #elif defined(TREE)
    vec3 own = mix(vec3(0.20, 0.165, 0.135), vec3(0.33, 0.285, 0.235), a.y) * (0.75 + 0.5 * b.z);
  #else
    vec3 own;
    if (vMore.y > 1.5) {
      own = mix(vec3(0.635, 0.54, 0.422), vec3(0.56, 0.455, 0.34), a.y);
      alpha = smoothstep(0.03, 0.30, vMore.y - 2.0 + (b.z - 0.5) * 0.15);
    }
    else {
      // Old pale stone: beds in it, dark runs from the top, sand in every pore and dust at the foot.
      float beds = texture(uVeil, vec2(vPos.y * 0.21, q.x * 0.013 + vMore.y)).x;
      own = mix(vec3(0.40, 0.335, 0.265), vec3(0.60, 0.525, 0.425), clamp(vMore.y + (a.y - 0.5) * 1.2 + (beds - 0.5) * 0.8, 0.0, 1.0));
      own *= 0.70 + 0.36 * b.z + 0.22 * b.w;
      own = mix(own, vec3(0.60, 0.505, 0.385), 0.5 * smoothstep(0.7, 1.0, n.y) + 0.55 * vMore.z * vMore.z);
      n = normalize(n + (b.zyw - 0.5) * vec3(0.30, 0.22, 0.30) * (1.0 - smoothstep(60.0, 260.0, dist)));
    }
  #endif
    colour = lit(own, n, v, vPos, vLit.x, vLit.y, vMore.z);
#endif
  }
  oColour = vec4(through(colour, vPos, v, dist), alpha);
}
`;

export interface Scatter {
  group: Group;
  /** Triangles sent for the last picture, and draw calls. */
  triangles: number;
  calls: number;
  setLevel(level: 0 | 1 | 2 | 3): void;
  /** `all`: fill everything now, behind the loading screen or after a leap. */
  update(camera: PerspectiveCamera, origin: { x: number; z: number }, tables: readonly { x: number; z: number }[], all: boolean): void;
  dispose(): void;
}

/** A shape and, if wanted, a second copy of it (or of a simpler one) that becomes its shadow. */
function solid(s: Shape, shadow: Shape): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry(), n = s.points;
  g.setAttribute("position", new BufferAttribute(new Float32Array([...s.at, ...shadow.at]), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array([...s.normal, ...shadow.normal]), 3));
  g.setAttribute("aCast", new BufferAttribute(new Float32Array(n + shadow.points).fill(1, n), 1));
  g.setIndex([...s.index, ...shadow.index.map((i) => i + n)]);
  return g;
}
/** Sheets that cross each other, upright and leaning, with the shrub's picture on them. */
function sheets(): InstancedBufferGeometry {
  const at: number[] = [], normal: number[] = [], read: number[] = [], cast: number[] = [], index: number[] = [];
  const sheet = (turn: number, lean: number, shade: number): void => {
    const c = Math.cos(turn), s = Math.sin(turn), first = at.length / 3;
    for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
      const out = lean * v, y = v * Math.sqrt(1 - lean * lean) * 0.95 - 0.03;
      at.push(c * u * 0.62 - s * out, y, s * u * 0.62 + c * out); normal.push(0, 1, 0); read.push(u * 0.5 + 0.5, v); cast.push(shade);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  };
  for (const a of [0.2, 1.25, 2.3]) sheet(a, 0, 0);
  for (const a of [0.7, 2.8, 4.9]) sheet(a, 0.62, 0);
  for (const a of [0.2, 1.75]) sheet(a, 0, 1);
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute("aRead", new BufferAttribute(new Float32Array(read), 2)); g.setAttribute("aCast", new BufferAttribute(new Float32Array(cast), 1));
  g.setIndex(index);
  return g;
}

/** Takes the sand's own uniforms, so light, air and the ground's maps are the same for both. */
export function createScatter(sand: Record<string, IUniform>): Scatter {
  const group = new Group(), origin2 = { value: new Vector2() }, fade = { value: 600 }, trees = { value: 600 }, twigs = shrubTexture();
  const uniforms = { ...sand, uOrigin: origin2, uTwigs: { value: twigs } };
  const make = (what: string): ShaderMaterial => new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...uniforms, uFade: what === "TREE" ? trees : fade }, side: DoubleSide, alphaToCoverage: true, defines: { [what]: 1 },
    vertexShader: what === "RUIN" ? RUIN : THING, fragmentShader: FRAGMENT,
  });
  const tr = tree();
  const forms: Record<Kind, InstancedBufferGeometry> = { stones: solid(stone(), stone(2, 6)), shrubs: sheets(), trees: solid(tr, tr) };
  const names: Record<Kind, string> = { stones: "STONE", shrubs: "SHRUB", trees: "TREE" };
  const buffers = {} as Record<Kind, InstancedInterleavedBuffer>, meshes = {} as Record<Kind, Mesh>;
  const add = (mesh: Mesh): void => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = false; group.add(mesh); };
  for (const k of KINDS) {
    const b = buffers[k] = new InstancedInterleavedBuffer(new Float32Array(DRAWN[k] * STRIDE), STRIDE);
    b.setUsage(DynamicDrawUsage);
    forms[k].setAttribute("aPlace", new InterleavedBufferAttribute(b, 4, 0)); forms[k].setAttribute("aMore", new InterleavedBufferAttribute(b, 4, 4));
    forms[k].instanceCount = 0;
    add(meshes[k] = new Mesh(forms[k], make(names[k])));
  }

  // Two ruins at the most are in sight at the same time. Each has its own half of one mesh.
  pieces(true);
  const HALVES = 2, heap = newHeap(), ruinShape = new BufferGeometry();
  const ruinAt = new BufferAttribute(new Float32Array(POINTS_MOST * HALVES * 3), 3), ruinNormal = new BufferAttribute(new Float32Array(POINTS_MOST * HALVES * 3), 3), ruinBase = new BufferAttribute(new Float32Array(POINTS_MOST * HALVES * 4), 4), ruinIndex = new BufferAttribute(new Uint16Array(INDEX_MOST * HALVES), 1);
  for (const a of [ruinAt, ruinNormal, ruinBase, ruinIndex]) a.setUsage(DynamicDrawUsage);
  ruinShape.setAttribute("position", ruinAt); ruinShape.setAttribute("normal", ruinNormal); ruinShape.setAttribute("aBase", ruinBase); ruinShape.setIndex(ruinIndex);
  const ruinMesh = new Mesh(ruinShape, make("RUIN"));
  add(ruinMesh);
  const halves = Array.from({ length: HALVES }, () => ({ ruin: null as Ruin | null, count: 0 }));
  /** What stands in the squares round about; looked up once each. */
  const known = new Map<string, Ruin | null>();
  /** The ruin that lies ready in the heap. */
  let built: Ruin | null = null;

  const patches: Patch[] = Array.from({ length: ACROSS * ACROSS }, newPatch);
  const frustum = new Frustum(), m = new Matrix4(), ball = new Sphere(), wrap = (a: number): number => ((a % ACROSS) + ACROSS) % ACROSS;
  let level = 2, seenI = NaN, seenJ = NaN;

  /** Fills missing squares, the nearest first. True if there was one. */
  function fill(ci: number, cj: number): boolean {
    let best: Patch | null = null, bi = 0, bj = 0, least = Infinity;
    for (let j = cj - ACROSS / 2; j < cj + ACROSS / 2; j++) for (let i = ci - ACROSS / 2; i < ci + ACROSS / 2; i++) {
      const p = patches[wrap(j) * ACROSS + wrap(i)];
      if (p.ready && p.i === i && p.j === j) continue;
      const d = (i + 0.5 - ci) ** 2 + (j + 0.5 - cj) ** 2;
      if (d < least) { least = d; best = p; bi = i; bj = j; }
    }
    if (!best) return false;
    fillPatch(best, bi, bj);
    return true;
  }

  /** Puts the nearest ruins into the mesh when they change. Far away, before one can see them. */
  function ruins(x: number, z: number): void {
    const i0 = Math.floor(x / RUINS), j0 = Math.floor(z / RUINS);
    if (i0 !== seenI || j0 !== seenJ) { seenI = i0; seenJ = j0; if (known.size > 60) known.clear(); }
    let looked = 0, first: Ruin | null = null, second: Ruin | null = null, d1 = RUIN_FAR + 90, d2 = d1;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
      const key = i + "," + j;
      let r = known.get(key);
      if (r === undefined) { if (looked++ > 0 && !filling) continue; known.set(key, r = ruinIn(i, j)); }
      if (!r) continue;
      const d = Math.hypot(r.x - x, r.z - z);
      if (d < d1) { second = first; d2 = d1; first = r; d1 = d; } else if (d < d2) { second = r; d2 = d; }
    }
    if (level < 2) second = null;
    for (const want of [first, second]) {
      if (!want || halves.some((h) => h.ruin === want)) continue;
      const k = halves.findIndex((h) => !h.ruin || (h.ruin !== first && h.ruin !== second)), half = halves[k];
      // Built in one picture and handed to the graphics card in the next.
      if (built !== want) { raise(want, heap); built = want; if (!filling) break; }
      const p = k * POINTS_MOST, q = k * INDEX_MOST;
      (ruinAt.array as Float32Array).set(heap.at, p * 3); (ruinNormal.array as Float32Array).set(heap.normal, p * 3); (ruinBase.array as Float32Array).set(heap.base, p * 4);
      const index = ruinIndex.array as Uint16Array;
      for (let n = 0; n < INDEX_MOST; n++) index[q + n] = n < heap.indices ? heap.index[n] + p : p;
      for (const [a, from, size] of [[ruinAt, p, POINTS_MOST], [ruinNormal, p, POINTS_MOST], [ruinBase, p, POINTS_MOST], [ruinIndex, q, INDEX_MOST]] as const) { a.addUpdateRange(from * a.itemSize, size * a.itemSize); a.needsUpdate = true; }
      half.ruin = want; half.count = heap.indices;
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
  }
  let filling = false;

  const scatter: Scatter = {
    group, triangles: 0, calls: 0,
    setLevel(l) { level = l; fade.value = FAR[l]; trees.value = TREES[l]; },
    update(camera, origin, tables, all) {
      const x = camera.position.x + origin.x, z = camera.position.z + origin.z, ci = Math.round(x / PATCH), cj = Math.round(z / PATCH);
      origin2.value.set(origin.x, origin.z);
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      filling = all;
      if (all) { while (fill(ci, cj)); } else fill(ci, cj);
      ruins(x, z);
      const far = FAR[level], share = SHARE[level];
      scatter.calls = ruinMesh.visible ? 1 : 0;
      const count = { stones: 0, shrubs: 0, trees: 0 };
      for (const p of patches) {
        if (!p.ready) continue;
        const px = (p.i + 0.5) * PATCH, pz = (p.j + 0.5) * PATCH;
        if (Math.hypot(px - x, pz - z) > far + PATCH * 0.75 || p.low > p.high) continue;
        ball.center.set(px - origin.x, (p.low + p.high) / 2, pz - origin.z); ball.radius = PATCH * 0.9 + (p.high - p.low) / 2;
        if (!frustum.intersectsSphere(ball)) continue;
        let near = false;
        for (const t of tables) near ||= Math.hypot(t.x - px, t.z - pz) < CLEAR + PATCH;
        for (const k of KINDS) {
          const from = p.data[k], to = buffers[k].array as Float32Array;
          for (let n = 0; n < p.count[k]; n++) {
            const o = n * STRIDE, ix = from[o], iz = from[o + 2], size = from[o + 3], dx = ix - x, dz = iz - z, reach = Math.min(k === "trees" ? TREES[level] : far, 160 + size * 700);
            if (dx * dx + dz * dz > reach * reach || from[o + 5] > share * 1.0001 && k !== "trees" || count[k] >= DRAWN[k]) continue;
            if (near && tables.some((t) => Math.hypot(t.x - ix, t.z - iz) < CLEAR)) continue;
            const at = count[k]++ * STRIDE;
            for (let e = 0; e < STRIDE; e++) to[at + e] = from[o + e];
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
    },
    dispose() {
      for (const k of KINDS) { forms[k].dispose(); (meshes[k].material as ShaderMaterial).dispose(); }
      ruinShape.dispose(); (ruinMesh.material as ShaderMaterial).dispose(); twigs.dispose();
    },
  };
  scatter.setLevel(2);
  return scatter;
}
