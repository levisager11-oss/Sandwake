// Draws the board of the game with stones, everything that lies on it, and its shade. What there is to see comes from src/inside/play.ts; how it looks from board.glsl.ts and carved.ts.
import { BufferAttribute, BufferGeometry, CustomBlending, DataTexture, GLSL3, Group, Matrix4, Mesh, ShaderMaterial, SrcColorFactor, Vector2, Vector3, Vector4, ZeroFactor, type IUniform } from "three";
import type { P3 } from "../../inside/form";
import { LONG, midX, midZ, PEBBLES, PITCH, TOP, WIDE, type Pebbles } from "../../inside/pebbles";
import { bowlOf, STONES, type Who } from "../../inside/stones";
import { boardFragment, BOARD_VERTEX, SHADE_FRAGMENT, SHADE_VERTEX, SPREAD, THINGS } from "./board.glsl";
import { carve, CLOTH_X, CLOTH_Z, DISH_DEEP, paintBoard, paintGrain } from "./carved";

/** What the board shows: a `Play`, or anything else that has this. */
export interface Shown { readonly pebbles: Pick<Pebbles, "pose" | "place">; readonly raised: Float64Array; readonly bow: number; readonly slid: number }
export interface BoardOptions {
  /** Those of the room: uSunAt, uSunTint_, uEyeAt, in the space the board is put in (`put`). They are only read. */
  uniforms: Record<string, IUniform>;
  /** A GLSL function `float sunlit(vec3 p)` for discs of sunlight that may fall on the board, as in `FolkOptions`; what it asks for has to be in `uniforms`. */
  sunlit?: string;
}
export interface BoardModel {
  readonly group: Group;
  /** Makes it, a little with every call (ms); true once it is there. Before that nothing is drawn. */
  step(ms: number): boolean;
  /** Where it stands: the middle of its underside, and which way the guest looks (as in walk/walker.ts). */
  put(at: P3, yaw: number): void;
  /** The light where it stands: twelve numbers (probe.glsl.ts). */
  light(probe: Float32Array): void;
  /** Once a picture. */
  show(game: Shown, dt: number, t: number): void;
  /** Which of the guest's hollows a ray meets (0 to 5), or null. In the space of the house; generous, since fingers are thick. */
  pick(from: Vector3, way: Vector3): number | null;
  /** The middle of a hollow (0 to 5, or 6: the bowl), at the height of the board's top, in the space of the house. */
  hollowAt(player: Who, k: number): P3;
  readonly numbers: { triangles: number; calls: number; /** The longest step while it was made, all of them together, and the longest `show` since it was last asked (ms). */ longest: number; made: number; work: number };
  dispose(): void;
}

