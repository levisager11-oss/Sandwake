// What works in the houses in the sea (inside/coast/lamp.ts), drawn: the lens with its brass, the wheel that turns it, the four beams of its light, she over the gate on whom one of them falls, and the last piece of light that goes on from her to a door.
// And the nets on the walls, whose cords are too fine for the mesh of a room.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, RawShaderMaterial, ShaderMaterial, Vector3, type IUniform, type Vector4 } from "three";
import { FIGURE, HALL, heightAt, LENS, LIGHTS, SEA, SECRET, shell, UPPER, upTo, WHEEL } from "../../../inside/coast/shape";
import { AWAY, doorPlace, figurehead, glassAt, lensFrame, lensWheel, moveLeaf, newClockwork, newLens, runClockwork, turnLens } from "../../../inside/coast/lamp";
import { NETS } from "../../../inside/coast/nets";
import { DIPS, OUTSIDE } from "../coast.glsl";
import type { Shown } from "../part";
import { f, ROOM_HEAD } from "../room.glsl";
import { TURN_GLSL } from "../../sure.glsl";
import type { Raises } from "../works";

const GLASS_VERTEX = /* glsl */`
uniform vec4 uLamp; out vec3 vP, vN; void main() { float c = cos(uLamp.x), s = sin(uLamp.x); mat3 M = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); vP = M * position; vN = M * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0); }`;
/** Glass that is made to throw light far: each of its eyes bends whatever goes through it towards one place in its middle, where the flame stands; so whoever is in its beam sees all of it full of light, and everybody else sees the room in it, upside down and in stripes. */
const GLASS_FRAGMENT = ROOM_HEAD + TURN_GLSL + /* glsl */`
uniform vec4 uLamp; uniform vec3 uWood; in vec3 vP, vN; out vec4 oColour;
/** What stands round the lens, as one sees it through a prism: the windows in the slope, planks and ribs between them, the dark where the ribs meet, the floor far below. */
vec3 round_(vec3 o, vec3 d) {
  float h = max(length(d.xz), 0.05), b = dot(o.xz, d.xz) / (h * h), t = -b + sqrt(max(b * b - (dot(o.xz, o.xz) - 30.0) / (h * h), 0.0)); vec3 q = o + d * t; float bay = turnOf(vec2(q.z, q.x)) / ${f(HALL.step)}, x = abs(fract(bay + 0.5) - 0.5) * 2.15;
  vec3 wood = uWood * mix(vec3(1.10, 0.90, 0.66), vec3(0.42, 0.36, 0.30), smoothstep(7.8, 9.4, q.y)) * (0.75 + 0.25 * smoothstep(0.98, 0.86, x)); if (q.y < 5.4) wood *= mix(1.0, 1.5, smoothstep(5.4, 1.0, q.y));
  float in_ = smoothstep(${f(UPPER.half + 0.05)}, ${f(UPPER.half - 0.05)}, x) * smoothstep(6.0, 6.25, q.y) * smoothstep(8.35, 8.05, q.y); return mix(wood, uSkyTint * mix(1.08, 0.80, clamp(d.y * 2.0, 0.0, 1.0)) * ${f(OUTSIDE)} + uSunTint_ * step(0.0, uSunAt.y) * 0.05 * pow(max(dot(d, uSunAt), 0.0), 30.0), in_);
}
void main() {
  vec3 n = normalize(vN), v = normalize(uEyeAt - vP), rad = normalize(vec3(vP.x, 0.0, vP.z) + vec3(1e-5, 0.0, 0.0)), side = vec3(rad.z, 0.0, -rad.x); vec3 wide = fwidth(vP); float px = length(wide), h = vP.y - ${f(LENS.y)}, R = length(vP.xz);
  float a = turnOf(vec2(vP.z, vP.x)) - uLamp.x, k = floor(a / 0.7853982 + 0.5), u = (a - k * 0.7853982) * R; bool band = abs(h) < 0.62, eye = band && mod(k, 2.0) < 0.5; if (dot(n, v) < 0.0) n = -n;
  // Rings round the eyes, else hoops one over the other.
  float rho = eye ? length(vec2(u, h)) : abs(h), pitch = eye ? 0.066 : 0.088, ring = eye ? max(rho - 0.13, 0.0) / pitch : (band ? abs(h) : (abs(h) - 0.62)) / pitch, fr = fract(ring), w = min(px / pitch, 1.0); vec2 way = eye ? vec2(u, h) / max(rho, 1e-3) : vec2(0.0, sign(h)); bool core = eye && rho < 0.13;
  float edge = core ? 1.0 : smoothstep(0.0, 0.10 + w, fr) * smoothstep(1.0, 0.90 - w, fr); edge = mix(edge, 0.74, smoothstep(0.25, 0.9, w)); vec3 up = vec3(0.0, 1.0, 0.0), out_ = side * way.x + up * way.y, off = (side * (eye ? u : 0.0) + up * h) / ${f(LENS.r)}, d = -v; float ahead = max(abs(dot(d, rad)), 0.25), bend = core ? 0.0 : (fr - 0.5) * 0.30;
  vec3 c; vec3 dg = normalize(d - off * ahead + out_ * bend); { vec3 dr = normalize(d - off * ahead * 0.90 + out_ * bend), db = normalize(d - off * ahead * 1.10 + out_ * bend); c = vec3(round_(vP, dr).r, round_(vP, dg).g, round_(vP, db).b); }
  // (On its far side the light has to go through glass and brass once more.)
  { float b = dot(vP.xz, dg.xz), l = max(dot(dg.xz, dg.xz), 1e-3), t = -b / l + sqrt(max(b * b / (l * l) - (dot(vP.xz, vP.xz) - 1.30) / l, 0.0)); vec3 q = vP + dg * t; float e = abs(fract((turnOf(vec2(q.z, q.x)) - uLamp.x) / 0.7853982) - 0.5); c *= mix(0.45, 1.0, smoothstep(0.02, 0.06, e)) * (0.86 + 0.14 * sin(q.y * 58.0) * (1.0 - w)) * mix(0.5, 1.0, smoothstep(0.02, 0.05, abs(abs(q.y - ${f(LENS.y)}) - 0.62))); }
  c *= vec3(0.80, 0.97, 0.90) * edge;
  // The flame, as large as the glass makes it.
  vec3 o = vec3(0.0, ${f(LENS.y)}, 0.0) - vP; float away = length(o - dg * dot(o, dg)), burns = mix(0.10, 1.0, uLamp.y) * (0.93 + 0.07 * sin(uSeconds * 9.0) * sin(uSeconds * 5.3)); c += vec3(1.0, 0.74, 0.40) * burns * (6.5 * exp(-away * away * 210.0) + 0.75 * exp(-away * away * 13.0) + 0.030) * mix(0.35, 1.0, edge);
  // By night all of it is full of light: every ring round an eye shines with it, most where a beam goes out; and whoever stands in one looks straight into the lamp.
  if (uLamp.y > 0.01) { float m2 = abs(mod(a + 0.78539816, 1.57079633) - 0.78539816) * 1.18, face_ = band ? exp(-m2 * m2 * 5.5) : 0.35, stripe = 0.35 + 0.65 * smoothstep(0.15, 0.75, fr) * smoothstep(1.0, 0.80, fr), into = eye ? pow(max(dot(normalize(vec3(v.x, 0.0, v.z)), vec3(sin(k * 0.7853982 + uLamp.x), 0.0, cos(k * 0.7853982 + uLamp.x))), 0.0), 260.0) : 0.0, deep_ = exp(-h * h * 0.9); c = c * (1.0 - 0.45 * uLamp.y) + uLamp.y * vec3(1.0, 0.70, 0.36) * mix(stripe, 0.72, smoothstep(0.3, 0.9, w)) * deep_ * (0.085 + 0.33 * face_ + (core ? 0.85 : 0.0) + into * 3.0); }
  // Its faces throw something back, and every edge has a light of its own; where the sun falls in it breaks into colours.
  vec3 N = normalize(n + out_ * (core ? 0.0 : (fr - 0.35) * 0.9)), r = reflect(-v, N); float ndv = max(dot(N, v), 0.0), back = 0.045 + 0.85 * pow(1.0 - ndv, 5.0), hot = pow(max(dot(r, uSunAt), 0.0), 90.0) * step(0.0, uSunAt.y); c += round_(vP, r) * back + uSunTint_ * hot * 0.16 + (1.0 - edge) * (uSkyTint * 0.035 + uWood * 0.6);
  if (uSunAt.y > 0.0) { float x = fr + 1.3 * dot(v, side) + 0.9 * h + 0.5 * sin(a * 3.0 + h * 2.3), y = fract(x * 0.6), some = pow(max(sin(a * 4.0 + h * 5.0 + 3.0 * dot(v, up)), 0.0), 3.0); c += clamp(vec3(1.5 - abs(y * 4.0 - 0.9), 1.5 - abs(y * 4.0 - 2.0), 1.5 - abs(y * 4.0 - 3.1)), 0.0, 1.0) * uSunTint_ * 0.0055 * some * edge * (1.0 - 0.6 * w); }
  oColour = vec4(max(c, 0.0), 1.0);
}`;
/** Glass, all of it: the band of the eyes, and prisms like the teeth of a saw above and below. */
function glass(): BufferGeometry {
  const { y, low, high } = LENS, R = 56, at: number[] = [], up: number[] = [], index: number[] = [], strip = (h0: number, r0: number, h1: number, r1: number): void => { const o = at.length / 3, l = Math.hypot(h1 - h0, r1 - r0), ny = -(r1 - r0) / l, nr = (h1 - h0) / l; for (let i = 0; i <= R; i++) { const a = i / R * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a); at.push(s * r0, y + h0, c * r0, s * r1, y + h1, c * r1); up.push(s * nr, ny, c * nr, s * nr, ny, c * nr); if (i < R) { const q = o + i * 2; index.push(q, q + 2, q + 3, q, q + 3, q + 1); } } };
  strip(-0.62, LENS.r, 0, LENS.r + 0.012); strip(0, LENS.r + 0.012, 0.62, LENS.r); const P = 0.088; for (let h = 0.62; h < high - y - 0.06; h += P) { const b = Math.min(h + P, high - y - 0.05); strip(h, glassAt(h), b - 0.012, glassAt(b) + 0.050); strip(b - 0.012, glassAt(b) + 0.050, b, glassAt(b)); } for (let h = -0.62; h > low - y + 0.03; h -= P) { const b = Math.max(h - P, low - y + 0.01); strip(b + 0.012, glassAt(b) + 0.045, h, glassAt(h)); strip(b, glassAt(b), b + 0.012, glassAt(b) + 0.045); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(up), 3)); g.setIndex(index); return g;
}

