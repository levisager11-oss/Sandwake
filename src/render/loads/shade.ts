// The shade of the great load on the ground, wherever it hangs: a small picture of it as the sun sees it, worked out on the processor whenever it has turned,
// softened by how far it falls, and laid over the sand on a sheet that follows the dunes. It is drawn as the shade of places is (render/places/past.ts).
import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, LinearFilter, Mesh, RedFormat, Vector3, type IUniform, type ShaderMaterial } from "three";
import { shadeMaterial } from "../places/past";

/** Texels of the picture, pieces of the sheet across the light and along it. */
const N = 80, ACROSS = 8, ALONG = 12;
/** From how low a light on, and from how high a load, nothing can be made out of it (m). */
const LOW = 0.035, HIGH = 210;

export interface Shade {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** `m`: where the load is and how it is turned (as in Matrix4, in the world). `r`: how far it reaches. `lit`: up to which height the dunes shade it there, and over what way that fades. */
  show(m: ArrayLike<number>, x: number, y: number, z: number, r: number, light: Vector3, origin: { x: number; z: number }, ground: (x: number, z: number) => number, lit: readonly [number, number], turned: boolean): void;
  dispose(): void;
}
/** `at`, `index`: the plain form of it, from one corner to another. */
export function createShade(shared: Record<string, IUniform>, eye: Vector3, at: Float32Array, index: Uint16Array, from: number, to: number): Shade {
  const data = new Uint8Array(N * N), texture = new DataTexture(data, N, N, RedFormat); texture.minFilter = texture.magFilter = LinearFilter; texture.generateMipmaps = false; texture.unpackAlignment = 1; texture.needsUpdate = true;
  const how = { value: [1, 1, -1e4, 1] }, g = new BufferGeometry(), place = new BufferAttribute(new Float32Array((ACROSS + 1) * (ALONG + 1) * 3), 3), on = new BufferAttribute(new Float32Array((ACROSS + 1) * (ALONG + 1) * 2), 2), idx: number[] = [];
  for (let j = 0; j < ALONG; j++) for (let i = 0; i < ACROSS; i++) { const o = j * (ACROSS + 1) + i; idx.push(o, o + ACROSS + 1, o + 1, o + 1, o + ACROSS + 1, o + ACROSS + 2); }
  place.setUsage(DynamicDrawUsage); on.setUsage(DynamicDrawUsage); g.setAttribute("aAt", place); g.setAttribute("aOn", on); g.setIndex(idx);
  const mesh = new Mesh(g, shadeMaterial(shared, eye, texture, how)); mesh.renderOrder = 0.12; mesh.visible = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  const ax = new Vector3(), ay = new Vector3(), UP = new Vector3(0, 1, 0), mask = new Float32Array(N * N), line = new Float32Array(N), seen = new Vector3(), px = new Float64Array(3), py = new Float64Array(3), used = [...new Set(index.subarray(from, to))], where = new Float32Array(at.length / 3 * 2); let soft = -1;
  /** The load as the light sees it, in a square of 2.3 times its reach. */
  function paint(m: ArrayLike<number>, scale: number, blur: number): void {
    mask.fill(0);
    for (const v of used) {
      const a = at[v * 3], b = at[v * 3 + 1], c = at[v * 3 + 2], x = m[0] * a + m[4] * b + m[8] * c, y = m[1] * a + m[5] * b + m[9] * c, z = m[2] * a + m[6] * b + m[10] * c;
      where[v * 2] = ((x * ax.x + y * ax.y + z * ax.z) / scale * 0.5 + 0.5) * N - 0.5; where[v * 2 + 1] = ((x * ay.x + y * ay.y + z * ay.z) / scale * 0.5 + 0.5) * N - 0.5;
    }
    for (let i = from; i < to; i += 3) {
      for (let k = 0; k < 3; k++) { const v = index[i + k]; px[k] = where[v * 2]; py[k] = where[v * 2 + 1]; }
      const area = (px[1] - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (py[1] - py[0]); if (Math.abs(area) < 1e-5) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(px[0], px[1], px[2]) - 0.4)), x1 = Math.min(N - 1, Math.floor(Math.max(px[0], px[1], px[2]) + 0.4)), y0 = Math.max(0, Math.ceil(Math.min(py[0], py[1], py[2]) - 0.4)), y1 = Math.min(N - 1, Math.floor(Math.max(py[0], py[1], py[2]) + 0.4));
      const e = 0.4 * (Math.abs(px[1] - px[0]) + Math.abs(px[2] - px[0]) + Math.abs(px[2] - px[1]) + Math.abs(py[1] - py[0]) + Math.abs(py[2] - py[0]) + Math.abs(py[2] - py[1])) / 3 / Math.abs(area);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const b = ((x - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (y - py[0])) / area, d = ((px[1] - px[0]) * (y - py[0]) - (x - px[0]) * (py[1] - py[0])) / area; if (b >= -e && d >= -e && 1 - b - d >= -e) mask[y * N + x] = 1; }
    }
    const q = Math.min(12, Math.max(1, Math.round(blur / scale * 0.5 * N)));
    for (let run = 0; run < 2; run++) for (const [step, next] of [[1, N], [N, 1]] as const) for (let j = 0; j < N; j++) {
      const o = j * next; let sum = 0; for (let k = 0; k < N; k++) line[k] = mask[o + k * step];
      for (let k = -q; k <= q; k++) sum += line[Math.max(0, k)]; for (let k = 0; k < N; k++) { mask[o + k * step] = sum / (2 * q + 1); sum += (k + q + 1 < N ? line[k + q + 1] : 0) - (k - q >= 0 ? line[k - q] : 0); }
    }
    for (let k = 0; k < N * N; k++) data[k] = 242 * Math.min(1, mask[k]); texture.needsUpdate = true;
  }
  return {
    mesh,
    show(m, x, y, z, r, light, origin, ground, lit, turned) {
      const flat = Math.hypot(light.x, light.z) || 1e-3, up = light.y, over = y - ground(x, z); mesh.visible = up > LOW && over < HIGH; if (!mesh.visible) return;
      // Where the light through its middle meets the ground.
      let far = Math.max(0, over) / up; for (let k = 0; k < 4; k++) far = Math.max(0, (y - ground(x - light.x * far, z - light.z * far)) / up) * 0.7 + far * 0.3; far = Math.min(far, 900);
      const cx = x - light.x * far, cz = z - light.z * far, wide = r * 1.15 + 0.4, long = Math.min(70, wide / Math.max(up, 0.12) * 0.75 + r * 0.5), blur = 0.06 + 0.0085 * far;
      if (turned || seen.distanceToSquared(light) > 1e-6 || Math.abs(blur - soft) > 0.15 * soft) { ax.crossVectors(UP, light).normalize(); ay.crossVectors(light, ax); seen.copy(light); soft = blur; paint(m, wide, blur); }
      const p = place.array as Float32Array, u = on.array as Float32Array, dx = -light.x / flat, dz = -light.z / flat;
      for (let j = 0, k = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++, k++) {
        const s = (i / ACROSS * 2 - 1) * wide, t = (j / ALONG * 2 - 1) * long, X = cx + ax.x * s + dx * t, Z = cz + ax.z * s + dz * t, Y = ground(X, Z), a = X - x, b = Y - y, c = Z - z;
        p[k * 3] = X - origin.x; p[k * 3 + 1] = Y; p[k * 3 + 2] = Z - origin.z; u[k * 2] = (a * ax.x + b * ax.y + c * ax.z) / wide * 0.5 + 0.5; u[k * 2 + 1] = (a * ay.x + b * ay.y + c * ay.z) / wide * 0.5 + 0.5;
      }
      place.needsUpdate = on.needsUpdate = true;
      // (From far up a small thing hardly darkens anything: the sun looks past it on all sides.)
      how.value[0] = Math.min(1, 1.5 * r / (r * 0.5 + 0.0095 * far * 2)) * Math.min(1, (up - LOW) / 0.05); how.value[2] = lit[0]; how.value[3] = lit[1];
    },
    dispose() { g.dispose(); texture.dispose(); mesh.material.dispose(); },
  };
}
