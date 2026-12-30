// The goat on the trader's deck, the rope it is tied with, and the crate that somebody carries. They are part of the ship's own list of points; the graphics card moves them to where run/deckfolk.ts has them: which point does what stands in its fourth number.
import { CLAY, type Kit, mix, TAU, WOOD } from "../havens/kit";
import type { P3 } from "../havens/pieces";
import { crate } from "./goods";
import { COAT } from "./look.glsl";

/** What a point belongs to: what turns with the tiller, the crate in somebody's arms, the goat's body, head, and its four legs (fore left, fore right, hind left, hind right), and the rope to its neck. */
export const TILLS = 87, BORNE = 88, GOAT = 90, HEAD = 91, LEG = 92, TETHER = 96;
/** Where its neck begins, and its hips and shoulders (y, z): it looks along -z. */
const NECK = [0.66, -0.33], HIP = 0.50;
export const MOVES_GLSL = /* glsl */`
uniform vec4 uGoat, uGoatWalks, uBorne; // where it is (x, z), how it is turned, how far its head is down; where in a step it is and how fast it walks; the crate: where, and how it is turned
void swing(inout vec2 p, inout vec2 n, vec2 at, float a) { float c = cos(a), s = sin(a); p -= at; p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + at; n = vec2(c * n.x - s * n.y, s * n.x + c * n.y); }
void place2(inout vec3 p, inout vec3 n, vec3 at, float yaw) { float c = cos(yaw), s = sin(yaw); p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z) + at; n = vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z); }
void moves(inout vec3 p, inout vec3 n, float what, float time) {
  if (what > ${GOAT - 0.5} && what < ${LEG + 3.5}) {
    float walk = smoothstep(0.05, 0.4, uGoatWalks.y), step_ = uGoatWalks.x * 6.28318;
    if (what > ${HEAD - 0.5} && what < ${HEAD}.5) { float f = smoothstep(0.0, 0.30, distance(p.yz, vec2(${NECK[0]}, ${NECK[1]}))); vec2 q = p.yz, m = n.yz; float chews = uGoat.w * 0.05 * sin(time * 7.0); swing(q, m, vec2(${NECK[0]}, ${NECK[1]}), -(uGoat.w * 1.30 + chews - 0.06 * sin(time * 0.9) + 0.05 * walk * sin(step_ * 2.0)) * f); p.yz = q; n.yz = m; p.x += (1.0 - uGoat.w) * 0.05 * sin(time * 0.37) * f; }
    else if (what > ${LEG - 0.5}) { float leg = what - ${LEG}.0, front = step(leg, 1.5), phase = step_ + 3.14159 * mod(leg + front, 2.0); vec2 q = p.yz, m = n.yz; float f = 1.0 - smoothstep(0.30, 0.52, p.y); swing(q, m, vec2(${HIP.toFixed(2)}, front > 0.5 ? -0.27 : 0.30), walk * 0.42 * sin(phase) * f); q.x += walk * 0.05 * max(cos(phase), 0.0) * (1.0 - smoothstep(0.0, 0.3, p.y)); p.yz = q; n.yz = m; }
    p.y += 0.012 * walk * sin(step_ * 2.0) * step(0.3, p.y); place2(p, n, vec3(uGoat.x, 0.0, uGoat.y), uGoat.z);
  } else if (what > ${BORNE - 0.5} && what < ${BORNE}.5) place2(p, n, uBorne.xyz, uBorne.w);
  else if (what > ${TETHER - 0.5} && what < ${TETHER}.5) {
    // From the stake to its collar, hanging as much as there is rope left.
    float a = uGoat.w * 1.30, t = p.x; vec3 neck = vec3(0.0, 0.70 - 0.14 * sin(a), -0.44 - 0.10 * (1.0 - cos(a))), m = vec3(0.0); place2(neck, m, vec3(uGoat.x, 0.0, uGoat.y), uGoat.z); vec3 stake = vec3(8.64, 0.55, -30.6); float loose = max(0.0, 2.6 - distance(neck, stake)); vec3 q = mix(stake, neck, t); q.y = max(0.03, q.y - 4.0 * t * (1.0 - t) * (0.12 + 0.55 * loose)); q.x += loose * 0.35 * sin(t * 3.14159); p = q; n = neck - stake;
  }
}
`;
const mark = (k: Kit, from: number, what: number): void => { for (let i = from; i < k.points; i++) k.on[i * 4 + 3] = what; };

