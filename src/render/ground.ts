// The ground round the eye, worked out by the graphics card into textures: height, slopes, the
// nearest crest, how much sky a place sees, and how high the dunes stand before the sun.
//
// The last one is the trick behind the long soft shadows. For each place we keep how steeply one
// has to look up towards the sun's side to see over the dunes. A place is in the sun where the sun
// stands higher than that, so as the sun climbs or sinks nothing has to be worked out again, and
// the shadow's edge gets softer the further away its dune is, as it really does.
import { DataArrayTexture, HalfFloatType, LinearFilter, RepeatWrapping, RGBAFormat, WebGLArrayRenderTarget, type Texture, type WebGLRenderer } from "three";
import { CELLS, cellOf, createClipmap, FINE, POINTS, RINGS, type Clipmap, type Strip } from "./clipmap";
import { DUNES } from "./dunes.glsl";
import { drawInto, fill } from "./passes";

/** Metres between two data points of a ring. */
export const pointOf = (ring: number): number => cellOf(ring) / FINE;

const SIZES = /* glsl */`
const int POINTS = ${POINTS}, RINGS = ${RINGS};
uniform ivec2 uFirst;
uniform float uPoint;
// The place in the world that this data point stands for.
vec2 place() {
  ivec2 k = ivec2(gl_FragCoord.xy);
  return vec2(uFirst + ((k - uFirst) & (POINTS - 1))) * uPoint;
}
`;

const RELIEF = SIZES + DUNES + /* glsl */`
layout(location = 0) out vec4 oSlopes;
layout(location = 1) out vec4 oShape;

#define REACH max(0.5, uPoint * 0.5)
vec2 slopes(vec2 p, int which, int side, float fine) {
  Crest c;
  float e = REACH;
  return vec2(sand(p + vec2(e, 0), which, side, fine, c) - sand(p - vec2(e, 0), which, side, fine, c),
    sand(p + vec2(0, e), which, side, fine, c) - sand(p - vec2(0, e), which, side, fine, c)) / (2.0 * e);
}

void main() {
  vec2 p = place();
  float fine = 1.0 - smoothstep(4.0, 10.0, uPoint);
  Crest c;
  float h = sand(p, 0, 0, fine, c);
  // Close to a crest keep the slopes of both sides, as their middle and half their difference.
  float reach = min(3.0 * uPoint, c.which == 3 ? 10.0 : c.which == 2 ? 40.0 : 130.0);
  // (Halfway between two crests neither of them counts, or an edge would show where there is none.)
  float w = (1.0 - smoothstep(0.66 * reach, reach, abs(c.near))) * smoothstep(0.3, 1.8, (abs(c.next) - abs(c.near)) / uPoint);
  if (w > 0.0) {
    vec2 up = slopes(p, c.which, -1, fine), lee = slopes(p, c.which, 1, fine);
    vec2 jump = (lee - up) * 0.5 * w;
    float s = c.near > 0.0 ? 1.0 : -1.0;
    vec2 own = abs(c.near) > 1.3 * REACH ? slopes(p, 0, 0, fine) : s > 0.0 ? lee : up;
    oSlopes = vec4(own - s * jump, jump);
  } else {
    oSlopes = vec4(slopes(p, 0, 0, fine), 0.0, 0.0);
  }
  // Whole metres and the rest apart: together they are exact to half a millimetre, and both can be
  // read between two points on every phone.
  oShape = vec4(floor(h), h - floor(h), clamp(c.near / (4.0 * uPoint), -1.0, 1.0), 1.0);
}
`;

