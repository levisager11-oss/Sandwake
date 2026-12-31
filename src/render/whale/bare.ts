// The whale as a bare shape, for the proof: one skin, bent along its spine by the graphics card. No look yet, only what it costs and whether it holds together.
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { LONG, POINTS, spineAt, type Home } from "../../world/whale-way";

const ALONG = 96, ROUND = 40;
/** Half as wide and half as high as it is at a share of its length: a blunt head, the fullest a third behind it, a long thin tail with a fluke that lies flat. */
const wide = (u: number): number => 8.6 * Math.max(0.02, Math.min(1, u / 0.09)) ** 0.5 * (u < 0.36 ? 1 : 1 - 0.9 * ((u - 0.36) / 0.58) ** 1.25 * (u < 0.94 ? 1 : 0)) * (u < 0.94 ? 1 : 0.9 + 9 * (u - 0.94));
const high = (u: number): number => 7.4 * Math.max(0.02, Math.min(1, u / 0.09)) ** 0.5 * (u < 0.36 ? 1 : Math.max(0.05, 1 - 0.95 * ((u - 0.36) / 0.6) ** 1.1));

export interface BareWhale { group: Group; /** `origin`: the middle of the scene in the world. */ frame(home: Home, t: number, origin: { x: number; z: number }): void; dispose(): void }
export function createBareWhale(): BareWhale {
  const place: number[] = [], index: number[] = [];
  for (let i = 0; i <= ALONG; i++) for (let j = 0; j < ROUND; j++) { const u = i / ALONG, a = j / ROUND * Math.PI * 2; place.push(u, Math.cos(a) * Math.max(0.05, wide(u)), Math.sin(a) * high(u)); }
  for (let i = 0; i < ALONG; i++) for (let j = 0; j < ROUND; j++) { const a = i * ROUND + j, b = i * ROUND + (j + 1) % ROUND, c = a + ROUND, d = b + ROUND; index.push(a, c, b, b, c, d); }
  const form = new BufferGeometry(); form.setAttribute("position", new Float32BufferAttribute(place, 3)); form.setAttribute("normal", new Float32BufferAttribute(place.map((v, k) => k % 3 ? v : 0), 3)); form.setIndex(index);
  const spine = Array.from({ length: POINTS }, () => new Vector3()), at = new Float64Array(POINTS * 3), skin = new MeshStandardMaterial({ color: 0x8a8178, roughness: 0.82 });
  skin.onBeforeCompile = (s) => {
    s.uniforms.uSpine = { value: spine };
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
uniform vec3 uSpine[${POINTS}];
// Where the spine is at a share of its length, and which way it goes there (a smooth line through all its points).
vec3 knot(int k) { return k < 0 ? 2.0 * uSpine[0] - uSpine[1] : k >= ${POINTS} ? 2.0 * uSpine[${POINTS - 1}] - uSpine[${POINTS - 2}] : uSpine[k]; }
void along(float u, out vec3 p, out vec3 way) { float x = u * ${(POINTS - 1).toFixed(1)}; int k = int(min(floor(x), ${(POINTS - 2).toFixed(1)})); float t = x - float(k); vec3 a = knot(k - 1), b = knot(k), c = knot(k + 1), d = knot(k + 2); p = 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t); way = normalize((c - a) + 2.0 * (2.0 * a - 5.0 * b + 4.0 * c - d) * t + 3.0 * (3.0 * b - a - 3.0 * c + d) * t * t); }`)
      .replace("#include <beginnormal_vertex>", "vec3 bone, way; along(position.x, bone, way); vec3 aside = normalize(cross(vec3(0.0, 1.0, 0.0), way)), over = cross(way, aside); vec3 objectNormal = normalize(aside * normal.y + over * normal.z);")
      .replace("#include <begin_vertex>", "vec3 transformed = bone + aside * position.y + over * position.z;");
  };
  const mesh = new Mesh(form, skin), group = new Group(); mesh.frustumCulled = false; group.add(mesh); group.visible = false;
  return {
    group,
    frame(home, t, origin) { spineAt(home, t, at); for (let k = 0; k < POINTS; k++) spine[k].set(at[k * 3] - origin.x, at[k * 3 + 1], at[k * 3 + 2] - origin.z); group.visible = true; },
    dispose() { form.dispose(); skin.dispose(); group.removeFromParent(); },
  };
}
void LONG;
