// What has no solid body: the stars of the lamps, the light and the shadows a haven throws on sand, rock
// and the landing table (those are drawn by others, so it is laid over them), smoke, trickling sand.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { height } from "../../world/dunes";
import { drifted } from "../../world/rocks";
import { BEFORE_GLSL, OVER_GLSL, overUniforms, REGAINED_GLSL } from "../over";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { RUST, STONE } from "../rocks/skins";
import { TAU, type Kit } from "./kit";
import type { Site } from "./site";
import { CAST_GLSL, PLACE_GLSL } from "./solid";

const POINTS = 9000, CORNERS = 48000;
const GROUND = 0, WALL = 1, TABLE = 2, GLOW = 3, SMOKE = 4, FALL = 5;

/** The soft things of one haven. The first `inner` corners belong to its caves and are drawn before the rock. */
export class Soft {
  readonly at = new Float32Array(POINTS * 3); readonly more = new Float32Array(POINTS * 4); readonly kind = new Float32Array(POINTS * 2); readonly index = new Uint16Array(CORNERS);
  points = 0; inner = 0; corners = 0;
  /** From this corner on come smoke, trickling sand and stars: what one sees from afar. */
  loose = 0;
  readonly geometry = new BufferGeometry();
  constructor() {
    for (const [name, a, n] of [["aAt", this.at, 3], ["aMore", this.more, 4], ["aKind", this.kind, 2]] as const) { const b = new BufferAttribute(a, n); b.setUsage(DynamicDrawUsage); this.geometry.setAttribute(name, b); }
    const i = new BufferAttribute(this.index, 1); i.setUsage(DynamicDrawUsage); this.geometry.setIndex(i); this.geometry.setDrawRange(0, 0);
  }
  private point(x: number, y: number, z: number, a: number, b: number, c: number, d: number, kind: number, e: number): number {
    const n = Math.min(this.points, POINTS - 1); this.at.set([x, y, z], n * 3); this.more.set([a, b, c, d], n * 4); this.kind.set([kind, e], n * 2); this.points = n + 1; return n;
  }
  private quad(a: number, b: number, c: number, d: number): void { if (this.corners + 6 > CORNERS) return; this.index.set([a, b, c, a, c, d], this.corners); this.corners += 6; }
  /** How much lamplight arrives at a place that faces a way. */
  private lit(k: Kit, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    let sum = 0;
    for (const l of k.lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, R = l.reach * 1.5; if (d2 > R * R * 4) continue; const d = Math.sqrt(d2) + 1e-3, f = 1 - d / (R * 2); sum += l.power * Math.max(0, (dx * nx + dy * ny + dz * nz) / d * 0.85 + 0.15) * f * f / (0.35 + d2 / (R * R) * 9); }
    return sum;
  }

