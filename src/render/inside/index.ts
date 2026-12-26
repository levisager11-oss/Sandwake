// Draws the room somebody is in. It is fetched while they stand on the table before its gate, raised a little with every picture, and let go of when they fly on.
import { AddEquation, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, CustomBlending, DataArrayTexture, DataTexture, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, RawShaderMaterial, RepeatWrapping, RGBAFormat, RGFormat, Scene, ShaderMaterial, Texture, Vector3, type IUniform, type Object3D } from "three";
import { raise, sumOf, type Room } from "../../inside/form";
import { between4, SUNS } from "../../inside/light";
import { ROOMS, type RoomName } from "../../inside/rooms";
import { fetchBytes } from "../../audio/samples";
import type { Light } from "../api";
import { BEAM_FRAGMENT, BEAM_VERTEX, FLAME_FRAGMENT, FLAME_VERTEX, ROOM_FRAGMENT, ROOM_VERTEX } from "./room.glsl";

export interface Inside {
  readonly room: Room; readonly scene: Scene;
  /** Once a picture. `sun`: towards it, in the space of the room; `light`: the light outside; the eye, and the seconds. */
  update(sun: Vector3, light: Light, eye: Vector3, t: number, night: number): void;
  /** How bright daylight is in here now, beside the lamps: for the eyes, which get used to it. */
  readonly day: number;
  dispose(): void;
}
interface Told { side: number; sum: number; points: number; wide: number; rows: number; sky: number; lamps: number; sun: number; /** What usually falls on a wall: daylight, light of the lamps. */ usual: [number[], number[]] }
const SIDE = 1024;

