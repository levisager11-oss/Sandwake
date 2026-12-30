// What a walker leaves on the sand: footprints, the furrow of a slide, and the grains that fly when one runs. All of it is
// one draw. A print is laid over the sand like a pane of tinted glass: it knows its own shape, works out how much light
// that catches and how much flat sand would, and lets through as much more or less. So it has the sand's own grain and
// colour, and lies in every shade as the sand does. The ripples under it are smoothed away by the sand itself, which is told
// where somebody has trodden. Also here: whether, and how, one's own shadow stands (see figure.ts); and what water does under
// feet: the drops it throws, and the wet prints that somebody leaves on hard crust who comes out of it.
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, CustomBlending, DataTexture, DoubleSide, DynamicDrawUsage, GLSL3, Group, InterleavedBuffer, InterleavedBufferAttribute, LinearFilter, Mesh, OneFactor, RedFormat, ShaderMaterial, SrcAlphaFactor, UnsignedByteType, Vector2, Vector4, ZeroFactor, type IUniform, type Object3D } from "three";
import type { Step, Walker } from "../walk/walker";
import { groundAt, type Lie } from "../world/dunes";
import type { Light } from "./api";
import { figureUniforms, stand } from "./figure";
import { ACROSS, ALONG, LASTS, printPicture } from "./prints";
import { TRACKS_FRAGMENT, TRACKS_VERTEX } from "./tracks.glsl";

export interface Tracks {
  group: Object3D;
  /** A foot has come down (see Step in src/walk/walker.ts). */
  step(s: Step, /** Somebody else's than the walker's of `update`. */ by?: { yaw: number; pace: number }): void;
  /** A foot has come down on crust that bears it, and wets it: 1 straight out of the water, 0 not at all. */
  wet(s: Step, much: number): void;
  /** Throws a drop of water: from where, how fast (m/s), how large (m), and how long until it has fallen back at the latest (s). */
  drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, lasts: number): void;
  /** The storm has taken them all. */
  wipe(): void;
  /** What stands on the sand with its weight (the feet of an aircraft), in the world: a soft dark ring where each one touches it. Tell it when that changes. */
  rest(feet: readonly Rest[], ground: (x: number, z: number) => number): void;
  /** `w`: null while nobody walks (the prints stay). `ground`: height of the sand. `lit`: share of the sun's light at the walker, 0 to 1. */
  update(w: Walker | null, light: Light, lit: number, ground: (x: number, z: number) => number, origin: { x: number; z: number }, dt: number): void;
  dispose(): void;
}

/** An oval on the sand: its middle, which way its length points (like a heading), half its length and half its width (m). */
export interface Rest { x: number; z: number; yaw: number; long: number; wide: number }

/** The most prints and pieces of furrow, feet of something that rests, and flying grains and drops. */
export const PRINTS = 480, RESTS = 8, GRAINS = 240;
/** Points of a print and of a grain, and numbers for each point: place, on the shape, how it lies, its life. */
const CORNERS = 6, STRIDE = 14, FIRST_REST = PRINTS * CORNERS, FIRST_GRAIN = FIRST_REST + RESTS * 4;
/** The picture of where the ripples are gone: points along a side, and how wide each is (m). */
const TROD = 512, CELL = 0.05;
/** Length of one piece of a furrow, and how wide it is (m). */
const PIECE = ALONG / 2, FURROW = 0.66;

const trod = new Uint8Array(TROD * TROD), trodPicture = new DataTexture(trod, TROD, TROD, RedFormat, UnsignedByteType);
trodPicture.magFilter = trodPicture.minFilter = LinearFilter; trodPicture.wrapS = trodPicture.wrapT = ClampToEdgeWrapping; trodPicture.needsUpdate = true;
/** For the sand: where somebody has trodden, the middle of that picture in the scene, points of it to a metre, and whether there is anything in it. */
export const trodUniforms: Record<string, IUniform> = { uTrod: { value: trodPicture }, uTrodAt: { value: new Vector4(0, 0, 1 / (TROD * CELL), 0) } };

