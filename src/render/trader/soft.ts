// What of the trader's ship has no body: the stars of its lamps, seen from kilometres away at night, the smoke of its kitchen, which it trails behind it, and steam. Drawn over the finished picture, or the storm behind it would swallow it (over.ts).
import { BufferGeometry, CustomBlending, Float32BufferAttribute, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import type { Kit } from "../havens/kit";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "../over";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { STONE } from "../rocks/skins";
import { SHIP_GLSL } from "./look.glsl";

const STAR = 0, SMOKE = 1, STEPS = 16;
export function soft(lamps: Kit["lamps"], smokes: Kit["smokes"], shared: Record<string, IUniform>): Mesh {
  const at: number[] = [], more: number[] = [], index: number[] = [], point = (x: number, y: number, z: number, a: number, b: number, c: number, d: number): number => { at.push(x, y, z); more.push(a, b, c, d); return at.length / 3 - 1; };
  for (const l of lamps) if (l.star > 0) { const o = at.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) point(l.x, l.y, l.z, x, y, l.star, STAR + l.dice * 0.99); index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  for (const q of smokes) { const o = at.length / 3; for (let i = 0; i <= STEPS; i++) for (const e of [-1, 1]) { point(q.x, q.y, q.z, e, i / STEPS, q.steam ? -q.strong : q.strong, SMOKE + 0.3); if (i < STEPS && e < 0) { const p = o + i * 2; index.push(p, p + 1, p + 3, p, p + 3, p + 2); } } }
  const g = new BufferGeometry(); g.setAttribute("aAt", new Float32BufferAttribute(at, 3)); g.setAttribute("aMore", new Float32BufferAttribute(more, 4)); g.setIndex(index);
  const material = new ShaderMaterial({
    name: "trader soft", glslVersion: GLSL3, side: 2, transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...shared, ...overUniforms },
    vertexShader: STORMLESS + SHIP_GLSL + /* glsl */`
uniform vec4 uWind; uniform float uTime; in vec3 aAt; in vec4 aMore; out vec4 vOn; out vec3 vPos; out vec2 vSeen; flat out float vKind;
${BEFORE_GLSL}
void main() {
  vec3 p = (uShip * vec4(aAt, 1.0)).xyz, eye = cameraPosition; float d = distance(p, eye); vKind = aMore.w; vOn = aMore;
  if (vKind < 1.0) {
    // A star is never smaller than a point one can see.
    float size = max(0.80 * sqrt(aMore.z), d * 0.0030 * min(1.0, 0.55 + 0.45 * aMore.z)); vec3 z = (eye - p) / d, x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x); p += z * min(0.6, d * 0.02) + (x * aMore.x + y * aMore.y) * size; vOn.w = d;
  } else {
    // Up a little, and then away with the air that the ship meets: a long low veil behind it.
    bool steam = aMore.z < 0.0; float a = aMore.y, h = steam ? 1.6 * a : 10.0 * pow(a, 0.6), go = (steam ? 1.5 * a * a : 46.0 * a * a) * (0.35 + uWind.z); vec3 wind = turned(vec3(uWind.x, 0.0, uWind.y)), off = cross(wind, vec3(0.0, 1.0, 0.0));
    // (From far off it is what one sees first: a long dark line in the haze, as of a steamer.)
    float far = steam ? 0.0 : smoothstep(500.0, 2600.0, d); go *= 1.0 + 6.5 * far; h *= 1.0 + 2.2 * far;
    p += wind * go + vec3(0.0, h, 0.0) + (off * sin(go * 0.16 - uTime * 0.9) + vec3(0.0, 0.6 * sin(go * 0.11 - uTime * 0.7 + 1.0), 0.0)) * (steam ? 0.10 : 0.9) * a; vec3 along = normalize(wind * go * 2.0 + vec3(0.0, h * 0.6 + 0.01, 0.0)), side = normalize(cross(along, eye - p) + 1e-5); p += side * aMore.x * max(steam ? 0.12 + 0.4 * a : 0.22 + (2.6 + 15.0 * far) * a, d * 0.0012); vOn.w = go;
  }
  vPos = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); vSeen = vec2(gl_Position.w, unveiled(p));
}
`,
    fragmentShader: LIT_GLSL + /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uSkins; uniform vec4 uLit; uniform float uTime, uNight, uThere; in vec4 vOn; in vec3 vPos; in vec2 vSeen; flat in float vKind; out vec4 oColour;
#define texture2D texture
${OVER_GLSL}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, t = left(vPos, dist); float seen = vSeen.y * uThere * free(vSeen.x, vKind < 1.0 ? 0.4 : 1.2); if (seen < 0.004) discard; vec4 c;
  if (vKind < 1.0) {
    float r = length(vOn.xy), slow = 0.9 + 0.1 * sin(uTime * 5.0 + vKind * 40.0) * sin(uTime * 2.3 + vKind * 17.0), q = pow(max(0.0, 1.0 - r), 3.0) * 0.20 + smoothstep(0.32, 0.0, r) * mix(0.06, 1.2, smoothstep(150.0, 900.0, vOn.w));
    c = vec4(film(uLit.rgb * q * vOn.z * slow * mix(0.04, 1.15, uNight) * mix(t, vec3(1.0), 0.3)), 0.0);
  } else {
    bool steam = vOn.z < 0.0; float y = vOn.y, n = texture(uSkins, vec3(vOn.x * 0.05 + 0.3, vOn.w * 0.018 - uTime * (steam ? 0.11 : 0.07) + y * 0.2, ${STONE}.0)).a, body = max(1.0 - vOn.x * vOn.x, 0.0);
    float a = body * body * smoothstep(0.22, 0.80, n + body * 0.35) * smoothstep(0.0, 0.03, y) * pow(1.0 - y, 1.2) * (steam ? 0.40 : 0.50) * abs(vOn.z); vec3 light = (steam ? vec3(0.55, 0.53, 0.50) : vec3(0.36, 0.345, 0.33)) * (uSunLight * reaches(vPos) * 0.32 + around(vec3(0.0, 0.3, 0.0), 0.85)) + uLit.rgb * uLit.w * 0.10 * exp(-y * 9.0);
    if (!steam) { float far = smoothstep(500.0, 2600.0, dist); a = min(0.92, a * (1.0 + 1.6 * far)); light *= 1.0 - 0.55 * far; }
    c = vec4(film(light * t + airLight(-V) * (1.0 - t)) * a, a);
  }
  oColour = c * seen;
}
`,
  });
  const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.renderOrder = -4; return mesh;
}
const STORMLESS = "";