export function goat(k: Kit): void {
  const part = (what: number, f: () => void): void => { const from = k.points; f(); mark(k, from, what); }, tube = (path: readonly P3[], r: readonly number[], sides: number, tall = 1): void => { // (Higher than wide: a goat is narrow.)
    const from = k.points; k.pole(path, r, sides, 0, true); if (tall !== 1) for (let i = from; i < k.points; i++) k.places[i * 3] *= 1 / tall; };
  k.use(COAT, 0, 0.42);
  part(GOAT, () => {
    tube([[0, 0.60, 0.47], [0, 0.62, 0.40], [0, 0.61, 0.20], [0, 0.57, -0.02], [0, 0.60, -0.24], [0, 0.63, -0.38], [0, 0.62, -0.45]], [0.05, 0.155, 0.195, 0.225, 0.205, 0.150, 0.05], 12, 1.16);
    // Long hair that hangs from its flanks, a short tail that stands up.
    for (const e of [-1, 1]) k.sheet(9, 2, (u, v, p) => { const z = 0.40 - u * 0.78, w = 1 - v; p.x = e * (0.155 + 0.035 * Math.sin(u * 3.1) - 0.02 * w); p.y = 0.56 - w * (0.20 + 0.05 * Math.sin(u * 29) + 0.03 * Math.sin(u * 61)); p.z = z; p.a = u * 0.8; p.b = v * 0.25; p.open = 0.9; });
    tube([[0, 0.72, 0.44], [0, 0.80, 0.50], [0, 0.84, 0.57]], [0.030, 0.034, 0.006], 5);
  });
  part(HEAD, () => {
    tube([[0, 0.64, -0.30], [0, 0.72, -0.42], [0, 0.83, -0.52], [0, 0.91, -0.58]], [0.150, 0.115, 0.085, 0.075], 9, 1.15); tube([[0, 0.955, -0.52], [0, 0.945, -0.60], [0, 0.90, -0.70], [0, 0.855, -0.785], [0, 0.845, -0.81]], [0.050, 0.078, 0.062, 0.046, 0.018], 9, 1.12);
    for (const e of [-1, 1]) { tube([[e * 0.075, 0.965, -0.545], [e * 0.15, 0.945, -0.53], [e * 0.215, 0.905, -0.525]], [0.020, 0.030, 0.004], 5); k.use(CLAY, 8, 0.4); tube([[e * 0.035, 1.00, -0.575], [e * 0.055, 1.10, -0.545], [e * 0.085, 1.18, -0.46], [e * 0.13, 1.19, -0.36], [e * 0.165, 1.13, -0.28]], [0.026, 0.024, 0.019, 0.013, 0.003], 6); k.use(COAT, 2, 0.4); tube([[e * 0.054, 0.945, -0.655], [e * 0.066, 0.945, -0.66]], [0.013, 0.008], 6); k.use(COAT, 0, 0.42); }
    tube([[0, 0.815, -0.74], [0, 0.74, -0.755], [0, 0.66, -0.74]], [0.030, 0.026, 0.003], 5); k.use(WOOD, 3, 0.6); const ring: P3[] = []; for (let i = 0; i <= 10; i++) ring.push([Math.cos(i / 10 * TAU) * 0.108, 0.735 + Math.sin(i / 10 * TAU) * 0.085, -0.435 - Math.sin(i / 10 * TAU) * 0.07]); k.pole(ring, 0.013, 4);
  });
  [[-1, -0.27], [1, -0.27], [-1, 0.30], [1, 0.30]].forEach(([e, z], n) => part(LEG + n, () => { const b = z > 0 ? 0.035 : 0.01; k.use(COAT, 0, 0.42); tube([[e * 0.085, 0.60, z], [e * 0.090, 0.42, z + (z > 0 ? -0.015 : 0)], [e * 0.088, 0.27, z + b], [e * 0.086, 0.10, z + b * 0.6], [e * 0.086, 0.05, z]], [0.085, 0.058, 0.034, 0.024, 0.027], 7); k.use(COAT, 1, 0.3); tube([[e * 0.086, 0.055, z], [e * 0.086, 0.0, z - 0.015]], [0.027, 0.036], 7); }));
  { const from = k.points; k.use(WOOD, 0, 0.3); k.rope(Array.from({ length: 15 }, (_, i): P3 => [mix(0, 1, i / 14), 0, 0]), 0.010); mark(k, from, TETHER); }
}
/** The crate that is carried: at home in the middle of the deck, until somebody has it in their arms. */
export function borne(k: Kit): void { const from = k.points, tiny = k.tiny; k.tiny = false; crate(k, 0, 0, 0, 0.33, 0.21, 0.24, 0, 0); k.tiny = tiny; mark(k, from, BORNE); }