/** One mark: where, which way, what (0 to 2 a foot, 3 a piece of furrow, from 8 on a wet foot), when. */
interface Mark { x: number; z: number; sin: number; cos: number; shape: number; born: number; deep: number }

export function createTracks(sand: Record<string, IUniform>): Tracks {
  const data = new Float32Array((FIRST_GRAIN + GRAINS * 4) * STRIDE), buffer = new InterleavedBuffer(data, STRIDE), geometry = new BufferGeometry(), index: number[] = [];
  buffer.setUsage(DynamicDrawUsage);
  // (The last print comes first, so that all there are and the rest after them lie side by side.)
  for (let n = PRINTS - 1; n >= 0; n--) for (const k of [0, 2]) { const a = n * CORNERS + k; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  for (let n = 0; n < RESTS + GRAINS; n++) { const a = FIRST_REST + n * 4; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  geometry.setAttribute("position", new InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute("aShape", new InterleavedBufferAttribute(buffer, 4, 3)); geometry.setAttribute("aLie", new InterleavedBufferAttribute(buffer, 4, 7)); geometry.setAttribute("aLife", new InterleavedBufferAttribute(buffer, 3, 11));
  geometry.setIndex(new BufferAttribute(new Uint16Array(index), 1));
  geometry.setDrawRange(0, 0);
  const picture = printPicture(), now = { value: 0 }, zero = { value: new Vector2() };
  const material = new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...sand, uPrints: { value: picture }, uNow: now, uOrigin: zero }, vertexShader: TRACKS_VERTEX, fragmentShader: TRACKS_FRAGMENT, side: DoubleSide, depthWrite: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  const mesh = new Mesh(geometry, material), group = new Group();
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 0.15; mesh.visible = false; // right after the sand
  group.add(mesh);

  const marks: Mark[] = Array.from({ length: PRINTS }, () => ({ x: 0, z: 0, sin: 0, cos: 1, shape: 0, born: -1e9, deep: 0 }));
  let used = 0, resting = 0, next = 0, grain = 0, flying = -1e9, painted = -1e9, stale = false, midX = 0, midZ = 0, height: ((x: number, z: number) => number) | null = null;
  const lies: Lie = { y: 0, floor: 0, pan: 0 };
  let look = 0, pace = 0, slide = 0, slid = 0, lastX = 0, lastZ = 0, lastSin = 0, lastCos = 1, piece = -1, tail = 0, dice = 1;
  const roll = (): number => (dice = Math.imul(dice, 48271) >>> 0, (dice >>> 8) / 16777216);
  /** Hands a run of points to the graphics card. */
  const changed = (from: number, count: number): void => { buffer.addUpdateRange(from * STRIDE, count * STRIDE); buffer.needsUpdate = true; };

  function point(at: number, x: number, y: number, z: number, u: number, v: number, shape: number, more: number, a: number, b: number, c: number, d: number, born: number, e: number, f: number): void {
    const o = at * STRIDE;
    data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = u; data[o + 4] = v; data[o + 5] = shape; data[o + 6] = more;
    data[o + 7] = a; data[o + 8] = b; data[o + 9] = c; data[o + 10] = d; data[o + 11] = born; data[o + 12] = e; data[o + 13] = f;
  }
  function take(x: number, z: number, sin: number, cos: number, shape: number, deep: number): number {
    const n = next, m = marks[n];
    next = (next + 1) % PRINTS; used = Math.max(used, n + 1); stale = true;
    m.x = x; m.z = z; m.sin = sin; m.cos = cos; m.shape = shape; m.born = now.value; m.deep = deep;
    return n;
  }
  /** Throws a grain (`size` in m) or, larger, a breath of dust. `fall`: how steeply the sand falls off where it flies. */
  function fling(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, fall: number, lasts: number, kind = size > 0.05 ? 5 : 4): void {
    const a = FIRST_GRAIN + grain * 4, number = roll();
    grain = (grain + 1) % GRAINS; flying = Math.max(flying, now.value + lasts);
    for (let k = 0; k < 4; k++) point(a + k, x, y, z, (k & 1) * 2 - 1, (k >> 1) * 2 - 1, kind, size, vx, vy, vz, fall, now.value, lasts, number);
    changed(a, 4);
  }

  /** Lays the next piece of the furrow from where the last one ended to here. */
  function plough(x: number, z: number): void {
    if (!height) return;
    const dx = x - lastX, dz = z - lastZ, far = Math.hypot(dx, dz) || 1, sin = dx / far, cos = -dz / far, begins = piece < 0;
    if (begins) { lastSin = sin; lastCos = cos; }
    const n = take((x + lastX) / 2, (z + lastZ) / 2, sin, cos, 3, 1), v = (tail++ & 1) * 0.5;
    for (let k = 0; k < CORNERS; k++) {
      const row = k >> 1, t = row / 2, side = (k & 1) - 0.5, s = lastSin + (sin - lastSin) * t, c = lastCos + (cos - lastCos) * t, px = lastX + dx * t + c * side * FURROW, pz = lastZ + dz * t + s * side * FURROW;
      // It begins and ends softly; the end is made whole when the next piece follows.
      lie(n * CORNERS + k, px, pz, side + 0.5, v + t * 0.5, 3, 1, sin, cos, row === 0 && begins || row === 2 ? 0 : 1);
    }
    if (!begins) for (const k of [4, 5]) { data[(piece * CORNERS + k) * STRIDE + 12] = 1; changed(piece * CORNERS + k, 1); }
    changed(n * CORNERS, CORNERS);
    lastX = x; lastZ = z; lastSin = sin; lastCos = cos; piece = n;
  }
  /** A point of a print, on the sand, with the slope of the sand there in the print's own directions. */
  function lie(at: number, x: number, z: number, u: number, v: number, shape: number, mirrored: number, sin: number, cos: number, deep: number): void {
    const e = 0.3, y = height!(x, z), gx = (height!(x + e, z) - height!(x - e, z)) / (2 * e), gz = (height!(x, z + e) - height!(x, z - e)) / (2 * e);
    point(at, x, y, z, u, v, shape, mirrored, sin, cos, gx, gz, now.value, deep, 0);
  }

  /** Paints anew where the ripples are gone, round the walker. */
  function paint(): void {
    painted = now.value; stale = false;
    trod.fill(0);
    let any = false;
    for (let n = 0; n < used; n++) {
      const m = marks[n], left = m.deep * (1 - Math.max(0, Math.min(1, (now.value - m.born) / LASTS))), cx = (m.x - midX) / CELL + TROD / 2, cz = (m.z - midZ) / CELL + TROD / 2;
      if (left <= 0 || Math.min(cx, cz) < 10 || Math.max(cx, cz) > TROD - 10) continue;
      any = true;
      const long = m.shape === 3 ? 0.20 : 0.11, wide = m.shape === 3 ? 0.17 : 0.045, blur = 0.10, r = m.shape === 3 ? 9 : 7;
      for (let j = Math.floor(cz) - r; j <= cz + r; j++) for (let i = Math.floor(cx) - r; i <= cx + r; i++) {
        const x = (i + 0.5 - cx) * CELL, z = (j + 0.5 - cz) * CELL, a = x * m.sin - z * m.cos, b = x * m.cos + z * m.sin, d = Math.hypot(Math.max(0, Math.abs(a) - long), Math.max(0, Math.abs(b) - wide)), t = Math.max(0, 1 - d / blur), o = j * TROD + i;
        trod[o] = Math.max(trod[o], 255 * Math.min(1, left * 1.6) * t * t * (3 - 2 * t));
      }
    }
    trodPicture.needsUpdate = true;
    (trodUniforms.uTrodAt.value as Vector4).w = any ? 1 : 0;
  }

  return {
    group,
    step(s, by) {
      // (In a slide the feet do not leave the sand: the furrow is laid by `update`.)
      if (!height || !by && slide > 0.5) return; const look0 = by?.yaw ?? look, pace0 = by?.pace ?? pace;
      // Whoever goes backwards or sideways still has the toes in front.
      const off = Math.atan2(Math.sin(s.yaw - look0), Math.cos(s.yaw - look0)), side = s.left ? 1 : -1, ahead = s.yaw + 0.12 * side, toes = Math.abs(off) < 0.9 ? s.yaw : look0 - 0.12 * side;
      // It comes down in front of one, where the shadow's foot does.
      const x = s.x + Math.sin(ahead) * 0.20, z = s.z - Math.cos(ahead) * 0.20, sin = Math.sin(toes + 0.1 * (roll() - 0.5)), cos = Math.cos(toes), run = pace0 > 3.1;
      // (On the bare floors between the dunes one sinks in less, and hardly at all where they are clay.)
      const { floor, pan } = groundAt(x, z, lies), deep = (0.62 + 0.45 * s.deep) * (1 - (0.25 + 0.42 * pan) * Math.max(0, Math.min(1, (floor - 0.4) * 2))), shape = run ? 2 : roll() < 0.5 ? 0 : 1;
      const n = take(x, z, sin, cos, shape, deep);
      for (let k = 0; k < CORNERS; k++) {
        const u = (k & 1) - 0.5, v = (k >> 1) / 2 - 0.5, a = v * ALONG, b = u * ACROSS;
        lie(n * CORNERS + k, x + sin * a + cos * b, z - cos * a + sin * b, u + 0.5, v + 0.5, shape, side, sin, cos, deep);
      }
      changed(n * CORNERS, CORNERS);
      // Running throws sand back, and a slope lets some of it trickle down.
      const y = height(x, z), e = 0.5, gx = (height(x + e, z) - height(x - e, z)) / (2 * e), gz = (height(x, z + e) - height(x, z - e)) / (2 * e), steep = Math.hypot(gx, gz);
      if (run) for (let k = 0; k < 20; k++) { const a = ahead + Math.PI + (roll() - 0.5) * 1.3, v = 0.5 + 1.7 * roll(); fling(x, y + 0.02, z, Math.sin(a) * v + 0.25 * Math.sin(ahead) * pace0, 0.5 + 1.3 * roll(), -Math.cos(a) * v - 0.25 * Math.cos(ahead) * pace0, 0.0018 + 0.0045 * roll() ** 3, 0, 0.9); }
      if (run) for (let k = 0; k < 2; k++) fling(x, y + 0.04 + 0.05 * k, z, (k * 0.5 - 0.5) * Math.sin(ahead) + 0.5, 0.25 + 0.15 * k, (0.5 - k * 0.5) * Math.cos(ahead) + 0.25, 0.10 + 0.08 * k, 0, 1.3);
      if (steep > 0.3) for (let k = 0; k < 6; k++) trickle(x, y, z, gx, gz, steep);
    },
    wet(s, much) {
      if (!height || much < 0.02) return;
      const paints = stale, side = s.left ? 1 : -1, ahead = s.yaw + 0.12 * side, x = s.x + Math.sin(ahead) * 0.20, z = s.z - Math.cos(ahead) * 0.20, sin = Math.sin(s.yaw), cos = Math.cos(s.yaw), shape = 8 + (roll() < 0.5 ? 0 : 1), n = take(x, z, sin, cos, shape, 0);
      for (let k = 0; k < CORNERS; k++) { const u = (k & 1) - 0.5, v = (k >> 1) / 2 - 0.5, a = v * ALONG, b = u * ACROSS; lie(n * CORNERS + k, x + sin * a + cos * b, z - cos * a + sin * b, u + 0.5, v + 0.5, shape, side, sin, cos, much); }
      changed(n * CORNERS, CORNERS); stale = paints; // (no ripple is gone for it)
    },
    drop(x, y, z, vx, vy, vz, size, lasts) { fling(x, y, z, vx, vy, vz, size, 0, lasts, 7); },
    wipe() {
      used = next = 0; piece = -1; flying = -1e9;
      for (const m of marks) m.deep = 0;
      paint();
    },
    rest(feet, ground) {
      resting = Math.min(RESTS, feet.length);
      for (let n = 0; n < RESTS; n++) for (let k = 0; k < 4; k++) {
        const f = feet[n], u = (k & 1) * 2 - 1, v = (k >> 1) * 2 - 1, at = FIRST_REST + n * 4 + k;
        if (n >= resting) { point(at, 0, 0, 0, u, v, 6, 0, 0, 1, 0, 0, 0, 0, 0); continue; }
        const s = Math.sin(f.yaw), c = Math.cos(f.yaw), x = f.x + s * v * f.long + c * u * f.wide, z = f.z - c * v * f.long + s * u * f.wide;
        point(at, x, ground(x, z), z, u, v, 6, 0, s, c, 0, 0, 0, 1, 0);
      }
      changed(FIRST_REST, RESTS * 4);
    },
    update(w, light, lit, ground, origin, dt) {
      now.value += dt; height = ground;
      zero.value.set(origin.x, origin.z);
      const flat = 1 - light.dir.y * light.dir.y;
      stand(w, light.dir, (sand.uSunSoft?.value ?? 0.006) * flat, lit * light.direct, ground, origin.x, origin.z, dt);
      if (w) {
        look = w.yaw; pace = w.pace; slide = w.slide;
        if (slide > 0.5 && pace > 0.4) {
          if (piece < 0 && slid === 0) { lastX = w.x; lastZ = w.z; slid = 1; }
          if (Math.hypot(w.x - lastX, w.z - lastZ) >= PIECE) plough(w.x, w.z);
          if (roll() < dt * 26) { const e = 0.5, x = w.x + (roll() - 0.5) * 0.5, z = w.z + (roll() - 0.5) * 0.5, gx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), gz = (ground(x, z + e) - ground(x, z - e)) / (2 * e); trickle(x, ground(x, z), z, gx, gz, Math.hypot(gx, gz)); }
        } else { piece = -1; slid = 0; }
        if (Math.hypot(w.x - midX, w.z - midZ) > 2.5) { midX = Math.round(w.x / CELL) * CELL; midZ = Math.round(w.z / CELL) * CELL; stale = true; }
      }
      const at = trodUniforms.uTrodAt.value as Vector4;
      at.x = midX - origin.x; at.y = midZ - origin.z;
      if (stale || at.w > 0 && now.value - painted > 6) paint();
      const some = now.value < flying;
      mesh.visible = used + resting > 0 || some;
      geometry.setDrawRange((PRINTS - used) * 12, used * 12 + RESTS * 6 + (some ? GRAINS * 6 : 0));
    },
    dispose() { geometry.dispose(); material.dispose(); picture.dispose(); (trodUniforms.uTrodAt.value as Vector4).w = 0; figureUniforms.uFigure.value = 0; },
  };

  /** A grain that runs down the slope (`gx`, `gz`). */
  function trickle(x: number, y: number, z: number, gx: number, gz: number, steep: number): void {
    const v = (0.5 + 0.9 * roll()) * Math.min(1, steep * 1.6), aside = (roll() - 0.5) * 0.5, dx = -gx / steep, dz = -gz / steep;
    fling(x, y + 0.006, z, (dx - dz * aside) * v, 0.15 * roll(), (dz + dx * aside) * v, 0.0022 + 0.003 * roll() ** 2, steep, 1.6);
  }
}
