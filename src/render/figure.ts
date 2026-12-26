// One's own shadow. Nobody ever sees the walker, so there is no model: only a figure of rounded limbs that walks as the
// walker does, laid out as the sun sees it. The sand itself asks for every place whether the figure stands before the sun
// there, so the shadow runs over ripples and down into hollows as a real one does, and what lies in it is lit by the sky
// like all other shade.
import { Vector3, Vector4, type IUniform } from "three";
import type { Walker } from "../walk/walker";
import { WIND } from "../world/dunes";

/** Limbs of the figure: legs of three parts, arms of two, trunk, hips, shoulders, neck, head, coat, and a scarf in the wind. */
export const LIMBS = 19;

const limbs = Array.from({ length: LIMBS }, () => new Vector4()), ends = Array.from({ length: LIMBS * 2 }, () => new Vector4());
/** Shared with the sand. */
export const figureUniforms: Record<string, IUniform> = {
  uLimbs: { value: limbs }, uThick: { value: new Float32Array(LIMBS * 2) },
  uFigureX: { value: new Vector4() }, uFigureY: { value: new Vector4() }, uFigureZ: { value: new Vector4() }, uFigure: { value: 0 },
  uBody: { value: ends }, uBodyAt: { value: new Vector4() },
};

/** The same figure for water at its feet: whether a ray from the surface meets it. */
export const BODY_GLSL = /* glsl */`
uniform vec4 uBody[${LIMBS * 2}]; // both ends of each limb in the scene, and how thick it is there
uniform vec4 uBodyAt;            // its middle, and whether anybody is there
float bodySeen(vec3 from, vec3 d) {
  vec3 off = uBodyAt.xyz - from; float t = dot(off, d);
  if (t < 0.0 || dot(off, off) - t * t > 1.7) return 0.0;
  float least = 9.0;
  for (int i = 0; i < ${LIMBS}; i++) {
    vec3 a = uBody[2 * i].xyz - from, e = uBody[2 * i + 1].xyz - from - a;
    // Nearest points of the ray and of the limb.
    float b = dot(e, d), ee = dot(e, e), s = clamp((b * dot(a, d) - dot(a, e)) / max(ee - b * b, 1e-5), 0.0, 1.0);
    vec3 q = a + e * s;
    least = min(least, length(q - d * max(dot(q, d), 0.0)) - mix(uBody[2 * i].w, uBody[2 * i + 1].w, s));
  }
  return smoothstep(0.012, -0.012, least);
}
`;

export const FIGURE_GLSL = /* glsl */`
uniform vec4 uLimbs[${LIMBS}];   // both ends of each limb, as the sun sees them (m)
uniform vec2 uThick[${LIMBS}];   // and how thick it is there
uniform vec4 uFigureX, uFigureY, uFigureZ; // from the scene into that view; along the light, counted from the figure
uniform float uFigure;           // how soft the sun makes a shadow (m for every metre), 0 if nobody is there
// Share of the sun that gets past the walker.
float figureSun(vec3 p) {
  vec4 at = vec4(p, 1.0);
  vec2 q = vec2(dot(at, uFigureX), dot(at, uFigureY));
  float behind = dot(at, uFigureZ);
  if (abs(q.x) > 1.3 || abs(q.y) > 1.25 || behind < -0.6) return 1.0;
  float d = 9.0, soft = 0.008 + uFigure * max(behind, 0.0);
  for (int i = 0; i < ${LIMBS}; i++) {
    vec4 l = uLimbs[i];
    vec2 a = q - l.xy, b = l.zw - l.xy;
    float t = clamp(dot(a, b) / max(dot(b, b), 1e-5), 0.0, 1.0);
    d = min(d, length(a - b * t) - mix(uThick[i].x, uThick[i].y, t));
  }
  // (What is thinner than the sun's own blur fades away.)
  return smoothstep(-soft, soft, d);
}
`;

const X = new Vector3(), Y = new Vector3();
/** The parts of the figure that are worked out anew in every picture, in metres: ahead, to the right, up. */
const at = new Float32Array(LIMBS * 6), thick = figureUniforms.uThick.value as Float32Array;
let blown = 0;