/** A ball of 320 triangles: an icosahedron, every side cut into sixteen; the same out of the same points with 80 (`mid`) and with twenty (`far`). */
function ball(): { at: number[]; index: number[]; mid: number[]; far: number[] } {
  const g = (1 + Math.sqrt(5)) / 2, base = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]], sides = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], at: number[] = [], index: number[] = [], mid: number[] = [], far: number[] = [], known = new Map<string, number>(), N = 4;
  const add = (p: number[]): number => { const l = Math.hypot(...p), q = p.map((v) => v / l), key = q.map((v) => v.toFixed(4)).join(); let k = known.get(key); if (k === undefined) { k = at.length / 3; at.push(...q); known.set(key, k); } return k; };
  for (const [a, b, c] of sides) { const P = (i: number, j: number): number => add([0, 1, 2].map((k) => (base[a][k] * (N - i - j) + base[b][k] * i + base[c][k] * j) / N)); for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { index.push(P(i, j), P(i + 1, j), P(i, j + 1)); if (i + j < N - 1) index.push(P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); } mid.push(P(0, 0), P(2, 0), P(0, 2), P(2, 0), P(4, 0), P(2, 2), P(0, 2), P(2, 2), P(0, 4), P(2, 0), P(2, 2), P(0, 2)); far.push(P(0, 0), P(4, 0), P(0, 4)); }
  return { at, index, mid, far };
}
/** The little boat, cut out of bone: 62 mm long, open, its bow (towards +z) higher than its stern. `HULL`: half of its size, which is what throws its shade. */
const HULL: P3 = [0.0092, 0.0070, 0.031], BOAT_Y = TOP - DISH_DEEP + 0.0062;
function boat(): { at: number[]; normal: number[]; lay: number[]; index: number[] } {
  const at: number[] = [], lay: number[] = [], index: number[] = [], S = 16, R = 6;
  // From stern to bow; at each place a rib: outside from the keel up to the rail, over it, and down inside. Broad behind and long and sharp before, so that one sees from across the room which way it points.
  const rib = (t: number): [number, number][] => {
    const broad = t < 0.34 ? 0.70 + 0.30 * Math.sin(t / 0.34 * Math.PI / 2) : Math.pow(Math.max(0, 1 - Math.pow((t - 0.34) / 0.66, 1.75)), 0.92), wide = 0.0092 * broad + 0.0003, rail = 0.0016 + 0.0088 * Math.pow(Math.max(t - 0.45, 0) / 0.55, 2.6) + 0.0018 * Math.pow(Math.max(0.25 - t, 0) / 0.25, 2), keel = -0.0062 + 0.0085 * Math.pow(Math.max(t - 0.55, 0) / 0.45, 3) + 0.0022 * Math.pow(Math.max(0.2 - t, 0) / 0.2, 2), wall = Math.min(0.0013, wide * 0.6), out: [number, number][] = [];
    for (let i = 0; i <= R; i++) { const a = i / R * Math.PI / 2; out.push([Math.sin(a) ** 0.85 * wide, rail - (rail - keel) * Math.cos(a) ** 0.9]); } for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2, w = wide - wall, floor = keel + 0.0022; out.push([Math.cos(a) * w, rail + 0.0001 - Math.max(0.0004, rail - floor) * Math.sin(a) ** 1.1]); } return out;
  };
  const M = R + 1 + 5; for (let s = 0; s <= S; s++) { const t = s / S, z = (t * 2 - 1) * HULL[2], ribs = rib(t); for (const side of [1, -1]) ribs.forEach(([x, y], i) => { at.push(side * x, y, z); lay.push(z + 0.3, side * x + i * 0.0011); }); }
  // (Behind it is closed by a board.)
  for (const side of [0, 1]) for (let i = 0; i < R; i++) { const a = side * M + i, b = side * M + R + 4 - Math.round(i * 4 / R), c = a + 1; if (side) index.push(a, b, c); else index.push(a, c, b); }
  for (let s = 0; s < S; s++) for (const side of [0, 1]) for (let i = 0; i < M - 1; i++) { const a = (s * 2 + side) * M + i, b = a + 1, c = a + 2 * M, d = c + 1; if (side) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c); }
  // Two thwarts across.
  for (const z of [-0.0165, -0.002]) { const o = at.length / 3, w = 0.0078, h = 0.0011, y = 0.0002; for (const [dz, dy] of [[-0.0016, -h], [-0.0016, 0], [0.0016, 0], [0.0016, -h]]) for (const x of [-w, w]) { at.push(x, y + dy, z + dz); lay.push(z + dz + 0.3, x); } index.push(o + 1, o + 3, o, o + 3, o + 2, o, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4, o + 4, o + 5, o + 7, o + 4, o + 7, o + 6); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); g.computeVertexNormals(); const normal = Array.from(g.getAttribute("normal").array); g.dispose(); return { at, normal, lay, index };
}

