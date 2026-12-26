// The shadows of a place, worked out on the processor, a little in every picture: first how near to the light each point
// of it is, as the sun sees it (a table the things themselves look into), and from that the shade on the sand, already
// softened, which is laid over the sand as a thin sheet. So no picture is ever drawn for it on the graphics card.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, GLSL3, LinearFilter, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, RedFormat, RGFormat, ShaderMaterial, Vector3, type IUniform } from "three";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { duneShade } from "../havens/cast";
import type { Frame } from "../craft/frame";
import { FRAYED, type Mould } from "./mould";
import { TABLE as N } from "./past.glsl";

/** Texels of the shade across the light and along it, pieces of the sheet, and how far it reaches at most (m). */
const W = 256, H = 448, ACROSS = 18, ALONG = 48, LONGEST = 64;
/** Triangles, rows of texels in one step. */
const TRIS = 700, ROWS = 12;

/** What throws the shadows: some of the corners of a mould, in the space of the place, and what goes on round it. */
export interface Caster {
  mould: Mould; from: number; to: number;
  /** For whoever stands in it the table holds only what lies round there, and that from the full form (`fine`: its corners). The shade on the sand outside stays as it is meanwhile. */
  look?: { x: number; y: number; z: number; r: number } | null; fine?: [number, number];
  /** The middle of all of it, how far it reaches from there, and how high it stands (m). */
  x: number; y: number; z: number; r: number;
  /** Height of the sand and of the place's own zero, in the place's space. */
  ground(x: number, z: number): number;
  /** Where in the world its zero is. */
  at: { x: number; y: number; z: number };
  /** Upright ovals close to which hardly any sky is seen: x, z, heading, half lengths. */
  close: readonly { x: number; z: number; way: number; long: number; wide: number }[];
  /** What else lies there and may be taken away: where, in the space of the place. */
  more: { shape: BufferGeometry; f: Frame }[];
}

export interface Past {
  uniforms: Record<string, IUniform>;
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** `far`: how far the eye is from it. */
  update(c: Caster | null, far: number, light: Vector3, origin: { x: number; z: number }, dt: number): void;
  /** Something has been taken away: its shadow goes too. */
  again(): void;
  dispose(): void;
}

const VERTEX = /* glsl */`
in vec3 aAt; in vec2 aOn; uniform vec3 uEye;
out vec3 vPos; out vec2 vOn;
void main() {
  vPos = (modelMatrix * vec4(aAt, 1.0)).xyz; vOn = aOn;
  // As if it lay a hand higher, but only for what hides it: the sand is drawn a little otherwise than it is worked out
  // here, more so far away. (What stands here is drawn after it.)
  float d = distance(vPos, uEye);
  // (And a few centimetres really higher: its net cuts off the crests of the sand, and a bright line would be left along them.)
  vPos.y += min(0.02 + 0.010 * d, 0.12);
  float lift = (0.20 + 0.0016 * d) / max(uEye.y - vPos.y, 0.6);
  gl_Position = projectionMatrix * viewMatrix * vec4(mix(vPos, uEye, min(lift, 0.18)), 1.0);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform sampler2D uShadeHere; uniform vec4 uPastHow;
in vec3 vPos; in vec2 vOn; out vec4 oColour;
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec2 told = vec2(texture(uShadeHere, vOn).r, 0.0);
  // Below the half it is only the sky that is hidden there, over it the sun.
  float edge = min(min(vOn.x, 1.0 - vOn.x) * 12.0, min(vOn.y * 14.0, (1.0 - vOn.y) * 5.0)); told *= clamp(edge, 0.0, 1.0);
  vec3 sun = uSunLight * max(uLamp.y, 0.0) * 0.85 * reaches(vPos) * smoothstep(-1.0, 1.0, (vPos.y - uPastHow.z) / uPastHow.w), sky = max(uSky0 + uSkyY, 0.0) * 0.36;
  float share = (sun.r + sun.g + sun.b) / max(sun.r + sun.g + sun.b + sky.r + sky.g + sky.b, 1e-6);
  float dark = told.x * share * uPastHow.x * smoothstep(0.03, 0.12, uLamp.y);
  oColour = vec4(airLight(-to / dist) * (1.0 - left(vPos, dist)) * dark, dark);
}
`;