function limb(i: number, a: number, b: number, c: number, d: number, e: number, f: number, r0: number, r1: number): void {
  at[i * 6] = a; at[i * 6 + 1] = b; at[i * 6 + 2] = c; at[i * 6 + 3] = d; at[i * 6 + 4] = e; at[i * 6 + 5] = f;
  thick[i * 2] = r0; thick[i * 2 + 1] = r1;
}

/** Thigh and shin (m). */
const THIGH = 0.45, SHIN = 0.45;
/** A leg from the hip to a foot at (ahead, up): the knee gives way to the front. */
function leg(i: number, side: number, hipA: number, hipY: number, footA: number, footY: number, toes: number): void {
  const dx = footA - hipA, dy = footY + 0.07 - hipY, far = Math.min(THIGH + SHIN - 0.004, Math.max(0.2, Math.hypot(dx, dy))), k = Math.atan2(dx, -dy);
  const bend = Math.acos(Math.min(1, (THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far))), a = k + bend;
  const kneeA = hipA + Math.sin(a) * THIGH, kneeY = hipY - Math.cos(a) * THIGH, ankleA = hipA + Math.sin(k) * far, ankleY = hipY - Math.cos(k) * far;
  limb(i, hipA, side * 0.09, hipY, kneeA, side * 0.10, kneeY, 0.095, 0.066);
  limb(i + 1, kneeA, side * 0.10, kneeY, ankleA, side * 0.09, ankleY, 0.064, 0.056);
  limb(i + 2, ankleA - 0.05, side * 0.09, ankleY - 0.02, ankleA + 0.15 * Math.cos(toes), side * 0.10, ankleY - 0.03 + 0.15 * Math.sin(toes), 0.048, 0.036);
}
function arm(i: number, side: number, chestA: number, chestY: number, swing: number, bent: number, out: number): void {
  const a = chestA + Math.sin(swing) * 0.29 * Math.cos(out), s = side * (0.21 + Math.sin(out) * 0.29), y = chestY - Math.cos(swing) * 0.29 * Math.cos(out), b = swing + bent;
  limb(i, chestA, side * 0.195, chestY, a, s, y, 0.062, 0.050);
  limb(i + 1, a, s, y, a + Math.sin(b) * 0.30 * Math.cos(out * 0.7), s + side * Math.sin(out * 0.7) * 0.28, y - Math.cos(b) * 0.30 * Math.cos(out * 0.7), 0.050, 0.040);
}

/**
 * Lets the figure stand where the walker is, in the scene (`ox`, `oz`: its zero point), and shows it to the sun. `sun`:
 * direction to it; `wide`: half its width in the sky (radians); `lit`: whether any of it arrives.
 */