/** Beyond so many metres a stone is five points of the screen wide, or two: then all of it is drawn with a fifth of its triangles, or a tenth. (Whoever stands just there does not see it change to and fro.) */
const FAR = [3.5, 6] as const, HOVER = 0.15;
export function createBoard(o: BoardOptions): BoardModel {
  const group = new Group(), inner = new Group(), numbers = { triangles: 0, calls: 0, longest: 0, made: 0, work: 0 }, things = Array.from({ length: THINGS * 3 }, () => new Vector4(0, 0, 0, 9)), looks = Array.from({ length: THINGS }, () => new Vector4()), piles = Array.from({ length: 16 }, () => new Vector3()), order: number[] = Array.from({ length: STONES }, (_, i) => i), at = new Vector3(), way = new Vector3(); let yaw = 0;
  group.add(inner); group.matrixAutoUpdate = true; piles[15].set(THINGS - 1, THINGS, 1);
  const own: Record<string, IUniform> = { ...o.uniforms, uStand: { value: new Matrix4() }, uDay: { value: new Vector3(0.1, 0.1, 0.1) }, uDayWay: { value: new Vector3(0, 0.5, 0) }, uLamp: { value: new Vector3() }, uLampWay: { value: new Vector3() }, uLook: { value: null }, uTurn: { value: null }, uGrain: { value: null }, uCloth: { value: new Vector2(0.5 / CLOTH_X, 0.5 / CLOTH_Z) }, uThing: { value: things }, uLooks: { value: looks }, uPile: { value: piles } };
  const probe = new Float32Array(12); let parts: Mesh<BufferGeometry, ShaderMaterial>[] = [], maps: DataTexture[] = [], done = false, gone = false, form = 0; const forms: [number, number][] = [];
  function* work(): Generator<undefined, void> {
    const g = new BufferGeometry(), wood = yield* carve(); yield; const stone = ball(), hull = boat(); yield;
    const n = wood.at.length / 3, m = stone.at.length / 3, b = hull.at.length / 3, all = n + m * STONES + b, place = new Float32Array(all * 3), normal = new Float32Array(all * 3), lay = new Float32Array(all * 2), what = new Float32Array(all).fill(-1), whole = wood.index.length + stone.index.length * STONES + hull.index.length, index = new Uint16Array(whole + 2 * (wood.far.length + hull.index.length) + (stone.mid.length + stone.far.length) * STONES);
    place.set(wood.at); lay.set(wood.lay); index.set(wood.index); let p = n, k = wood.index.length; for (let i = 0; i < n; i++) normal[i * 3 + 1] = 1;
    for (let s = 0; s < STONES; s++) { place.set(stone.at, p * 3); normal.set(stone.at, p * 3); what.fill(s, p, p + m); for (const i of stone.index) index[k++] = i + p; p += m; } yield;
    place.set(hull.at.map((v, i) => v / HULL[i % 3]), p * 3); normal.set(hull.normal, p * 3); lay.set(hull.lay, p * 2); what.fill(STONES, p, p + b); for (const i of hull.index) index[k++] = i + p;
    // (Behind it in the same list: all of it twice more, for whoever is farther away.)
    forms.push([0, whole]); for (const simple of [stone.mid, stone.far]) { const k0 = k; index.set(wood.far, k); k += wood.far.length; for (let s = 0; s < STONES; s++) for (const i of simple) index[k++] = i + n + s * m; for (const i of hull.index) index[k++] = i + p; forms.push([k0, k - k0]); }
    g.setAttribute("position", new BufferAttribute(place, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setAttribute("aLay", new BufferAttribute(lay, 2)); g.setAttribute("aWhat", new BufferAttribute(what, 1)); g.setIndex(new BufferAttribute(index, 1)); g.setDrawRange(...forms[0]); yield;
    const [look, turn] = yield* paintBoard(), grain = yield* paintGrain(); maps = [look, turn, grain]; own.uLook.value = look; own.uTurn.value = turn; own.uGrain.value = grain;
    const mesh = new Mesh(g, new ShaderMaterial({ name: "board", glslVersion: GLSL3, uniforms: own, vertexShader: BOARD_VERTEX, fragmentShader: (o.sunlit ? "#define SUN\n" : "") + boardFragment(o.sunlit ?? "") }));
    const w = LONG / 2 + SPREAD, l = WIDE / 2 + SPREAD, sg = new BufferGeometry(); sg.setAttribute("aLay", new BufferAttribute(new Float32Array([-w, l, w, l, w, -l, -w, -l]), 2)); sg.setIndex([0, 1, 2, 0, 2, 3]);
    const shade = new Mesh(sg, new ShaderMaterial({ name: "board shade", glslVersion: GLSL3, uniforms: own, vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor }));
    parts = [mesh, shade]; shade.renderOrder = 1; for (const x of parts) { x.frustumCulled = false; inner.add(x); } numbers.triangles = forms[0][1] / 3 + 2; numbers.calls = 2;
  }
  const making = work(), row = (v: Vector4, x: number, y: number, z: number, u: number, w: number, q: number, half: number): void => { const f = 1 / half; v.set(u * f, w * f, q * f, -(u * x + w * y + q * z) * f); };
  /** Writes down where something is, how it is turned and how large, the way the shader wants it. */
  function tell(slot: number, x: number, y: number, z: number, i: number, j: number, k: number, r: number, a: number, b: number, c: number): void {
    row(things[slot * 3], x, y, z, 1 - 2 * (j * j + k * k), 2 * (i * j + r * k), 2 * (i * k - r * j), a); row(things[slot * 3 + 1], x, y, z, 2 * (i * j - r * k), 1 - 2 * (i * i + k * k), 2 * (j * k + r * i), b); row(things[slot * 3 + 2], x, y, z, 2 * (i * k + r * j), 2 * (j * k - r * i), 1 - 2 * (i * i + j * j), c);
  }
  const model: BoardModel = {
    group, numbers,
    step(ms) {
      if (done || gone) return done; const t0 = performance.now(), until = t0 + ms; let t = t0; do { const s = making.next(), now = performance.now(); numbers.longest = Math.max(numbers.longest, now - t); numbers.made += now - t; t = now; if (s.done) { done = true; model.light(probe); break; } } while (t < until); return done;
    },
    put(p, turn) { at.set(p[0], p[1], p[2]); yaw = turn; group.position.copy(at); group.rotation.set(0, -yaw, 0); group.updateMatrix(); (own.uStand.value as Matrix4).copy(group.matrix); model.light(probe); },
    light(p) {
      if (p !== probe) probe.set(p); const c = Math.cos(yaw), s = Math.sin(yaw), into = (v: Vector3, k: number): void => { v.set(c * p[k] + s * p[k + 2], p[k + 1], -s * p[k] + c * p[k + 2]); };
      (own.uDay.value as Vector3).set(p[0], p[1], p[2]); into(own.uDayWay.value as Vector3, 3); (own.uLamp.value as Vector3).set(p[6], p[7], p[8]); into(own.uLampWay.value as Vector3, 9);
    },
    show(game) {
      const t0 = performance.now(), { pose, place } = game.pebbles, { raised } = game; inner.position.z = -game.slid;
      // (Those that lie together stand together in the list: so every place only asks its own.)
      order.sort((a, b) => place[a] - place[b] || a - b); for (let h = 0; h < 15; h++) piles[h].set(0, 0, 0); let slot = 0;
      for (const i of order) { const f = i * 7, P = PEBBLES[i], h = place[i]; tell(slot, pose[f], pose[f + 1] + raised[i], pose[f + 2], pose[f + 3], pose[f + 4], pose[f + 5], pose[f + 6], P.a, P.c, P.b); looks[slot].set(P.kind, P.own, h, 0); if (piles[h].y === 0) piles[h].x = slot; piles[h].y = ++slot; piles[h].z = Math.max(piles[h].z, pose[f + 1] + raised[i] + 0.008); }
      { const d = at.distanceTo(o.uniforms.uEyeAt.value as Vector3), was = form; form = FAR.reduce((n, far, k) => n + (d > far + (was > k ? -HOVER : HOVER) ? 1 : 0), 0); if (was !== form && parts.length) { parts[0].geometry.setDrawRange(...forms[form]); numbers.triangles = forms[form][1] / 3 + 2; } }
      tell(STONES, 0, BOAT_Y, 0, 0, Math.sin(game.bow / 2), 0, Math.cos(game.bow / 2), HULL[0], HULL[1], HULL[2]); numbers.work = Math.max(numbers.work, performance.now() - t0);
    },
    pick(from, ray) {
      way.copy(from).sub(at); const c = Math.cos(yaw), s = Math.sin(yaw), x = c * way.x + s * way.z, y = way.y, z = -s * way.x + c * way.z - inner.position.z, dx = c * ray.x + s * ray.z, dz = -s * ray.x + c * ray.z; if (ray.y > -1e-4) return null; const t = (TOP - 0.004 - y) / ray.y, u = x + dx * t, v = z + dz * t;
      if (t < 0 || v < 0.022 || v > 0.19 || Math.abs(u) > 3 * PITCH + 0.006) return null; return Math.min(5, Math.max(0, Math.floor(u / PITCH + 3)));
    },
    hollowAt(player, k) { const h = k === 6 ? bowlOf(player) : player * 7 + k, x = midX(h), z = midZ(h) + inner.position.z, c = Math.cos(yaw), s = Math.sin(yaw); return [at.x + c * x - s * z, at.y + TOP, at.z + s * x + c * z]; },
    dispose() { gone = true; for (const m of parts) { m.geometry.dispose(); m.material.dispose(); } for (const m of maps) m.dispose(); group.clear(); },
  };
  return model;
}