/** What such a sheet is drawn with. Whoever lays one of their own (render/loads/shade.ts) gets the same program. `how`: as uPastHow. */
export const shadeMaterial = (shared: Record<string, IUniform>, eye: Vector3, shade: DataTexture, how: IUniform): ShaderMaterial => new ShaderMaterial({ name: "places' shade", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...shared, uEye: { value: eye }, uShadeHere: { value: shade }, uPastHow: how } });

export function createPast(shared: Record<string, IUniform>, eye: Vector3): Past {
  const empty = (): Uint8Array => new Uint8Array(N * N * 2), table = new DataTexture(empty(), N, N, RGFormat);
  table.minFilter = table.magFilter = NearestFilter; table.generateMipmaps = false; table.needsUpdate = true;
  const shade = new DataTexture(new Uint8Array(W * H), W, H, RedFormat);
  shade.minFilter = shade.magFilter = LinearFilter; shade.generateMipmaps = false; shade.unpackAlignment = 1; shade.needsUpdate = true;
  // One is shown while the next is worked out.
  let near = new Uint16Array(N * N);
  const mask = new Float32Array(W * H), soft = new Float32Array(W * H), bytes = new Uint8Array(W * H);
  const X = [0, 0, 0, 0], Y = [0, 0, 0, 0], Z = [0, 0, 0, 0], how = [0, 0, -1e4, 1];
  const uniforms: Record<string, IUniform> = { uPast: { value: table }, uPastX: { value: [0, 0, 0, 0] }, uPastY: { value: [0, 0, 0, 0] }, uPastZ: { value: [0, 0, 0, 0] }, uPastHow: { value: how } };

  const geometry = new BufferGeometry(), place = new BufferAttribute(new Float32Array((ACROSS + 1) * (ALONG + 1) * 3), 3), on = new Float32Array((ACROSS + 1) * (ALONG + 1) * 2), index: number[] = [];
  for (let j = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++) { const o = j * (ACROSS + 1) + i; on[o * 2] = i / ACROSS; on[o * 2 + 1] = j / ALONG; if (i < ACROSS && j < ALONG) index.push(o, o + ACROSS + 1, o + 1, o + 1, o + ACROSS + 1, o + ACROSS + 2); }
  geometry.setAttribute("aAt", place); geometry.setAttribute("aOn", new BufferAttribute(on, 2)); geometry.setIndex(index);
  const material = shadeMaterial(shared, eye, shade, uniforms.uPastHow);
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 0.12; mesh.visible = false; mesh.frustumCulled = false; // (after the sand, before what stands on it)

  const ax = new Vector3(), ay = new Vector3(), L = new Vector3(), UP = new Vector3(0, 1, 0), heights = new Float32Array((ACROSS + 1) * (ALONG + 1));
  /** Metres from the middle, along the ground away from the light, for a share of the sheet: finer where the thing itself stands. */
  let reach = 20;
  const alongAt = (v: number, r: number): number => -r + (reach + r) * (0.45 * v + 0.55 * v * v);

  /** Triangles as the light sees them: how near to it each texel of the table is. */
  const px = new Float64Array(3), py = new Float64Array(3), pd = new Float64Array(3), pl = new Float64Array(3);
  function* throwAll(at: Float32Array, on: Float32Array, idx: Uint16Array, from: number, to: number, { x: ex, y: ey, z: ez, r }: Pick<Caster, "x" | "y" | "z" | "r">, toX: number): Generator<void> {
    for (let i = from, n = 0; i < to; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = idx[i + k], x = at[v * 3] - ex, y = at[v * 3 + 1] - ey, z = at[v * 3 + 2] - ez;
        px[k] = (x * ax.x + y * ax.y + z * ax.z) * toX + N / 2 - 0.5; py[k] = (x * ay.x + y * ay.y + z * ay.z) * toX + N / 2 - 0.5; pd[k] = (x * L.x + y * L.y + z * L.z) / (2 * r) + 0.5; pl[k] = on[v * 4 + 2];
      }
      const area = (px[1] - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (py[1] - py[0]);
      if (Math.abs(area) < 1e-6) continue;
      // (A little wider than it is: a rib is hardly wider than a texel.)
      const x0 = Math.max(0, Math.ceil(Math.min(px[0], px[1], px[2]) - 0.35)), x1 = Math.min(N - 1, Math.floor(Math.max(px[0], px[1], px[2]) + 0.35)), y0 = Math.max(0, Math.ceil(Math.min(py[0], py[1], py[2]) - 0.35)), y1 = Math.min(N - 1, Math.floor(Math.max(py[0], py[1], py[2]) + 0.35));
      const e = 0.35 * (Math.abs(px[1] - px[0]) + Math.abs(px[2] - px[0]) + Math.abs(px[2] - px[1]) + Math.abs(py[1] - py[0]) + Math.abs(py[2] - py[0]) + Math.abs(py[2] - py[1])) / 3 / Math.abs(area);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const b = ((x - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (y - py[0])) / area, d = ((px[1] - px[0]) * (y - py[0]) - (x - px[0]) * (py[1] - py[0])) / area, a = 1 - b - d;
        if (a < -e || b < -e || d < -e || a * pl[0] + b * pl[1] + d * pl[2] < FRAYED) continue;
        const v = Math.min(65535, Math.max(1, (a * pd[0] + b * pd[1] + d * pd[2]) * 65535)), o = y * N + x;
        if (v > near[o]) near[o] = v;
      }
      if (++n % TRIS === 0) yield;
    }
  }

  function* work(c: Caster): Generator<void> {
    const { mould: m } = c, { x: ex, y: ey, z: ez, r } = round;
    ax.crossVectors(UP, L).normalize(); ay.crossVectors(L, ax);
    near.fill(0);
    yield;
    const toX = N / 2 / r;
    yield* throwAll(m.at, m.on, m.index, ...(alone && c.fine || [c.from, c.to] as const), round, toX);
    for (const { shape, f } of c.more) {
      const from = shape.getAttribute("aAt").array as Float32Array, moved = new Float32Array(from.length);
      for (let k = 0; k < from.length; k += 3) for (let a = 0; a < 3; a++) moved[k + a] = f[a] * from[k] + f[3 + a] * from[k + 1] + f[6 + a] * from[k + 2] + f[9 + a];
      yield* throwAll(moved, shape.getAttribute("aOn").array as Float32Array, shape.index!.array as Uint16Array, 0, shape.index!.count, round, toX);
    }
    if (alone) return;
    // Where the sheet lies: away from the light, as long as the shadow is.
    const flat = Math.hypot(L.x, L.z) || 1e-3, dx = -L.x / flat, dz = -L.z / flat, tall = Math.min(10, c.y - c.ground(c.x, c.z) + r);
    reach = Math.min(LONGEST, r * 0.6 + tall * flat / Math.max(0.09, L.y));
    for (let j = 0; j <= ALONG; j++) {
      const t = alongAt(j / ALONG, r);
      for (let i = 0; i <= ACROSS; i++) { const s = (i / ACROSS * 2 - 1) * r; heights[j * (ACROSS + 1) + i] = c.ground(ex + ax.x * s + dx * t, ez + ax.z * s + dz * t); }
      if (j % 3 === 2) yield;
    }
    // Which of its points lie behind something; then the edges are softened, the more the farther the shadow has fallen.
    for (let j = 0; j < H; j++) {
      const v = (j + 0.5) / H, t = alongAt(v, r), gj = v * ALONG, j0 = Math.min(ALONG - 1, Math.floor(gj)), fj = gj - j0;
      for (let i = 0; i < W; i++) {
        const u = (i + 0.5) / W, s = (u * 2 - 1) * r, gi = u * ACROSS, i0 = Math.min(ACROSS - 1, Math.floor(gi)), fi = gi - i0, o = j0 * (ACROSS + 1) + i0;
        const y = (heights[o] * (1 - fi) + heights[o + 1] * fi) * (1 - fj) + (heights[o + ACROSS + 1] * (1 - fi) + heights[o + ACROSS + 2] * fi) * fj;
        const x = ax.x * s + dx * t, z = ax.z * s + dz * t, h = y - ey, qx = Math.round((x * ax.x + z * ax.z) * toX + N / 2 - 0.5), qy = Math.round((x * ay.x + h * ay.y + z * ay.z) * toX + N / 2 - 0.5);
        mask[j * W + i] = qx >= 0 && qy >= 0 && qx < N && qy < N && near[qy * N + qx] > Math.max(0, ((x * L.x + h * L.y + z * L.z) / (2 * r) + 0.5) * 65535 + 2000 / r) ? 1 : 0;
      }
      if (j % ROWS === ROWS - 1) yield;
    }
    const wide = 2 * r / W;
    for (let j = 0; j < H; j++) {
      const t = alongAt((j + 0.5) / H, r), far = Math.max(0, t) / flat, q = Math.max(1, Math.round((0.05 + 0.0075 * far) / wide));
      blur(mask, soft, j * W, 1, W, q);
      if (j % (ROWS * 2) === ROWS * 2 - 1) yield;
    }
    for (let i = 0; i < W; i++) { down(soft, mask, i, r); if (i % ROWS === ROWS - 1) yield; }
    for (let j = 0; j < H; j++) {
      const t = alongAt((j + 0.5) / H, r);
      for (let i = 0; i < W; i++) {
        const s = ((i + 0.5) / W * 2 - 1) * r, x = ex + ax.x * s + dx * t, z = ez + ax.z * s + dz * t;
        let sky = 0;
        if (t < r) for (const o of c.close) { const a = (x - o.x) * Math.sin(o.way) - (z - o.z) * Math.cos(o.way), b = (x - o.x) * Math.cos(o.way) + (z - o.z) * Math.sin(o.way), d = Math.hypot(a / (o.long + 0.75), b / (o.wide + 0.75)); if (d < 1) sky = Math.max(sky, (1 - d * d) ** 1.5); }
        const m0 = mask[j * W + i]; bytes[j * W + i] = 255 * Math.min(1, m0 * 0.94 + (1 - m0) * 0.5 * sky);
      }
      if (j % (ROWS * 2) === ROWS * 2 - 1) yield;
    }
  }
  /** Two runs of a mean over 2q + 1 texels. */
  const line = new Float32Array(Math.max(W, H));
  function blur(a: Float32Array, b: Float32Array, from: number, step: number, n: number, q: number): void {
    for (let run = 0; run < 2; run++) {
      const src = run ? b : a; let sum = 0;
      for (let k = 0; k < n; k++) line[k] = src[from + k * step];
      for (let k = -q; k <= q; k++) sum += line[Math.min(n - 1, Math.max(0, k))];
      for (let k = 0; k < n; k++) { b[from + k * step] = sum / (2 * q + 1); sum += line[Math.min(n - 1, k + q + 1)] - line[Math.max(0, k - q)]; }
    }
  }
  /** The same down a column, where the width changes on the way. */
  function down(a: Float32Array, b: Float32Array, i: number, r: number): void {
    let sum = 0;
    for (let k = 0; k < H; k++) { line[k] = sum; sum += a[k * W + i]; }
    for (let k = 0; k < H; k++) {
      const t = alongAt((k + 0.5) / H, r), step = Math.max(0.01, alongAt((k + 1.5) / H, r) - t), q = Math.max(1, Math.round((0.05 + 0.010 * Math.max(0, t)) / step)), lo = Math.max(0, k - q), hi = Math.min(H, k + q + 1);
      b[k * W + i] = ((hi === H ? sum : line[hi]) - line[lo]) / (hi - lo);
    }
  }

  let of: Caster | null = null, job: Generator<void> | null = null, seen = 0, ready = false, since = 0, laid = false;
  const shown = new Vector3();
  /** What the table holds: all of it, or `alone` what lies round somebody inside. */
  let round = { x: 0, y: 0, z: 0, r: 1 }, held = round, alone = false;
  function hand(c: Caster): void {
    // The new table and the new sheet are shown in the same picture.
    (table.image.data as Uint8Array).set(new Uint8Array(near.buffer)); table.needsUpdate = true;
    held = round;
    { const k = 0.5 / round.r, put = (o: number[], d: Vector3): void => { o[0] = d.x * k; o[1] = d.y * k; o[2] = d.z * k; o[3] = 0.5 - (round.x * d.x + round.y * d.y + round.z * d.z) * k; }; put(X, ax); put(Y, ay); put(Z, L); how[1] = k; }
    shown.copy(L); ready = true; since = 0;
    if (alone) return;
    (shade.image.data as Uint8Array).set(bytes); shade.needsUpdate = true;
    const p = place.array as Float32Array, flat = Math.hypot(L.x, L.z) || 1e-3;
    for (let j = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++) { const o = j * (ACROSS + 1) + i, t = alongAt(j / ALONG, c.r), s = (i / ACROSS * 2 - 1) * c.r; p[o * 3] = c.x + ax.x * s - L.x / flat * t; p[o * 3 + 1] = heights[o]; p[o * 3 + 2] = c.z + ax.z * s - L.z / flat * t; }
    place.needsUpdate = true;
    const a = duneShade(c.at.x, c.at.z, L), b = duneShade(c.at.x + 4, c.at.z, L);
    how[2] = a; how[3] = 0.35 + Math.min(3, Math.abs(a - b) * 0.5);
  }

  return {
    uniforms, mesh,
    update(c, far, light, origin, dt) {
      if (c !== of) { of = c; job = null; ready = false; seen = 0; laid = false; }
      since += dt;
      if (!c || light.y < 0.02) { mesh.visible = false; how[0] = 0; how[2] = c ? how[2] : -1e4; return; }
      if (ready && shown.dot(light) < 0.99) { ready = false; seen = 0; job = null; }
      // Close by it follows the sun as it goes; from the air now and then will do.
      const want = laid && c.look || c, moved = ready && (want.x !== held.x || want.z !== held.z || want.r !== held.r);
      if (!job && (!ready || moved || since > (far < 120 ? 0.5 : far < 500 ? 2 : 6) && shown.distanceToSquared(light) > 1e-6)) { L.copy(light); round = { x: want.x, y: want.y, z: want.z, r: want.r }; alone = want !== c; job = work(c); }
      if (job) { const until = performance.now() + (ready && !moved ? 0.35 : 1); do { if (job.next().done) { job = null; hand(c); laid = true; break; } } while (performance.now() < until); }
      seen = Math.min(1, seen + (ready ? dt * 1.6 : 0)); how[0] = seen;
      const sx = c.at.x - origin.x, sz = c.at.z - origin.z;
      for (const [name, o] of [["uPastX", X], ["uPastY", Y], ["uPastZ", Z]] as const) { const u = uniforms[name].value as number[]; u[0] = o[0]; u[1] = o[1]; u[2] = o[2]; u[3] = o[3] - o[0] * sx - o[1] * c.at.y - o[2] * sz; }
      mesh.position.set(sx, c.at.y, sz); mesh.visible = ready && far < 2200;
    },
    again() { since = 1e9; job = null; shown.x += 0.01; },
    dispose() { table.dispose(); shade.dispose(); geometry.dispose(); material.dispose(); },
  };
}