export function stand(w: Walker | null, sun: Vector3, wide: number, lit: number, ground: (x: number, z: number) => number, ox: number, oz: number, dt: number): void {
  const u = figureUniforms, body = u.uBodyAt.value as Vector4;
  if (!w) { u.uFigure.value = 0; body.w = 0; return; }
  // Legs swing against each other; a foot comes down with every whole number of the gait, the left one with the even ones.
  const going = Math.min(1, w.pace / 1.3), run = Math.min(1, Math.max(0, (w.pace - 2.3) / 2)), slide = w.slide, swing = Math.cos(Math.PI * w.gait), up = Math.sin(Math.PI * w.gait);
  const reach = (0.20 + 0.16 * going + 0.13 * run) * going * (1 - slide), s = Math.sin(w.yaw), c = Math.cos(w.yaw);
  // (Whoever goes sideways or back steps that way, and looks ahead.)
  const ahead = w.pace > 0.2 ? (w.vx * s - w.vz * c) / w.pace : 1, lean = (0.05 * going + 0.17 * run) * Math.sign(ahead || 1) - 0.10 * slide;
  const hip = 0.90 - 0.05 * run - 0.10 * slide + 0.025 * going * Math.abs(up), chest = hip + 0.50, chestA = Math.sin(lean) * 0.52, head = hip + 0.735 - 0.03 * run;
  for (let k = 0; k < 2; k++) {
    const side = k === 0 ? -1 : 1, way = side < 0 ? swing : -swing, lift = Math.max(0, side < 0 ? -up : up) * (0.09 + 0.26 * run) * going;
    const foot = way * reach * ahead + slide * (k === 0 ? 0.26 : -0.12), aside = side * (0.12 - 0.04 * run), h = ground(w.x + s * foot + c * aside, w.z - c * foot + s * aside) - w.y;
    leg(k * 3, side, 0, hip, foot, Math.max(-0.35, Math.min(0.35, h)) + lift * (1 - slide), -0.9 * Math.max(0, -way) * going * (1 - slide) + 0.35 * Math.max(0, way) * going);
    arm(6 + k * 2, side, chestA, chest - 0.06, -way * (0.38 + 0.35 * run) * going * ahead + 0.05, 0.22 + 1.25 * run + 0.3 * slide, 0.10 + 0.95 * slide);
  }
  limb(10, 0, 0, hip + 0.02, chestA * 0.8, 0, chest - 0.12, 0.145, 0.165);
  limb(11, chestA, -0.145, chest - 0.045, chestA, 0.145, chest - 0.045, 0.084, 0.084);
  limb(12, chestA, 0, chest - 0.035, chestA * 1.2, 0, chest + 0.13, 0.135, 0.068);
  limb(13, chestA * 1.3 - 0.02, 0, head - 0.045, chestA * 1.3 + 0.01, 0, head + 0.03, 0.098, 0.112);
  // The coat hangs from the hips over the thighs and swings with them.
  limb(14, 0, -0.05, hip, swing * reach * 0.30 * ahead - 0.03, -0.085, hip - 0.34, 0.13, 0.105);
  limb(15, 0, 0.05, hip, -swing * reach * 0.30 * ahead - 0.03, 0.085, hip - 0.34, 0.13, 0.105);
  // The end of a scarf streams away with the wind, as it is felt when walking.
  blown += dt * (5 + 2 * w.pace);
  const wx = WIND.x * 5 - w.vx, wz = WIND.z * 5 - w.vz, wl = Math.hypot(wx, wz) || 1, wa = (wx * s - wz * c) / wl, wb = (wx * c + wz * s) / wl;
  let a = chestA - 0.03, b = 0, y = chest + 0.08;
  for (let i = 0; i < 3; i++) {
    const wave = Math.sin(blown - i * 1.5) * (0.03 + 0.045 * i), na = a + wa * 0.115 - wb * wave, nb = b + wb * 0.115 + wa * wave, ny = y - 0.085 + 0.02 * i + Math.sin(blown * 0.8 - i * 1.3) * 0.03;
    limb(16 + i, a, b, y, na, nb, ny, 0.055 + 0.004 * i, 0.059 - 0.006 * i);
    a = na; b = nb; y = ny;
  }

  // Where it is in the scene, for whoever sees it from the side.
  for (let e = 0; e < LIMBS * 2; e++) {
    const p = e * 3, f = at[p], r = at[p + 1];
    ends[e].set(w.x - ox + s * f + c * r, w.y + at[p + 2], w.z - oz - c * f + s * r, thick[e]);
  }
  body.set(w.x - ox, w.y + 0.95, w.z - oz, 1);
  if (lit < 0.01 || sun.y < 0.012) { u.uFigure.value = 0; return; }

  // As the sun sees it: X across, Y up, both square to the light.
  const flat = Math.hypot(sun.x, sun.z) || 1e-3, mid = w.y + 0.9;
  X.set(-sun.z / flat, 0, sun.x / flat); Y.set(-sun.x * sun.y / flat, flat, -sun.z * sun.y / flat);
  for (let i = 0; i < LIMBS; i++) {
    const p = i * 6, l = limbs[i];
    for (let e = 0; e < 2; e++) {
      const f = at[p + e * 3], r = at[p + e * 3 + 1], h = at[p + e * 3 + 2] - 0.9, x = s * f + c * r, z = -c * f + s * r;
      const u = X.x * x + X.z * z, v = Y.x * x + Y.y * h + Y.z * z;
      if (e === 0) { l.x = u; l.y = v; } else { l.z = u; l.w = v; }
    }
  }
  const x = w.x - ox, z = w.z - oz;
  (u.uFigureX.value as Vector4).set(X.x, X.y, X.z, -(X.x * x + X.y * mid + X.z * z));
  (u.uFigureY.value as Vector4).set(Y.x, Y.y, Y.z, -(Y.x * x + Y.y * mid + Y.z * z));
  (u.uFigureZ.value as Vector4).set(-sun.x, -sun.y, -sun.z, sun.x * x + sun.y * mid + sun.z * z);
  u.uFigure.value = wide;
}
