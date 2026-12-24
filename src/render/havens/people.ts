// The people of a haven: small robed figures who stand about, walk a few steps, look up at whoever
// comes flying, and wave. One form for all, moved by the graphics card.
import { TURN_GLSL } from "../sure.glsl";
import { AddEquation, BufferGeometry, CustomBlending, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, MaxEquation, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { TIMBER } from "../rocks/skins";
import { clamp, STARES, SITS, TAU, WALKS, type Kit } from "./kit";
import { CAST_GLSL, PLACE_GLSL } from "./solid";

/** Most people in one haven. */
export const CROWD = 20;
const ROBE = 0, HEAD = 1, LEFT = 2, RIGHT = 3, TAIL = 4, SHADE = 5;

function figure(): BufferGeometry {
  const at: number[] = [], normal: number[] = [], part: number[] = [], index: number[] = [];
  const net = (nu: number, nv: number, what: number, f: (u: number, v: number) => number[], closed = true): void => {
    const first = at.length / 3, P = (i: number, j: number): number[] => f(closed ? ((i % nu) + nu) % nu / nu : clamp(i / nu, 0, 1), clamp(j / nv, 0, 1));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = f(closed && i === nu ? 0 : i / nu, j / nv), a = P(i - 1, j), b = P(i + 1, j), c = P(i, j - 1), d = P(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      at.push(p[0], p[1], p[2]); normal.push(nx, ny, nz); part.push(what, j / nv);
      if (i < nu && j < nv) { const o = first + j * (nu + 1) + i; index.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
    }
  };
  /** A body of rings: height, half its width, half its depth, how far forward. */
  const rings = (what: number, sides: number, list: number[][]): void => net(sides, list.length - 1, what, (u, v) => { const [y, w, d, z] = list[Math.round(v * (list.length - 1))], a = -u * TAU, s = Math.sin(a), c = Math.cos(a); return [c * w, y, s * d + z]; });
  // Everybody looks along +z. A long robe that falls in folds, a belt, a cloth wound round head and shoulders.
  net(10, 7, ROBE, (u, v) => {
    const [y, w, d, z] = [[0.02, 0.235, 0.235, 0], [0.10, 0.25, 0.24, 0], [0.50, 0.205, 0.19, 0.01], [0.94, 0.165, 0.135, 0.01], [1.06, 0.175, 0.145, 0.01], [1.30, 0.205, 0.145, 0], [1.41, 0.185, 0.125, -0.01], [1.50, 0.075, 0.075, 0]][Math.round(v * 7)], a = -u * TAU, fold = 1 + 0.10 * Math.cos(a * 5 + 1) * Math.max(0, 1 - y / 0.95);
    return [Math.cos(a) * w * fold, y, Math.sin(a) * d * fold + z];
  });
  rings(HEAD, 8, [[1.33, 0.235, 0.18, -0.01], [1.43, 0.175, 0.15, -0.015], [1.50, 0.108, 0.112, -0.005], [1.58, 0.110, 0.125, 0.0], [1.67, 0.112, 0.130, -0.005], [1.75, 0.088, 0.108, -0.02], [1.80, 0.0, 0.0, -0.03]]);
  for (const [what, e] of [[LEFT, 1], [RIGHT, -1]]) net(5, 4, what, (u, v) => { const a = -u * TAU, i = Math.round(v * 4), r = [0.075, 0.068, 0.072, 0.092, 0.028][i], y = 1.375 - [0, 0.24, 0.46, 0.60, 0.70][i]; return [e * (0.185 + [0, 0.035, 0.045, 0.045, 0.045][i]) + Math.cos(a) * r, y, Math.sin(a) * r + [0, -0.01, 0.03, 0.06, 0.075][i]]; });
  // A cloak over the back, open in front, longer on one side.
  net(6, 4, TAIL, (u, v) => { const a = Math.PI * (1.0 + 0.10 + u * 0.80) + 0.0, y = 1.40 - v * (0.72 + 0.26 * u), w = 0.205 + 0.055 * v + 0.02 * Math.cos(u * 19) * v; return [-Math.cos(a) * w * 1.08, y, Math.sin(a) * w * 0.92 - 0.01]; }, false);
  const o = at.length / 3; for (const [x, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { at.push(x, 0, z); normal.push(0, 1, 0); part.push(SHADE, 0); } index.push(o, o + 2, o + 1, o, o + 3, o + 2);
  const g = new BufferGeometry();
  g.setAttribute("aAt", new Float32BufferAttribute(at, 3)); g.setAttribute("aNormal", new Float32BufferAttribute(normal, 3)); g.setAttribute("aPart", new Float32BufferAttribute(part, 2)); g.setIndex(index);
  return g;
}

const MOVE = PLACE_GLSL + /* glsl */`${TURN_GLSL}
uniform vec4 uGuest;  // where the aircraft is, in the haven's own space, and how much it is noticed
uniform vec2 uGreet;  // seconds since it came close, and since it landed (less than 0: it has not)
in vec3 aAt, aNormal; in vec2 aPart;
in vec4 aWho, aHow, aWay; // place and turn; size, dice, dye, what they do; where they walk to, lamplight
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
void figure(out vec3 p, out vec3 n, out vec3 at, float still) {
  float dice = aHow.y, does = aHow.w, t = uTime + dice * 50.0, turn = aWho.w, walk = 0.0;
  p = aAt; n = aNormal;
  at = aWho.xyz;
  if (does == ${WALKS}.0 && still < 0.5) {
    // To and fro, with a rest at both ends.
    vec2 way = aWay.xy - at.xz; float far = length(way), go = far / 0.95, rest = 3.0 + 5.0 * dice, all = 2.0 * (go + rest), c = mod(t, all);
    float k = c < go ? c / go : c < go + rest ? 1.0 : c < 2.0 * go + rest ? 1.0 - (c - go - rest) / go : 0.0, back_ = step(go + rest, c);
    walk = step(0.001, k) * step(k, 0.999) ;
    at.xz += way * k; float ahead = turnOf(way.yx);
    // They turn round while they rest.
    turn = ahead + 3.14159 * (c < go + rest ? smoothstep(go + rest - 1.2, go + rest, c) : 1.0 + smoothstep(all - 1.2, all, c));
  }
  vec3 to = uGuest.xyz - at; float side = turnOf(to.zx) - turn; side -= 6.28318 * floor(side / 6.28318 + 0.5);
  float notice = uGuest.w * (does == ${STARES}.0 ? smoothstep(1.0 + dice * 2.0, 6.0 + dice * 3.0, uGreet.y) : smoothstep(dice * 1.5, dice * 1.5 + 1.0, uGreet.x)) * (1.0 - walk);
  float up = turnOf(vec2(length(to.xz), to.y));
  // Breathing, a shift of weight from one foot to the other.
  float idle = does == ${STARES}.0 ? 0.0 : sin(t * 0.7) * 0.5 + 0.5 * sin(t * 0.31 + 2.0);
  float body = side * notice * (does == ${SITS}.0 ? 0.25 : 0.72), sit = does == ${SITS}.0 ? 1.0 : 0.0;
  if (aPart.x < ${ROBE}.5 && sit > 0.5) { p.y *= p.y < 1.0 ? 0.52 : 1.0; if (aAt.y >= 1.0) p.y -= 0.48; p.xz *= 1.0 + 0.45 * (1.0 - smoothstep(0.2, 1.0, aAt.y)); p.z += 0.12 * (1.0 - smoothstep(0.1, 0.9, aAt.y)); }
  else p.y -= sit * 0.48;
  if (sit > 0.5 && aPart.x > ${TAIL - 0.5} && aPart.x < ${TAIL}.5) { p.y = max(p.y, 0.03); p.xz *= 1.0 + 0.3 * aPart.y; }
  if (aPart.x > ${LEFT - 0.5} && aPart.x < ${RIGHT}.5) {
    float e = aPart.x < ${LEFT}.5 ? 1.0 : -1.0, lift = 0.10 + 0.05 * idle, swing = walk * 0.45 * sin(t * 5.6) * e;
    // Some wave with one arm, a few with both; when somebody has just landed all of them do.
    float eager = smoothstep(0.25, 0.9, sin(t * 0.33 + dice * 30.0) + 1.4 * (1.0 - smoothstep(3.0, 14.0, uGreet.y < 0.0 ? 9.0 : uGreet.y)) * step(0.0, uGreet.y) + 0.35);
    float wave = does == ${STARES}.0 ? 0.0 : notice * eager * (e < 0.0 ? max(step(0.35, dice), step(1.5, does) * step(does, 2.5)) : step(0.84, dice));
    vec3 joint = vec3(e * 0.215, 1.38 - sit * 0.48, 0.0), q = p - joint;
    float a = mix(lift, 2.55 + 0.42 * sin(t * 7.5 + dice * 9.0), wave);
    q.xy = e > 0.0 ? spin(q.xy, -a) : spin(q.xy, a); n.xy = e > 0.0 ? spin(n.xy, -a) : spin(n.xy, a);
    q.yz = spin(q.yz, swing + 0.12); n.yz = spin(n.yz, swing + 0.12);
    p = q + joint;
  }
  if (aPart.x > ${HEAD - 0.5} && aPart.x < ${HEAD}.5) {
    vec3 joint = vec3(0.0, 1.50 - sit * 0.48, 0.0), q = p - joint; float nod = -clamp(up, -0.3, 0.7) * notice + 0.10 * idle * (1.0 - notice), yaw = (side - body) * notice + 0.35 * sin(t * 0.23) * (1.0 - notice) * (does == ${STARES}.0 ? 0.0 : 1.0);
    q.yz = spin(q.yz, nod); n.yz = spin(n.yz, nod); q.xz = spin(q.xz, -yaw); n.xz = spin(n.xz, -yaw);
    p = q + joint;
  }
  // The wind in robe and cape; the hem swings with every step.
  vec2 wind = spin(uTurn.zw, turn + body);
  float loose = aPart.x < ${ROBE}.5 ? 0.05 * (1.0 - smoothstep(0.0, 0.9, aAt.y)) : aPart.x > ${TAIL - 0.5} && aPart.x < ${TAIL}.5 ? 0.13 * aPart.y * aPart.y : 0.0;
  p.xz += wind * loose * (1.0 + 0.8 * sin(t * 3.1 + aAt.y * 5.0 + aAt.x * 3.0));
  if (aPart.x < ${ROBE}.5) { p.z += walk * 0.10 * sin(t * 5.6 + (aAt.x > 0.0 ? 3.14 : 0.0)) * (1.0 - smoothstep(0.1, 0.7, aAt.y)); n.xz += 0.35 * vec2(cos(turnOf(aAt.xz) * 5.0 + dice * 9.0)) * (1.0 - smoothstep(0.5, 1.2, aAt.y)) * vec2(-aNormal.z, aNormal.x); }
  p.x += 0.03 * idle * smoothstep(0.3, 1.4, aAt.y); p.y += walk * 0.025 * abs(sin(t * 5.6));
  p *= aHow.x;
  p.xz = spin(p.xz, turn + body); n.xz = spin(n.xz, turn + body);
  p += at;
}
`;
const VERTEX = MOVE + /* glsl */`
uniform vec3 uEye, uLamp;
out vec3 vPos, vNormal, vOwn; flat out vec4 vWho; out vec2 vPart;
void main() {
  vec3 p, n, at;
  if (aPart.x > ${SHADE - 0.5}) {
    // The shadow of those who walk: a soft streak away from the light. The others are in the great shadow.
    vec3 lamp = back(uLamp); vec2 way = -normalize(lamp.xz + 1e-5); float far = aHow.w == ${WALKS}.0 ? min(1.7 * length(lamp.xz) / max(lamp.y, 0.05), 5.0) : 0.0;
    figure(p, n, at, 0.0);
    p = at + vec3(0.0, 0.05, 0.0); p.xz += (way * aAt.z * far + vec2(-way.y, way.x) * aAt.x * 0.26) * step(0.01, far); n = vec3(0.0, 1.0, 0.0);
    if (far <= 0.0) p = vec3(0.0, -1e4, 0.0);
  } else figure(p, n, at, 0.0);
  vOwn = aAt; vPart = vec2(aPart.x, aAt.z); vWho = vec4(aHow.yz, aWay.z, aAt.x);
  vNormal = turned(n); vPos = uAt.xyz + turned(p);
  gl_Position = projectionMatrix * viewMatrix * vec4(nearer(vPos, uEye, 0.02), 1.0);
}
`;
const FRAGMENT = LIT_GLSL + PLACE_GLSL + CAST_GLSL + /* glsl */`${TURN_GLSL}
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform vec4 uLit; uniform float uCold;
in vec3 vPos, vNormal, vOwn; flat in vec4 vWho; in vec2 vPart;
out vec4 oColour;
const vec3 ROBES[8] = vec3[8](vec3(0.40, 0.335, 0.255), vec3(0.085, 0.105, 0.155), vec3(0.34, 0.22, 0.10), vec3(0.23, 0.085, 0.06), vec3(0.055, 0.055, 0.065), vec3(0.38, 0.24, 0.185), vec3(0.24, 0.245, 0.19), vec3(0.16, 0.11, 0.08));
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, N = normalize(vNormal);
  float sunny = reaches(vPos); vec2 c = vec2(1.0);
  if (sunny > 0.0) { c = sunPast(vPos + uLamp * 0.35, N * 0.0, 0.0); sunny *= c.x * c.y * smoothstep(-9.0, 9.0, vPos.y - uDune); }
  if (vPart.x > ${SHADE - 0.5}) {
    vec3 sun = uSunLight * uLamp.y * sunny, sky = around(vec3(0.0, 1.0, 0.0), 0.7); float share = dot(sun, vec3(1.0)) / max(dot(sun + sky, vec3(1.0)), 1e-6);
    float a = share * (1.0 - smoothstep(0.5, 1.0, vPart.y)) * 0.85; if (a < 0.02) discard;
    oColour = vec4(0.0, 0.0, 0.0, a); return;
  }
  if (!gl_FrontFacing) N = -N;
  int dye = int(vWho.y + 0.5); vec3 colour = ROBES[dye];
  vec4 g = texture(uSkins, vec3(vOwn.xy * vec2(1.3, 0.4) + vWho.x, ${TIMBER}.0));
  bool head = vPart.x > ${HEAD - 0.5} && vPart.x < ${HEAD}.5;
  if (head) colour = ROBES[int(vWho.x * 7.99)]; else if (vPart.x > ${TAIL - 0.5}) colour = mix(ROBES[int(fract(vWho.x * 5.3) * 7.99)], colour, 0.35);
  // A face in the shadow of its cloth, hands, a belt, a hem that has seen much sand.
  if (head && vOwn.z > 0.075 && abs(vOwn.x) < 0.062 && vOwn.y > 1.565 && vOwn.y < 1.675) colour = vec3(0.10, 0.062, 0.043);
  if (vPart.x > ${LEFT - 0.5} && vPart.x < ${RIGHT}.5 && vOwn.y < 0.74) colour = vec3(0.17, 0.105, 0.07);
  if (vPart.x < ${ROBE}.5) { colour = mix(colour, ROBES[(dye + 4) % 8], step(abs(vOwn.y - 1.03), 0.035)); colour = mix(colour, SAND * 0.8, 0.45 * (1.0 - smoothstep(0.05, 0.6, vOwn.y))); }
  colour *= 0.65 + 0.7 * g.a;
  float open = (0.40 + 0.60 * smoothstep(0.0, 1.5, vOwn.y)) * 0.85;
  // Folds, and shade where the cloak hangs over the robe.
  N = normalize(N + vec3(N.z, 0.0, -N.x) * 0.45 * sin(turnOf(vOwn.xz) * 9.0 + vOwn.y * 2.0 + vWho.x * 30.0) * (head ? 0.4 : 1.0));
  if (vPart.x > ${TAIL - 0.5} && !gl_FrontFacing) open *= 0.4;
  colour *= uSunLight * sunny * (rough(N, V) + 0.10) + around(N, open) + uLit.rgb * uLit.w * vWho.z * 1.6;
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

export interface People {
  mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** The same people for the light. */
  caster: ShaderMaterial;
  /** Takes up the people of a haven. */
  invite(k: Kit): void;
  triangles: number;
  dispose(): void;
}

export function createPeople(shared: Record<string, IUniform>, own: Record<string, IUniform>): People {
  const base = figure(), geometry = new InstancedBufferGeometry(), who = new InstancedBufferAttribute(new Float32Array(CROWD * 4), 4), how = new InstancedBufferAttribute(new Float32Array(CROWD * 4), 4), way = new InstancedBufferAttribute(new Float32Array(CROWD * 4), 4);
  for (const a of [who, how, way]) a.setUsage(DynamicDrawUsage);
  geometry.index = base.index; for (const n of ["aAt", "aNormal", "aPart"]) geometry.setAttribute(n, base.getAttribute(n));
  geometry.setAttribute("aWho", who); geometry.setAttribute("aHow", how); geometry.setAttribute("aWay", way); geometry.instanceCount = 0;
  // (Not in the list of see-through things: they have to be there before the lids over the caves.)
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, ...own }, side: 2, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const caster = new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...shared, ...own }, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: MOVE + /* glsl */`
uniform vec4 uCastX, uCastY, uCastZ; out float vNear;
void main() { vec3 p, n, at; figure(p, n, at, 1.0); if (aPart.x > ${SHADE - 0.5} || aHow.w == ${WALKS}.0) p = vec3(0.0, -1e4, 0.0); vec4 q = vec4(uAt.xyz + turned(p), 1.0); vNear = dot(q, uCastZ) - 0.12; gl_Position = vec4(dot(q, uCastX), dot(q, uCastY), 0.0, 1.0); }
`,
    fragmentShader: "in float vNear; out vec4 oOut; void main() { oOut = vec4(vNear, -1e4, 0.0, 1.0); }",
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false;
  const self: People = {
    mesh, caster, triangles: 0,
    invite(k) {
      const n = Math.min(CROWD, k.people.length);
      for (let i = 0; i < n; i++) {
        const p = k.people[i];
        // The lamps near by shine on them.
        let lit = 0; for (const l of k.lamps) { const d2 = (l.x - p.x) ** 2 + (l.y - p.y - 1) ** 2 + (l.z - p.z) ** 2; if (d2 < l.reach * l.reach * 4) lit += l.power * (1 - Math.sqrt(d2) / (l.reach * 2)) ** 2 / (0.6 + d2 / (l.reach * l.reach) * 9); }
        who.setXYZW(i, p.x, p.y, p.z, p.turn); how.setXYZW(i, p.size, p.dice, p.dye, p.does); way.setXYZW(i, p.toX, p.toZ, Math.min(1.6, lit * 0.6), 0);
      }
      for (const a of [who, how, way]) a.needsUpdate = true;
      geometry.instanceCount = n; self.triangles = n * base.index!.count / 3;
    },
    dispose() { base.dispose(); geometry.dispose(); material.dispose(); caster.dispose(); },
  };
  return self;
}