async function picture(name: string): Promise<ImageBitmap> {
  const blob = new Blob([await fetchBytes("inside", name)], { type: "image/webp" });
  // (Numbers, not colours: nobody may make them prettier.)
  return createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" }).catch(() => createImageBitmap(blob));
}
/** The bytes of a picture that holds numbers. */
function numbersOf(image: ImageBitmap): Uint8ClampedArray { const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(image, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; image.close(); c.width = c.height = 1; return d; }
/** A texture out of grey tiles that lie side by side in one picture: which tile (across, down) goes into which channel. A few rows at a time. */
function* tiled(from: Uint8ClampedArray, wide: number, w: number, h: number, tiles: readonly (readonly [number, number])[], small: boolean): Generator<undefined, DataTexture> {
  const n = tiles.length === 2 ? 2 : 4, to = new Uint8Array(w * h * n).fill(255);
  for (let y = 0; y < h; y++) { tiles.forEach(([tx, ty], c) => { for (let x = 0, o = ((ty * h + y) * wide + tx * w) * 4, q = y * w * n + c; x < w; x++, o += 4, q += n) to[q] = from[o]; }); if ((y & 63) === 63) yield; }
  const t = new DataTexture(to, w, h, n === 2 ? RGFormat : RGBAFormat); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = small ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = small; t.anisotropy = small ? 4 : 1; t.needsUpdate = true; return t;
}

/** The stone all rooms are built of: fetched once, and kept as long as one stays in the haven. `true`: it waits for a file. */
let stoneOf: { bytes: (Uint8ClampedArray | null)[]; failed: boolean; made: DataArrayTexture | null } | null = null;
const KINDS = 4, WIDE = 1024, HIGH = 512;
function* quarry(): Generator<boolean, DataArrayTexture> {
  if (!stoneOf) { const s = stoneOf = { bytes: Array(KINDS).fill(null) as (Uint8ClampedArray | null)[], failed: false as boolean, made: null as DataArrayTexture | null }; void (async () => { for (let k = 0; k < KINDS; k++) { s.bytes[k] = numbersOf(await picture("stone-" + k + ".webp")); await new Promise((r) => setTimeout(r, 40)); } })().catch((e) => { console.error(e); s.failed = true; }); }
  const s = stoneOf; if (s.made) return s.made; const to = new Uint8Array(WIDE * HIGH * 4 * KINDS);
  for (let k = 0; k < KINDS; k++) {
    while (!s.bytes[k]) { if (s.failed) { stoneOf = null; throw new Error("the stone is missing"); } yield true; }
    const from = s.bytes[k]!, base = k * WIDE * HIGH * 4; for (let y = 0; y < HIGH; y++) { for (let x = 0, o = base + y * WIDE * 4, i = y * WIDE * 16; x < WIDE; x++, o += 4, i += 4) { to[o] = from[i]; to[o + 1] = from[i + WIDE * 4]; to[o + 2] = from[i + WIDE * 8]; to[o + 3] = from[i + WIDE * 12]; } if ((y & 31) === 31) yield false; } s.bytes[k] = null;
  }
  const t = new DataArrayTexture(to, WIDE, HIGH, KINDS); t.format = RGBAFormat; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return s.made = t;
}

export interface Raising { /** A little more of it (ms); true once it stands. */ step(ms: number): boolean; readonly failed: boolean; readonly inside: Inside | null; cancel(): void }
export function raiseInside(name: RoomName, skins: Texture): Raising {
  let inside: Inside | null = null, failed = false, over = false, waits = false, got: { told: Told; light: Uint8ClampedArray; hue: Uint8ClampedArray; ways: Uint8ClampedArray; sun: Uint8ClampedArray } | null = null;
  void (async () => {
    const told = JSON.parse(new TextDecoder().decode(await fetchBytes("inside", name + ".json"))) as Told, [light, hue, ways, sun] = await Promise.all(["light", "hue", "ways", "sun"].map((k) => picture(name + "." + k + ".webp"))); if (over) return;
    // (One after the other: together they would hold up a picture.)
    const rest = (): Promise<void> => new Promise((r) => setTimeout(r, 30)), a = numbersOf(light); await rest(); const b = numbersOf(hue); await rest(); const c = numbersOf(ways); await rest(); got = { told, light: a, hue: b, ways: c, sun: numbersOf(sun) };
  })().catch((e) => { console.error(e); failed = true; });
  function* work(): Generator<undefined, Inside> {
    const room = ROOMS[name](); yield; const making = raise(room, SIDE); let built; for (;;) { const s = making.next(); if (s.done) { built = s.value; break; } yield; }
    let stone: DataArrayTexture; for (const s = quarry(); ;) { const q = s.next(); if (q.done) { stone = q.value; break; } if (q.value) waits = true; yield; }
    while (!got) { waits = true; yield; } const { told, sun: sums } = got, H = SIDE / 2;
    // (Light that was worked out for another form would lie beside its walls.)
    if (told.sum !== sumOf(room.surfaces)) throw new Error("the light of " + name + " belongs to another form");
    const lights = yield* tiled(got.light, SIDE * 2, SIDE, SIDE, [[0, 0], [1, 0]], true), hues = yield* tiled(got.hue, SIDE, H, H, [[0, 0], [1, 0], [0, 1], [1, 1]], true), ways = yield* tiled(got.ways, H * 3, H, H, [[0, 0], [1, 0], [2, 0]], false), ways2 = yield* tiled(got.ways, H * 3, H, H, [[0, 1], [1, 1], [2, 1]], false), maps = [lights, hues, ways, ways2];
    const own: Record<string, IUniform> = {
      uSunAt: { value: new Vector3(0, -1, 0) }, uSunTint_: { value: new Color() }, uSkyTint: { value: new Color() }, uLampTint: { value: new Color() }, uEyeAt: { value: new Vector3() }, uSeconds: { value: 0 }, uDust: { value: 0.0055 }, uFlames: { value: 1 },
      uLight: { value: lights }, uHue: { value: hues }, uWays: { value: ways }, uWays2: { value: ways2 }, uSkins: { value: skins }, uStone: { value: stone }, uScale: { value: new Vector3(told.sky, told.lamps, told.sun) },
    }, scene = new Scene(); scene.background = new Color(0.004, 0.003, 0.002); scene.matrixAutoUpdate = false;
    const g = new BufferGeometry(), points = built.position.length / 3, sun = new BufferAttribute(new Float32Array(points * 3), 3); sun.usage = 35048;
    g.setAttribute("position", new BufferAttribute(built.position, 3)); g.setAttribute("normal", new BufferAttribute(built.normal, 3)); g.setAttribute("aLight", new BufferAttribute(built.light, 2)); g.setAttribute("aLay", new BufferAttribute(built.lay, 2)); g.setAttribute("aTint", new BufferAttribute(built.tint, 3)); g.setAttribute("aHow", new BufferAttribute(built.how, 4)); g.setAttribute("aSun", sun); g.setIndex(new BufferAttribute(built.index, 1));
    const things: Object3D[] = [], add = (m: Mesh, order: number): void => { m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; scene.add(m); things.push(m); };
    add(new Mesh(g, new ShaderMaterial({ name: "room", glslVersion: GLSL3, uniforms: own, vertexShader: ROOM_VERTEX, fragmentShader: ROOM_FRAGMENT, side: 2 })), 0); yield;
    const glows = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor } as const, many = room.lamps.length;
    const f = new InstancedBufferGeometry(); f.setAttribute("aCorner", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); f.setIndex([0, 1, 2, 0, 2, 3]); f.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(room.lamps.flatMap((l, k) => [...l.at, (k * 0.618) % 1])), 4)); f.instanceCount = many;
    add(new Mesh(f, new RawShaderMaterial({ name: "flames", glslVersion: GLSL3, uniforms: own, vertexShader: "precision highp float; uniform mat4 viewMatrix, projectionMatrix;\n" + FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, ...glows })), 2);
    // A tube of light for every hole: round, and as long as it takes to a wall or the floor.
    const holes = room.openings.filter((o) => o.kind === "hole"), b = new InstancedBufferGeometry(), N = 14, L = 6, ring: number[] = [], index: number[] = []; for (let j = 0; j <= L; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; ring.push(Math.cos(a), Math.sin(a), j / L); if (i < N && j < L) { const o = j * (N + 1) + i; index.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1); } }
    const from = new InstancedBufferAttribute(new Float32Array(holes.length * 4), 4), long = new InstancedBufferAttribute(new Float32Array(holes.length), 1); long.usage = 35048; b.setAttribute("aRound", new BufferAttribute(new Float32Array(ring), 3)); b.setIndex(index); b.setAttribute("aFrom", from); b.setAttribute("aLong", long); b.instanceCount = holes.length; holes.forEach((h, k) => from.setXYZW(k, h.at[0], h.at[1], h.at[2], h.r));
    const beams = new Mesh(b, new RawShaderMaterial({ name: "beams", glslVersion: GLSL3, uniforms: own, vertexShader: "uniform mat4 viewMatrix, projectionMatrix;\n" + BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, ...glows, side: 1 })); add(beams, 3); yield;
    // Bright sky behind whatever is open: nothing else is as bright, and no crack between two walls may show it.
    const panes: number[] = []; for (const o of room.openings) if (o.kind === "window") { const s = Math.sin(o.turn), c = Math.cos(o.turn), r = o.far - 0.02, w = o.wide / 2 + 0.05, P = (x: number, y: number): number[] => [s * r - c * x, y, c * r + s * x], [a, d, e, f0] = [P(-w, o.low), P(w, o.low), P(w, o.high + 0.1), P(-w, o.high + 0.1)]; panes.push(...a, ...d, ...e, ...a, ...e, ...f0); } else if (o.r > 1) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, d = (i + 1) / 24 * Math.PI * 2, r = o.r + 0.1; panes.push(o.at[0], o.at[1], o.at[2], o.at[0] + Math.cos(d) * r, o.at[1], o.at[2] + Math.sin(d) * r, o.at[0] + Math.cos(a) * r, o.at[1], o.at[2] + Math.sin(a) * r); }
    const pg = new BufferGeometry(); pg.setAttribute("position", new BufferAttribute(new Float32Array(panes), 3)); add(new Mesh(pg, new ShaderMaterial({ name: "panes", glslVersion: GLSL3, uniforms: own, side: 2, vertexShader: "out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform vec3 uSunAt, uSunTint_, uSkyTint, uEyeAt; in vec3 vW; out vec4 oColour; void main() { vec3 d = normalize(vW - uEyeAt); oColour = vec4(uSkyTint * mix(1.25, 0.9, clamp(d.y, 0.0, 1.0)) * (d.y < 0.0 ? vec3(0.95, 0.80, 0.62) : vec3(1.0)) + uSunTint_ * 0.6 * pow(max(dot(d, uSunAt), 0.0), 90.0), 1.0); }" })), 1);

    const last = new Vector3(0, -2, 0), which = [0, 0, 0, 0], much = [0, 0, 0, 0]; let day = 0;
    /** Mixes what the sun throws back for where it stands now. */
    function mixSun(at: Vector3): void {
      between4(at.x, at.y, at.z, which, much); const to = sun.array as Float32Array, size = told.wide * told.rows * 4;
      for (let p = 0; p < points; p++) for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 4; k++) if (much[k] > 0) { const s = sums[which[k] * size + p * 4 + c] / 255; v += much[k] * s * s; } to[p * 3 + c] = v * told.sun; }
      sun.needsUpdate = true;
      const s = at; holes.forEach((h, k) => { let t = 0.5; for (; t < 40; t += 0.25) { const x = h.at[0] - s.x * t, y = h.at[1] - s.y * t, z = h.at[2] - s.z * t, r = Math.hypot(x, z); if (y < 0 || r > 12.5 && t > 1.5 || r > 9.1 && y < 6.15 && y > 4.7 && room.floor(x, z, 5.4) > 5) break; } long.setX(k, s.y > 0.01 ? t : 0); }); long.needsUpdate = true;
    }
    inside = {
      room, scene, get day() { return day; },
      update(at, light, eye, t, night) {
        const u = own; u.uSeconds.value = t % 3600; (u.uEyeAt.value as Vector3).copy(eye); (u.uSunAt.value as Vector3).copy(at);
        (u.uSunTint_.value as Color).copy(light.sun).multiplyScalar(at.y > 0 ? light.direct : 0); (u.uSkyTint.value as Color).copy(light.sky);
        // (By day some of the lamps are out, and those that burn look pale beside the sun.)
        const burn = 0.36 * (0.30 + 0.70 * night); (u.uLampTint.value as Color).setRGB(burn, burn, burn); u.uFlames.value = 0.75 + 0.25 * night; day = light.sky.g + 0.3 * light.sun.g * Math.max(0, at.y);
        // (Where two walls do not quite touch one sees what lies behind: it looks like a wall.)
        const [ds, dl] = told.usual, back = scene.background as Color; back.setRGB(0.6 * (ds[0] * light.sky.r + dl[0] * burn), 0.52 * (ds[1] * light.sky.g + dl[1] * burn), 0.4 * (ds[2] * light.sky.b + dl[2] * burn));
        if (last.angleTo(at) > 0.012 || last.y < -1.5) { last.copy(at); mixSun(at); }
        beams.visible = at.y > 0.02;
      },
      dispose() { for (const m of things as Mesh[]) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } for (const m of maps) m.dispose(); scene.clear(); },
    };
    return inside;
  }
  const making = work(); let done = false;
  return {
    get failed() { return failed; }, get inside() { return done ? inside : null; },
    step(ms) { if (done || failed || over) return done; const until = performance.now() + ms; try { do { waits = false; if (making.next().done) { done = true; return true; } } while (!waits && performance.now() < until); } catch (e) { console.error(e); failed = true; } return false; },
    cancel() { over = true; inside?.dispose(); stoneOf?.made?.dispose(); /* (Its bytes stay: at the next haven it only has to go to the graphics card again.) */ },
  };
}
export { SUNS };
