// What is special about the hall of the dunes for whoever draws it: where the sun falls through the holes of its dome, the arcade and the gallery that stand in its way, and the chain of the bucket wheel.
import { DOME, GALLERY, HALL, LOOKOUT, WHEEL } from "../../inside/dunes/hall";
import { f, type Look } from "./room.glsl";

const RINGS = DOME.rings.length;

/** Which places the sun reaches in the hall of the dunes, through the holes of its dome and the three windows over the gate. */
const DUNES_SUN = /* glsl */`
const vec4 RING[${RINGS}] = vec4[${RINGS}](${DOME.rings.map((r) => "vec4(" + r.map(f).join(", ") + ")").join(", ")});
bool inBays(float a) { return a < 0.0 ? a < ${f(GALLERY.to - Math.PI * 2)} : a > ${f(GALLERY.from)}; }
/** Along the way to the sun: where it meets a wall that stands round the middle, on the far side (or, from beyond it, on the near one). */
float meets(vec3 p, float r, float side) { vec2 d = uSunAt.xz; float a = dot(d, d), b = dot(p.xz, d), c = dot(p.xz, p.xz) - r * r, h = b * b - a * c; return h < 0.0 ? -1.0 : (-b + side * sqrt(h)) / a; }
float arched(vec3 q, float r) { float bay = ${f((GALLERY.to - GALLERY.from) / GALLERY.bays)}, a = turnOf(vec2(q.z, q.x)); a = a < ${f(GALLERY.from)} ? a + 6.2831853 : a; float x = abs(fract((a - ${f(GALLERY.from)}) / bay) - 0.5) * bay * r, s = max(0.0, (q.y - 2.07) / 1.68); return step(x, 1.42 * sqrt(max(0.0, 1.0 - s * s))) * step(q.y, 3.75); }
/** How near a place in the dome lies to the next hole: distance to its middle, and how large that is. */
vec2 hole(vec3 q) {
  float r = length(q.xz), a = turnOf(vec2(q.z, q.x)); vec2 best = vec2(length(q - vec3(0.0, ${f(DOME.foot + DOME.high * Math.sqrt(1 - (DOME.eye / DOME.wide) ** 2))}, 0.0)), ${f(DOME.eye)});
  for (int i = 0; i < ${RINGS}; i++) { vec4 g = RING[i]; if (abs(r - g.x) > 1.2) continue; float n = 6.2831853 / g.y, k = (floor(a / n - g.w + 0.5) + g.w) * n; vec3 c = vec3(sin(k) * g.x, ${f(DOME.foot)} + ${f(DOME.high)} * sqrt(1.0 - g.x * g.x / ${f(DOME.wide ** 2)}), cos(k) * g.x); float d = distance(q, c); if (d - g.z < best.x - best.y) best = vec2(d, g.z); }
  return best;
}
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0;
  float r = length(p.xz);
  // What stands in the way: the gallery and its rail, the wall of the well.
  if (p.y < ${f(HALL.rail)}) {
    bool behind = r > ${f(HALL.back - 0.1)};
    if (behind && inBays(turnOf(vec2(p.z, p.x)))) {
      float t = meets(p, 9.45, -1.0); if (p.y < ${f(HALL.floor - 0.1)}) { if (dot(p.xz, uSunAt.xz) > 0.0 || t < 0.0) return 0.0; vec3 q = p + uSunAt * t; if (arched(q, 9.45) < 0.5) return 0.0; }
      else if (t > 0.0 && dot(p.xz, uSunAt.xz) < 0.0 && p.y + uSunAt.y * t < ${f(HALL.rail)}) return 0.0;
    }
    float t = meets(p, ${f(HALL.front)}, 1.0); vec3 q = p + uSunAt * t; if (t > 0.05 && q.y < ${f(HALL.rail)} && r < ${f(HALL.front - 0.03)} && inBays(turnOf(vec2(q.z, q.x)))) return 0.0;
    if (t > 0.05 && behind && p.y < ${f(HALL.rail)} && dot(p.xz, uSunAt.xz) < 0.0) { if (q.y < ${f(HALL.rail)} && inBays(turnOf(vec2(q.z, q.x)))) return 0.0; }
    if (r < ${f(HALL.well + 0.3)} && p.y < ${f(HALL.lip - 0.02)}) { vec3 w = p + uSunAt * (${f(HALL.lip)} - p.y) / uSunAt.y; if (length(w.xz) > ${f(HALL.well)}) return 0.0; }
  }
  // Up to the dome: an egg, so the way there is found in one go.
  vec3 k = vec3(${f(1 / DOME.wide)}, ${f(1 / DOME.high)}, ${f(1 / DOME.wide)}), o = (p - vec3(0.0, ${f(DOME.foot)}, 0.0)) * k, d = uSunAt * k; float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1.0, h = b * b - a * c, lit = 0.0;
  if (h > 0.0) { float t = (-b + sqrt(h)) / a; vec3 q = p + uSunAt * t; if (q.y > ${f(DOME.foot)}) { vec2 g = hole(q); float soft = 0.012 + 0.0062 * t; return smoothstep(g.y + soft, g.y - soft, g.x) * step(0.05, t); } }
  // Or out through one of the windows: near and far edge of each.
  float t0 = meets(p, ${f(HALL.r)}, 1.0), t1 = meets(p, ${f(HALL.r + 2)}, 1.0); vec3 q0 = p + uSunAt * t0, q1 = p + uSunAt * t1; if (q0.z < 0.0) return 0.0;
  for (int i = -1; i <= 1; i++) { bool out_ = i < 0; float m = float(i) * 0.349066, half_ = out_ ? ${f(LOOKOUT.half)} : 0.52, sill = out_ ? ${f(LOOKOUT.sill)} : 6.7, bow = half_ * 1.1, spring = (out_ ? ${f(LOOKOUT.high)} : 2.5) - bow; vec2 x = vec2(sin(turnOf(vec2(q0.z, q0.x)) - m) * ${f(HALL.r)}, sin(turnOf(vec2(q1.z, q1.x)) - m) * ${f(HALL.r + 2)}), y = vec2(q0.y, q1.y) - sill, top = spring + bow * sqrt(max(vec2(0.0), 1.0 - x * x / (half_ * half_))); float e = 0.03 + 0.005 * t1; vec2 in_ = smoothstep(half_ + e, half_ - e, abs(x)) * smoothstep(-e, e, y) * smoothstep(top + e, top - e, y); lit = max(lit, in_.x * in_.y); }
  return lit;
}
`;

