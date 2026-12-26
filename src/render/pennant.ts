// The pennants friends know each other by: a long narrow ribbon of cloth at the tail of every aircraft, in one of four colours.
//
// Close by it is six metres of worn linen that the air beats and twists; farther away it gets longer, wider and brighter, so that
// it always remains a stroke of colour and never a flicker between the pixels. Each is towed like a chain: what the tail has
// flown, the cloth flies after it. One draw for all of them, one small shader; the cloth is worked out on the processor.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, GLSL3, Mesh, ShaderMaterial, Vector3, type IUniform, type PerspectiveCamera, type WebGLRenderer } from "three";
import { WIND, WIND_SPEED } from "../world/dunes";
import { LIT_GLSL } from "./rocks/lit.glsl";

/** A light one, a dark one, a warm one and a cold one. They differ in brightness as much as in colour, so that nobody needs to see colours to
 * tell them apart. For whatever else shows whose it is as well: scarves, names, marks at the edge of the screen. */
export const PENNANT_COLOURS = [0xfae048, 0x521f86, 0xbe2610, 0x2a9fe6] as const;

/** As many as there can be at once, metres of cloth, half its width at the staff, links of the chain it is towed as, and rows of points it is drawn with. */
const MOST = 4, LONG = 6, HALF = 0.17, LINKS = 13, ROWS = 34;
const COLS = 3, EACH = ROWS * COLS;
/** How fast it would fall in still air (m/s): against the wind that blows along it this says how it hangs. */
const FALL = 2.6;

export interface Towed {
  /** Where it is made fast, in the world, and how that moves (m/s). */
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Which of `PENNANT_COLOURS`. */
  colour: number;
}
export interface Pennants {
  mesh: Mesh;
  /** Each keeps its place in the list for as long as it is there. */
  show(all: readonly Towed[], origin: { x: number; z: number }, camera: PerspectiveCamera, t: number, dt: number): void;
  dispose(): void;
}

