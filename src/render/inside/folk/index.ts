// The people inside a haven, up to twelve at once. Their clothes are cut once, piece by piece, a little with every picture while one stands before the gate
// (weave.ts, sew.ts, robes.ts, heads.ts); whoever comes in gets the pieces that belong to them (wear.ts), copied into a place of their own in one long
// list of points. What they do is worked out on the processor (does.ts, hang.ts) and told to the graphics card as a row of numbers each. So all of them are
// drawn in one go, and their shade on the floor in another.
import { aside } from "../aside";
import { BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DynamicDrawUsage, FloatType, GLSL3, Group, Mesh, NearestFilter, OneMinusSrcAlphaFactor, RGBAFormat, ShaderMaterial, ZeroFactor, type IUniform } from "three";
import type { P3 } from "../../../inside/form";
import type { Folk, FolkOptions, Somebody } from "../../../inside/folk";
import { TURN_GLSL } from "../../sure.glsl";
import { BELLY, CHEST, EACH, FINGERS, FOOT, FORE, HAND, HEAD, KNEE, NECK, PELVIS, SHIN, THIGH, TOES, UPPER } from "../../pilot/form";
import { act, LIES, newDoing, SEAT, type Doing } from "./does";
import { folkFragment, folkVertex, shadeFragment, shadeVertex } from "./folk.glsl";
import { AT_DYES, AT_JOINTS, AT_LIGHT, AT_LIMBS, AT_ROUND, AT_WIDE, JOINTS, LIMBS, SKIRT, SKIRT_COLS, TOOL, WIDTH } from "./form";
import { middle, newSwing, swing, tellNets, type Stand, type Swing } from "./hang";
import { bendMore, grip, lap, moreBones, newMore, type More, type Tool } from "./limbs";
import { FORMS, Table, type Store } from "./sew";
import { lookOf, PIECES, type Look } from "./wear";
import { weave } from "./weave";

/** So many points one figure may have, and so many more what it holds; so many corners of its triangles. */
export const POINTS = 6600, HELD = 520;
/** From here on (m) the plainer form does. */
export const PLAIN = 12;

/** All the pieces, cut in small steps. */
export function* tailor(): Generator<void, { store: Store; texture: ReturnType<typeof weave> extends Generator<void, infer R> ? R : never }> {
  const paint = weave(); let sheet; for (;;) { const s = paint.next(); if (s.done) { sheet = s.value; break; } yield; }
  const table = new Table(sheet.folds); for (const name of Object.keys(PIECES)) yield* table.piece(name, PIECES[name]);
  yield; return { store: yield* table.store(), texture: sheet };
}

/** Everything about one figure but how it is drawn. */
export interface One { id: number; mask: string; look: Look; doing: Doing; more: More; swing: Swing; stand: Stand; there: boolean; /** Outside of the picture: they live on, but are not drawn. */ aside: boolean; form: number; tool: Tool; held: [number, number][]; pieces: [string, number, number][]; k: number; /** How far the floor goes on as it is, in eight directions from the hips (m), and where that was asked last. */ round: Float32Array; asked: number[] }
export function newOne(s: Somebody): One {
  const look = lookOf(s.id, s.mask, s.apron), bones = moreBones(); return { id: s.id, mask: s.mask, look, doing: newDoing(look.habit, bones), more: newMore(), swing: newSwing(look.hanging), stand: { x: 0, y: 0, z: 0, cos: 1, sin: 0, floor: 0, under: 0 }, there: false, aside: false, form: 0, tool: "", held: [], pieces: [], k: look.tall, round: new Float32Array(8).fill(3), asked: [1e9, 0, 0] };
}
/** Moves a figure on and works out all of it. Nothing of this needs a graphics card. */
export function move(o: One, s: Somebody, floor: (x: number, z: number, y: number) => number, dt: number, plain: boolean): void {
  const { doing: d, k, stand: w } = o; under.k = k; under.y = s.y + 0.4; under.floor = floor; act(d, s, k, ground, dt);
  w.x = d.x; w.y = d.y; w.z = d.z; w.cos = Math.cos(d.yaw); w.sin = Math.sin(d.yaw); const seat = d.kind === SEAT ? s.seat / k : 0; w.floor += (-seat - w.floor) * (o.there ? 1 - Math.exp(-8 * dt) : 1); w.under = d.kind === SEAT ? 0 : w.floor; void LIES;
  bendMore(d.bones, d.grip, d.points, w, o.more, dt, o.look.worn.some((p) => p[0] === "bell") ? 1 : 0); grip(d.bones, d.tool, d.up, d.much); lap(d.bones, d.lap); swing(o.swing, d.bones, w, dt, plain); o.there = true;
}
const under = { k: 1, y: 0, floor: (_x: number, _z: number, y: number): number => y }, ground = (x: number, z: number): number => { const y = under.floor(x * under.k, z * under.k, under.y); return (y > -1e6 ? y : under.y - 0.4) / under.k; };

