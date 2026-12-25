// The birds that live on the ropes and masts of a haven. Somebody lands, and all of them go up, turn
// a few wide circles over the place, and come down again one by one.
import type { BufferGeometry } from "three";
import { Body } from "./body";

/** Most of them in one haven, and for how long they are up at most (s). */
export const FLOCK = 28, ALOFT = 40;
/** Their parts. All numbers from 40 on belong to them. */
export const TRUNK = 40, WINGS = 41;

export function birdBody(): BufferGeometry {
  const b = new Body();
  b.tube(TRUNK, 3, [[0, 0.03, 0.30, 0.006], [0, 0.01, 0.08, 0.088], [0, 0.01, -0.24, 0.02]]);
  b.leaf(TRUNK, [-0.03, 0.01, -0.18], [0.03, 0.01, -0.18], [0.09, 0.01, -0.44], [-0.09, 0.01, -0.44]);
  // Two joints to a wing: a broad arm and a pointed hand.
  for (const e of [-1, 1]) b.net(3, 1, WINGS, (u, v) => { const x = [0.04, 0.28, 0.52, 0.80][Math.round(u * 3)], front = [0.12, 0.17, 0.12, -0.10][Math.round(u * 3)], deep = [0.24, 0.25, 0.21, 0.02][Math.round(u * 3)]; return [e * x, 0.03, front - v * deep]; }, false);
  return b.geometry();
}

/** How they fly. (`spin`, the attributes and the uniforms are those of people.ts.) */
export const BIRD_GLSL = /* glsl */`
uniform float uFlock; // seconds since they went up, less than 0: they sit
/** Where one is, so and so long after it has left its perch. */
vec3 route(float t, float all) {
  float dice = aHow.y, out_ = smoothstep(0.0, 5.5, t) * (1.0 - smoothstep(all - 8.0, all, t));
  float a = aWho.w + t * (0.36 + 0.07 * fract(dice * 7.3)), r = aRun.y * (0.70 + 0.55 * fract(dice * 11.3));
  vec3 round = vec3(aWay.x + cos(a) * r, aRun.x + 4.0 * sin(a * 0.7 + dice * 9.0) + 13.0 * fract(dice * 5.9), aWay.y + sin(a) * r);
  return mix(aWho.xyz, round, out_);
}
void bird(out vec3 p, out vec3 n, out vec3 at) {
  float dice = aHow.y, all = 24.0 + 9.0 * fract(dice * 17.7), t = uFlock < 0.0 ? -1.0 : uFlock - 1.4 * dice, x = abs(aAt.x);
  bool up = t > 0.0 && t < all;
  p = aAt; n = vec3(0.0, 1.0, 0.0);
  float own = uTime + dice * 90.0;
  if (up) {
    at = route(t, all);
    vec3 way = route(min(t + 0.12, all), all) - route(max(t - 0.12, 0.0), all); float flat_ = length(way.xz);
    float heading = flat_ > 1e-3 ? turnOf(way.zx) : dice * 6.28, climb = flat_ > 1e-3 ? clamp(way.y / flat_, -0.8, 1.2) : 0.0, high = smoothstep(2.0, 6.0, t) * (1.0 - smoothstep(all - 6.0, all - 2.0, t));
    // Hard strokes on the way up; then it sails, with a few strokes now and again.
    float work = mix(1.0, 0.12 + 0.88 * smoothstep(0.25, 0.75, sin(own * 0.9)), high), beat = sin(own * mix(24.0, 17.0, high) - x * 2.2) * 0.85 * work + 0.16 * high;
    if (aPart.x > ${WINGS - 0.5}) { p.y += sin(beat) * x; p.x *= mix(1.0, cos(beat), 0.9); n = vec3(-sign(aAt.x) * sin(beat), cos(beat), 0.0); }
    float lean = 0.42 * high; vec2 q = spin(p.xy, lean); p.xy = q; n.xy = spin(n.xy, lean);
    p.yz = spin(p.yz, climb * 0.7); n.yz = spin(n.yz, climb * 0.7);
    p.xz = spin(p.xz, heading); n.xz = spin(n.xz, heading);
  } else {
    // It sits, wings along its body, and looks about.
    at = aWho.xyz; float look = dice * 6.28 + 0.9 * floor(3.0 * fract(sin(floor(own * 0.23) * 12.9) * 437.5)) * 0.5;
    if (aPart.x > ${WINGS - 0.5}) { p = vec3(sign(aAt.x) * (0.075 + 0.02 * x), 0.02 - 0.03 * x, aAt.z * 0.5 - x * 0.38); n = vec3(sign(aAt.x), 0.35, 0.0); }
    p.yz = spin(p.yz, 0.62); p.y += 0.17;
    p.xz = spin(p.xz, look); n.xz = spin(n.xz, look);
  }
  p = p * aHow.x + at;
}
`;