const SHAFT_VERTEX = ROOM_HEAD + /* glsl */`
in vec3 aRound; in vec4 aFrom, aTo; in vec3 aHue; out vec3 vN, vW, vHue; out vec2 vAlong; flat out vec3 vS;
void main() { vec3 s = normalize(aTo.xyz - aFrom.xyz), t = normalize(cross(abs(s.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), s)), u = cross(s, t); vN = t * aRound.x + u * aRound.y; float r = mix(aFrom.w, aTo.w, aRound.z); vS = s; vHue = aHue; vAlong = vec2(aRound.z, r); vW = mix(aFrom.xyz, aTo.xyz, aRound.z) + vN * r; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vW, 1.0); }`;
/** Light in the haze: how long one looks through it tells how bright it is; and against it, towards where it comes from, it is brighter. */
const SHAFT_FRAGMENT = ROOM_HEAD + /* glsl */`
in vec3 vN, vW, vHue; in vec2 vAlong; flat in vec3 vS; out vec4 oColour;
void main() { vec3 v = normalize(uEyeAt - vW); float along = dot(v, vS), across = sqrt(max(1.0 - along * along, 0.03)); vec3 w = (v - vS * along) / across; float thick = pow(abs(dot(normalize(vN), w)), 1.35) * 2.0 * vAlong.y / across, x = vAlong.x;
  float haze = 0.72 + 0.28 * sin(dot(vW, vec3(1.7, 2.3, 0.9)) + uSeconds * 0.31) * sin(dot(vW, vec3(-0.9, 1.6, 2.1)) - uSeconds * 0.24), near = smoothstep(0.2, 1.8, distance(uEyeAt, vW)), ahead = 0.55 + 0.85 * pow(max(along, 0.0), 5.0); /* (Whoever stands in it looks into its open end: there it has to run out softly.) */ float begins = mix(smoothstep(0.0, 0.02, x), smoothstep(0.0, 0.62, x), smoothstep(0.70, 0.95, along)); oColour = vec4(vHue * thick * haze * near * ahead * begins * mix(1.0, 0.55, x), 0.0); }`;

