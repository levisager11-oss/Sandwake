// Draws one room of a house: its walls and things in the light that was worked out for them, its flames and fires, the beams under its holes, and the light at every place in it for whatever moves.
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, ShaderMaterial, Vector3, Vector4, type IUniform, type Object3D, type Texture } from "three";
import { fetchBytes } from "../../audio/samples";
import { raise, sumOf, type Room, type Surface } from "../../inside/form";
import { between4 } from "../../inside/light";
import type { House } from "../../inside/house";
import type { Light } from "../api";
import { clouds } from "./clouds";
import { LOOKS, PLAIN } from "./looks";
import { PROBE } from "./probe.glsl";
import { beamFragment, BEAM_VERTEX, FIRE_FRAGMENT, FIRE_VERTEX, FLAME_FRAGMENT, FLAME_VERTEX, movingVertex, roomFragment, roomVertex, STEAM_FRAGMENT, STEAM_VERTEX, EVERYTHING, holds, type Holds, type Look } from "./room.glsl";
import { numbersGently, numbersOf, paints, picture, quarry, tiled } from "./stuff";

interface Told { grid: [number, number, number]; tops: [number, number, number]; side: number; sum: number; points: number; wide: number; rows: number; sky: number; lamps: number; sun: number; /** What usually falls on a wall: daylight, light of the lamps. */ usual: [number[], number[]] }
interface Got { told: Told; light: Uint8ClampedArray; hue: Uint8ClampedArray; ways: Uint8ClampedArray; sun: Uint8ClampedArray; places: Uint8Array }
/** Something in a room that moves: made of surfaces like all else, but it takes its light from the place where it is. `put` moves it (in the room's space); `at` tells where its light is taken from. */
export interface Moving { readonly mesh: Mesh; put(m: Matrix4, at: readonly [number, number, number]): void; /** Where each of many is. */ readonly each: InstancedBufferAttribute | null; /** One more of it, of the same surfaces, that goes its own way; `own`: what of its light is its own. */ twin(own?: Record<string, IUniform>): Moving }
export interface Shown {
  readonly room: Room; readonly group: Group;
  /** Once a picture, everything in the space of the room: towards the sun, the light outside, the eye. */
  update(sun: Vector3, light: Light, eye: Vector3, t: number, night: number): void;
  /** Fills in the light of a place in the room (probe.glsl.ts), with the colours of the hour in it. */
  probe(x: number, y: number, z: number, out: Float32Array, /** The directions in the space of the room; else in that of the house. */ own?: boolean): void;
  /** What lies behind all walls, should two of them not quite touch. */
  readonly behind: Color;
  /** `many`: so many of the same. */
  moving(surfaces: readonly Surface[], many?: number): Moving;
  /** Hangs something in the room that somebody else has made; its uniforms are at their disposal. */
  hang(m: Mesh, order: number): void; /** The same for something made of several pieces, once all of them are there. */ late(o: Object3D): void;
  /** What has been hung in here since the room was raised: not to be seen yet (nobody has built its shaders), until whoever asks for that lets it be seen. */ readonly fresh: Group[]; readonly uniforms: Record<string, IUniform>; readonly sunlit: string;
  dispose(): void;
}
/** What is worked out in small steps. `true`: it waits for a file. */
export type Steps<T> = Generator<boolean, T>;
const HOLES = 3, VEILS = 4;
/** Where the sun stands for a room it never gets into. */
const NEVER = new Vector3(0, -1, 0);
const glows = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor } as const;

/** What lies in all rooms of a house that look like this one: they share a shader. */
function lies(house: House, look: Look): Holds { const mine = roomFragment(look); return holds(house.parts.filter((p) => roomFragment(LOOKS[p.name] ?? PLAIN) === mine).flatMap((p) => p.room.surfaces)); }

