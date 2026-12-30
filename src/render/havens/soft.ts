// What has no solid body: the stars of the lamps, the light and the shadows a haven throws on sand, rock
// and the landing table (those are drawn by others, so it is laid over them), smoke, trickling sand, and the two
// beams of a lighthouse, which go round the whole night.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { height } from "../../world/dunes";
import { archAt } from "../../world/hanging";
import { drifted } from "../../world/rocks";
import { BEFORE_GLSL, OVER_GLSL, overUniforms, REGAINED_GLSL } from "../over";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { RUST, STONE } from "../rocks/skins";
import { TAU, type Kit } from "./kit";
import type { Site } from "./site";
import { AHEAD_GLSL, CALLS_GLSL, CAST_GLSL, PLACE_GLSL } from "./solid";
import { TURNS } from "./tower";

const POINTS = 9000, CORNERS = 48000;
const GROUND = 0, WALL = 1, TABLE = 2, GLOW = 3, SMOKE = 4, FALL = 5, BEAM = 6, FLASH = 7, FLAME = 8, SPARK = 9;
/** How long a beam is (m). */
const LONG = 3400;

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
    for (const l of k.lamps) { if (l.power <= 0 || l.ground) continue; const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, R = l.reach * 1.5; if (d2 > R * R * 4) continue; const d = Math.sqrt(d2) + 1e-3, f = 1 - d / (R * 2); sum += l.power * Math.max(0, (dx * nx + dy * ny + dz * nz) / d * 0.85 + 0.15) * f * f / (0.35 + d2 / (R * R) * 9); }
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

  /** The light and the shadows on the wall of a gorge, on its shelf and on the wall below: one net from the river up to the rim. */
  private *gorge(k: Kit, s: Site): Generator<void> {
    const v = s.hanging!, { lie } = v, o = v.hollow, base = this.points, cols = 34, X = 74, rows = 46, e = 1.2, at = (x: number, w: number): [number, number] => {
      // From below the feet of the timbers to the edge, over the shelf, and up the cliff: so many rows for each.
      const [bz, by] = lie.brink(1, x), [hz, hy] = lie.heel(1, x); if (w < 14) { const y = -66 + (by + 66) * w / 14; return [y, lie.face(1, x, y)]; } if (w < 27) { const z = bz + (hz - bz) * (w - 14) / 13; return [lie.ground(x, z), z]; } const y = hy + (94 - hy) * (w - 27) / (rows - 27); return [y, lie.face(1, x, y)];
    };
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const x = -X + i / cols * 2 * X, [y, z] = at(x, j), [y1, z1] = at(x, Math.min(rows, j + 0.5)), [y0, z0] = at(x, Math.max(0, j - 0.5)), a = at(x + e, j), b = at(x - e, j), tx = 2 * e, ty = a[0] - b[0], tz = a[1] - b[1], uy = y1 - y0, uz = z1 - z0;
      // Across the two ways in which it runs on.
      const nx = ty * uz - tz * uy, ny = -tx * uz, nz = tx * uy, l = Math.hypot(nx, ny, nz) || 1;
      this.point(x, y, z, nx / l, ny / l, nz / l, this.lit(k, x + nx / l * 0.15, y + ny / l * 0.15, z + nz / l * 0.15, nx / l, ny / l, nz / l), WALL, Math.min(1, (X - Math.abs(x)) / 9, (rows - j) / 5, j / 3));
      if ((i & 7) === 7) yield;
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = base + j * (cols + 1) + i, x = this.at[a * 3] + X / cols, y = (this.at[a * 3 + 1] + this.at[(a + cols + 1) * 3 + 1]) / 2;
      // (Not where the rock has been taken away.)
      if (o && x > o.x0 - 1 && x < o.x1 + 1 && y > o.y - 3 && y < o.y + archAt(o, x) + 2) continue;
      this.quad(a, a + 1, a + cols + 2, a + cols + 1);
    }
    yield;
  }

  /** The light on the ground round a lamp that stands by itself. */
  private *pool(l: Kit["lamps"][number]): Generator<void> {
    const N = 10, R = l.reach * 1.35, first = this.points, high = l.ground!, e = 0.6;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        // (Closer together under the lamp.)
        const u = i / N * 2 - 1, v = j / N * 2 - 1, x = l.x + R * u * (0.45 + 0.55 * Math.abs(u)), z = l.z + R * v * (0.45 + 0.55 * Math.abs(v)), y = high(x, z), sx = (high(x + e, z) - high(x - e, z)) / (2 * e), sz = (high(x, z + e) - high(x, z - e)) / (2 * e), q = 1 / Math.hypot(sx, 1, sz), dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), f = Math.max(0, 1 - d / (R * 1.4));
        // (A little over the sand: that is drawn from a coarser net where it is steep. And weaker than it would be: nothing else is lit out there, and one stands close.)
        this.point(x, y + 0.12, z, -sx * q, q, -sz * q, 0.42 * l.power * Math.max(0, (-dx * sx + dy - dz * sz) * q / d * 0.85 + 0.15) * f * f / (0.35 + d2 / (R * R) * 9), GROUND, Math.min(1, Math.max(0, (1 - Math.hypot(u, v)) * 2.5)));
      }
      yield;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = first + j * (N + 1) + i; this.quad(a, a + N + 1, a + N + 2, a + 1); }
    yield;
  }

  /** Works everything out, a little at a time. */
  *raise(k: Kit, s: Site): Generator<void> {
    this.points = this.inner = this.corners = this.loose = 0;
    const star = (l: Kit["lamps"][number]): void => { const f = this.points; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.point(l.x, l.y, l.z, x, y, l.star, l.dice, GLOW, 0); this.quad(f, f + 1, f + 2, f + 3); };
    const sunk = k.lamps.filter((l) => l.star > 0 && l.z < s.wall(l.x, l.y) + 0.8), free = k.lamps.filter((l) => l.star > 0 && !sunk.includes(l));
    sunk.forEach(star); this.inner = this.corners;
    yield;
    if (s.hanging) yield* this.gorge(k, s); else {
    // --- The sand before the wall, out to the table and a little round it.
    // (On the level salt shadows lie far out when the sun is low: there it is wider, and runs out more softly.)
    // (On a terrace of the coast they lie as far, but the edge of the rock ends them.)
    const salt = s.bare, X = salt ? 84 : 54, soft = salt ? 22 : 8, GX = salt ? 5 : k.fine > 1 ? 3 : k.fine > 0 ? 4 : 6, x0 = -X, z0 = salt ? s.back - 18 : s.back + 8, z1 = s.far + (salt ? 64 : 34), nx = Math.ceil(X * 2 / GX), nz = Math.ceil((z1 - z0) / GX), first = this.points;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * GX, z = z0 + j * GX, [wx, wz] = s.world(x, z), y = drifted(wx, wz, height(wx, wz)) - s.y, sx = (s.sand(x + 2, z) - s.sand(x - 2, z)) / 4, sz = (s.sand(x, z + 2) - s.sand(x, z - 2)) / 4, l = 1 / Math.hypot(sx, 1, sz);
      const rim = Math.min(1, (X - Math.abs(x)) / soft, (z1 - z) / soft, salt ? (z - z0) / soft : 1);
      this.point(x, y, z, -sx * l, l, -sz * l, this.lit(k, x, y, z, -sx * l, l, -sz * l), GROUND, rim);
      if ((i & 7) === 7) yield;
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (i === 0 && j % (s.forge ? 4 : 12) === 3) yield;
      const a = first + j * (nx + 1) + i, x = x0 + (i + 0.5) * GX, z = z0 + (j + 0.5) * GX;
      // (Nor where the rock falls away: it would lie before it like a veil.)
      if (s.light && [a + 1, a + nx + 1, a + nx + 2].some((o) => Math.abs(this.at[o * 3 + 1] - this.at[a * 3 + 1]) > 1.7)) continue;
      // Not inside the rock, nor under what has been built.
      if (z < s.wall(x, s.sand(x, z) + 2) - 3 || k.built.some((b) => b(x, s.sand(x, z), z))) continue;
      this.quad(a, a + nx + 1, a + nx + 2, a + 1);
    }
    yield;
    // (On stilts there is no wall, and the table is part of what has been built.)
    if (!s.bare) yield* this.stone(k, s);
    }
    for (const l of k.lamps) if (l.ground) yield* this.pool(l);
    this.loose = this.corners;
    // --- Smoke, trickling sand, and the stars of all lamps outside.
    for (const q of k.smokes) {
      const d = k.roll();
      if (q.great) { for (let i = 0; i < (q.great > 1.5 ? 26 : q.great > 0.85 ? 12 : 8); i++) { const f = this.points; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.point(q.x, q.y, q.z, x, y, q.strong, i + d * 0.99, SMOKE, 1 + q.great); this.quad(f, f + 1, f + 2, f + 3); } continue; }
      const f = this.points, n = 14; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { this.point(q.x, q.y, q.z, e, i / n, q.strong, d, SMOKE, q.steam ? 1 : 0); if (i < n && e < 0) { const o = f + i * 2; this.quad(o, o + 1, o + 3, o + 2); } }
    }
    for (const q of k.flames) { const f = this.points, d = k.roll(); for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) this.point(q.x, q.y, q.z, x, y, q.high, d, FLAME, 0); this.quad(f, f + 1, f + 2, f + 3); }
    for (const q of k.sparks) for (let i = 0; i < q.many; i++) { const f = this.points, d = (i + k.roll()) / q.many; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.point(q.x, q.y, q.z, x, y, q.far, d, SPARK, i); this.quad(f, f + 1, f + 2, f + 3); }
    for (const q of k.falls) { const f = this.points, n = q.wet ? 9 : 5, d = k.roll(); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { this.point(q.x + e * q.wide / 2, q.y - q.deep * i / n, q.z + 0.5 * Math.sqrt(i / n), e, i / n, q.wide, d, FALL, q.wet ? -q.deep : q.deep); if (i < n && e < 0) { const o = f + i * 2; this.quad(o, o + 1, o + 3, o + 2); } } }
    free.forEach(star);
    if (s.light?.light.lit) {
      const l = s.light.light; for (const e of [0, 1]) { const f = this.points, n = 20; for (let i = 0; i <= n; i++) for (const w of [-1, 1]) { this.point(l.x, l.y, l.z, w, i / n, e * Math.PI, l.r, BEAM, 0); if (i < n && w < 0) { const o = f + i * 2; this.quad(o, o + 1, o + 3, o + 2); } } }
      const f = this.points; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.point(l.x, l.y, l.z, x, y, 1, 0, FLASH, 0); this.quad(f, f + 1, f + 2, f + 3);
    }
    for (const name of ["aAt", "aMore", "aKind"]) { const a = this.geometry.getAttribute(name) as BufferAttribute; a.addUpdateRange(0, this.points * a.itemSize); a.needsUpdate = true; }
    this.geometry.index!.addUpdateRange(0, this.corners); this.geometry.index!.needsUpdate = true;
  }
}


