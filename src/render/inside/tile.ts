// A tile of blue glaze (inside/tiles.ts): fired clay, on it coloured glass with dry dark lines between the colours. It takes its light from the place where it is, and the flames round it glint in it.
import { BufferAttribute, BufferGeometry, Color, DataTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, RawShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import { HIDDEN } from "../../inside/dunes/hidden";
import { TILE } from "../../inside/tiles";
import type { Shown } from "./part";
import { PROBE_GLSL } from "./probe.glsl";
import { numbersOf, picture } from "./stuff";

const VERTEX = /* glsl */`precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix, uPose;
in vec3 position, normal; in vec3 aLay;
out vec3 vPos, vNormal_, vLay;
void main() { vPos = (uPose * vec4(position, 1.0)).xyz; vNormal_ = mat3(uPose) * normal; vLay = aLay; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAGMENT = /* glsl */`precision highp float; precision highp sampler2D;
uniform sampler2D uTile; uniform mat4 uPose; uniform vec3 uEyeAt, uDay, uDayWay, uGlow, uGlowWay, uFlames[2], uFlame;
in vec3 vPos, vNormal_, vLay; out vec4 o;
${PROBE_GLSL}
float high(vec2 q) { return smoothstep(0.015, 0.16, dot(texture(uTile, q, 1.4).rgb, vec3(0.3, 0.5, 0.2))); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main() {
  vec3 n = normalize(vNormal_), v = normalize(uEyeAt - vPos); float glass = vLay.z; vec3 base;
  float rough = grain(vLay.xy * 90.0) * 0.6 + grain(vLay.xy * 31.0) * 0.4;
  vec3 clay = vec3(0.40, 0.255, 0.18) * (0.72 + 0.5 * rough);
  if (glass > 0.5) {
    vec2 q = vLay.xy; float e = 0.0035; vec2 d = vec2(high(q + vec2(e, 0.0)) - high(q - vec2(e, 0.0)), high(q + vec2(0.0, e)) - high(q - vec2(0.0, e)));
    d += 0.05 * (vec2(grain(q * 7.0), grain(q * 7.0 + 19.0)) - 0.5); // (no tile fired by hand is quite even)
    n = normalize(n - 0.42 * (d.x * normalize(uPose[0].xyz) + d.y * normalize(uPose[1].xyz)));
    vec2 b = min(q, 1.0 - q); float edge = min(b.x, b.y) + 0.010 * (rough - 0.5), chip = smoothstep(0.012, 0.004, edge + 0.03 * smoothstep(0.62, 0.80, grain(q * 5.0 + 3.0)) * -1.0 + 0.0);
    base = mix(texture(uTile, q).rgb, clay, chip); glass = 1.0 - chip;
  } else base = clay;
  vec3 c = base * (shone(n, uDay, uDayWay) + shone(n, uGlow, uGlowWay));
  if (glass > 0.0) {
    vec3 r = reflect(-v, n); float f = 0.045 + 0.955 * pow(1.0 - max(dot(n, v), 0.0), 5.0); vec3 lit = shone(r, uDay, uDayWay) * 0.75 + shone(r, uGlow, uGlowWay) * 0.6;
    for (int i = 0; i < 2; i++) { vec3 l = uFlames[i] - vPos; float far = dot(l, l); l *= inversesqrt(far); float s = max(dot(r, l), 0.0); lit += uFlame * (pow(s, 900.0) * 90.0 + pow(s, 60.0) * 2.2) * min(1.0, 0.5 / far); }
    float up = max(dot(r, normalize(uDayWay + vec3(0.0, 0.001, 0.0))), 0.0); lit += uDay * pow(up, 120.0) * 5.0;
    c += glass * f * lit;
  }
  o = vec4(c, 1.0);
}`;

/** On its pillar it leans on a small block of wood, turned to whoever comes. */
export function layTile(m: Matrix4): Matrix4 { const a = 0.36, s = Math.sin(a), c = Math.cos(a), h = TILE.side / 2; return m.set(-1, 0, 0, HIDDEN.x, 0, s, c, HIDDEN.high + 0.006 + s * h + TILE.thick * c, 0, c, -s, HIDDEN.z + HIDDEN.pillar - 0.01, 0, 0, 0, 1); }

export interface TileShown { /** Where it is (in the room's space), or null: nowhere. `lifted`: how far off its pillar, 0 to 1. */ show(m: Matrix4 | null, lifted: number): void; dispose(): void }
export async function showTile(part: Shown, piece: number): Promise<TileShown> {
  const image = await picture("tile-" + piece + ".webp"), w = image.width, bytes = numbersOf(image), map = new DataTexture(new Uint8Array(bytes.buffer), w, w); map.colorSpace = SRGBColorSpace; map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  // The front with a rounded rim, the four narrow sides, the back.
  const h = TILE.side / 2, k = 0.006, at: number[] = [], normal: number[] = [], lay: number[] = [], index: number[] = [], N = 1.0 / (2 * h);
  const quad = (p: number[][], n: number[][], glass: number): void => { const a = at.length / 3; p.forEach((q, i) => { at.push(...q); normal.push(...n[i]); lay.push(q[0] * N + 0.5 + (glass ? 0 : q[2] * 9), q[1] * N + 0.5, glass); }); index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); };
  const Z = [0, 0, 1], i = h - k; quad([[-i, -i, 0], [i, -i, 0], [-i, i, 0], [i, i, 0]], [Z, Z, Z, Z], 1);
  for (const [cx, cy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const tx = -cy, ty = cx, S = [cx, cy, 0], P = (t: number, out: number, z: number): number[] => [cx * out + tx * t, cy * out + ty * t, z]; quad([P(-h, h, -k), P(h, h, -k), P(-i, i, 0), P(i, i, 0)], [S, S, Z, Z], 1); quad([P(-h, h, -TILE.thick), P(h, h, -TILE.thick), P(-h, h, -k), P(h, h, -k)], [S, S, S, S], 0); }
  quad([[h, -h, -TILE.thick], [-h, -h, -TILE.thick], [h, h, -TILE.thick], [-h, h, -TILE.thick]], [[0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]], 0);
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3)); g.setAttribute("aLay", new BufferAttribute(new Float32Array(lay), 3)); g.setIndex(index);
  const day = new Color(), glow = new Color(), dayWay = new Vector3(), glowWay = new Vector3(), probe = new Float32Array(12), px = HIDDEN.x, pz = HIDDEN.z + HIDDEN.pillar;
  const mesh = new Mesh(g, new RawShaderMaterial({ name: "tile", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uTile: { value: map }, uPose: { value: new Matrix4() }, uEyeAt: part.uniforms.uEyeAt, uFlame: part.uniforms.uLampTint, uDay: { value: day }, uDayWay: { value: dayWay }, uGlow: { value: glow }, uGlowWay: { value: glowWay }, uFlames: { value: [new Vector3(px + 0.44, 0.24, pz - 0.10), new Vector3(px - 0.46, 0.24, pz - 0.04)] } } }));
  mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.visible = false; part.hang(mesh, 1);
  // Its shade on the pillar.
  const under = new Mesh(new PlaneGeometry(0.42, 0.42), new RawShaderMaterial({ name: "tile shade", glslVersion: GLSL3, transparent: true, depthWrite: false, uniforms: { uMuch: { value: 1 } }, vertexShader: "precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; in vec3 position; in vec2 uv; out vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "precision highp float; uniform float uMuch; in vec2 vAt; out vec4 o; void main() { vec2 d = abs(vAt) - vec2(0.52); float far = length(max(d, 0.0)); o = vec4(0.0, 0.0, 0.0, uMuch * 0.62 * smoothstep(0.40, 0.0, far)); }" }));
  under.rotation.x = -Math.PI / 2; under.position.set(px, HIDDEN.high + 0.0075, pz + 0.01); under.updateMatrix(); under.matrixAutoUpdate = false; under.visible = false; part.hang(under, 2);
  const e = new Vector3();
  return {
    show(m, lifted) {
      mesh.visible = !!m; under.visible = !!m && lifted < 0.5; if (!m) return; mesh.matrix.copy(m); mesh.matrixWorldNeedsUpdate = true; (mesh.material.uniforms.uPose.value as Matrix4).copy(m); under.material.uniforms.uMuch.value = Math.max(0, 1 - lifted * 4); e.setFromMatrixPosition(m);
      part.probe(e.x, e.y + 0.1, e.z, probe, true); /* (Whoever holds something up to look at it turns it to the light.) */ for (const k of [0, 1, 2, 6, 7, 8]) probe[k] *= 1 + 1.1 * lifted; day.setRGB(probe[0], probe[1], probe[2]); dayWay.set(probe[3], probe[4], probe[5]); glow.setRGB(probe[6], probe[7], probe[8]); glowWay.set(probe[9], probe[10], probe[11]);
    },
    dispose() { map.dispose(); g.dispose(); mesh.material.dispose(); under.geometry.dispose(); under.material.dispose(); },
  };
}