  /** The light and the shadows on the rock, and on the top of the table. */
  private *stone(k: Kit, s: Site): Generator<void> {
    // --- The wall round about.
    const base = this.points, fine = k.fine > 1, cols = fine ? 38 : 30, G = 110 / cols, rows = fine ? 19 : 15, H = 57 / rows, low = -34, covered = new Uint8Array((cols + 1) * (rows + 1));
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const x = -55 + i * G, y = low + j * H, z = s.wall(x, y), ax = (s.wall(x + 1.5, y) - s.wall(x - 1.5, y)) / 3, ay = (s.wall(x, y + 2) - s.wall(x, y - 2)) / 4, l = 1 / Math.hypot(ax, ay, 1);
      covered[j * (cols + 1) + i] = z < -60 || y < s.sand(x, z + 1) - 3 || k.cut.some((c) => c(x, y)) ? 1 : 0;
      this.point(x, y, z + 0.15, -ax * l, -ay * l, l, this.lit(k, x, y, z, -ax * l, -ay * l, l), WALL, Math.min(1, (55 - Math.abs(x)) / 8, (low + rows * H - y) / 8));
      if ((i & 7) === 7) yield;
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i; if (!covered[a] && !covered[a + 1] && !covered[a + cols + 1] && !covered[a + cols + 2]) this.quad(base + a, base + a + 1, base + a + cols + 2, base + a + cols + 1); }
    yield;
    // --- The top of the table.
    const top = this.points, R = 12, A = 36;
    for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) { const q = 4 + (r / R) * 28.6, g = a / A * TAU, x = Math.cos(g) * q, z = s.far + Math.sin(g) * q; this.point(x, s.deck + 0.02, z, 0, 1, 0, this.lit(k, x, s.deck, z, 0, 1, 0), TABLE, r === R ? 0 : 1); if (a % 12 === 11) yield; }
    for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const o = top + r * (A + 1) + a; this.quad(o, o + 1, o + A + 2, o + A + 1); }
  }

  /** Works everything out, a little at a time. */
  *raise(k: Kit, s: Site): Generator<void> {
    this.points = this.inner = this.corners = this.loose = 0;
    const star = (l: Kit["lamps"][number]): void => { const f = this.points; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.point(l.x, l.y, l.z, x, y, l.star, l.dice, GLOW, 0); this.quad(f, f + 1, f + 2, f + 3); };
    const sunk = k.lamps.filter((l) => l.star > 0 && l.z < s.wall(l.x, l.y) + 0.8), free = k.lamps.filter((l) => l.star > 0 && !sunk.includes(l));
    sunk.forEach(star); this.inner = this.corners;
    yield;
    // --- The sand before the wall, out to the table and a little round it.
    // (On the level salt shadows lie far out when the sun is low: there it is wider, and runs out more softly.)
    const salt = !!s.stilts, X = salt ? 84 : 54, soft = salt ? 22 : 8, GX = salt ? 5 : k.fine > 1 ? 3 : k.fine > 0 ? 4 : 6, x0 = -X, z0 = salt ? s.back - 18 : s.back + 8, z1 = s.far + (salt ? 64 : 34), nx = Math.ceil(X * 2 / GX), nz = Math.ceil((z1 - z0) / GX), first = this.points;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * GX, z = z0 + j * GX, [wx, wz] = s.world(x, z), y = drifted(wx, wz, height(wx, wz)) - s.y, sx = (s.sand(x + 2, z) - s.sand(x - 2, z)) / 4, sz = (s.sand(x, z + 2) - s.sand(x, z - 2)) / 4, l = 1 / Math.hypot(sx, 1, sz);
      const rim = Math.min(1, (X - Math.abs(x)) / soft, (z1 - z) / soft, salt ? (z - z0) / soft : 1);
      this.point(x, y, z, -sx * l, l, -sz * l, this.lit(k, x, y, z, -sx * l, l, -sz * l), GROUND, rim);
      if ((i & 7) === 7) yield;
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = first + j * (nx + 1) + i, x = x0 + (i + 0.5) * GX, z = z0 + (j + 0.5) * GX;
      // Not inside the rock, nor under what has been built.
      if (z < s.wall(x, s.sand(x, z) + 2) - 3 || k.built.some((b) => b(x, s.sand(x, z), z))) continue;
      this.quad(a, a + nx + 1, a + nx + 2, a + 1);
    }
    yield;
    // (On stilts there is no wall, and the table is part of what has been built.)
    if (!s.stilts) yield* this.stone(k, s);
    this.loose = this.corners;
    // --- Smoke, trickling sand, and the stars of all lamps outside.
    for (const q of k.smokes) { const f = this.points, n = 14, d = k.roll(); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { this.point(q.x, q.y, q.z, e, i / n, q.strong, d, SMOKE, q.steam ? 1 : 0); if (i < n && e < 0) { const o = f + i * 2; this.quad(o, o + 1, o + 3, o + 2); } } }
    for (const q of k.falls) { const f = this.points, n = 5, d = k.roll(); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { this.point(q.x + e * q.wide / 2, q.y - q.deep * i / n, q.z + 0.5 * Math.sqrt(i / n), e, i / n, q.wide, d, FALL, q.deep); if (i < n && e < 0) { const o = f + i * 2; this.quad(o, o + 1, o + 3, o + 2); } } }
    free.forEach(star);
    for (const name of ["aAt", "aMore", "aKind"]) { const a = this.geometry.getAttribute(name) as BufferAttribute; a.addUpdateRange(0, this.points * a.itemSize); a.needsUpdate = true; }
    this.geometry.index!.addUpdateRange(0, this.corners); this.geometry.index!.needsUpdate = true;
  }
}