const VERTEX = /* glsl */`
in vec3 aWide, aAlong; in vec3 aHow; // half its width, sideways; the way it runs; how far along (0 to 1), which edge (-1 to 1), whose
uniform vec3 uEye; uniform float uPoint;
out vec3 vPos, vNormal, vAlong; out vec2 vAt; out float vFar; flat out int vWhose;
void main() {
  vec3 to = uEye - position; float far = max(length(to), 0.1); to /= far;
  // Never thinner on the screen than a pixel and a half, and somewhat more than that where it is all one sees.
  vec3 across = cross(aAlong, to); float lies = length(across); across /= max(lies, 1e-3);
  float broad = dot(aWide, across), least = far * uPoint * mix(0.8, 1.35, smoothstep(300.0, 1200.0, far)), thin = clamp(1.0 - abs(broad) / least, 0.0, 1.0);
  vec3 p = position + mix(aWide, across * (broad < 0.0 ? -least : least), thin) * aHow.y;
  vPos = p; vNormal = cross(aAlong, aWide); vAlong = aAlong; vAt = aHow.xy; vFar = far; vWhose = int(aHow.z + 0.5);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform vec3 uDye[${MOST}]; uniform float uNight;
in vec3 vPos, vNormal, vAlong; in vec2 vAt; in float vFar; flat in int vWhose;
out vec4 oColour;
float die(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + float(vWhose) * 3.7) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(die(i), die(i + vec2(1, 0)), f.x), mix(die(i + vec2(0, 1)), die(i + 1.0), f.x), f.y); }
void main() {
  float near = 1.0 - smoothstep(25.0, 90.0, vFar), s = vAt.x, side = vAt.y, metres = s * ${LONG.toFixed(1)};
  if (near > 0.0) {
    // The end is beaten to threads, the edges have small tears.
    float thread = die(vec2(floor(side * 15.0), 3.0)), end = 1.0 - near * (0.012 + 0.075 * thread * thread + 0.05 * soft(vec2(side * 2.3 + 7.0, 1.0)));
    float bite = soft(vec2(metres * 2.2, side > 0.0 ? 11.0 : 23.0));
    if (s > end || (s > end - 0.05 * near && fract(side * 15.0) < 0.35) || abs(side) > 1.0 - near * (0.02 + 0.55 * smoothstep(0.72, 0.95, bite) * smoothstep(0.15, 0.8, s))) discard;
  }
  vec3 V = normalize(uEye - vPos), N = normalize(vNormal + 1e-5); if (dot(N, V) < 0.0) N = -N;
  vec3 dye = uDye[vWhose];
  // Bleached by the sun and grey with dust, more so towards the end and along the edges; a hem, a seam now and then, a patch, and the weave from close by.
  float worn = soft(vec2(metres * 1.3, side * 1.5)) * 0.55 + soft(vec2(metres * 6.0, side * 3.0)) * 0.45, grey = dot(dye, vec3(0.3, 0.55, 0.15)), rub = smoothstep(0.55, 1.0, abs(side) + 0.35 * (worn - 0.5));
  dye = mix(dye, mix(vec3(grey), vec3(0.60, 0.50, 0.39), 0.6), near * (0.10 + 0.30 * smoothstep(0.38, 0.75, worn) * (0.35 + 0.65 * s) + 0.16 * rub));
  float hem = smoothstep(0.80, 0.83, abs(side)) * (1.0 - smoothstep(0.83, 0.86, abs(side))), seam = 1.0 - smoothstep(0.0, 0.014, abs(fract(metres / 1.9 + 0.3) - 0.5) * 1.9), close = 1.0 - smoothstep(3.0, 14.0, vFar);
  dye *= 1.0 - near * (0.34 * hem + 0.34 * seam + 0.30 * smoothstep(0.48, 0.30, worn));
  dye *= 1.0 + 0.055 * close * (sin(metres * 420.0) + sin(side * 75.0)) + 0.22 * close * (soft(vec2(metres * 60.0, side * 2.0)) + soft(vec2(metres * 3.0, side * 26.0)) - 1.0);
  // Small creases, most of them slanting off from where it is pulled.
  float fold = metres * 5.0 + side * 1.7;
  vec2 crease = vec2(soft(vec2(fold + 0.06, side * 1.3)) - soft(vec2(fold - 0.06, side * 1.3)), soft(vec2(fold, side * 1.3 + 0.1)) - soft(vec2(fold, side * 1.3 - 0.1)));
  N = normalize(N + near * (normalize(vAlong + 1e-5) * crease.x * 2.6 + normalize(cross(N, vAlong) + 1e-5) * crease.y * 1.3));
  // Thin cloth: what shines on its other side comes through in its own colour.
  float free = reaches(vPos), nl = dot(N, uLamp), front = max(nl, 0.0), back = max(-nl, 0.0);
  vec3 lit = uSunLight * free * (front * 0.86 + back * 0.46 * mix(vec3(1.0), dye, 0.6)) + around(N, 1.0) * 0.8 + around(-N, 1.0) * 0.3;
  // Where only a stroke of it is left, it is all in the light.
  float far = smoothstep(120.0, 900.0, vFar);
  lit = mix(lit, uSunLight * free * 0.72 + around(vec3(0.0, 1.0, 0.0), 1.0) * 1.2, far * 0.85);
  // By night the lamp at the stern shines on it.
  vec3 c = dye * (lit + uNight * vec3(0.055, 0.050, 0.044) * (1.0 + 1.2 * far));
  oColour = vec4(through(c, vPos, V, vFar * mix(1.0, 0.5, far)), 1.0);
}`;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const linear = (c: number): number => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

/** One of them: its links in the world, the way its edge points where it is made fast, how far its waves have run. */
interface Chain { at: Float64Array; wx: number; wy: number; wz: number; run: number; blow: number; there: boolean }