const LIGHT = SIZES + /* glsl */`
uniform sampler2DArray uShape, uSlopes;
uniform int uRing;
uniform vec4 uHeld[RINGS]; // middle of what each ring holds, half its width, metres per point
uniform vec2 uSunA, uSunB;
layout(location = 0) out vec4 oLight;

float height(vec2 p, float t) {
  int m = min(uRing + max(0, int(log2(t / (uPoint * 24.0)))), RINGS - 1);
  for (int k = 0; k < 3; k++) {
    vec2 d = abs(p - uHeld[m].xy);
    if (max(d.x, d.y) < uHeld[m].z || m == RINGS - 1) break;
    m++;
  }
  vec2 h = textureLod(uShape, vec3((p / uHeld[m].w + 0.5) / float(POINTS), float(m)), 0.0).xy;
  return h.x + h.y;
}

// The same with the edges of crests kept sharp: seen from both sides, the lower one counts.
float sharp(vec2 p, float t) {
  if (uRing > 2 || t > uPoint * 70.0) return height(p, t);
  vec2 g = p / uPoint, f = floor(g);
  if (max(abs(p.x - uHeld[uRing].x), abs(p.y - uHeld[uRing].y)) > uHeld[uRing].z) return height(p, t);
  vec2 up = vec2(0.0), lee = vec2(0.0);
  g -= f;
  for (int i = 0; i < 4; i++) {
    ivec2 c = ivec2(i & 1, i >> 1);
    ivec3 k = ivec3((ivec2(f) + c) & (POINTS - 1), uRing);
    vec4 shape = texelFetch(uShape, k, 0), s = texelFetch(uSlopes, k, 0);
    vec2 w = mix(1.0 - g, g, vec2(c));
    bool behind = shape.z > 0.0 && dot(s.zw, s.zw) > 1e-3;
    float a = w.x * w.y + 1e-4, h = shape.x + shape.y + dot(behind ? s.xy + s.zw : s.xy - s.zw, (g - vec2(c)) * uPoint);
    if (behind) lee += vec2(h, 1.0) * a; else up += vec2(h, 1.0) * a;
  }
  if (up.y == 0.0) return lee.x / lee.y;
  if (lee.y == 0.0) return up.x / up.y;
  return min(up.x / up.y, lee.x / lee.y);
}

float horizon(vec2 p, float h, vec2 d) {
  float best = -1.0, at = uPoint, t = uPoint;
  for (int i = 0; i < 38 && t < 7000.0; i++) {
    float s = (height(p + d * t, t) - h) / t;
    if (s > best) { best = s; at = t; }
    t = t * 1.24 + uPoint * 0.5;
  }
  // Look closer round the highest point, or the edges of far shadows would come out in steps.
  float a = max(uPoint, (at - uPoint * 0.5) / 1.24), b = at * 1.24 + uPoint * 0.5;
  for (int i = 0; i < 6; i++) {
    float u = mix(a, b, 0.382), v = mix(a, b, 0.618);
    float su = (sharp(p + d * u, at) - h) / u, sv = (sharp(p + d * v, at) - h) / v;
    if (su > sv) b = v; else a = u;
    best = max(best, max(su, sv));
  }
  return best;
}

void main() {
  vec2 p = place();
  ivec3 k = ivec3(ivec2(gl_FragCoord.xy), uRing);
  vec4 shape = texelFetch(uShape, k, 0);
  float h = shape.x + shape.y;
  float sky = 0.0;
#ifdef WHOLE
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.5) * 0.7853981633974483;
    vec2 d = vec2(cos(a), sin(a));
    float s = 0.0, t = uPoint * 2.0;
    for (int j = 0; j < 7; j++) { s = max(s, (height(p + d * t, t * 4.0) - h) / t); t *= 2.6; }
    sky += 0.125 / (1.0 + s * s);
  }
  oLight = vec4(horizon(p, h, uSunA), horizon(p, h, uSunB), sky, shape.z);
#else
  // Only one of the two horizons is written, see "aim".
  oLight = vec4(horizon(p, h, uSunA));
#endif
}
`;

export interface Ground {
  map: Clipmap;
  /** Slopes: middle of both sides of the nearest crest (xy), half their difference (zw). */
  slopes: Texture;
  /** Height in whole metres and the rest (xy), distance to the nearest crest (z). */
  shape: Texture;
  /** Horizon towards the two sun directions (xy), open sky (z), distance to the crest (w). */
  light: Texture;
  /** Which horizon counts: 0 the first, 1 the second. */
  blend: number;
  /** The finest ring that is ready. */
  finest: number;
  follow(eyeX: number, eyeZ: number, most: number): number;
  /** The light comes from this direction now (angle in the ground's plane). True while still at work. */
  aim(angle: number): boolean;
  /** Everything was lost: start again. */
  lost(): void;
  heights(ring: number): Float32Array;
  dispose(): void;
}

/** How far the sun moves on before the next horizon is worked out. */
const SUN_STEP = 1.5 * Math.PI / 180;
/** A ring's horizon is worked out again in this many slices, one a frame. */
const SLICES = 4;

function target(count: number): WebGLArrayRenderTarget {
  const t = new WebGLArrayRenderTarget(POINTS, POINTS, RINGS, { count, depthBuffer: false, type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: false });
  // Three.js makes only the first of several textures a layered one.
  for (let i = 1; i < count; i++) {
    const layered = new DataArrayTexture(null, POINTS, POINTS, RINGS);
    layered.type = HalfFloatType; layered.format = RGBAFormat;
    layered.minFilter = layered.magFilter = LinearFilter;
    layered.wrapS = layered.wrapT = RepeatWrapping;
    layered.isRenderTargetTexture = true;
    (layered as unknown as { renderTarget: unknown }).renderTarget = t;
    t.textures[i] = layered;
  }
  t.scissorTest = true;
  return t;
}