/** Asks how far the floor goes on round somebody, whenever they have moved: their shade must not hang in the air beyond an edge, or lie inside a stair. */
export function around(o: One, floor: (x: number, z: number, y: number) => number): void {
  const { stand: w, k, round, asked } = o, { spots } = o.doing.bones, x = (w.x + w.cos * spots[0] - w.sin * spots[2]) * k, z = (w.z + w.sin * spots[0] + w.cos * spots[2]) * k, y = (w.y + w.floor) * k; if (Math.abs(x - asked[0]) + Math.abs(z - asked[1]) + Math.abs(y - asked[2]) < 0.06) return;
  asked[0] = x; asked[1] = z; asked[2] = y; for (let i = 0; i < 8; i++) { const a = i / 4 * Math.PI, c = Math.cos(a), s = Math.sin(a); let far = 0.18; for (const r of [0.3, 0.55, 0.85]) { if (Math.abs(floor(x + c * r, z + s * r, y + 0.3) - y) > 0.05) break; far = r === 0.85 ? 3 : r; } round[i] = far; }
}
/** What shades: joints, and how thick it is there with clothes on. */
const SOLID: readonly (readonly [number, number, number, number])[] = [[UPPER, UPPER + EACH, 0.095, 0.095], [CHEST, NECK, 0.170, 0.105], [BELLY, CHEST, 0.165, 0.175], [UPPER, FORE, 0.085, 0.075], [UPPER + EACH, FORE + EACH, 0.085, 0.075], [FORE, HAND, 0.074, 0.055], [FORE + EACH, HAND + EACH, 0.074, 0.055], [HAND, FINGERS, 0.038, 0.034], [HAND + EACH, FINGERS + EACH, 0.038, 0.034], [THIGH, KNEE, 0.110, 0.095], [THIGH + EACH, KNEE + EACH, 0.110, 0.095], [SHIN, FOOT, 0.080, 0.058], [SHIN + EACH, FOOT + EACH, 0.080, 0.058], [FOOT, TOES, 0.046, 0.040], [FOOT + EACH, TOES + EACH, 0.046, 0.040]];
const m0 = [0, 0, 0], m1 = [0, 0, 0], low = new Float32Array(12), high = new Float32Array(12);
/** Writes a figure's row of numbers. */
export function tell(o: One, s: Somebody, out: Float32Array, row: number, light: (x: number, y: number, z: number, out: Float32Array) => void): void {
  const { doing: d, k, stand: w, look } = o, { m, spots } = d.bones, C = w.cos * k, S = w.sin * k, at = row * WIDTH * 4; let i = at; const h = PELVIS * 3, hx = C * spots[h] - S * spots[h + 2], hz = S * spots[h] + C * spots[h + 2];
  out[i++] = d.x * k; out[i++] = d.y * k; out[i++] = d.z * k; out[i++] = k; out[i++] = w.floor * k; out[i++] = w.under * k; out[i++] = look.habit.dice; out[i++] = 0;
  out.set(look.dyes, at + AT_DYES * 4); const of = look.hanging; i = at + AT_WIDE * 4; out[i++] = of.waist / SKIRT_COLS; out[i++] = of.round / SKIRT_COLS; out[i++] = hx; out[i++] = hz; out[i++] = o.swing.cloakWide[1]; out[i++] = o.swing.cloakWide[5];
  out.set(o.round, at + AT_ROUND * 4); light(d.x * k + hx * 0.6, d.y * k + (d.kind === LIES ? 0.12 : 0.30 + w.floor) * k, d.z * k + hz * 0.6, low); light(d.x * k + hx, d.y * k + (spots[NECK * 3 + 1] - 0.10) * k, d.z * k + hz, high);
  for (let q = 0; q < 4; q++) for (let c = 0; c < 3; c++) { out[at + (AT_LIGHT + q) * 4 + c] = low[q * 3 + c]; out[at + (AT_LIGHT + 4 + q) * 4 + c] = high[q * 3 + c]; }
  for (let j = 0, a = at + AT_JOINTS * 4; j < JOINTS; j++, a += 12) { const n = j * 12; for (let q = 0; q < 4; q++) { const x = m[n + q * 3], y = m[n + q * 3 + 1], z = m[n + q * 3 + 2]; out[a + q] = C * x - S * z; out[a + 4 + q] = y * k; out[a + 8 + q] = S * x + C * z; } }
  let l = at + AT_LIMBS * 4; const end = (x: number, y: number, z: number, r: number): void => { out[l++] = C * x - S * z; out[l++] = y * k; out[l++] = S * x + C * z; out[l++] = r * k; }, raw = (p: readonly number[], up: number, r: number): void => { out[l++] = (p[0] - w.x) * k; out[l++] = (p[1] - w.y + up) * k; out[l++] = (p[2] - w.z) * k; out[l++] = r * k; };
  { const n = HEAD * 12, f = (y: number, r: number): void => end(m[n + 3] * y + m[n + 9], m[n + 4] * y + m[n + 10], m[n + 5] * y + m[n + 11], r); f(1.610, 0.105); f(1.705, 0.118); }
  for (const [a, b, r0, r1] of SOLID) { end(spots[a * 3], spots[a * 3 + 1], spots[a * 3 + 2], r0); end(spots[b * 3], spots[b * 3 + 1], spots[b * 3 + 2], r1); }
  middle(o.swing, 1, m0); middle(o.swing, 4, m1); raw(m0, 0, 0.165); raw(m1, 0, 0.195); middle(o.swing, 6, m0); raw(m1, 0, 0.195); raw(m0, 0.10, 0.205);
  // The last one is a jar, if there is one.
  if (d.tool === "jar" && d.much > 0.5) { const n = TOOL * 3, u = TOOL * 12; for (const [y, r] of [[0.08, 0.10], [0.24, 0.11]]) end(spots[n] + m[u + 3] * y, spots[n + 1] + m[u + 4] * y, spots[n + 2] + m[u + 5] * y, r); } else { end(0, -60, 0, 0.01); end(0, -61, 0, 0.01); }
  tellNets(o.swing, w, k, out, row * WIDTH); void s; void LIMBS;
}

