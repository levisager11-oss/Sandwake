// The wall itself: a net of points that follows the front, pushed out into billows, and a surface
// that gets finer and finer billows, soft edges and light in the folds from the same block of domes.
import { BufferGeometry, CustomBlending, Float32BufferAttribute, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from "three";
import { HAZE_GLSL } from "../sky";
import { STORM_AIR_GLSL } from "./air.glsl";
import { LEAN, STEEPEST } from "./billows";
import { CROWN, HANG, REACH, rowAt, STAND, TILES } from "./front";

/** The wall is no longer drawn when the eye is this far before it (m), or nearer. */
export const GONE = -6;
/** Its back is drawn when the eye is nearer than this (m): then one looks past its edge into the storm. */
export const BEHIND = 70;

const f = (n: number): string => Number.isInteger(n) ? n + ".0" : String(n);

/** Shared by both shaders: one look into the block of domes. */
const LOOK = /* glsl */`
precision highp sampler3D;
uniform sampler3D uBillow;
uniform vec3 uShift[4]; // where each layer's slice lies now
// p: metres across and up the wall.
vec3 slice(vec2 p, int layer, float tile) {
  vec2 q = p / tile;
  return vec3(q, dot(q, vec2(${LEAN.join(", ")}))) + uShift[layer];
}
`;

const VERTEX = LOOK + /* glsl */`
uniform sampler2D uFront;
uniform vec3 uFoot;    // the storm's line at the eye's place along it, in the scene
uniform vec4 uWay;     // direction it moves (xy: x and z), slope of the net's columns near the eye, roll
uniform vec3 uEye;
uniform float uMean;
out vec3 vPos, vOut, vUp;
out vec2 vSkin;        // metres across and up the skin of the wall
out vec2 vRise;        // height over the sand, and metres along the wall from the eye
out float vCrown, vSky; // share of the outline; whether there is sky behind an edge

void main() {
  int i = int(position.x);
  vec4 c = texelFetch(uFront, ivec2(i, 0), 0);
  float turn = texelFetch(uFront, ivec2(i, 1), 0).x, s = position.y, r = 1.0 - s;
  vec3 F = vec3(uWay.x, 0.0, uWay.y), C = vec3(-uWay.y, 0.0, uWay.x);
  // The outline: up from the sand, leaning back more and more, over the crown and away.
  float foot = c.z - 30.0, y = foot + (c.w - foot) * (1.0 - pow(r, 1.75));
  float lean = 90.0 * pow(max(y, 0.0) / 420.0, 1.5), crown = ${f(CROWN)} * pow(s, 5.0);
  float dy = (c.w - foot) * 1.75 * pow(r, 0.75) + 1.0, dl = -90.0 * 1.5 / 420.0 * sqrt(max(y, 0.0) / 420.0) * dy - ${f(CROWN * 5)} * pow(s, 4.0);
  vec3 up = normalize(vec3(0.0, dy, 0.0) + F * dl), n = normalize(F * dy - vec3(0.0, dl, 0.0) - C * dy * turn);
  vec3 p = uFoot + C * c.x + F * (c.y - lean - crown) + vec3(0.0, y, 0.0);
  vSkin = vec2(c.x, y + lean + crown);

  float high = smoothstep(${f(STAND.from)}, ${f(STAND.to)}, y);
  // Billows. Those too small for the net's points here are left to the surface.
  float wide = uWay.z * sqrt(1.0 + c.x * c.x * uWay.w);
  vec2 h = vec2(textureLod(uBillow, slice(vSkin, 0, ${f(TILES[0])}), 0.0).r, textureLod(uBillow, slice(vSkin, 1, ${f(TILES[1])}), 0.0).r) - uMean;
  h *= mix(vec2(${STAND.low.map(f).join(", ")}), vec2(${STAND.high.map(f).join(", ")}), high) * vec2(1.0, 1.0 - smoothstep(20.0, 60.0, wide));
  float o = h.x + h.y;
  p += n * o - up * o * ${f(HANG)};

  vPos = p; vOut = n; vUp = up; vRise = vec2(p.y - c.z, c.x); vCrown = s;
  // Follow the ray on past this point: does it clear the top, or end in the wall further up?
  vec3 d = p - uEye;
  float on = 90.0 * pow(c.w / 420.0, 1.5) + 120.0 - lean - crown;
  vSky = smoothstep(c.w - 190.0, c.w - 30.0, y + max(on, 0.0) * d.y / max(-dot(d, F), 0.04 * length(d)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = HAZE_GLSL + STORM_AIR_GLSL + LOOK + /* glsl */`
uniform vec3 uEye, uLamp, uSunLight, uBounce, uSky0, uSkyX, uSkyY, uSkyZ;
uniform float uMean;
in vec3 vPos, vOut, vUp;
in vec2 vSkin, vRise;
in float vCrown, vSky;
out vec4 oColour;

void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist, n = normalize(vOut), up = normalize(vUp - n * dot(vUp, n)), side = cross(n, up);
  float high = smoothstep(${f(STAND.from)}, ${f(STAND.to)}, vPos.y);
  vec2 stand = mix(vec2(${STAND.low.map(f).join(", ")}), vec2(${STAND.high.map(f).join(", ")}), high);

  vec4 a = texture(uBillow, slice(vSkin, 0, ${f(TILES[0])})), b = texture(uBillow, slice(vSkin, 1, ${f(TILES[1])}));
  // How the drawn shape leans, exactly as the points were moved.
  vec2 la = (a.gb - 0.5) * ${f(2 * STEEPEST / TILES[0])}, lb = (b.gb - 0.5) * ${f(2 * STEEPEST / TILES[1])};
  vec2 lean = la * stand.x + lb * stand.y;
  vec3 shape = normalize(n * max(1.0 - ${f(HANG)} * lean.y, 0.12) - side * lean.x - up * lean.y);

  // The light sees more relief than the net can show.
  lean = la * stand.x * 1.25 + lb * mix(46.0, 74.0, high);
  float folds = a.r * 0.62 + b.r * 0.38, wisp = b.a;
#if LEVEL > 0
  float fine = 1.0 - smoothstep(1800.0, 5200.0, dist);
  vec4 c = texture(uBillow, slice(vSkin, 2, ${f(TILES[2])}));
  // In some places crisp and crowded, in others smoothed over by the wind.
  fine *= 0.35 + 0.75 * smoothstep(0.30, 0.72, a.a * 0.6 + b.a * 0.4);
  lean += (c.gb - 0.5) * ${f(2 * STEEPEST / TILES[2])} * 9.5 * fine;
  folds += (c.r - uMean) * 0.22 * fine; wisp = mix(wisp, c.a, 0.55 * fine);
  float close = (1.0 - smoothstep(200.0, 620.0, dist)) * smoothstep(0.25, 0.75, c.a);
  if (close > 0.0) {
    vec4 d = textureLod(uBillow, slice(vSkin, 3, ${f(TILES[3])}), 0.0);
    lean += (d.gb - 0.5) * ${f(2 * STEEPEST / TILES[3])} * 1.1 * close;
    wisp = mix(wisp, d.a, 0.40 * close);
  }
#endif
  vec3 N = normalize(n * max(1.0 - ${f(HANG)} * lean.y, 0.15) - side * lean.x - up * lean.y);

  // Where the sun comes over a neighbouring billow: look a little way towards it.
  float NL = dot(N, uLamp), sunny = pow(clamp((NL + 0.28) / 1.28, 0.0, 1.0), 1.25);
#if LEVEL > 0
  vec2 to = vec2(dot(uLamp, side), dot(uLamp, up));
  float flat_ = max(length(to), 0.05), reach = 95.0;
  float over = texture(uBillow, slice(vSkin + to / flat_ * reach, 0, ${f(TILES[0])})).r - a.r;
  sunny *= 1.0 - 0.85 * smoothstep(-20.0, 55.0, over * stand.x * 1.3 - reach * dot(uLamp, n) / flat_);
#endif
  // The bulk of the wall stands between its face and a sun behind it.
  sunny *= smoothstep(-0.30, 0.12, dot(uLamp, n) + 0.35 * vCrown * vCrown);

  float open = smoothstep(0.12, 0.80, folds);
  // Dense and starved of light at the foot, thin and bleached at the top.
  float rise = smoothstep(-40.0, 720.0, vRise.x);
  vec3 dust = mix(vec3(0.49, 0.395, 0.300), vec3(0.71, 0.630, 0.515), clamp(rise * 0.75 + (open - 0.5) * 0.45 + (wisp - 0.5) * 0.5, 0.0, 1.0));
  vec3 sky = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
  float shade = mix(0.18, 1.0, open) * mix(0.50, 1.0, rise);
  vec3 light = uSunLight * sunny * mix(0.38, 0.84, open) * mix(0.36, 1.0, rise) + sky * 0.62 * shade + uBounce * (0.5 - 0.5 * N.y) * 0.30 * shade;

  float face = dot(shape, V);
  // Against the sun its thin edges glow.
  float ahead = max(dot(-V, uLamp), 0.0), thin = 1.0 - clamp(face * 1.6, 0.0, 1.0);
  light += uSunLight * (0.10 * ahead * ahead + 1.1 * pow(ahead, 10.0)) * thin * thin * rise;
  vec3 colour = dust * light;

  float soft = smoothstep(0.0, 0.24, face + (wisp - 0.5) * 0.16);
  colour = mix(dust * (sky * 0.45 * mix(0.45, 1.0, rise) + uSunLight * 0.16 * rise), colour, mix(1.0, 0.45 + 0.55 * soft, 1.0 - vSky));

  // Loose dust hangs before the front and takes the hardness off its folds.
  vec3 loose = dust * (uSunLight * mix(0.10, 0.34, rise) * (0.4 + 0.6 * smoothstep(-0.4, 0.5, dot(uLamp, n))) + sky * 0.40 * mix(0.5, 1.0, rise));
  colour = mix(colour, loose, 0.12 + 0.26 * smoothstep(0.35, 0.85, wisp) * smoothstep(900.0, 150.0, dist));

  // Lightning lights the sand from within: the folds, where the cover is thin, more than the domes.
  vec3 q = vPos - uStormGlow.xyz;
  colour += vec3(0.80, 0.78, 0.86) * uStormGlow.w * exp(-dot(q, q) / 130000.0) * mix(1.0, 0.22, open);

  vec3 T = clear(uEye.y, vPos.y, dist);
  T *= 1.0 - smoothstep(${f(REACH * 0.45)}, ${f(REACH * 0.92)}, abs(vRise.y));
  colour = colour * T + airLight(-V) * (1.0 - T);
  // The murk lies right before the eye, so it covers the haze too. Close by the wall is no surface
  // any more, only this.
  vec3 inside = stormColour(-V, vPos.y, max(uSky0, 0.0), uSunLight) * mix(1.6, 0.55, smoothstep(0.25, 0.80, b.r * 0.55 + b.a * 0.45));
  colour = mix(inside, colour, exp(-stormMurk(-V, dist)));

  // (Far away the crown is seen so flat that a wide edge would let the sky through all of it.)
  float wide = mix(0.26, 0.07, smoothstep(300.0, 2200.0, dist)), edge = smoothstep(0.0, wide, face + (wisp - 0.5) * wide * 1.15);
  // Before the sky a billow ends softly. Before the rest of the wall it stays solid (what is behind
  // may not be drawn yet) and only sinks into the colour of the folds.
  float alpha = mix(1.0, max(edge, smoothstep(0.05, -0.15, shape.y)), vSky);
  // Close by, where the murk behind it is thick already, every edge may be soft.
  alpha = mix(alpha, min(alpha, edge), smoothstep(260.0, 110.0, dist) * (1.0 - exp(-stormMurk(-V, 260.0))));
  alpha *= smoothstep(-6.0, 30.0, vRise.x + (wisp - 0.5) * 34.0);
  alpha *= smoothstep(1.0, 0.86, vCrown);
  // It leaves room round the eye, and is gone once the eye is in it: from there on the murk is
  // thick enough to close every way but the one out.
  alpha *= smoothstep(26.0, 78.0, dist) * smoothstep(${f(GONE)}, ${f(GONE + 32)}, uStorm.z);
  // Seen from behind, through its own thinned front: that is the dark inside.
  if (!gl_FrontFacing) {
    colour = inside;
    alpha = smoothstep(26.0, 140.0, dist) * smoothstep(${f(GONE)}, ${f(GONE + 32)}, uStorm.z) * smoothstep(1.0, 0.86, vCrown)
      * smoothstep(${f(BEHIND)}, ${f(BEHIND - 35)}, uStorm.z);
  }
  if (alpha < 0.012) discard;
  oColour = vec4(colour * alpha, alpha);
}
`;

/**
 * Points of the net. Its triangles are listed from the far ends inwards and from the top down: what
 * is behind comes first, so the soft edges have the right thing under them.
 */
export function net(columns: number, rows: number): BufferGeometry {
  const at: number[] = [], index: number[] = [], w = rows + 1;
  for (let i = 0; i < columns; i++) for (let j = 0; j <= rows; j++) at.push(i, rowAt(j, rows), 0);
  const strip = (i: number): void => {
    for (let j = rows - 1; j >= 0; j--) { const a = i * w + j, b = a + w; index.push(a, a + 1, b, a + 1, b + 1, b); }
  };
  for (let i = 0, last = columns - 2; i <= last; i++, last--) { strip(i); if (last !== i) strip(last); }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

export function createWall(uniforms: Record<string, IUniform>, columns: number, rows: number, level: number): { mesh: Mesh<BufferGeometry, ShaderMaterial>; dispose(): void } {
  const g = net(columns, rows);
  const material = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { LEVEL: level },
    transparent: true, depthWrite: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  return { mesh, dispose() { g.dispose(); material.dispose(); } };
}