/** The sun in the haze behind every window: a slanting block of light, cut into strips by the bars. It is drawn by those of its sides that look at one, so that whatever stands before it stays dark; how far one looks through it follows from its form. */
const SLANT_VERTEX = ROOM_HEAD + /* glsl */`
in vec3 aCorner; in vec4 aSill, aUp; in vec3 aOut; out vec3 vW; flat out vec4 vOut, vSill, vUp; // the middle of its sill, half its width; which way it goes up, how high it is; which way is out
void main() { float o = dot(uSunAt, aOut); vOut = vec4(aOut, o); vSill = aSill; vUp = aUp; float much = smoothstep(0.04, 0.22, o) * smoothstep(0.0, 0.10, uSunAt.y); vec3 x = cross(aOut, aUp.xyz), w = aSill.xyz + x * (aCorner.x * aSill.w) + aUp.xyz * (aCorner.y * aUp.w); vW = w - uSunAt * (aCorner.z * 14.0); gl_Position = much <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * uRoom * vec4(vW, 1.0); }`;
const SLANT_FRAGMENT = ROOM_HEAD + /* glsl */`
in vec3 vW; flat in vec4 vOut, vSill, vUp; out vec4 oColour;
void main() {
  vec3 n = vOut.xyz, up = vUp.xyz, x = cross(n, up), v = vW - uEyeAt; float t0 = length(v); v /= t0; vec3 at = uEyeAt - vSill.xyz; bool high = vSill.w < 0.7;
  // Where the line of sight is on the window, if one goes back to it along the sun: that changes evenly along it.
  float s0 = -dot(at, n) / vOut.w, s1 = -dot(v, n) / vOut.w; vec3 w0 = at + uSunAt * s0, w1 = v + uSunAt * s1; vec2 a = vec2(dot(w0, x), dot(w0, up)), d = vec2(dot(w1, x), dot(w1, up)); d += vec2(equal(d, vec2(0.0))) * 1e-5; vec2 lo = (vec2(-vSill.w, 0.0) - a) / d, hi = (vec2(vSill.w, vUp.w) - a) / d; float out_ = min(max(lo.x, hi.x), max(lo.y, hi.y)); if (abs(s1) > 1e-5 && s1 < 0.0) out_ = min(out_, -s0 / s1);
  // (It ends with the floor, and with the wall, which stands the nearer the higher one looks.)
  float from = t0; if (v.y < -1e-4) out_ = min(out_, -uEyeAt.y / v.y); { float R = mix(8.2, 4.6, smoothstep(3.0, 9.0, vW.y)), A = max(dot(v.xz, v.xz), 1e-4), B = dot(uEyeAt.xz, v.xz), C = dot(uEyeAt.xz, uEyeAt.xz) - R * R, D = B * B - A * C; if (D > 0.0) { out_ = min(out_, (-B + sqrt(D)) / A); from = max(t0, (-B - sqrt(D)) / A); } }
  /* (From the way in one sees only what the gate leaves open.) */ vec3 e = uEyeAt + v * from; bool shut = from > t0 + 0.02 && (abs(e.x) > 1.24 || e.y > 3.58 - 0.33 * e.x * e.x); float thick = shut ? 0.0 : clamp(out_ - from, 0.0, 4.0), m = from + thick * 0.5; vec2 q = a + d * m; float far = s0 + s1 * m; vec2 c = abs(fract(q / (high ? vec2(0.3467, 0.4357) : vec2(0.380, 0.3833)) + vec2(0.5, 0.0)) - 0.5), strip = 1.0 - 0.42 * exp(-far * 0.13) * smoothstep(0.10, 0.02, 0.5 - c); float edge = smoothstep(0.0, 0.10 + 0.03 * far, vSill.w - abs(q.x)) * smoothstep(0.0, 0.08 + 0.03 * far, min(q.y, vUp.w - q.y));
  float haze = 0.70 + 0.30 * sin(dot(vW, vec3(1.3, 1.9, 0.8)) + uSeconds * 0.22) * sin(dot(vW, vec3(-0.8, 1.2, 1.7)) - uSeconds * 0.17), to = max(dot(v, uSunAt), 0.0), much = smoothstep(0.04, 0.22, vOut.w) * smoothstep(0.0, 0.10, uSunAt.y);
  oColour = vec4(uSunTint_ * (high ? 0.0035 : 0.0031) * thick * strip.x * strip.y * edge * haze * much * (0.6 + 1.6 * to * to * to * to) * exp(-0.05 * far) * smoothstep(0.15, 1.6, t0), 0.0);
}`;