const CHAIN = /* glsl */`
/** Along the chain of the bucket wheel: up on one side, over the wheel, down on the other. Height, depth, and how far a thing there has tipped over. */
vec3 along(float s) { float up = ${f(WHEEL.y + 13.4)}, r = ${f(WHEEL.r)}, over = 3.14159265 * r; s = mod(s, 2.0 * up + 2.0 * over); if (s < up) return vec3(s - 13.4, r, 0.0); if (s < up + over) { float a = (s - up) / r; return vec3(${f(WHEEL.y)} + sin(a) * r, cos(a) * r, a); } float d = s - up - over; return vec3(${f(WHEEL.y)} - min(d, up), -r, 3.14159265); }
void many(inout vec3 at, inout vec3 up, vec3 put_) {
  bool link = at.z < 0.036; vec3 put = along(put_.x + (link ? at.y : 0.0)); float c = cos(put.z), s = sin(put.z); if (link) at.y = 0.0; at.yz = mat2(c, -s, s, c) * at.yz + put.xy; up.yz = mat2(c, -s, s, c) * up.yz;
}
`;
export const DUNES: Look = { moving: [1, 2, 3, 13],
  sun: DUNES_SUN, within: "length(p.xz) < 13.4", rings: true, many: CHAIN, dust: 0.0055, windows: true, ends: "max(step(5.0, vW.y), smoothstep(12.62, 12.50, length(vW.xz)))",
  reach: (x, y, z, t, room) => { const r = Math.hypot(x, z); return r > 12.5 && t > 1.5 || r > 9.1 && y < 6.15 && y > 4.7 && room.floor(x, z, 5.4) > 5; },
  panes: `vPos.y > ${f(DOME.foot + 1)} && abs(dot((vPos - vec3(0.0, ${f(DOME.foot)}, 0.0)) * vec3(${f(1 / DOME.wide)}, ${f(1 / DOME.high)}, ${f(1 / DOME.wide)}), (vPos - vec3(0.0, ${f(DOME.foot)}, 0.0)) * vec3(${f(1 / DOME.wide)}, ${f(1 / DOME.high)}, ${f(1 / DOME.wide)})) - 1.0) < 0.06`,
};