/** Takes the light of the landscape (the stage's `uniforms`). */
export function createPennants(uniforms: Record<string, IUniform>): Pennants {
  const place = new Float32Array(MOST * EACH * 3), wide = new Float32Array(MOST * EACH * 3), along = new Float32Array(MOST * EACH * 3), how = new Float32Array(MOST * EACH * 3);
  const geometry = new BufferGeometry(), index: number[] = [];
  const moving = [["position", place], ["aWide", wide], ["aAlong", along], ["aHow", how]].map(([name, a]) => { const b = new BufferAttribute(a as Float32Array, 3).setUsage(DynamicDrawUsage); geometry.setAttribute(name as string, b); return b; });
  for (let n = 0; n < MOST; n++) for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const a = n * EACH + r * COLS + c, b = a + COLS; index.push(a, b, a + 1, a + 1, b, b + 1); }
  geometry.setIndex(index); geometry.setDrawRange(0, 0);
  const eye = { value: new Vector3() }, point = { value: 0.001 };
  const material = new ShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { ...uniforms, uEye: eye, uPoint: point, uDye: { value: PENNANT_COLOURS.map((c) => new Vector3(linear(c >> 16), linear(c >> 8 & 255), linear(c & 255))) } },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false;
  const seen = new Vector3();
  mesh.onBeforeRender = (renderer: WebGLRenderer, _s, camera) => {
    const target = renderer.getRenderTarget(), high = target ? target.height : renderer.getDrawingBufferSize(seen as never).y;
    point.value = 2 / ((camera as PerspectiveCamera).projectionMatrix.elements[5] * Math.max(1, high)); material.uniformsNeedUpdate = true;
  };

  const chains: Chain[] = Array.from({ length: MOST }, () => ({ at: new Float64Array(LINKS * 3), wx: 0, wy: 1, wz: 0, run: 0, blow: 0, there: false }));
  // The middle line of one, row by row, before the wind beats it: places, and the way it runs.
  const line = new Float64Array(ROWS * 3), way = new Float64Array(ROWS * 3);

  /** Tows it on, each link `step` metres from the one before. */
  function tow(c: Chain, f: Towed, step: number, wx: number, wz: number, dt: number): void {
    const { at } = c, speed = Math.hypot(f.vx, f.vy, f.vz), leapt = Math.hypot(f.x - at[0], f.y - at[1], f.z - at[2]) > 25 + 3 * speed * dt;
    if (!c.there || leapt) {
      // (New, or put somewhere else: straight behind it, or down.)
      const k = speed > 4 ? 1 / speed : 0;
      for (let i = 0; i < LINKS; i++) { at[i * 3] = f.x - f.vx * k * step * i; at[i * 3 + 1] = f.y - (k ? f.vy * k : 1) * step * i; at[i * 3 + 2] = f.z - f.vz * k * step * i; }
      c.there = true;
    }
    at[0] = f.x; at[1] = f.y; at[2] = f.z;
    for (let i = 3; i < LINKS * 3; i += 3) {
      const x = at[i] + wx * dt - at[i - 3], y = at[i + 1] - FALL * dt - at[i - 2], z = at[i + 2] + wz * dt - at[i - 1], l = step / Math.max(1e-6, Math.hypot(x, y, z));
      at[i] = at[i - 3] + x * l; at[i + 1] = at[i - 2] + y * l; at[i + 2] = at[i - 1] + z * l;
    }
  }

  /** Lays the cloth along its chain. `large`: how many times its true size it is drawn. */
  function lay(c: Chain, n: number, colour: number, large: number, origin: { x: number; z: number }): void {
    const { at } = c;
    for (let r = 0; r < ROWS; r++) {
      // Through the four links round this place.
      const q = r / (ROWS - 1) * (LINKS - 1), i = Math.min(LINKS - 2, Math.floor(q)), u = q - i, a = Math.max(0, i - 1) * 3, b = i * 3, d = (i + 1) * 3, e = Math.min(LINKS - 1, i + 2) * 3;
      const wa = ((2 - u) * u - 1) * u / 2, wb = ((3 * u - 5) * u * u + 2) / 2, wd = ((4 - 3 * u) * u + 1) * u / 2, we = (u - 1) * u * u / 2;
      for (let k = 0; k < 3; k++) line[r * 3 + k] = wa * at[a + k] + wb * at[b + k] + wd * at[d + k] + we * at[e + k] - (k === 0 ? origin.x : k === 2 ? origin.z : 0);
    }
    const lead = (r: number): void => {
      const a = Math.max(0, r - 1) * 3, b = Math.min(ROWS - 1, r + 1) * 3, x = line[b] - line[a], y = line[b + 1] - line[a + 1], z = line[b + 2] - line[a + 2], l = 1 / Math.max(1e-6, Math.hypot(x, y, z));
      way[r * 3] = x * l; way[r * 3 + 1] = y * l; way[r * 3 + 2] = z * l;
    };
    for (let r = 0; r < ROWS; r++) lead(r);
    // Its edge stands upright where it can, and keeps the way it had where not (straight up or down there is no upright).
    let x = c.wx, y = c.wy + 0.06, z = c.wz;
    const square = (r: number): void => { const p = way[r * 3], q = way[r * 3 + 1], s = way[r * 3 + 2], o = x * p + y * q + z * s; x -= p * o; y -= q * o; z -= s * o; const l = 1 / Math.max(1e-6, Math.hypot(x, y, z)); x *= l; y *= l; z *= l; };
    square(0); c.wx = x; c.wy = y; c.wz = z;
    const beat = c.blow, { run } = c, seed = n * 1.7;
    for (let r = 0; r < ROWS; r++) {
      square(r);
      const s = r / (ROWS - 1), p = way[r * 3], q = way[r * 3 + 1], w = way[r * 3 + 2], nx = q * z - w * y, ny = w * x - p * z, nz = p * y - q * x;
      // (Its first piece runs together to the cord it is tied on by.) Waves run along it and grow; it is thrown to both sides, less up and down, and turns about itself.
      const free = Math.min(1, s * 5) * (0.18 + 0.82 * s), high = LONG * large * beat * free;
      const to = high * (0.044 * Math.sin(s * 15.5 - run + seed) + 0.021 * Math.sin(s * 29 - run * 1.63 + seed * 2.1) + 0.03 * Math.sin(s * 6.1 - run * 0.41 + seed));
      const up = high * (0.022 * Math.sin(s * 12.2 - run * 0.83 + 1.9 + seed) + 0.012 * Math.sin(s * 24 - run * 1.41 + seed));
      const turn = (0.25 + 0.75 * beat) * Math.min(1, s * 4) * (0.75 * Math.sin(s * 7.4 - run * 0.52 + seed) + 0.55 * Math.sin(s * 3.1 - run * 0.19 + 2.2 * seed)), ct = Math.cos(turn), st = Math.sin(turn);
      const half = HALF * Math.sqrt(large) * (1 - 0.42 * s) * (r ? 1 : 0.14), bx = (x * ct + nx * st) * half, by = (y * ct + ny * st) * half, bz = (z * ct + nz * st) * half;
      const cx = line[r * 3] + nx * to + x * up, cy = line[r * 3 + 1] + ny * to + y * up, cz = line[r * 3 + 2] + nz * to + z * up;
      // It is hollow like a sail, now to one side and now to the other.
      const deep = 0.2 * half * beat * Math.sin(s * 15.5 - run + seed + 0.8);
      for (let k = 0; k < COLS; k++) {
        const v = (n * EACH + r * COLS + k) * 3, bulge = k === 1 ? deep / half : 0;
        place[v] = cx + (nx * ct - x * st) * bulge * half; place[v + 1] = cy + (ny * ct - y * st) * bulge * half; place[v + 2] = cz + (nz * ct - z * st) * bulge * half;
        wide[v] = bx; wide[v + 1] = by; wide[v + 2] = bz;
        how[v] = s; how[v + 1] = k - 1; how[v + 2] = colour;
      }
    }
    // The way it runs once it is beaten, for its light.
    for (let r = 0; r < ROWS; r++) {
      const a = (n * EACH + Math.max(0, r - 1) * COLS + 1) * 3, b = (n * EACH + Math.min(ROWS - 1, r + 1) * COLS + 1) * 3, p = place[b] - place[a], q = place[b + 1] - place[a + 1], w = place[b + 2] - place[a + 2], l = 1 / Math.max(1e-6, Math.hypot(p, q, w));
      for (let k = 0; k < COLS; k++) { const v = (n * EACH + r * COLS + k) * 3; along[v] = p * l; along[v + 1] = q * l; along[v + 2] = w * l; }
    }
  }

  return {
    mesh,
    show(all, origin, camera, t, dt) {
      eye.value.copy(camera.position);
      const many = Math.min(MOST, all.length), step = clamp(dt, 0, 0.1), gust = WIND_SPEED * (0.45 + 0.2 * Math.sin(t * 0.7) + 0.12 * Math.sin(t * 1.9)), wx = WIND.x * gust, wz = WIND.z * gust;
      for (let n = 0; n < MOST; n++) {
        const c = chains[n];
        if (n >= many) { c.there = false; continue; }
        const f = all[n], far = Math.hypot(f.x - origin.x - eye.value.x, f.y - eye.value.y, f.z - origin.z - eye.value.z);
        // (As a stroke it has to be long enough to be a stroke. It only ever shrinks as it comes nearer.)
        const large = Math.max(1, (far / 150) ** 0.72), air = Math.hypot(f.vx - wx, f.vy, f.vz - wz);
        c.blow += (clamp(0.16 + air / 34, 0, 1.15) - c.blow) * (c.there ? 1 - Math.exp(-4 * step) : 1);
        c.run += step * Math.min(46, 5 + 1.05 * air) / Math.sqrt(large);
        if (c.run > 1e4) c.run -= 200 * Math.PI * 7;
        if (step > 0 || !c.there) tow(c, f, LONG * large / (LINKS - 1), wx, wz, step);
        lay(c, n, clamp(f.colour, 0, MOST - 1), large, origin);
      }
      mesh.visible = many > 0;
      geometry.setDrawRange(0, many * (ROWS - 1) * (COLS - 1) * 6);
      if (many) for (const a of moving) { a.clearUpdateRanges(); a.addUpdateRange(0, many * EACH * 3); a.needsUpdate = true; }
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