const NET_VERTEX = /* glsl */`
in vec2 aCord; in float aWhich; uniform vec3 uLit[${NETS.length}], uDye[${NETS.length}]; uniform float uSeconds; out vec2 vCord; out vec3 vHue; out float vFar;
void main() { int k = int(aWhich + 0.5); vec3 p = position; vCord = aCord; p.xz += 0.008 * vec2(sin(uSeconds * 0.9 + aCord.x * 2.0), cos(uSeconds * 0.7 + aCord.y * 2.6)); vHue = uLit[k] * uDye[k]; vec4 q = modelViewMatrix * vec4(p, 1.0); vFar = -q.z; gl_Position = projectionMatrix * q; }`;
/** Cords that cross, a knot at every crossing. From afar one sees no cords any more, only that something hangs there. */
const NET_FRAGMENT = /* glsl */`
in vec2 vCord; in vec3 vHue; in float vFar; out vec4 oColour;
void main() { vec2 q = vCord / 0.105, p = vec2(q.x + q.y, q.x - q.y) + 0.10 * vec2(sin(q.y * 1.7 + sin(q.x * 0.6)), sin(q.x * 1.9 + 1.3 * sin(q.y * 0.5))), e = abs(fract(p) - 0.5), w = fwidth(p) * 0.75 + 0.004; vec2 cord = clamp((0.040 + w - (0.5 - e)) / (2.0 * w), 0.0, 1.0) * min(vec2(1.0), 0.105 / w); float knot = smoothstep(0.125, 0.085, length(0.5 - e)) * clamp(0.14 / max(w.x, w.y), 0.0, 1.0), a = max(max(cord.x, cord.y), knot);
  float twist = 0.80 + 0.35 * sin((p.x - p.y) * 60.0) * smoothstep(3.0, 1.0, vFar); oColour = vec4(vHue * twist * (1.0 + 0.5 * knot), 1.0) * a; }`;