export function* raisePart(house: House, k0: number, skins: Texture, over: () => boolean): Steps<Shown> {
  const { name, room, turn, x: x0 = 0, z: z0 = 0 } = house.parts[k0], hall = k0 === 0, look: Look = LOOKS[name] ?? PLAIN, SIDE = room.side, H = SIDE / 2; let failed: unknown = null; const box_: { got: Got | null } = { got: null };
  void (async () => {
    const told = JSON.parse(new TextDecoder().decode(await fetchBytes("inside", name + ".json"))) as Told, places = new Uint8Array(await fetchBytes("inside", name + ".bin")), [light, hue, ways, sun] = await Promise.all(["light", "hue", "ways", "sun"].map((k) => picture(name + "." + k + ".webp"))); if (over()) return;
    // (One after the other: together they would hold up a picture.)
    const rest = (): Promise<void> => new Promise((r) => setTimeout(r, 30)), numbers = /* (While one flies: a few rows at a time.) */ house.berth ? numbersGently : numbersOf, a = await numbers(light); await rest(); const b = await numbers(hue); await rest(); const c = await numbers(ways); await rest(); box_.got = { told, light: a, hue: b, ways: c, sun: numbersOf(sun), places };
  })().catch((e) => { failed = e ?? "no light"; });
  function* small<T>(g: Generator<unknown, T>): Steps<T> { for (;;) { const s = g.next(); if (s.done) return s.value; yield s.value === true; } }
  const built = yield* small(raise(room, SIDE)), stone = yield* quarry(look.stones), painted = yield* paints(look.paints), patches = look.clouds ? yield* small(clouds()) : null;
  while (!box_.got) { if (failed) throw failed instanceof Error ? failed : new Error(String(failed)); yield true; }
  const { told, light: lightBytes, hue, ways: wayBytes, sun: sums, places } = box_.got;
  // (Light that was worked out for another form would lie beside its walls.)
  if (told.sum !== sumOf(room.surfaces)) throw new Error("the light of " + name + " belongs to another form");
  const lights = yield* small(tiled(lightBytes, SIDE * 2, SIDE, SIDE, [[0, 0], [1, 0]], true)), hues = yield* small(tiled(hue, SIDE, H, H, [[0, 0], [1, 0], [0, 1], [1, 1]], true)), ways = yield* small(tiled(wayBytes, H * 3, H, H, [[0, 0], [1, 0], [2, 0]], false)), ways2 = yield* small(tiled(wayBytes, H * 3, H, H, [[0, 1], [1, 1], [2, 1]], false)), maps = [lights, hues, ways, ways2];
  const holes = room.openings.filter((o) => o.kind === "hole"), at4 = (n: number, f: (k: number) => [number, number, number, number] | null): Vector4[] => Array.from({ length: n }, (_, k) => new Vector4(...(f(k) ?? [0, 0, 0, 0])));
  const c0 = Math.cos(turn), s0 = Math.sin(turn), turned = new Matrix4().makeRotationY(turn).setPosition(x0, 0, z0), doors = [0, 1, 2].map((j) => { const p = hall ? house.parts[house.doors[j]] : undefined; return new Vector3(p?.turn ?? 0, p?.x ?? 0, p?.z ?? 0); }), own: Record<string, IUniform> = {
    uSunAt: { value: new Vector3(0, -1, 0) }, uSunTint_: { value: new Color() }, uSkyTint: { value: new Color() }, uLampTint: { value: new Color() }, uEyeAt: { value: new Vector3() }, uSeconds: { value: 0 }, uDust: { value: look.dust }, uFlames: { value: 1 }, uDraught: { value: 1 }, uOthers: { value: [new Vector3(0, -99, 0), new Vector3(0, -99, 0)] }, uShut: { value: new Vector3() }, uCold: { value: 0 }, uFlare: { value: 1 },  uDoors: { value: doors }, uRoom: { value: turned },
    uLight: { value: lights }, uHue: { value: hues }, uWays: { value: ways }, uWays2: { value: ways2 }, uSkins: { value: skins }, uStone: { value: stone }, uPaint: { value: painted }, uScale: { value: new Vector3(told.sky, told.lamps, told.sun) },
    uPool: { value: new Vector4() },
    uHoles: { value: at4(HOLES, (k) => { const h = holes[k]; return h ? [...h.at, h.r] : null; }) }, uOut: { value: at4(HOLES, (k) => { const h = holes[k]; return h ? [...h.n, 0] : null; }) }, uVeils: { value: at4(VEILS, () => null) }, ...(patches && { uClouds: { value: patches } }), ...look.uniforms?.(),
  }, group = new Group(); group.matrixAutoUpdate = false; group.matrix.copy(turned); group.matrixWorldNeedsUpdate = true;
  const things: Mesh[] = [], fresh: Group[] = []; let raised = false; const late = (o: Object3D): void => { if (!raised) { group.add(o); return; } const h = new Group(); h.visible = h.matrixAutoUpdate = false; h.matrixWorldNeedsUpdate = true; h.add(o); group.add(h); fresh.push(h); }, add = (m: Mesh, order: number): Mesh => { m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; late(m); things.push(m); return m; };
  const points = built.position.length / 3, sun = new BufferAttribute(new Float32Array(points * 3), 3); sun.usage = 35048;
  const geometry = (b: typeof built): BufferGeometry => { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(b.position, 3)); g.setAttribute("normal", new BufferAttribute(b.normal, 3)); g.setAttribute("aLight", new BufferAttribute(b.light, 2)); g.setAttribute("aLay", new BufferAttribute(b.lay, 2)); g.setAttribute("aHang", new BufferAttribute(b.hang, 1)); g.setAttribute("aTint", new BufferAttribute(b.tint, 3)); g.setAttribute("aHow", new BufferAttribute(b.how, 4)); if (b.glow) g.setAttribute("aGlow", new BufferAttribute(b.glow, 4)); g.setIndex(new BufferAttribute(b.index, 1)); return g; };
  { const g = geometry(built); g.setAttribute("aSun", sun); add(new Mesh(g, new ShaderMaterial({ name: "room", glslVersion: GLSL3, uniforms: own, vertexShader: roomVertex(look), fragmentShader: roomFragment(look, false, lies(house, look)), side: 2, defines: built.glow ? { GLOWS: 1 } : {} })), 0); yield false; }
  // Flames of lamps, and burning wood.
  const corners = new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2), quad = (list: readonly number[], wide?: readonly number[]): InstancedBufferGeometry => { const f = new InstancedBufferGeometry(); f.setAttribute("aCorner", corners); f.setIndex([0, 1, 2, 0, 2, 3]); f.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(list), 4)); if (wide) f.setAttribute("aWide", new InstancedBufferAttribute(new Float32Array(wide), 1)); f.instanceCount = list.length / 4; return f; };
  const small_ = room.lamps.filter((l) => !l.fire), fires = room.lamps.filter((l) => l.fire), head = "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom;\n";
  add(new Mesh(quad(small_.flatMap((l, k) => [...l.at, (k * 0.618) % 1])), new RawShaderMaterial({ name: "flames", glslVersion: GLSL3, uniforms: own, vertexShader: head + FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, ...glows })), 2);
  if (fires.length) add(new Mesh(quad(fires.flatMap((l, k) => [l.at[0], l.at[1] - 0.12, l.at[2], (k * 0.618 + 0.2) % 1]), fires.map((l) => l.fire!)), new RawShaderMaterial({ name: "fire", glslVersion: GLSL3, uniforms: own, vertexShader: head + FIRE_VERTEX, fragmentShader: FIRE_FRAGMENT, ...glows })), 2);
  // Steam: a handful of clouds over every pan, one after the other.
  const steam = room.steam ?? [], cloud: IUniform = { value: new Color() }; if (steam.length) { const g = quad(steam.flatMap((s, i) => [0, 1, 2, 3, 4].flatMap((k) => [...s.at, (k * 0.2 + i * 0.13) % 1]))); g.setAttribute("aWide", new InstancedBufferAttribute(new Float32Array(steam.flatMap((s) => Array(5).fill([s.wide, 0]).flat())), 2)); add(new Mesh(g, new RawShaderMaterial({ name: "steam", glslVersion: GLSL3, uniforms: { ...own, uSteam: cloud }, vertexShader: head + STEAM_VERTEX, fragmentShader: STEAM_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })), 4); }
  // A tube of light for every hole: round, and as long as it takes to a wall or the floor.
  const b = new InstancedBufferGeometry(), N = 14, L = 6, ring: number[] = [], index: number[] = []; for (let j = 0; j <= L; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; ring.push(Math.cos(a), Math.sin(a), j / L); if (i < N && j < L) { const o = j * (N + 1) + i; index.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1); } }
  const from = new InstancedBufferAttribute(new Float32Array(holes.length * 4), 4), long = new InstancedBufferAttribute(new Float32Array(holes.length), 1); long.usage = 35048; b.setAttribute("aRound", new BufferAttribute(new Float32Array(ring), 3)); b.setIndex(index); b.setAttribute("aFrom", from); b.setAttribute("aLong", long); b.instanceCount = holes.length; holes.forEach((h, k) => from.setXYZW(k, h.at[0], h.at[1], h.at[2], h.r));
  const beams = look.air ? null : add(new Mesh(b, new RawShaderMaterial({ name: "beams", glslVersion: GLSL3, uniforms: own, vertexShader: "uniform mat4 viewMatrix, projectionMatrix, uRoom;\n" + BEAM_VERTEX, fragmentShader: beamFragment(look), ...glows, side: 1 })), 3); yield false;
  if (look.windows) {
    // Bright sky behind whatever is open: nothing else is as bright, and no crack between two walls may show it.
    const panes: number[] = []; for (const o of room.openings) if (o.kind === "window") { const s = Math.sin(o.turn), c = Math.cos(o.turn), r = o.far - 0.02, w = o.wide / 2 + 0.05, P = (x: number, y: number): number[] => [s * r - c * (x + o.aside), y, c * r + s * (x + o.aside)], [a, d, e, f0] = [P(-w, o.low), P(w, o.low), P(w, o.high + 0.1), P(-w, o.high + 0.1)]; panes.push(...a, ...d, ...e, ...a, ...e, ...f0); } else if (o.r > 1) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, d = (i + 1) / 24 * Math.PI * 2, r = o.r + 0.1; panes.push(o.at[0], o.at[1], o.at[2], o.at[0] + Math.cos(d) * r, o.at[1], o.at[2] + Math.sin(d) * r, o.at[0] + Math.cos(a) * r, o.at[1], o.at[2] + Math.sin(a) * r); }
    const pg = new BufferGeometry(); pg.setAttribute("position", new BufferAttribute(new Float32Array(panes), 3)); add(new Mesh(pg, new ShaderMaterial({ name: "panes", glslVersion: GLSL3, uniforms: own, side: 2, vertexShader: "out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform vec3 uSunAt, uSunTint_, uSkyTint, uEyeAt; in vec3 vW; out vec4 oColour; void main() { vec3 d = normalize(vW - uEyeAt); oColour = vec4(uSkyTint * mix(1.25, 0.9, clamp(d.y, 0.0, 1.0)) * (d.y < 0.0 ? vec3(0.95, 0.80, 0.62) : vec3(1.0)) + uSunTint_ * 0.6 * pow(max(dot(d, uSunAt), 0.0), 90.0), 1.0); }" })), 1);
  }
  const white = room.white ?? [1, 1, 1], last = new Vector3(0, -2, 0), which = [0, 0, 0, 0], much = [0, 0, 0, 0], behind = new Color(), box = room.probes; let dark = 0;
  /** How far a beam goes: to a wall, the floor, the gallery, or a sail. */
  const reach = (h: (typeof holes)[number], s: Vector3): number => {
    let t = 0.5; for (; t < (look.reach ? 96 : 40); t += 0.2) {
      const x = h.at[0] - s.x * t, y = h.at[1] - s.y * t, z = h.at[2] - s.z * t; if (y < 0) break;
      if (look.reach) { if (look.reach(x, y, z, t, room)) break; }
      else { if (x < box.from[0] - 0.45 || x > box.to[0] + 0.45 && t > 0.6 || z < box.from[2] + 0.4 || z > box.to[2] + 0.4) break; if (look.uniforms) { const z2 = z - s.z * 0.2; if ((own.uVeils.value as Vector4[]).some((q) => q.x > 0 && (z - q.x) * (z2 - q.x) <= 0 && x > q.y && x < q.z && y > q.w)) break; } }
    }
    return t;
  };
  /** Mixes what the sun throws back for where it stands now. */
  function mixSun(at: Vector3): void {
    between4(at.x, at.y, at.z, which, much); const to = sun.array as Float32Array, size = told.wide * told.rows * 4;
    for (let p = 0; p < points; p++) for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 4; k++) if (much[k] > 0) { const s = sums[which[k] * size + p * 4 + c] / 255; v += much[k] * s * s; } to[p * 3 + c] = v * told.sun; }
    sun.needsUpdate = true; holes.forEach((h, k) => long.setX(k, at.y > 0.01 ? reach(h, at) : 0)); long.needsUpdate = true;
  }
  const [gx, gy, gz] = told.grid, EACH = places.length / (gx * gy * gz), raw = new Float32Array(PROBE + 1), sunTint = own.uSunTint_.value as Color, skyTint = own.uSkyTint.value as Color, lampTint = own.uLampTint.value as Color;
  /** The light at a place without the colours of the hour; the last number is what the sun throws back there. */
  function place(x: number, y: number, z: number): Float32Array {
    const u = Math.max(0, Math.min(gx - 1.001, (x - box.from[0]) / box.step)), v = Math.max(0, Math.min(gy - 1.001, (y - box.from[1]) / box.up)), w = Math.max(0, Math.min(gz - 1.001, (z - box.from[2]) / box.step)), i = Math.floor(u), j = Math.floor(v), k = Math.floor(w); raw.fill(0);
    for (let n = 0; n < 8; n++) {
      const a = i + (n & 1), b2 = j + (n >> 1 & 1), c = k + (n >> 2), g = (n & 1 ? u - i : 1 - u + i) * (n >> 1 & 1 ? v - j : 1 - v + j) * (n >> 2 ? w - k : 1 - w + k), o = (b2 * gz * gx + c * gx + a) * EACH; if (g <= 0) continue;
      for (let q = 0; q < 3; q++) { const s = places[o + q] / 255, l = places[o + 6 + q] / 255; raw[q] += g * s * s * told.tops[0]; raw[3 + q] += g * (places[o + 3 + q] / 127.5 - 1); raw[6 + q] += g * l * l * told.tops[1]; raw[9 + q] += g * (places[o + 9 + q] / 127.5 - 1); }
      for (let q = 0; q < 4; q++) if (much[q] > 0) { const s = places[o + 12 + which[q]] / 255; raw[12] += g * much[q] * s * s * told.tops[2]; }
    }
    return raw;
  }
  // What hangs free has the light of its place.
  if (built.glow) { const { glow, position: P } = built; for (let i = 0, n = 0; i < points; i++) if (glow[i * 4 + 3] === 3) { const p = place(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); glow[i * 4] = 1.9 * (p[0] + p[1] + p[2]) / 3; glow[i * 4 + 1] = 1.9 * p[6]; glow[i * 4 + 2] = Math.atan2(p[9], p[11]); if (++n % 600 === 0) yield false; } }
  const shown: Shown = {
    room, group, behind,
    update(at, light, eye, t, night) {
      if (room.sunless) at = NEVER; const u = own; dark = night; u.uSeconds.value = t % 3600; (u.uEyeAt.value as Vector3).copy(eye); (u.uSunAt.value as Vector3).copy(at); sunTint.copy(light.sun).multiplyScalar(at.y > 0 ? light.direct : 0); skyTint.copy(light.sky); if (look.comes) { const [a, b, pale] = look.comes(at.y, night), l = 0.3 * skyTint.r + 0.5 * skyTint.g + 0.2 * skyTint.b; skyTint.setRGB(a * (skyTint.r + (l - skyTint.r) * pale), a * (skyTint.g + (l - skyTint.g) * pale), a * (skyTint.b + (l - skyTint.b) * pale)); sunTint.multiplyScalar(b); }
      // (`uFlare`: what works in the hall may let all its fires burn brighter for a moment. By day some of the lamps are out where there is daylight, and those that burn look pale beside the sun. A fire is never still.)
      const flare = own.uFlare.value as number, flick = fires.length ? 1 + 0.07 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) + 0.05 * Math.sin(t * 17.7 + 2) * Math.sin(t * 2.9) : 1, gust = own.uDraught.value as number - 1, burn = (room.burn[0] + (room.burn[1] - room.burn[0]) * night) * (1 - 0.5 * (own.uCold.value as number)) * flick * flare * (1 - 0.055 * gust * (1 + Math.sin(t * 11.3) * Math.sin(t * 6.1 + 1) + 0.5 * Math.sin(t * 23))); lampTint.setRGB(burn * white[0], burn * white[1], burn * white[2]); u.uFlames.value = (0.75 + 0.25 * night) * (1 - 0.22 * (own.uCold.value as number));
      const [ds, dl] = told.usual; if (look.unlit) behind.setRGB(0, 0, 0); else behind.setRGB(0.6 * (ds[0] * skyTint.r + dl[0] * burn), 0.52 * (ds[1] * skyTint.g + dl[1] * burn), 0.4 * (ds[2] * skyTint.b + dl[2] * burn));
      if (last.angleTo(at) > 0.012 || last.y < -1.5) { last.copy(at); mixSun(at); } if (beams) beams.visible = at.y > 0.02; if (steam.length) { const [x, y, z] = steam[0].at, p = place(x, y + 0.9, z); (cloud.value as Color).setRGB(...[0, 1, 2].map((q) => 1.15 * (p[q] * [skyTint.r, skyTint.g, skyTint.b][q] + p[6 + q] * [lampTint.r, lampTint.g, lampTint.b][q])) as [number, number, number]); }
    },
    probe(x, y, z, out, here = false) {
      const p = place(x, y, z), k = look.deepens?.(p[7], dark) ?? 1, day = [skyTint.r, skyTint.g, skyTint.b], sunny = [sunTint.r, sunTint.g, sunTint.b], lamp = [lampTint.r, lampTint.g, lampTint.b]; for (let q = 0; q < 3; q++) { out[q] = p[q] * day[q] + p[12] * sunny[q] * 0.9; out[6 + q] = p[6 + q] * lamp[q] * k; }
      // (Directions go back from the room into the house.)
      for (const o of [3, 9]) if (here) { out[o] = p[o]; out[o + 1] = p[o + 1]; out[o + 2] = p[o + 2]; } else { const a = p[o], c = p[o + 2]; out[o] = a * c0 + c * s0; out[o + 1] = p[o + 1]; out[o + 2] = -a * s0 + c * c0; }
    },
    uniforms: own, sunlit: look.sun, hang(m, order) { add(m, order); }, late, fresh,
    moving(surfaces, many = 0) {
      const plain = geometry((() => { const w = raise({ surfaces: surfaces as Surface[] }, 256); for (;;) { const s = w.next(); if (s.done) return s.value; } })()), each = many ? new InstancedBufferAttribute(new Float32Array(many * 3), 3) : null; let g: BufferGeometry = plain; if (each) { const q = new InstancedBufferGeometry(); for (const k of Object.keys(plain.attributes)) q.setAttribute(k, plain.getAttribute(k)); q.setIndex(plain.index); q.setAttribute("aPut", each); q.instanceCount = many; each.usage = 35048; g = q; }
      const one = (more?: Record<string, IUniform>): Moving => { const probe = [0, 1, 2, 3].map(() => new Vector3()), sunny = new Vector3(), place_ = new Matrix4();
      const mesh = add(new Mesh(g, new ShaderMaterial({ name: "moves", glslVersion: GLSL3, uniforms: { ...own, ...more, uPlace: { value: place_ }, uProbe: { value: probe }, uProbeSun: { value: sunny } }, vertexShader: movingVertex(look), fragmentShader: roomFragment(look, true, look.moving && surfaces.every((s) => look.moving!.includes(s.stuff.skin)) ? { skins: new Set(look.moving), laid: false, water: false } : EVERYTHING), side: 2, defines: { MOVES: 1, ...(many ? { MANY: 1 } : {}), ...(plain.getAttribute("aGlow") ? { GLOWS: 1 } : {}) } })), 0);
      return { mesh, each, twin: one, put(m, at) { place_.copy(m); mesh.matrix.copy(m); mesh.matrixWorldNeedsUpdate = true; const p = place(...at); for (let k = 0; k < 4; k++) probe[k].set(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]); sunny.setScalar(p[12]); } }; }; return one();
    },
    dispose() { for (const m of things) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } for (const m of maps) m.dispose(); group.clear(); group.removeFromParent(); },
  };
  look.view?.(shown); raised = true; return shown;
}
export type { Object3D };
