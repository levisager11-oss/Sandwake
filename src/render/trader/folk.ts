// The people on the trader's deck: the same as inside the havens (render/inside/folk), but in the light of the desert. The sun comes past the ship's own things and its wings, the sky and the sand below throw their light on them from above and below, and at night the lamps near by.
// They are figures in the ship's own space: so cloaks and robes hang as on any floor that stands still, and what the ship does is put on afterwards.
import { DataArrayTexture, Mesh, Vector3, type Color, type Group, type IUniform, type ShaderMaterial } from "three";
import type { Folk, Somebody } from "../../inside/folk";
import type { Lamp } from "../havens/kit";
import { createFolk } from "../inside/folk";
import { PAST_GLSL } from "./look.glsl";

/** They are there from here on (m), and grow out of nothing over so much of the way. */
const THERE = 150, GROWS = 45;
export const MOST = 8;
export interface DeckFolk {
  readonly folk: Folk<Group>;
  /** Makes them, a little with each call (ms); true once they are there. */
  step(ms: number): boolean;
  /** `sun`: towards the light, `eye`: both in the ship's own space; `far`: how far off one is (m). */
  show(people: readonly (Somebody | null)[], sun: Vector3, eye: Vector3, way: Vector3, far: number, t: number, dt: number): void;
  dispose(): void;
}
/** Their cloth is woven for rooms where one stands before somebody for minutes: half as fine is enough out here, and a quarter of the memory. */
function* halved(t: DataArrayTexture): Generator<void, DataArrayTexture> {
  const { data, width: w, height: h, depth: d } = t.image as { data: Uint8Array; width: number; height: number; depth: number }, W = w / 2, H = h / 2, out = new Uint8Array(W * H * d * 4);
  for (let l = 0; l < d; l++) for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { const a = (l * h * w + 2 * y * w + 2 * x) * 4, b = a + w * 4, o = (l * H * W + y * W + x) * 4; for (let c = 0; c < 4; c++) out[o + c] = (data[a + c] + data[a + 4 + c] + data[b + c] + data[b + 4 + c] + 2) >> 2; } if (y % 32 === 31) yield; }
  const n = new DataArrayTexture(out, W, H, d); n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.format = t.format; n.type = t.type; n.minFilter = t.minFilter; n.magFilter = t.magFilter; n.generateMipmaps = t.generateMipmaps; n.anisotropy = t.anisotropy; n.colorSpace = t.colorSpace; n.needsUpdate = true; return n;
}
export function createDeckFolk(sky: Record<string, IUniform>, shared: Record<string, IUniform>, lamps: () => readonly Lamp[]): DeckFolk {
  const uGrown = { value: 1 }, uReach = { value: 1 }, uniforms: Record<string, IUniform> = { uSunAt: { value: new Vector3(0, 1, 0) }, uSunTint_: { value: new Vector3() }, uEyeAt: { value: new Vector3() }, uCold: { value: 0 }, uGrown, uReach, uStroke: shared.uStroke, uShipCast: shared.uShipCast, uShipX: shared.uShipX, uShipY: shared.uShipY, uShipZ: shared.uShipZ, uShipSize: shared.uShipSize };
  const folk = createFolk({ most: MOST, uniforms, sunlit: PAST_GLSL + "uniform float uReach;\nfloat sunlit(vec3 p) { return uReach * pastThings(p, vec3(0.0), 0.0) * pastWings(p, uSunAt, 0.5); }\n" });
  // (They know only the space they walk in: the ship's place comes on top of that.)
  for (const m of folk.group.children as Mesh[]) { const q = m.material as ShaderMaterial; q.name = "trader " + q.name; q.vertexShader = q.vertexShader.replaceAll("viewMatrix * vec4(", "viewMatrix * modelMatrix * vec4(").replace("vPos = here.xyz + p;", "vPos = here.xyz + p * uGrown;").replace("vPos = here.xyz + vAt;", "vPos = here.xyz + vAt * uGrown;").replace("void main() {", "uniform float uGrown;\nvoid main() {"); }
  let halves: Generator<void, DataArrayTexture> | null = null, ready = false; const avg = [0, 0, 0], floor = (): number => 0, seen: (Somebody | null)[] = Array.from({ length: MOST }, () => null), at: [number, number, number] = [0, 0, 0], x = new Vector3(), y = new Vector3(), z = new Vector3();
  const v = (name: string): Vector3 => sky[name].value as Vector3, lum = (a: Vector3): number => 0.3 * a.x + 0.59 * a.y + 0.11 * a.z;
  /** The light at a place: from all of the sky and the sand, more from above; and that of the lamps. */
  const way = [0, 0, 0];
  function light(px: number, py: number, pz: number, out: Float32Array): void {
    for (let c = 0; c < 3; c++) { out[c] = avg[c]; out[3 + c] = way[c]; } const lit = shared.uLit.value as { x: number; y: number; z: number; w: number }; let sum = 0, lx = 0, ly = 0, lz = 0;
    for (const l of lamps()) { const dx = l.x - px, dy = l.y - py, dz = l.z - pz, d2 = dx * dx + dy * dy + dz * dz, R = l.reach * 1.25; if (l.power <= 0 || d2 > R * R * 4) continue; const d = Math.sqrt(d2) + 1e-3, f = 1 - d / (R * 2), k = l.power * f * f / (0.35 + d2 / (R * R) * 9); sum += k; lx += k * dx / d; ly += k * dy / d; lz += k * dz / d; }
    const k = 1.5 * lit.w * sum; out[6] = lit.x * k; out[7] = lit.y * k; out[8] = lit.z * k; const n = sum > 0 ? 0.62 / sum : 0; out[9] = lx * n; out[10] = ly * n; out[11] = lz * n;
  }
  return {
    folk,
    step(ms) {
      if (ready) return true; const until = performance.now() + ms; const own = (folk.group.children[0] as Mesh).material as ShaderMaterial; if (!folk.step(ms)) return false;
      halves ??= halved(own.uniforms.uWeave.value as DataArrayTexture); while (performance.now() < until) { const r = halves.next(); if (r.done) { const old = own.uniforms.uWeave.value as DataArrayTexture; for (const m of folk.group.children as Mesh[]) (m.material as ShaderMaterial).uniforms.uWeave.value = r.value; old.dispose(); ready = true; return true; } } return false;
    },
    show(people, sun, eye, looks, far, t, dt) {
      const on = ready && far < THERE; folk.group.visible = on; if (!on) return; uGrown.value = Math.min(1, (THERE - far) / GROWS);
      const turn = (shared.uShipTurn.value as { elements: number[] }).elements, rot = (a: Vector3, o: Vector3): Vector3 => o.set(turn[0] * a.x + turn[1] * a.y + turn[2] * a.z, turn[3] * a.x + turn[4] * a.y + turn[5] * a.z, turn[6] * a.x + turn[7] * a.y + turn[8] * a.z);
      const s0 = v("uSky0"), b = sky.uBounce.value as Color; avg[0] = Math.max(0, s0.x) * 0.5 + b.r * 0.25; avg[1] = Math.max(0, s0.y) * 0.5 + b.g * 0.25; avg[2] = Math.max(0, s0.z) * 0.5 + b.b * 0.25; for (let c = 0; c < 3; c++) avg[c] *= 1.35;
      // (How much more comes from one side than from the other, as a share of what comes from all.)
      const all = 0.3 * avg[0] + 0.59 * avg[1] + 0.11 * avg[2] || 1; x.set(lum(v("uSkyX")) * 0.5, lum(v("uSkyY")) * 0.5 - 0.21 * (0.3 * b.r + 0.59 * b.g + 0.11 * b.b), lum(v("uSkyZ")) * 0.5).multiplyScalar(1.35 / 1.7 / all); if (x.length() > 0.85) x.setLength(0.85); rot(x, y); way[0] = y.x; way[1] = y.y; way[2] = y.z; void z;
      const L = v("uLamp"), S = sky.uSunLight.value as Color; (uniforms.uSunAt.value as Vector3).copy(sun); const up = Math.min(1, Math.max(0, L.y / 0.03)); (uniforms.uSunTint_.value as Vector3).set(S.r, S.g, S.b).multiplyScalar(up / 0.42); (uniforms.uEyeAt.value as Vector3).copy(eye);
      for (let n = 0; n < MOST; n++) seen[n] = people[n] ?? null; at[0] = eye.x; at[1] = eye.y; at[2] = eye.z; folk.update(seen, light, floor, at, t, dt, looks);
    },
    dispose() { folk.dispose(); },
  };
}
