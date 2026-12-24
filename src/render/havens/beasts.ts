// The pack animals of this world: high in the shoulder, a shaggy coat down to the knees, a long neck they
// carry low, and thin horns that sweep back over it. They stand about with their loads, lie in the
// shade, or walk in a line across the sand.
import type { BufferGeometry } from "three";
import { Body } from "./body";
import { SITS, WALKS } from "./kit";

/** Most of them in one haven. */
export const HERD = 7;
/** Their parts. All numbers from 20 to 39 belong to them. */
export const COAT = 20, NECK = 21, LEG = 22, HORN = 26, BRUSH = 27, CLOTHS = 28, PACKS = 29, GROUND = 30;
/** Where the neck begins (y, z). */
const ROOT = [1.98, 1.02] as const;

export function beastBody(): BufferGeometry {
  const b = new Body();
  // From the rump to the chest: along, middle height, half width, height above the middle and below it.
  const trunk = [[-1.36, 1.55, 0.04, 0.10, 0.10], [-1.18, 1.50, 0.36, 0.36, 0.60], [-0.45, 1.55, 0.51, 0.43, 0.78], [0.55, 1.70, 0.52, 0.68, 0.90], [1.02, 1.72, 0.38, 0.56, 0.74], [1.24, 1.68, 0.05, 0.16, 0.20]];
  b.net(8, trunk.length - 1, COAT, (u, v) => {
    const [z, y, w, up, down] = trunk[Math.round(v * (trunk.length - 1))], a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    // Below, the coat hangs down in a curtain that is hardly narrower than the back.
    return [c * w * (s < 0 ? 1 + 0.10 * -s : 1 - 0.12 * s), y + s * (s > 0 ? up : down) * (s < 0 ? 1 - 0.16 * Math.abs(Math.sin(a * 5 + z * 7)) : 1), z];
  });
  b.tube(NECK, 6, [[0, 1.86, 0.80, 0.34, 1.25], [0, 1.82, 1.36, 0.22, 1.2], [0, 1.88, 1.84, 0.15, 1.15], [0, 2.09, 2.18, 0.15, 1.2], [0, 1.95, 2.60, 0.095, 1.25], [0, 1.80, 2.74, 0.03, 1.2]]);
  for (const e of [-1, 1]) {
    b.tube(HORN, 3, [[e * 0.07, 2.20, 2.16, 0.034], [e * 0.16, 2.52, 1.96, 0.024], [e * 0.20, 2.64, 1.48, 0.005]], 1);
    b.leaf(HORN, [e * 0.11, 2.12, 2.14], [e * 0.13, 2.19, 2.12], [e * 0.31, 2.14, 1.99], [e * 0.28, 2.05, 2.02], 1, 1, 1);
  }
  // Long thin legs, thick at the knee, on broad feet.
  for (const [n, x, z] of [[0, -0.27, 0.78], [1, 0.27, 0.78], [2, -0.27, -0.92], [3, 0.27, -0.92]]) b.tube(LEG + n, 4, [[x, 1.42, z, 0.15], [x, 0.80, z + (z > 0 ? 0.02 : -0.06), 0.085], [x, 0.14, z, 0.058], [x, 0.0, z + 0.05, 0.135]]);
  b.tube(BRUSH, 3, [[0, 1.72, -1.30, 0.05], [0, 1.12, -1.50, 0.075], [0, 0.80, -1.46, 0.01]]);
  // Its load: a cloth over the back, a long bundle to each side, and a roll on top of it all.
  b.net(6, 2, CLOTHS, (u, v) => { const a = Math.PI * (0.10 + 0.80 * u), z = -0.62 + 1.12 * v, long = Math.abs(u - 0.5) * 2; return [Math.cos(a) * 0.62, 1.60 + Math.sin(a) * (0.62 + 0.16 * v) - 0.42 * long ** 3, z + 0.03 * Math.sin(u * 20)]; }, false);
  for (const e of [-1, 1]) b.tube(PACKS, 5, [[e * 0.60, 1.66, -0.68, 0.04], [e * 0.70, 1.61, -0.50, 0.28, 1.35], [e * 0.70, 1.61, 0.36, 0.28, 1.35], [e * 0.60, 1.66, 0.54, 0.04]]);
  b.tube(PACKS, 5, [[-0.54, 2.30, -0.10, 0.03], [-0.40, 2.31, -0.10, 0.16], [0.40, 2.31, -0.10, 0.16], [0.54, 2.30, -0.10, 0.03]], 1);
  b.shade(GROUND);
  return b.geometry();
}