const VERTEX = PLACE_GLSL + /* glsl */`
uniform vec3 uEye; uniform float uNight;
in vec3 aAt; in vec4 aMore; in vec2 aKind;
out vec3 vPos, vNormal; out vec4 vOn; flat out float vKind; out float vRim;
#ifdef OVER
${BEFORE_GLSL}
out vec2 vSeen; // how far away, and how much of it the storm leaves
#endif
void main() {
  vKind = aKind.x; vOn = aMore; vRim = aKind.y; vNormal = vec3(0.0, 1.0, 0.0);
  vec3 p = uAt.xyz + turned(aAt);
  float d = distance(p, uEye);
  if (vKind < 2.5) {
    vNormal = turned(aMore.xyz); vPos = p;
    // The sand and the rock are drawn more coarsely from afar: it must not sink into them.
    p += (uEye - p) / d * (vKind < 1.5 ? min(0.12 + d * 0.0034, 9.0) : min(0.06 + d * 0.0015, 3.0));
  } else if (vKind < 3.5) {
    // A star is never smaller than a point one can see.
    float size = max(0.85 * sqrt(aMore.z), d * 0.0021 * min(1.0, 0.55 + 0.45 * aMore.z));
    vec3 z = (uEye - p) / d, x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x);
    p += z * min(1.0, d * 0.02) + (x * aMore.x + y * aMore.y) * size; vPos = p; vRim = d;
  } else if (vKind < 4.5) {
    // (Steam from a kettle is gone after a few metres.)
    bool steam = aKind.y > 0.5; float a = aMore.y, h = a * a * (steam ? 4.5 : 62.0);
    vec3 wind = turned(vec3(uTurn.z, 0.0, uTurn.w));
    p += wind * (steam ? 1.6 * a * a : h * 0.10 + 26.0 * a * a * a) + vec3(0.0, h, 0.0) + cross(wind, vec3(0.0, 1.0, 0.0)) * (steam ? sin(h * 1.6 - uTime * 1.3 + aMore.w * 9.0) * 0.16 * a : sin(h * 0.10 - uTime * 0.35 + aMore.w * 9.0) * 1.6 * a);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uEye - p));
    p += side * aMore.x * max(steam ? 0.14 + 0.45 * a : 0.35 + h * 0.055, d * 0.0015); vPos = p; vOn.y = h;
  } else vPos = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
#ifdef OVER
  vSeen = vec2(gl_Position.w, unveiled(p));
#endif
}
`;
const FRAGMENT = LIT_GLSL + PLACE_GLSL + CAST_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform vec4 uLit; uniform vec3 uSalt; uniform float uNight, uCold, uSoft; uniform int uLevel; // uSoft: how much of light and shade on the ground is there
in vec3 vPos, vNormal; in vec4 vOn; flat in float vKind; in float vRim;
out vec4 oColour;
#ifdef OVER
${OVER_GLSL}${REGAINED_GLSL}
in vec2 vSeen;
#define DONE(c) regained(c, vSeen.x, 1.0, vSeen.y)
#else
#define DONE(c) c
#endif
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist; float murk = exp(-0.6 * stormMurk(-V, dist)); vec3 t = left(vPos, dist) * murk;
  if (vKind < 2.5) {
    vec3 N = normalize(vNormal);
    float sunny = reaches(vPos), shut = 0.0;
    if (sunny > 0.0) { vec2 c = sunPast(vPos, N, uLevel > 2 ? 2.2 : 0.0); sunny *= c.y * smoothstep(-9.0, 9.0, vPos.y - uDune); shut = 1.0 - c.x; }
    // The share of the light here that comes straight from the sun or the moon.
    vec3 sun = uSunLight * max(dot(N, uLamp), 0.0) * 0.85 * sunny, sky = around(N, 0.8);
    float share = dot(sun, vec3(1.0)) / max(dot(sun + sky, vec3(1.0)), 1e-6), dark = shut * share * vRim * smoothstep(0.02, 0.09, uLamp.y) * murk;
    // (Water a finger deep: from above one sees the shadows on the salt below it, from the side only the sky.)
    float seen = mix(1.0, smoothstep(0.08, 0.62, V.y), uSalt.z); dark *= seen;
    vec3 stuff = vKind < 0.5 ? mix(SAND, vec3(0.80, 0.785, 0.76), uSalt.z) : vKind < 1.5 ? vec3(0.27, 0.215, 0.18) : vec3(0.40, 0.34, 0.28);
    stuff *= 0.75 + 0.5 * texture(uSkins, vec3((vKind < 1.5 && vKind > 0.5 ? vPos.xy : vPos.xz) / 23.0, ${STONE}.0)).a;
    vec3 light = stuff * uLit.rgb * uLit.w * vOn.w * vRim * 1.5 * seen;
    oColour = vec4((airLight(-V) * (1.0 - left(vPos, dist)) * dark + light * t) * uAt.w * uSoft, dark * uAt.w * uSoft);
    return;
  }
  if (vKind < 3.5) {
    float r = length(vOn.xy), slow = uCold > 0.5 ? 1.0 : 0.9 + 0.1 * sin(uTime * 5.0 + vOn.w * 40.0) * sin(uTime * 2.3 + vOn.w * 17.0);
    // Near by a faint haze round the lamp, from afar a star.
    float f = pow(max(0.0, 1.0 - r), 3.0) * 0.20 + smoothstep(0.32, 0.0, r) * mix(0.10, 1.2, smoothstep(150.0, 900.0, vRim));
    oColour = vec4(uLit.rgb * f * vOn.z * slow * mix(0.05, 1.15, uNight) * mix(t, vec3(1.0), 0.3 * murk) * uAt.w, 0.0);
    oColour = DONE(oColour); return;
  }
  vec3 light; float a;
  if (vKind < 4.5) {
    bool steam = vRim > 0.5;
    float h = vOn.y, n = texture(uSkins, steam ? vec3(vOn.x * 0.03 + vOn.w, h * 0.085 - uTime * 0.11, ${STONE}.0) : vec3(vOn.x * 0.05 + vOn.w, h * 0.011 - uTime * 0.014, ${STONE}.0)).a, body = max(1.0 - vOn.x * vOn.x, 0.0);
    a = steam ? body * smoothstep(0.38, 0.72, n + body * 0.22) * 0.65 * smoothstep(0.0, 0.25, h) * (1.0 - smoothstep(1.6, 4.4, h)) * vOn.z
      : body * smoothstep(0.30, 0.75, n + body * 0.25) * 0.55 * exp(-h / 26.0) * smoothstep(0.0, 2.0, h) * (1.0 - smoothstep(44.0, 62.0, h)) * vOn.z;
    a = clamp(a * mix(1.0, 1.8, smoothstep(600.0, 2500.0, dist)), 0.0, 0.8);
    light = (steam ? vec3(0.55, 0.53, 0.50) : vec3(0.34, 0.325, 0.31)) * (uSunLight * reaches(vPos) * 0.30 + around(vec3(0.0, 0.3, 0.0), 0.85));
  } else {
    // Sand that runs over an edge in threads.
    vec4 g = texture(uSkins, vec3(vOn.x * vOn.z * 0.16 + vOn.w * 7.0, vOn.y * vRim * 0.020 - uTime * 0.19, ${RUST}.0));
    float thread = texture(uSkins, vec3(vOn.x * vOn.z * 0.33 + vOn.w * 3.0, 0.3 + uTime * 0.004, ${RUST}.0)).a;
    a = smoothstep(0.42, 0.70, thread + 0.35 * (g.a - 0.5)) * (1.0 - vOn.x * vOn.x) * (0.75 - 0.45 * vOn.y) * smoothstep(0.0, 0.05, vOn.y);
    light = SAND * (uSunLight * reaches(vPos) * 0.35 + around(vec3(0.0, 0.5, 0.0), 0.8));
  }
  a *= murk * uAt.w;
  oColour = vec4((light * t / max(murk, 0.01) * stormShade(vPos, uEye) + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - t / max(murk, 0.01))) * a, a);
  oColour = DONE(oColour);
}
`;

/** `early`: for what lies in the caves. It is drawn right after the houses, before the lids and the rock.
 * `over`: smoke, sand and stars once more, for what the storm's veil would hide of them (see over.ts). */
export function softMaterial(shared: Record<string, IUniform>, own: Record<string, IUniform>, early: boolean, over = false): ShaderMaterial {
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: over ? { ...shared, ...own, ...overUniforms } : { ...shared, ...own }, defines: over ? { OVER: 1 } : {}, side: 2, transparent: !early, depthWrite: false, depthTest: !over, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
}