export const coastWorks: Raises = function* (inside, house) {
  const hall = inside.part(0)!, u = hall.uniforms, lamp = u.uLamp.value as Vector4, leaf = u.uLeaf.value as Vector4, lens = newLens(), drive = newClockwork(), hidden = house.parts[house.tile.part], bay = SECRET.reduce((b, k) => Math.abs(k * HALL.step - hidden.turn) < Math.abs(b * HALL.step - hidden.turn) ? k : b, SECRET[0] as number), side = bay === SECRET[0] ? 1 : -1, door = doorPlace(bay);
  const frame = hall.moving(lensFrame()); yield false; const wheel = hall.moving(lensWheel()); yield false; const she = hall.moving(figurehead()); yield false;
  const m = new Matrix4(), q = new Matrix4(), wood: IUniform = { value: new Vector3() }, probe = new Float32Array(12), light = (x: number, y: number, z: number, much: number, out: Vector3): Vector3 => { hall.probe(x, y, z, probe); return out.set(probe[0] + probe[6], probe[1] + probe[7], probe[2] + probe[8]).multiplyScalar(much); };
  const own = { ...u, uWood: wood }; hall.hang(new Mesh(glass(), new ShaderMaterial({ name: "lens", glslVersion: GLSL3, uniforms: own, vertexShader: GLASS_VERTEX, fragmentShader: GLASS_FRAGMENT, side: 2 })), 0.5); yield false;
  // Four beams, and the thin one that goes on from her.
  const g = new InstancedBufferGeometry(), N = 18, L = 3, ring: number[] = [], index: number[] = []; for (let j = 0; j <= L; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; ring.push(Math.cos(a), Math.sin(a), j / L); if (i < N && j < L) { const o = j * (N + 1) + i; index.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1); } }
  const from = new InstancedBufferAttribute(new Float32Array(20), 4), to = new InstancedBufferAttribute(new Float32Array(20), 4), hue = new InstancedBufferAttribute(new Float32Array(15), 3); for (const a of [from, to, hue]) a.usage = 35048; g.setAttribute("aRound", new BufferAttribute(new Float32Array(ring), 3)); g.setIndex(index); g.setAttribute("aFrom", from); g.setAttribute("aTo", to); g.setAttribute("aHue", hue); g.instanceCount = 5;
  const beams = new Mesh(g, new RawShaderMaterial({ name: "lens beams", glslVersion: GLSL3, uniforms: u, vertexShader: "uniform mat4 viewMatrix, projectionMatrix, uRoom;\n" + SHAFT_VERTEX, fragmentShader: SHAFT_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: 1 })); hall.hang(beams, 3); yield false; let slants: Mesh;
  { const b = new InstancedBufferGeometry(), at: number[] = []; for (let k = 0; k < 8; k++) at.push(k & 1 ? 1 : -1, k >> 1 & 1, k >> 2); b.setAttribute("aCorner", new BufferAttribute(new Float32Array(at), 3)); b.setIndex([0, 1, 3, 0, 3, 2, 5, 4, 6, 5, 6, 7, 4, 0, 2, 4, 2, 6, 1, 5, 7, 1, 7, 3, 2, 3, 7, 2, 7, 6, 4, 5, 1, 4, 1, 0]); 
    // The five great windows, and those in the slope.
    const sill: number[] = [], up: number[] = [], out: number[] = [], put = (k: number, q: number, y: number, half: number, nq: number, ny: number, high: number): void => { const s = Math.sin(k * HALL.step), c = Math.cos(k * HALL.step); sill.push(s * q, y, c * q, half); up.push(-s * ny, nq, -c * ny, high); out.push(s * nq, ny, c * nq); }; for (const k of SEA) put(k, LIGHTS.glass - 0.30, LIGHTS.sill, LIGHTS.half, 1, 0, LIGHTS.high - 0.18);
    { const y0 = HALL.sill + 0.06, y1 = heightAt(upTo(HALL.sill) + UPPER.long - 0.25), q0 = shell(y0), q1 = shell(y1), l = Math.hypot(q1 - q0, y1 - y0); for (let k = 0; k < HALL.bays; k++) put(k, q0, y0, UPPER.half - 0.02, (y1 - y0) / l, (q0 - q1) / l, l); } b.setAttribute("aSill", new InstancedBufferAttribute(new Float32Array(sill), 4)); b.setAttribute("aUp", new InstancedBufferAttribute(new Float32Array(up), 4)); b.setAttribute("aOut", new InstancedBufferAttribute(new Float32Array(out), 3)); b.instanceCount = sill.length / 4;
    slants = new Mesh(b, new RawShaderMaterial({ name: "slants", glslVersion: GLSL3, uniforms: u, vertexShader: "uniform mat4 viewMatrix, projectionMatrix, uRoom;\n" + SLANT_VERTEX, fragmentShader: SLANT_FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: 1 })); hall.hang(slants, 3); /* (The round beams that all rooms have under their holes are of no use here: these windows are not round.) */ for (const m of [...hall.group.children]) if (((m as Mesh).material as ShaderMaterial | undefined)?.name === "beams") hall.group.remove(m); yield false; }
  const nets = showNets(hall, light); yield false;
  { const a = Math.sin(WHEEL.a), c = Math.cos(WHEEL.a); q.makeRotationY(WHEEL.a).setPosition(a * WHEEL.r, WHEEL.y, c * WHEEL.r); } const stands = q.clone(), eye = u.uEyeAt.value as Vector3; lens.turn = -AWAY; let last = 0, before = lens.turn, holds = false; lamp.w = side; leaf.y = bay === SECRET[0] ? 0 : 1;
  const reach = (): number => { let r = 2; for (; r < 9; r += 0.1) { const y = LENS.y - DIPS * r; if (r > shell(Math.max(0, y)) - 0.02) break; } return r; }, far = reach();
  return {
    says: "turnIt", get much() { return lens.found ? 1 : Math.max(0, Math.min(1, 1 + lens.turn / AWAY)); }, get runs() { return lens.speed / 0.21; },
    step(held, dt, hears) { holds = held; const was = lens.found, what = turnLens(lens, held, dt); if (what === "tooth") hears("wood", Math.sin(WHEEL.a) * WHEEL.r, WHEEL.y, Math.cos(WHEEL.a) * WHEEL.r, 0.22); else if (what === "catches") { hears("stone", 0, LENS.low, 0, 1); if (!was) hears("wood", door[0], 1.2, door[2], 0.9); } if (lens.found) house.opened = 1; },
    show(t) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t; let near = Math.hypot(eye.x - door[0], eye.z - door[2]); for (const o of u.uOthers.value as Vector3[]) if (o.y > -50 && o.y < 3) near = Math.min(near, Math.hypot(o.x - door[0], o.z - door[2]) + 0.25); moveLeaf(lens, near, dt);
      // How strongly it burns: by day the flame is only kept; what goes round then is the light of the day.
      const flame = u.uLampTint.value as { r: number }, night = Math.max(0, Math.min(1, (flame.r - 0.12) / 0.30)), sun = u.uSunTint_.value as { r: number; g: number; b: number }, up = (u.uSunAt.value as Vector3).y > 0 ? 1 : 0; runClockwork(drive, lens, before, holds, night, dt); before = lens.turn; const at = lens.turn + drive.off, shines = Math.max(lens.shines, 0.55 * drive.glint); lamp.set(at, night, shines, side); /* (Nothing is drawn that would not be seen.) */ beams.visible = night > 0.02 || shines > 0.01 || up * sun.r > 1; slants.visible = up > 0 && night < 0.99; leaf.x = lens.leaf;
      m.makeRotationY(at); frame.put(m, [0, LENS.y - 1.0, 1.6]); q.copy(stands).multiply(m.makeRotationZ(-at * 9)); wheel.put(q, [Math.sin(WHEEL.a) * (WHEEL.r + 0.3), WHEEL.y, Math.cos(WHEEL.a) * (WHEEL.r + 0.3)]); m.makeRotationX(-0.32); if (side < 0) m.premultiply(q.makeScale(-1, 1, 1)); m.setPosition(0, FIGURE.y, FIGURE.z); she.put(m, [0, FIGURE.y, FIGURE.z - 0.7]);
      light(0, 6.4, 4.9, 0.55, wood.value as Vector3); nets(light);
      for (let k = 0; k < 4; k++) { const a = at + k * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); from.setXYZW(k, s * 1.10, LENS.y - DIPS * 1.10, c * 1.10, 0.52); to.setXYZW(k, s * far, LENS.y - DIPS * far, c * far, 0.80); const d = up * (1 - night) * 0.0009; hue.setXYZ(k, 0.088 * night + sun.r * d, 0.065 * night + sun.g * d, 0.037 * night + sun.b * d); }
      { const s = shines, d = up * (1 - night) * 0.004; from.setXYZW(4, 0, FIGURE.y, FIGURE.z - 0.17, 0.09); to.setXYZW(4, door[0], door[1], door[2], 0.34); hue.setXYZ(4, s * (0.16 * night + sun.r * d + 0.012), s * (0.125 * night + sun.g * d + 0.010), s * (0.075 * night + sun.b * d + 0.006)); } from.needsUpdate = to.needsUpdate = hue.needsUpdate = true;
    },
  };
};