/** How they move. (`spin`, the attributes and the uniforms are those of people.ts.) */
export const BEAST_GLSL = /* glsl */`
void beast(out vec3 p, out vec3 n, out vec3 at, float still) {
  float dice = aHow.y, does = aHow.w, what = aPart.x, v = aPart.y, t = uTime + dice * 70.0, turn = aWho.w, walk = 0.0;
  p = aAt; n = aNormal; at = aWho.xyz;
  if (does == ${WALKS}.0 && still < 0.5) {
    // A line of them goes to and fro, all by the same clock, and rests at both ends.
    vec2 way = aWay.xy - at.xz; float far = max(length(way), 0.01), go = far / 0.95, all = 2.0 * (go + 16.0), c = mod(uTime - aRun.w * 90.0, all);
    float k = c < go ? c / go : c < go + 16.0 ? 1.0 : c < 2.0 * go + 16.0 ? 1.0 - (c - go - 16.0) / go : 0.0, back_ = step(go + 16.0, c);
    walk = min(1.0, min(k, 1.0 - k) * far * 0.8);
    at.y = over(k, at.y);
    at.xz += way * k;
    turn = turnOf(way.yx) + 3.14159 * (c < go + 16.0 ? smoothstep(go + 8.0, go + 15.0, c) : 1.0 + smoothstep(all - 8.0, all - 1.0, c));
  }
  float lies = does == ${SITS}.0 ? 1.0 : 0.0, down = 1.12 * lies, stride = t * 3.3;
  vec3 to = uGuest.xyz - at; float side = turnOf(to.zx) - turn; side -= 6.28318 * floor(side / 6.28318 + 0.5);
  float heard = uGuest.w * smoothstep(dice * 2.0, dice * 2.0 + 1.6, uGreet.x) * (1.0 - walk);
  if (what > ${LEG - 0.5} && what < ${LEG + 3.5}) {
    float leg = what - ${LEG}.0, front = step(leg, 1.5);
    if (lies > 0.5) { p.y = p.y * 0.12 + 0.02; p.z += front * 0.30 * (1.0 - v); }
    else {
      // The feet of one side go together, as with a camel; now and then one that stands shifts its weight.
      float phase = stride + mod(leg, 2.0) * 3.14159 + front * 0.7, hip = 1.40, swing = walk * 0.34 * sin(phase), bend = walk * max(cos(phase), 0.0) * 0.22 * smoothstep(0.2, 0.6, v) * (1.0 - v) * 4.0;
      vec2 q = spin(vec2(p.y - hip, p.z - (front > 0.5 ? 0.78 : -0.92)), swing); n.yz = spin(n.yz, swing);
      p.y = q.x + hip + walk * max(cos(phase), 0.0) * 0.10 * v; p.z = q.y + (front > 0.5 ? 0.78 : -0.92) + bend;
    }
  } else {
    float bob = walk * 0.035 * sin(stride * 2.0) + 0.012 * sin(t * 1.1);
    if ((what > ${NECK - 0.5} && what < ${NECK}.5) || (what > ${HORN - 0.5} && what < ${HORN}.5)) {
      // The head: down to the ground for a while, or up when something comes flying, or swaying with each step.
      float graze = smoothstep(0.45, 0.85, sin(t * 0.13)) * (1.0 - walk) * (1.0 - heard) * (1.0 - lies), bow = v * v * (-0.85 * graze + 0.34 * heard + 0.07 * sin(t * 0.5) + walk * 0.07 * sin(stride * 2.0 + 1.0)), yaw = v * (clamp(side, -1.1, 1.1) * 0.75 * heard + 0.30 * sin(t * 0.21) * (1.0 - heard) * (1.0 - walk));
      vec2 q = spin(p.yz - vec2(${ROOT[0]}, ${ROOT[1]}), bow); n.yz = spin(n.yz, bow); p.yz = q + vec2(${ROOT[0]}, ${ROOT[1]});
      q = spin(p.xz - vec2(0.0, ${ROOT[1]}), yaw); n.xz = spin(n.xz, yaw); p.xz = q + vec2(0.0, ${ROOT[1]});
    } else if (what > ${BRUSH - 0.5} && what < ${BRUSH}.5) p.x += v * v * (0.22 * sin(t * 1.7) + 0.10 * sin(t * 4.1));
    vec2 wind = spin(uTurn.zw, turn);
    float loose = what < ${COAT}.5 ? 0.07 * (1.0 - smoothstep(0.7, 1.7, p.y)) : 0.0;
    p.xz += wind * loose * (1.0 + 0.8 * sin(t * 2.7 + p.z * 4.0)); p.x += walk * 0.05 * sin(stride) * (1.0 - smoothstep(0.7, 1.8, p.y));
    p.y += bob - down;
    p.y = max(p.y, 0.04);
    p.x += walk * 0.04 * sin(stride + 1.0);
  }
  p *= aHow.x;
  p.xz = spin(p.xz, turn); n.xz = spin(n.xz, turn);
  p += at;
}
`;