export function createFolk(o: FolkOptions): Folk<Group> {
  const group = new Group(), most = o.most, data = new Float32Array(WIDTH * most * 4), told = new DataTexture(data, WIDTH, most, RGBAFormat, FloatType), ones: (One | null)[] = Array.from({ length: most }, () => null), numbers = { triangles: 0, calls: 0, work: 0 };
  told.minFilter = told.magFilter = NearestFilter; told.generateMipmaps = false; told.needsUpdate = true;
  const own: Record<string, IUniform> = { ...(o.uniforms as Record<string, IUniform>), uTold: { value: told }, uWeave: { value: null } }, sunlit = TURN_GLSL + o.sunlit;
  const dressed = new ShaderMaterial({ name: "folk", glslVersion: GLSL3, uniforms: own, vertexShader: folkVertex(sunlit), fragmentShader: folkFragment(sunlit), side: 2 }), laid = new ShaderMaterial({ name: "folk shade", glslVersion: GLSL3, uniforms: own, vertexShader: shadeVertex, fragmentShader: shadeFragment(sunlit), side: 2, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor });
  const SLOT = POINTS + HELD, all = SLOT * most, big = new BufferGeometry(), at = new BufferAttribute(new Float32Array(all * 3), 3), on = new BufferAttribute(new Float32Array(all * 2), 2), fold = new BufferAttribute(new Float32Array(all * 2), 2), normal = new BufferAttribute(new Int8Array(all * 4), 4, true), how = new BufferAttribute(new Uint8Array(all * 4), 4), more = new BufferAttribute(new Uint8Array(all * 4), 4), look = new BufferAttribute(new Uint8Array(all * 4), 4, true), parts = [at, on, fold, normal, how, more, look];
  (["position", "aOn", "aFold", "aNormal", "aHow", "aMore", "aLook"] as const).forEach((name, k) => { parts[k].usage = DynamicDrawUsage; big.setAttribute(name, parts[k]); });
  let index = new BufferAttribute(new Uint32Array(3 * 6500 * most), 1); index.usage = DynamicDrawUsage; big.setIndex(index); big.setDrawRange(0, 0);
  const bodies = new Mesh(big, dressed), flat = new BufferGeometry(), corners = new Float32Array(most * 2 * 4 * 2), whose = new Float32Array(most * 2 * 4 * 2), order: number[] = [];
  for (let n = 0, v = 0; n < most; n++) for (let seat = 0; seat < 2; seat++) { const f = v; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corners[v * 2] = x; corners[v * 2 + 1] = z; whose[v * 2] = n; whose[v * 2 + 1] = seat; v++; } order.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  const lies = new BufferAttribute(new Uint16Array(order.length), 1); lies.usage = DynamicDrawUsage; flat.setAttribute("aCorner", new BufferAttribute(corners, 2)); flat.setAttribute("aWhose", new BufferAttribute(whose, 2)); flat.setIndex(lies); flat.setDrawRange(0, 0); const shades = new Mesh(flat, laid);
  for (const [m, k] of [[shades, 0.4], [bodies, 0.5]] as const) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = k; m.visible = false; group.add(m); }

  const making = tailor(); let store: Store | null = null, listed = true, away = 0;
  /** Copies a piece to a place of the list. */
  function lay(name: string, form: number, to: number, row: number, dye: number | undefined, who: Look): number {
    const s = store!, [from, n] = s.pieces.get(name)!.points[form]; at.array.set(s.at.subarray(from * 3, (from + n) * 3), to * 3); on.array.set(s.on.subarray(from * 2, (from + n) * 2), to * 2); fold.array.set(s.fold.subarray(from * 2, (from + n) * 2), to * 2); normal.array.set(s.normal.subarray(from * 4, (from + n) * 4), to * 4); how.array.set(s.how.subarray(from * 4, (from + n) * 4), to * 4); more.array.set(s.more.subarray(from * 4, (from + n) * 4), to * 4); look.array.set(s.look.subarray(from * 4, (from + n) * 4), to * 4);
    const h = how.array, q = at.array, broad = who.broad - 1, belly = who.belly; for (let k = to; k < to + n; k++) {
      more.array[k * 4] = row; if (dye !== undefined) h[k * 4 + 3] = (h[k * 4 + 3] & 15) + 16 * dye;
      // Broader or rounder people: what hangs on hips, belly and breast grows with them.
      const j = h[k * 4]; if (j <= CHEST || j < SKIRT && h[k * 4 + 1] <= CHEST && j !== HEAD && j !== NECK) { const y = q[k * 3 + 1], g = 1 + (broad + 0.13 * belly * Math.max(0, 1 - ((y - 1.13) / 0.24) ** 2)) * Math.min(1, Math.max(0, (1.47 - y) / 0.12)); q[k * 3] *= g; q[k * 3 + 2] *= g; }
    }
    return n;
  }
  function touched(row: number, from: number, n: number): void { for (const a of parts) { a.addUpdateRange((row * SLOT + from) * a.itemSize, n * a.itemSize); a.needsUpdate = true; } }
  function dress(one: One, row: number): void {
    let to = 0; one.pieces = [];
    for (let form = 0; form < FORMS; form++) for (const [name, dye] of one.look.worn) { one.pieces.push([name, form, to]); to += lay(name, form, row * SLOT + to, row, dye, one.look); }
    if (to > POINTS) throw new Error("somebody wears too much: " + to); touched(row, 0, to); listed = false; one.tool = ""; one.held = [];
  }
  /** What is in the hands, or on the lap: copied when it is taken up. */
  function hands(one: One, row: number, tool: Tool): void {
    one.tool = tool; one.held = []; listed = false; if (!tool) return; let to = POINTS; for (const name of tool === "needle" ? ["needle", "mending"] : [tool]) for (let form = 0; form < FORMS; form++) { const n = store!.pieces.get(name)!.points[form][1]; if (to + n > SLOT) throw new Error("too much in one hand"); lay(name, form, row * SLOT + to, row, undefined, PLAINLY); one.held.push([to, form]); to += n; } touched(row, POINTS, to - POINTS);
  }
  const PLAINLY = { broad: 1, belly: 0 } as Look;
  /** Makes one list of all corners that are to be drawn. */
  function list(): void {
    const s = store!; let n = 0, f = 0; const to = index.array as Uint32Array, copy = (name: string, form: number, first: number): void => { const [from, c] = s.pieces.get(name)!.index[form]; for (let i = 0; i < c; i++) to[n + i] = s.index[from + i] + first; n += c; };
    ones.forEach((one, row) => { if (!one?.there || one.aside) return; for (const [name, form, first] of one.pieces) if (form === one.form) copy(name, form, row * SLOT + first); const names = one.tool === "needle" ? ["needle", "needle", "mending", "mending"] : [one.tool, one.tool]; one.held.forEach(([first, form], i) => { if (form === one.form) copy(names[i], form, row * SLOT + first); }); for (let i = 0; i < 12; i++) lies.array[f++] = order[row * 12 + i]; });
    index.clearUpdateRanges(); index.addUpdateRange(0, n); index.needsUpdate = true; big.setDrawRange(0, n); lies.needsUpdate = true; flat.setDrawRange(0, f); numbers.triangles = n / 3; bodies.visible = shades.visible = n > 0; numbers.calls = n > 0 ? 2 : 0; listed = true;
  }
  return {
    group, numbers,
    step(ms) {
      if (store) return true; const until = performance.now() + ms; let now = performance.now(), took = 0; do { const from = now, s = making.next(); if (s.done) { own.uWeave.value = s.value.texture.texture; store = s.value.store; const most_ = most * 3 * 6500; if (index.count < most_) index = new BufferAttribute(new Uint32Array(most_), 1); return true; } now = performance.now(); took = Math.max(took * 0.7, now - from); /* (Not begun any more if it would not be done in time.) */ } while (now + took < until); return false;
    },
    update(who, light, floor, eye, t, dt, way) {
      if (!store) return; const began = performance.now(); let sewn = 0;
      for (let n = 0; n < most; n++) {
        const s = who[n] ?? null; let one = ones[n]; if (!s) { if (one) { ones[n] = null; listed = false; } continue; }
        if (!one || one.id !== s.id || one.mask !== s.mask) {
          // (Should many come in at once, some of them are there a picture later.)
          if (sewn > 1.4) { if (one) { ones[n] = null; listed = false; } continue; } const from = performance.now(); one = ones[n] = newOne(s); dress(one, n); sewn += performance.now() - from;
        }
        const far = Math.hypot(s.x - eye[0], s.y + 1 - eye[1], s.z - eye[2]), form = far > PLAIN * (one.form ? 0.94 : 1.06) ? 1 : 0; if (form !== one.form) { one.form = form; listed = false; }
        if (!one.there) listed = false; one.doing.clock = t; move(one, s, floor, dt, form > 0); if (one.doing.tool !== one.tool) hands(one, n, one.doing.tool); around(one, floor); tell(one, s, data, n, light);
      }
      // (Who has just left the picture may be back at once, and every change makes the whole list anew: so they all go together, after a second, and come back together.)
      { let left = false, back = false; for (const one of ones) { if (!one) continue; const out = !!way && aside(one.stand.x - eye[0], one.stand.z - eye[2], way, 1.4); if (out && !one.aside) left = true; if (!out && one.aside) back = true; } if (back) { for (const one of ones) if (one) one.aside = false; listed = false; away = 0; } else if (!left) away = 0; else if ((away += dt) > 1) { for (const one of ones) if (one) one.aside = !!way && aside(one.stand.x - eye[0], one.stand.z - eye[2], way, 1.4); listed = false; away = 0; } }
      if (!listed) list(); told.needsUpdate = true; numbers.work += (performance.now() - began - numbers.work) * 0.05;
    },
    mouthOf(n, out) { const one = ones[n]; if (!one) return; const { m } = one.doing.bones, h = HEAD * 12, f = (q: number): number => m[h + 3 + q] * 1.600 - m[h + 6 + q] * 0.125 + m[h + 9 + q], x = f(0), z = f(2), { stand: w, k } = one; out.x = (w.x + w.cos * x - w.sin * z) * k; out.y = (w.y + f(1)) * k; out.z = (w.z + w.sin * x + w.cos * z) * k; },
    dispose() { big.dispose(); flat.dispose(); dressed.dispose(); laid.dispose(); told.dispose(); (own.uWeave.value as { dispose(): void } | null)?.dispose(); group.removeFromParent(); },
  };
}
export type { P3 };