function showNets(hall: Shown, light: (x: number, y: number, z: number, much: number, out: Vector3) => Vector3): (l: typeof light) => void {
  const at: number[] = [], cord: number[] = [], which: number[] = [], index: number[] = []; NETS.forEach((n, k) => { const o = at.length / 3; for (let j = 0; j <= n.nv; j++) for (let i = 0; i <= n.nu; i++) { at.push(...n.at(i / n.nu, j / n.nv)); cord.push(i / n.nu * n.wide, j / n.nv * n.long); which.push(k); if (i < n.nu && j < n.nv) { const q = o + j * (n.nu + 1) + i, r = q + n.nu + 1; index.push(q, r, r + 1, q, r + 1, q + 1); } } });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aCord", new BufferAttribute(new Float32Array(cord), 2)); g.setAttribute("aWhich", new BufferAttribute(new Float32Array(which), 1)); g.setIndex(index); const lit = NETS.map(() => new Vector3());
  hall.hang(new Mesh(g, new ShaderMaterial({ name: "nets", glslVersion: GLSL3, uniforms: { uSeconds: hall.uniforms.uSeconds, uLit: { value: lit }, uDye: { value: NETS.map((n) => new Vector3(...n.dye)) } }, vertexShader: NET_VERTEX, fragmentShader: NET_FRAGMENT, side: 2, transparent: true, depthWrite: false, premultipliedAlpha: true })), 1.4);
  return (l) => NETS.forEach((n, k) => l(...n.lit, 1.0, lit[k]));
}