export function createGround(renderer: WebGLRenderer): Ground {
  const map = createClipmap();
  const relief = target(2), lit = target(1);
  const first = { value: [0, 0] as number[] }, point = { value: 1 }, ring = { value: 0 };
  const held = { value: new Float32Array(RINGS * 4) };
  const sunA = { value: [1, 0] }, sunB = { value: [1, 0] };
  const shape = { value: relief.textures[1] };
  const reliefPass = fill(RELIEF, { uFirst: first, uPoint: point });
  const lightUniforms = { uFirst: first, uPoint: point, uShape: shape, uSlopes: { value: relief.textures[0] }, uRing: ring, uHeld: held, uSunA: sunA, uSunB: sunB };
  const wholePass = fill(LIGHT, lightUniforms, { WHOLE: 1 }), horizonPass = fill(LIGHT, lightUniforms);

  // The two horizons belong to these angles. The sun is between them, or just past the newer one.
  const angles = [0, 0];
  let newer = 1, aimed = false, job = -1;

  const setSun = (u: { value: number[] }, a: number): void => { u.value = [Math.cos(a), Math.sin(a)]; };

  function prepare(s: Strip, t: WebGLArrayRenderTarget): void {
    const r = map.rings[s.ring];
    first.value = [r.x * FINE, r.z * FINE];
    point.value = pointOf(s.ring);
    ring.value = s.ring;
    t.scissor.set(s.x, s.z, s.w, s.h);
  }

  function hold(): void {
    map.rings.forEach((r, i) => {
      const c = cellOf(i);
      held.value.set([(r.x + CELLS / 2) * c, (r.z + CELLS / 2) * c, r.empty ? -1 : (CELLS / 2 - 1.5) * c, pointOf(i)], i * 4);
    });
  }

  /** Works one of the two horizons out again for a slice of a ring. */
  function horizon(slot: number, s: Strip): void {
    const gl = renderer.getContext();
    setSun(sunA, angles[slot]);
    prepare(s, lit);
    renderer.state.buffers.color.setMask(true);
    gl.colorMask(slot === 0, slot === 1, false, false);
    drawInto(renderer, lit, horizonPass, s.ring);
    gl.colorMask(true, true, true, true);
  }

  const ground: Ground = {
    map, slopes: relief.textures[0], shape: relief.textures[1], light: lit.texture, blend: 1, finest: RINGS - 1,
    follow(eyeX, eyeZ, most) {
      const strips = map.follow(eyeX, eyeZ, most);
      if (strips.length) {
        // The relief of all strips first: the light looks across several rings.
        for (const s of strips) { prepare(s, relief); drawInto(renderer, relief, reliefPass, s.ring); }
        hold();
        setSun(sunA, angles[0]); setSun(sunB, angles[1]);
        for (const s of strips) { prepare(s, lit); drawInto(renderer, lit, wholePass, s.ring); }
      }
      ground.finest = Math.max(0, map.rings.findIndex((r) => !r.empty));
      return strips.length;
    },
    aim(angle) {
      const past = (a: number, b: number): number => { const d = (a - b) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
      const off = past(angle, angles[newer]);
      if (!aimed) {
        angles[0] = angles[1] = angle;
        aimed = true; job = -1; ground.blend = newer;
        return false;
      }
      const settled = Math.abs(ground.blend - newer) < 1e-3;
      if (job < 0 && (settled || Math.abs(off) > 4 * SUN_STEP) && Math.abs(off) > 0.02 * SUN_STEP) {
        // The light has reached the newer horizon. The older one is not seen now: aim it ahead. If
        // the light has jumped somewhere else, aim it right there and fade over once it is ready.
        const older = 1 - newer;
        angles[older] = Math.abs(off) > 4 * SUN_STEP ? angle : angles[newer] + Math.sign(off) * SUN_STEP;
        if (!settled) ground.blend = newer;
        newer = older; job = 0;
      }
      if (job >= 0 && job < RINGS * SLICES) {
        const i = Math.floor(job / SLICES), h = POINTS / SLICES;
        if (!map.rings[i].empty) horizon(newer, { ring: i, x: 0, z: (job % SLICES) * h, w: POINTS, h });
        if (++job < RINGS * SLICES) return true;
        job = -1;
      }
      const older = 1 - newer, span = past(angles[newer], angles[older]);
      const want = Math.abs(span) < 1e-6 ? 1 : Math.min(1, Math.max(0, past(angle, angles[older]) / span));
      const share = newer === 1 ? want : 1 - want, most = Math.abs(span) > 2 * SUN_STEP ? 0.05 : 0.02;
      ground.blend += Math.max(-most, Math.min(most, share - ground.blend));
      return false;
    },
    lost() { map.clear(); job = -1; ground.finest = RINGS - 1; },
    heights(i) {
      // Only for checking: reads one ring's heights back, in the order of its layer.
      const gl = renderer.getContext() as WebGL2RenderingContext;
      renderer.setRenderTarget(relief, i);
      gl.readBuffer(gl.COLOR_ATTACHMENT1);
      const raw = new Float32Array(POINTS * POINTS * 4), out = new Float32Array(POINTS * POINTS);
      gl.readPixels(0, 0, POINTS, POINTS, gl.RGBA, gl.FLOAT, raw);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      renderer.setRenderTarget(null);
      for (let k = 0; k < out.length; k++) out[k] = raw[k * 4] + raw[k * 4 + 1];
      return out;
    },
    dispose() { relief.dispose(); lit.dispose(); reliefPass.dispose(); wholePass.dispose(); horizonPass.dispose(); },
  };
  return ground;
}