const VERTEX = PLACE_GLSL + AHEAD_GLSL + CALLS_GLSL + /* glsl */`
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
    p += z * min(1.0, d * 0.02) + (x * aMore.x + y * aMore.y) * size * (1.0 + 0.5 * calls(aAt)); vPos = p; vRim = d; vNormal.x = calls(aAt);
  } else if (vKind > 7.5) {
    vec3 z = (uEye - p) / d, x = normalize(cross(vec3(0.0, 1.0, 0.0), z));
    if (vKind < 8.5) { p += x * aMore.x * aMore.z * 0.42 + vec3(0.0, 1.0, 0.0) * aMore.y * aMore.z + turned(vec3(uTurn.z, 0.0, uTurn.w)) * aMore.y * aMore.y * aMore.z * 0.35; vRim = d; }
    else {
      // A spark: up, aside with the wind, and down again, each in its own time.
      float pace = 0.35 + 0.4 * fract(aMore.w * 7.7), c = uTime * pace + aMore.w * 9.0, a = fract(c), n = floor(c) + aKind.y * 17.0, turn = fract(sin(n * 12.99) * 437.5) * 6.283, up = 0.6 + 0.8 * fract(sin(n * 78.2) * 213.7);
      p += (vec3(cos(turn), 0.0, sin(turn)) * a * 0.55 + vec3(0.0, up * (2.2 * a - 1.9 * a * a), 0.0) + turned(vec3(uTurn.z, 0.0, uTurn.w)) * a * a * 0.8) * aMore.z;
      float size = max(0.045, d * 0.0011); p += (x * aMore.x + cross(z, x) * aMore.y) * size; vRim = 1.0 - a;
    }
    vPos = p;
  } else if (vKind < 4.5 && aKind.y > 1.5) {
    // The smoke of a great chimney, in clouds that swell as they go: the wind bends it over, and it climbs ever more slowly.
    float wide = aKind.y - 1.0, reach = wide > 1.5 ? 700.0 : wide > 0.85 ? 170.0 : 64.0, many = wide > 1.5 ? 26.0 : wide > 0.85 ? 12.0 : 8.0, own = floor(aMore.w), a = fract(own / many + fract(aMore.w) + uTime * (wide > 1.5 ? 0.0095 : wide > 0.85 ? 0.026 : 0.058)), go = reach * pow(a, 1.9), up = 1.9 * pow(go + 0.001, 0.667);
    vec3 wind = turned(vec3(uTurn.z, 0.0, uTurn.w)), off = cross(wind, vec3(0.0, 1.0, 0.0)), z = (uEye - p) / d, x = normalize(cross(vec3(0.0, 1.0, 0.0), z));
    p += wind * go + vec3(0.0, up * (1.0 + 0.10 * sin(own * 2.4)), 0.0) + off * (sin(own * 1.7) * 0.10 * up + sin(go * 0.021 - uTime * 0.12) * 0.05 * go);
    float size = max(wide * 1.4 + (wide > 0.85 ? 0.50 : 0.34) * up, d * 0.0018); p += (x * aMore.x + cross(z, x) * aMore.y) * size;
    vPos = p; vRim = 1.0 + wide; vOn.w = fract(own * 0.618) + 1.7; vNormal = vec3(go / reach, up, fract(own * 0.377));
  } else if (vKind < 4.5) {
    // (Steam from a kettle is gone after a few metres.)
    bool steam = aKind.y > 0.5; float a = aMore.y, h = a * a * (steam ? 4.5 : 62.0);
    vec3 wind = turned(vec3(uTurn.z, 0.0, uTurn.w));
    p += wind * (steam ? 1.6 * a * a : h * 0.10 + 26.0 * a * a * a) + vec3(0.0, h, 0.0) + cross(wind, vec3(0.0, 1.0, 0.0)) * (steam ? sin(h * 1.6 - uTime * 1.3 + aMore.w * 9.0) * 0.16 * a : sin(h * 0.10 - uTime * 0.35 + aMore.w * 9.0) * 1.6 * a);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uEye - p));
    p += side * aMore.x * max(steam ? 0.14 + 0.45 * a : 0.35 + h * 0.055, d * 0.0015); vPos = p; vOn.y = h;
  } else if (vKind > 5.5) {
    // The beams of the great lamp: bands that turn their flat side to the eye. Where one sweeps over whoever looks it is not seen from
    // within: then the lamp itself flares up, from ten kilometres away as from one.
    float a = uTime * ${TURNS.toFixed(7)} + (vKind < 6.5 ? aMore.z : 0.0); vec3 along = normalize(turned(vec3(cos(a), -0.010, sin(a)))), to = (uEye - p) / max(d, 1.0); float ahead = dot(along, to);
    if (vKind < 6.5) {
      float s = aMore.y * aMore.y * ${LONG}.0, wide = 0.8 + s * 0.021, off = d * sqrt(max(0.0, 1.0 - ahead * ahead));
      p += along * (aMore.w + s); vec3 side = cross(along, uEye - p); p += side / max(length(side), 1e-3) * aMore.x * max(wide, distance(p, uEye) * 0.0015); vPos = p;
      vOn = vec4(aMore.x, s, (0.55 + 1.1 * pow(0.5 + 0.5 * ahead, 5.0)) * (ahead > 0.0 ? smoothstep(0.4, 3.2, off / (1.6 + d * 0.021)) : 1.0), 0.0);
    } else {
      float flare = exp(-pow(acos(min(abs(ahead), 1.0)) / 0.085, 2.0)), size = max(2.6, d * 0.0034) * (1.0 + 0.9 * flare); vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), to)), y = cross(to, x);
      p += to * min(4.5, d * 0.3) + (x * aMore.x + y * aMore.y) * size; vPos = p; vRim = d; vOn = vec4(aMore.xy, flare, 0.0);
    }
  } else vPos = p;
  if (vKind > 2.5) p += (uEye - p) / d * ahead(p, uEye);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
#ifdef OVER
  vSeen = vec2(gl_Position.w, unveiled(p));
#endif
}
`;
const FRAGMENT = LIT_GLSL + PLACE_GLSL + CAST_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform vec4 uLit; uniform vec3 uSalt; uniform float uNight, uCold, uSoft, uAsh; uniform int uLevel; // uSoft: how much of light and shade on the ground is there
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
    vec3 stuff = vKind < 0.5 ? mix(mix(SAND, vec3(0.80, 0.785, 0.76), uSalt.z), vec3(0.150, 0.135, 0.125), uAsh) : vKind < 1.5 ? vec3(0.27, 0.215, 0.18) : vec3(0.40, 0.34, 0.28);
    stuff *= 0.75 + 0.5 * texture(uSkins, vec3((vKind < 1.5 && vKind > 0.5 ? vPos.xy : vPos.xz) / 23.0, ${STONE}.0)).a;
    vec3 light = stuff * uLit.rgb * uLit.w * vOn.w * vRim * 1.5 * seen;
    oColour = vec4((airLight(-V) * (1.0 - left(vPos, dist)) * dark + light * t) * uAt.w * uSoft, dark * uAt.w * uSoft);
    return;
  }
  if (vKind < 3.5) {
    float r = length(vOn.xy), slow = uCold > 0.5 ? 1.0 : 0.9 + 0.1 * sin(uTime * 5.0 + vOn.w * 40.0) * sin(uTime * 2.3 + vOn.w * 17.0);
    // Near by a faint haze round the lamp, from afar a star.
    float f = pow(max(0.0, 1.0 - r), 3.0) * 0.20 + smoothstep(0.32, 0.0, r) * mix(0.10, 1.2, smoothstep(150.0, 900.0, vRim));
    oColour = vec4(uLit.rgb * f * vOn.z * slow * (mix(0.05, 1.15, uNight) + 1.1 * vNormal.x) * mix(t, vec3(1.0), 0.3 * murk) * uAt.w, 0.0);
    oColour = DONE(oColour); return;
  }
  if (vKind > 5.5 && vKind < 7.5) {
    vec3 pale = mix(vec3(1.0, 0.83, 0.56), vec3(0.74, 0.86, 1.0), uCold) * uNight * uAt.w;
    if (vKind < 6.5) {
      // Haze drifts through it; it thins out as it gets wider.
      float mist = texture(uSkins, vec3(vOn.y * 0.0016 - uTime * 0.0030, vOn.x * 0.07 + vOn.y * 0.0005 + uTime * 0.0011, ${STONE}.0)).a, body = 1.0 - vOn.x * vOn.x;
      oColour = vec4(pale * t * body * body * vOn.z * (0.62 + 0.9 * mist) * 0.30 * exp(-vOn.y / 1250.0) / (1.0 + vOn.y * 0.0011) * smoothstep(${LONG}.0, ${(LONG * 0.7).toFixed(1)}, vOn.y) * mix(1.0, 2.6, smoothstep(2500.0, 9000.0, dist)), 0.0);
    } else {
      float r = length(vOn.xy), f = pow(max(0.0, 1.0 - r), 3.0) * 0.30 + smoothstep(0.30, 0.0, r) * mix(0.25, 1.0, smoothstep(200.0, 1500.0, vRim));
      oColour = vec4(pale * f * (0.75 + 1.9 * vOn.z) * mix(t, vec3(1.0), 0.35 * murk), 0.0);
    }
    oColour = DONE(oColour); return;
  }
  vec3 light = vec3(0.0); float a = 0.0;
  // (Behind a question about the whole haven: on Windows all cases that hang on a point's kind are worked out for every one.)
  if (uAsh > 0.5) { if (vKind > 7.5) {
    // Flames over an open furnace, and what flies out of it. They only shine.
    vec3 shine = vec3(3.0, 1.05, 0.20) * max(0.0, vRim) * 1.6;
    if (vKind < 8.5) {
      float y = vOn.y, n = texture(uSkins, vec3(vOn.x * 0.09 + vOn.w, y * 0.10 - uTime * 0.33, ${STONE}.0)).a, m = texture(uSkins, vec3(vOn.x * 0.23 - vOn.w, y * 0.21 - uTime * 0.62, ${STONE}.0)).a, r = abs(vOn.x + (n - 0.5) * 1.7 * y);
      float f = smoothstep(0.80 * (1.0 - y) + 0.06, 0.0, r) * smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.30, y + (m - 0.5) * 1.1); shine = mix(vec3(1.3, 0.20, 0.02), vec3(2.6, 1.10, 0.28), f) * f * 1.5;
    } else shine *= smoothstep(1.0, 0.2, length(vOn.xy));
    oColour = DONE(vec4(shine * t * uAt.w, 0.0)); return;
  }
  if (vKind < 4.5 && vRim > 1.5) {
    // Coal smoke: nearly black where it leaves the chimney, then brown, then a long grey veil. Each cloud is lit as if it were round.
    float r2 = dot(vOn.xy, vOn.xy), go = vNormal.x, turn = vNormal.z * 6.283 + uTime * 0.02 * (vNormal.z - 0.5), c = cos(turn), s = sin(turn); vec2 q = vec2(c * vOn.x - s * vOn.y, s * vOn.x + c * vOn.y);
    if (r2 >= 1.0) discard;
    float n = texture(uSkins, vec3(q * 0.075 + vOn.w, ${STONE}.0)).a * 0.55 + texture(uSkins, vec3(q * 0.21 - vOn.w * 3.0 - uTime * 0.004, ${STONE}.0)).a * 0.45, body = 1.0 - r2;
    a = smoothstep(0.30, 0.95, n + body * 0.62 - 0.14) * smoothstep(0.0, 0.7, body) * mix(0.66, 0.15, smoothstep(0.0, 0.40, go)) * (1.0 - smoothstep(0.45, 1.0, go)) * smoothstep(0.0, 0.004, go) * vOn.z;
    vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), V)), N = normalize(X * vOn.x + cross(V, X) * vOn.y + V * sqrt(body) + vec3(0.0, 1.0, 0.0) * (n - 0.5) * 1.5); float ahead = max(dot(-V, uLamp), 0.0);
    light = mix(vec3(0.060, 0.055, 0.052), vec3(0.215, 0.200, 0.190), smoothstep(0.0, 0.30, go)) * (uSunLight * reaches(vPos) * (0.10 + 0.62 * max(dot(N, uLamp) * 0.6 + 0.4, 0.0) + 0.5 * ahead * ahead * ahead * ahead * (1.0 - body)) + around(N * 0.6, 0.85));
    // From below the furnaces light it.
    light += uLit.rgb * (0.05 + 0.50 * uNight) * exp(-vNormal.y / 13.0) * (0.35 + 0.65 * max(-N.y, 0.0) + 0.5 * n) * vOn.z;
  } }
  bool great = vKind < 4.5 && vRim > 1.5;
  if (vKind < 4.5 && !great) {
    bool steam = vRim > 0.5;
    float h = vOn.y, n = texture(uSkins, steam ? vec3(vOn.x * 0.03 + vOn.w, h * 0.085 - uTime * 0.11, ${STONE}.0) : vec3(vOn.x * 0.05 + vOn.w, h * 0.011 - uTime * 0.014, ${STONE}.0)).a, body = max(1.0 - vOn.x * vOn.x, 0.0);
    a = steam ? body * smoothstep(0.38, 0.72, n + body * 0.22) * 0.65 * smoothstep(0.0, 0.25, h) * (1.0 - smoothstep(1.6, 4.4, h)) * vOn.z
      : body * smoothstep(0.30, 0.75, n + body * 0.25) * 0.55 * exp(-h / 26.0) * smoothstep(0.0, 2.0, h) * (1.0 - smoothstep(44.0, 62.0, h)) * vOn.z;
    a = clamp(a * mix(1.0, 1.8, smoothstep(600.0, 2500.0, dist)), 0.0, 0.8);
    light = (steam ? vec3(0.55, 0.53, 0.50) : vec3(0.34, 0.325, 0.31)) * (uSunLight * reaches(vPos) * 0.30 + around(vec3(0.0, 0.3, 0.0), 0.85));
  } else if (!great) {
    // Sand that runs over an edge in threads; or water, faster, and torn into drops the farther it falls.
    bool wet = vRim < 0.0;
    vec4 g = texture(uSkins, vec3(vOn.x * vOn.z * 0.16 + vOn.w * 7.0, (wet ? sqrt(vOn.y) * -vRim * 0.034 - uTime * 0.46 : vOn.y * vRim * 0.020 - uTime * 0.19), ${RUST}.0));
    float thread = texture(uSkins, vec3(vOn.x * vOn.z * 0.33 + vOn.w * 3.0, 0.3 + uTime * 0.004, ${RUST}.0)).a;
    a = smoothstep(0.42, 0.70, thread + 0.35 * (g.a - 0.5)) * (1.0 - vOn.x * vOn.x) * (0.75 - 0.45 * vOn.y) * smoothstep(0.0, 0.05, vOn.y);
    light = SAND * (uSunLight * reaches(vPos) * 0.35 + around(vec3(0.0, 0.5, 0.0), 0.8));
    if (wet) { a = clamp((1.0 - vOn.x * vOn.x) * (0.35 + 1.5 * smoothstep(0.36, 0.72, g.a + 0.25 * (thread - 0.5))) * mix(0.95, 0.42, vOn.y), 0.0, 0.9) * smoothstep(1.0, 0.93, vOn.y); light = vec3(0.70, 0.74, 0.75) * (uSunLight * reaches(vPos) * 0.30 + around(vec3(0.0, 0.4, 0.0), 0.85)); }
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
