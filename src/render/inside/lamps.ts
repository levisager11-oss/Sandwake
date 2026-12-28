// The lamps that friends carry through an abandoned haven, as one sees them: a small brass one with a flame behind glass, hanging from a hand (one's own, before one's eyes, is in lantern.ts). Their light on walls and floor is worked out by the shaders of the rooms (left.glsl.ts).
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, RawShaderMaterial, type IUniform } from "three";
import { BRIGHT } from "./lantern";
import { lanternUniforms } from "./lantern.glsl";

/** Its outline, from its foot up to its ring: how far out, how high over the flame (m); between the tank and the cap there is only glass. */
const FOOT = [[0.001, -0.150], [0.050, -0.147], [0.056, -0.132], [0.050, -0.122], [0.066, -0.098], [0.068, -0.072], [0.052, -0.040], [0.054, -0.030], [0.001, -0.028]] as const, CAP = [[0.050, 0.074], [0.057, 0.079], [0.046, 0.092], [0.034, 0.112], [0.016, 0.121], [0.022, 0.134], [0.010, 0.147], [0.001, 0.149]] as const, ROUND = 12;
/** So far below the hand its flame hangs (m). */
export const HANGS = 0.215;
const VERTEX = /* glsl */`precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, normal; in vec4 aLamp; out vec3 vP, vN, vW; flat out float vB;
void main() { vP = position; vN = normal; vW = aLamp.xyz + position; vB = aLamp.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
/** Brass, lit from within by its own flame; outside only its edges catch something. */
const FRAGMENT = /* glsl */`precision highp float; uniform vec3 uEyeAt; in vec3 vP, vN, vW; flat in float vB; out vec4 o;
void main() { vec3 n = normalize(vN), v = normalize(uEyeAt - vW), to = vec3(0.0, 0.01, 0.0) - vP; float q = dot(to, to), in_ = max(dot(n, to * inversesqrt(q)), 0.0), edge = pow(1.0 - max(dot(n, v), 0.0), 3.0), worn = 0.88 + 0.12 * sin(vP.y * 190.0) * sin(vP.x * 130.0 + vP.z * 90.0);
  vec3 brass = vec3(0.50, 0.350, 0.165) * worn; o = vec4(brass * vec3(1.0, 0.72, 0.42) * vB * (in_ * min(0.0012 / q, 2.4) * 0.55 + 0.075 + 0.20 * edge + 0.05 * max(-n.y, 0.0)), 1.0); }`;
const FLAME_VERTEX = /* glsl */`precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec2 aCorner; in vec4 aLamp; out vec2 vC; flat out float vB, vK;
void main() { vec4 c = viewMatrix * vec4(aLamp.xyz, 1.0); c.xy += aCorner * 0.62; c.z += 0.05; vC = aCorner * 0.62; vB = aLamp.w; vK = float(gl_InstanceID) * 0.37; gl_Position = projectionMatrix * c; }`;
/** The flame: a drop of light, blue at its foot; round it a soft glow in the dusty air, and thin bright lines where the glass is. */
const FLAME_FRAGMENT = /* glsl */`precision highp float; uniform float uSeconds; in vec2 vC; flat in float vB, vK; out vec4 o;
void main() { float t = uSeconds + vK * 9.0; vec2 q = vC - vec2(0.004 * sin(t * 5.1) * sin(t * 2.3), -0.014); float high = 0.056 * (1.0 + 0.06 * sin(t * 11.3) * sin(t * 6.7)), y = q.y / high, w = 0.0100 * sqrt(max(y + 0.12, 0.0)) * max(1.0 - y, 0.0) * 2.1, in_ = smoothstep(1.0, 0.5, abs(q.x) / max(w, 1e-4)) * step(-0.12, y) * step(y, 1.0), r = length(vC - vec2(0.0, 0.012)), glass = smoothstep(-0.036, -0.026, vC.y) * smoothstep(0.076, 0.066, vC.y);
  vec3 c = mix(vec3(1.0, 0.46, 0.12), vec3(1.0, 0.83, 0.50), in_) * in_ * 1.25 + vec3(1.0, 0.56, 0.22) * (0.20 * exp(-r * 40.0) + 0.030 * exp(-r * 11.0)) * smoothstep(0.62, 0.30, r) + vec3(1.0, 0.70, 0.40) * glass * 0.05 * exp(-pow((abs(vC.x) - 0.0425) / 0.0022, 2.0)); o = vec4(c * vB, 0.0); }`;

export interface Lamps {
  readonly group: Group;
  /** Once a picture, everybody at the place of their seat; null: nobody, or not to be seen. `hand`: where the hand is that carries it; `down`: where it stands on the floor while both hands are needed. */
  show(all: readonly (Carried | null)[], dt: number, t: number): void;
  /** What all of them give to a place, on top of what is there already (the numbers of a probe). */
  shine(x: number, y: number, z: number, out: Float32Array): void;
  dispose(): void;
}
export interface Carried { hand: { x: number; y: number; z: number }; /** Null: it is in the hand. */ down: { x: number; y: number; z: number } | null; /** In which room, and where that lies; how bright lamps are for eyes in it. */ room: number; at: { x: number; y: number; z: number }; lit: number }
/** So high over the floor the flame of one is that stands there (m); so much of a second it takes from the hand to there. */
const STANDS = 0.150, GOES = 0.5;
/** It burns a little lower than one's own, for it is one more. */
const MILD = 0.62;
/** `uniforms`: uEyeAt and uSeconds of the room. */
export function createLamps(uniforms: Record<string, IUniform>, eye: { x: number; y: number; z: number }, most = 4): Lamps {
  const group = new Group(), at: number[] = [], normal: number[] = [], index: number[] = [];
  for (const line of [FOOT, CAP]) { const o = at.length / 3; line.forEach(([r, h], j) => { const [r0, h0] = line[Math.max(0, j - 1)], [r1, h1] = line[Math.min(line.length - 1, j + 1)], l = Math.hypot(r1 - r0, h1 - h0) || 1; for (let i = 0; i <= ROUND; i++) { const a = i / ROUND * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), nr = (h1 - h0) / l, ny = -(r1 - r0) / l; at.push(s * r, h, c * r); normal.push(s * nr, ny, c * nr); if (i < ROUND && j < line.length - 1) { const k = o + j * (ROUND + 1) + i; index.push(k, k + 1, k + ROUND + 2, k, k + ROUND + 2, k + ROUND + 1); } } }); }
  // (Four posts from the one to the other, and a bow over it all that the hand holds.)
  const rod = (a: readonly number[], b: readonly number[], r: number): void => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), x = Math.abs(d[1]) > 0.8 * l ? [1, 0, 0] : [0, 1, 0], u = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]], q = Math.hypot(...u), v = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l], o = at.length / 3; for (const p of [a, b]) for (let i = 0; i < 4; i++) { const w = i / 4 * Math.PI * 2, c = Math.cos(w) / q, s = Math.sin(w) / q, n = [0, 1, 2].map((k) => u[k] * c + v[k] * s); at.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r); normal.push(...n); } for (let i = 0; i < 4; i++) { const k = o + i, m = o + (i + 1) % 4; index.push(k, m, m + 4, k, m + 4, k + 4); } };
  for (let k = 0; k < 4; k++) { const a = 0.55 + Math.PI * k / 2, s = Math.sin(a) * 0.050, c = Math.cos(a) * 0.050; rod([s, -0.034, c], [s, 0.078, c], 0.0032); } for (let k = 0; k < 7; k++) { const p = (j: number): [number, number, number] => { const a = Math.PI * j / 7; return [Math.cos(a) * 0.056, 0.085 + Math.sin(a) * (HANGS - 0.085), 0]; }; rod(p(k), p(k + 1), 0.0030); }
  const lamps = new InstancedBufferAttribute(new Float32Array(most * 4), 4); lamps.setUsage(DynamicDrawUsage); const body = new InstancedBufferGeometry(); body.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); body.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3)); body.setAttribute("aLamp", lamps); body.setIndex(index); body.instanceCount = 0;
  const quad = new InstancedBufferGeometry(); quad.setAttribute("aCorner", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); quad.setAttribute("aLamp", lamps); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.instanceCount = 0;
  const add = (g: BufferGeometry, m: RawShaderMaterial, order: number): Mesh => { const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; group.add(mesh); return mesh; };
  const at0 = new Float32Array(most * 3), all_ = [add(body, new RawShaderMaterial({ name: "friends' lamps", glslVersion: GLSL3, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2 }), 0.5), add(quad, new RawShaderMaterial({ name: "friends' flames", glslVersion: GLSL3, uniforms, vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor }), 2)];
  const each = Array.from({ length: most }, () => ({ there: false, x: 0, y: 0, z: 0, k: 0, bright: 0 })), { uFriend, uFriendIn } = lanternUniforms; let nearest = -1, much = 0;
  return {
    group,
    show(all, dt, t) {
      let n = 0, best = -1, least = 1e9; for (let i = 0; i < most; i++) {
        const c = all[i] ?? null, e = each[i]; if (!c) { e.there = false; e.bright = 0; continue; } if (!e.there) e.k = c.down ? 1 : 0; e.there = true; e.k = Math.max(0, Math.min(1, e.k + (c.down ? dt : -dt) / GOES)); const k = e.k * e.k * (3 - 2 * e.k), d = c.down ?? c.hand, y = d.y + STANDS; if (c.down) { e.x = d.x; e.y = y; e.z = d.z; }
        // (From the hand to the floor and back again; `e` keeps the place on the floor.)
        const x = c.hand.x + (e.x - c.hand.x) * k, h = c.hand.y - HANGS + (e.y - c.hand.y + HANGS) * k, z = c.hand.z + (e.z - c.hand.z) * k, burns = 1 + 0.035 * Math.sin(t * 8.7 + i * 2) * Math.sin(t * 5.3 + i) + 0.02 * Math.sin(t * 16.1 + i * 3); e.bright = c.lit * burns; at0[i * 3] = x; at0[i * 3 + 1] = h; at0[i * 3 + 2] = z; lamps.setXYZW(n++, x, h, z, c.lit * 5 * burns);
        const far = Math.hypot(x - eye.x, h - eye.y, z - eye.z) - (i === nearest ? 1.5 : 0); if (far < least) { least = far; best = i; }
      }
      // Only the light of the nearest one falls on the walls: if that is another one now, theirs goes first.
      if (best !== nearest && (much = Math.max(0, much - dt / 0.25)) === 0) nearest = best; if (best === nearest && best >= 0) much = Math.min(1, much + dt / 0.25);
      const c = nearest < 0 ? null : all[nearest] ?? null; if (c) { uFriend.value.set(at0[nearest * 3], at0[nearest * 3 + 1], at0[nearest * 3 + 2], MILD * BRIGHT * much * each[nearest].bright / Math.max(c.lit, 1e-6)); uFriendIn.value.set(c.at.x, c.at.y, c.at.z); } else uFriend.value.w = 0;
      lamps.needsUpdate = n > 0; body.instanceCount = quad.instanceCount = n; for (const m of all_) m.visible = n > 0;
    },
    shine(x, y, z, out) {
      for (let i = 0; i < most; i++) { const e = each[i]; if (!e.there) continue; const dx = at0[i * 3] - x, dy = at0[i * 3 + 1] - y, dz = at0[i * 3 + 2] - z, q = dx * dx + dy * dy + dz * dz, l = Math.sqrt(q) || 1e-3, /* (Whoever carries it is not as bright as the wall beside it: most of them has their back to it.) */ more = e.bright * MILD * BRIGHT * 0.42 / (2.8 + q ** 0.88), k = more / (out[6] + more + 1e-9) * 0.9; if (more < 1e-6) continue; out[6] += more; out[7] += more * 0.70; out[8] += more * 0.40; out[9] += (dx / l - out[9]) * k; out[10] += (dy / l - out[10]) * k; out[11] += (dz / l - out[11]) * k; }
    },
    dispose() { uFriend.value.w = 0; for (const m of all_) { m.geometry.dispose(); (m.material as RawShaderMaterial).dispose(); } group.removeFromParent(); },
  };
}
