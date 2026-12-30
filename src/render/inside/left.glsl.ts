// What is special about the rooms of an abandoned haven for whoever draws them: no lamp burns in them but one's own. Its light is worked out here, with the shadows that the arcade throws in the hall; so is the one shaft of daylight, and the sand that lies on everything.
import { DOME, HALL } from "../../inside/dunes/hall";
import { BAY, BELL, DRIFT_GLSL, GALLERY, SAND_GLSL, SHAFT } from "../../inside/left/shape";
import { CAGE_GLSL, lanternUniforms } from "./lantern.glsl";
import { f, PLAIN, type Look } from "./room.glsl";

const v3 = (c: readonly number[]): string => `vec3(${c.map(f).join(", ")})`;
/** All that no sun reaches. */
const NO_SUN = /* glsl */`
vec2 hole(vec3 q) { return vec2(9.0, 0.0); }
float sunlit(vec3 p) { return 0.0; }
`;
/** The daylight that has found its way down through the sand, whatever the hour: from the sky, and from the sun, which lights the walls of the shaft over the break. */
export const THROUGH_GLSL = /* glsl */`
vec3 through() { return uSkyTint * 1.15 + uSunTint_ * 0.34 * smoothstep(0.0, 0.45, uSunAt.y); }
const vec3 SPOT = ${v3(SHAFT.spot)}, UP = ${v3(SHAFT.up)}; const float LONG_ = ${f(SHAFT.long)};
/** How far from the middle of the shaft of light a place is, as a share of its width there (x), and how far up it (y, m). Its edge is as ragged as the break. */
vec2 inShaft(vec3 p) { vec3 d = p - SPOT; float t = dot(d, UP); d -= UP * t; float a = turnOf(d.zx), r = mix(${f(SHAFT.r0)}, ${f(SHAFT.r1)}, clamp(t / LONG_, 0.0, 1.0)) * (1.0 + 0.10 * sin(3.0 * a + 0.8) + 0.07 * sin(5.0 * a + 2.1) + 0.045 * sin(11.0 * a)); return vec2(length(d) / r, t); }
`;
/** Sand and dust: how both look, on slopes and on the flat. */
export const GRIT = /* glsl */`
/** Ripples: which way they slope there (xy), and how high the place is on them (z). They wander, run together and part again. \`wide\`: how much of the way one pixel covers. */
vec3 ripples(vec2 p, vec2 ax, vec2 ay) {
  float a1 = p.x * 0.83 + p.y * 0.47, a2 = p.y * 1.63 - p.x * 0.71, a3 = p.x * 2.9 + p.y * 1.3, w = p.x * 15.8 + p.y * 41.0 + 2.6 * sin(a1) + 1.5 * sin(a2) + 0.55 * sin(a3); vec2 g = vec2(15.8 + 2.6 * 0.83 * cos(a1) - 1.5 * 0.71 * cos(a2) + 0.55 * 2.9 * cos(a3), 41.0 + 2.6 * 0.47 * cos(a1) + 1.5 * 1.63 * cos(a2) + 0.55 * 1.3 * cos(a3));
  float px_ = abs(dot(g, ax)) + abs(dot(g, ay)), fade = smoothstep(2.6, 0.7, px_), q = w + 0.55 * sin(w); return vec3(g * cos(q) * (1.0 + 0.55 * cos(w)) * 0.0082 * fade, 0.5 + 0.5 * sin(q) * fade);
}
float dice_(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;
/** Everything that lies open is under dust; `veil`: how much of the stuff below it is hidden. */
const DUSTY = (floor: string): string => /* glsl */`  bool grit = skin == 1 && vHow.y > 7.7 && vHow.y < 7.8, bronze = skin == 1 && vHow.y > 6.6 && vHow.y < 6.7; float dark_ = 1.0, glint_ = 0.0, broken_ = 9.0, veil = grit ? 1.0 : 0.0; const vec3 DUST = vec3(0.655, 0.535, 0.405);
  if (dot(n, v) < 0.0) n = -n;
  { vec4 fine = textureGrad(uSkins, vec3(vPos.xz * 1.7, 1.0), px.xz * 1.7, py.xz * 1.7), slow_ = textureGrad(uStone, vec3(vPos.xz * vec2(0.17, 0.34), 3.0), px.xz * vec2(0.17, 0.34), py.xz * vec2(0.17, 0.34)); float clouds = slow_.a - 0.56;
    if (!grit) veil = smoothstep(0.30, 0.97, n.y) * clamp(0.62 + 2.2 * clouds + 0.5 * (fine.a - 0.5), 0.0, 0.92);
${floor}    if (!grit && n.y > 0.9 && vPos.y < 0.03) veil = clamp(veil + 0.22, 0.0, 0.97);
    // (Where walls are rough it lies on every little ledge.)
    if (!grit && abs(n.y) < 0.5) { float ledge_ = clamp(slope.y * 0.9, 0.0, 1.0); veil = max(veil, 0.42 * ledge_); }
    if (veil > 0.0) {
      vec3 rip = ripples(vPos.xz, px.xz, py.xz); float flat_ = smoothstep(0.86, 0.965, n.y) * (grit ? 1.0 : smoothstep(0.75, 1.0, veil)), wind = clamp(0.62 + 2.4 * clouds, 0.0, 1.0) * flat_, steep_ = grit ? smoothstep(0.93, 0.84, n.y) : 0.0;
      vec2 s = rip.xy * wind + (fine.rg - 0.5) * 0.42; vec3 grain = DUST * (0.86 + 0.34 * fine.a) * (1.0 + 0.55 * clouds) * (1.0 + 0.16 * (rip.z - 0.5) * wind);
      // On a slope it has run down in tongues.
      if (steep_ > 0.0) { vec2 d = normalize(n.xz + 1e-5), e = vec2(d.y, -d.x), q = vec2(dot(vPos.xz, e), dot(vPos.xz, d) * 0.16) * 0.9, qx = vec2(dot(px.xz, e), dot(px.xz, d) * 0.16) * 0.9, qy = vec2(dot(py.xz, e), dot(py.xz, d) * 0.16) * 0.9; vec4 run = textureGrad(uSkins, vec3(q, 1.0), qx, qy); s += e * (run.r - 0.5) * 0.75 * steep_; grain *= 1.0 + 0.30 * (run.a - 0.5) * steep_; }
      colour = mix(colour, grain, veil); shade = mix(shade, 1.0, veil); smooth_ *= 1.0 - veil;
      // (Its slopes are told across the room: x and z.)
      vec2 mine = vec2(dot(T, vec3(s.x, 0.0, s.y)), dot(B, vec3(s.x, 0.0, s.y))); slope = mix(slope, mine, veil); tilt *= 1.0 - veil;
      // Here and there a grain of mica flashes when one's lamp moves.
      if (dist < 6.0) { vec2 cell = floor(vPos.xz * 190.0); float one = dice_(cell); glint_ = step(0.9935, one) * veil * smoothstep(6.0, 2.0, dist) * pow(0.5 + 0.5 * sin(one * 9000.0 + dot(uEyeAt.xz, vec2(9.0, 7.0)) + dot(v.xz, vec2(14.0, 11.0))), 6.0); }
    } }
`;
/** Bronze under the open sky of centuries: green where the rain of dust has lain, brown below it, and bare where hands and the clapper have touched it. */
const GREEN = /* glsl */`  if (bronze) {
    float h = vLay.y, a = vLay.x; vec4 b = textureGrad(uSkins, vec3(vLay * vec2(0.9, 0.35), 3.0), lx * vec2(0.9, 0.35), ly * vec2(0.9, 0.35)), e = textureGrad(uSkins, vec3(vLay * 2.6, 1.0), lx * 2.6, ly * 2.6); float runs = clamp(0.62 + 1.9 * (b.a - 0.5) + 0.5 * (e.a - 0.5), 0.0, 1.0), bare = smoothstep(0.20, 0.02, h) * step(0.0, h);
    colour = mix(vec3(0.165, 0.128, 0.084), mix(vec3(0.27, 0.340, 0.270), vec3(0.45, 0.555, 0.465), clamp(1.6 * (e.a - 0.3) + 0.5 * (b.r - 0.5), 0.0, 1.0)), runs * (1.0 - 0.85 * bare)); colour = mix(colour, vec3(0.46, 0.315, 0.150), bare * 0.75); smooth_ = mix(0.16, 0.85, max(bare, 1.0 - runs)); slope = (b.rg - 0.5) * 0.35 + (e.rg - 0.5) * 0.30 * runs;
    // Round it goes a band of waves, and boats ride on them.
    if (h > 0.30 && h < 1.22) { float x = a * 2.72727, near_ = clamp(1.25 - 7.0 * (abs(lx.x) + abs(ly.x) + abs(lx.y) + abs(ly.y)), 0.0, 1.0), y1 = h - 0.52 - 0.035 * sin(x * 6.2832), y2 = h - 0.44 - 0.030 * sin(x * 6.2832 + 1.1), l1 = smoothstep(0.015, 0.004, abs(y1)), l2 = smoothstep(0.012, 0.003, abs(y2));
      float which = floor(x * 0.5), m = (fract(x * 0.5) - 0.5) * 0.7333, k = m / 0.25, lifts = 0.012 * sin(which * 2.4), keel = 0.585 + lifts + 0.080 * k * k, hull = max(smoothstep(0.016, 0.004, abs(h - keel)), smoothstep(0.012, 0.003, abs(h - 0.668 - lifts)) * step(abs(k), 0.96)) * step(abs(k), 1.02), mast = smoothstep(0.010, 0.003, abs(m - 0.012)) * step(0.668 + lifts, h) * step(h, 1.06), t_ = clamp((h - 0.73) / 0.31, 0.0, 1.0), sail = step(0.73, h) * step(h, 1.045) * step(0.012, m) * max(smoothstep(0.011, 0.003, abs(m - 0.02 - 0.17 * (1.0 - t_ * t_))), smoothstep(0.010, 0.003, abs(h - 0.735)) * step(m, 0.19)), up_ = clamp(max(max(l1, l2), max(hull, max(mast, sail))), 0.0, 1.0) * near_;
      colour = mix(colour, vec3(0.52, 0.400, 0.235), up_ * 0.85); shade *= 1.0 - 0.30 * smoothstep(0.0, 0.25, up_) * (1.0 - up_); smooth_ = mix(smooth_, 0.6, up_ * 0.6); slope += vec2(0.0, 0.5) * (up_ - 0.4) * step(0.03, up_); }
  }
`;
/** One's own lamp. What its light meets lies in it, what is turned away gets only what walls and floor throw back: that has been worked out for lamps that stand everywhere (\`lamps\`), and counts the more the nearer it is. */
const BY_LAMP = (near: number, back: number, power = 0.88, open_ = 0.30): string => /* glsl */`  { vec3 lamp = transpose(mat3(uRoom)) * (uLantern.xyz - uRoom[3].xyz), to_ = lamp - vPos; float q = dot(to_, to_), l_ = sqrt(q); to_ /= max(l_, 1e-3); float facing = max(dot(N, to_), 0.0) * smoothstep(-0.04, 0.14, dot(n, to_)), fall = 1.0 / (${f(near)} + 0.80 * exp(-0.55 * q) + pow(q, ${f(power)})) /* (right before one it would only be yellow) */, corner = smoothstep(${f(open_ * 0.08)}, ${f(open_)}, dot(lamps, vec3(0.5, 0.4, 0.1)) / max(uLampTint.r, 1e-3));
    vec3 warm = LAMP * uLampTint * uLantern.w, own_ = warm * fall * cage(-to_) * dark_ * mix(0.30, 1.0, corner);
    c += colour * shade * (lamps * (LAMP * uLantern.w * ${f(back)} / (1.0 + 0.14 * q) - 1.0) - sun);
    c += colour * own_ * facing * mix(0.55, 1.0, shade) + own_ * glint_ * 3.5 * step(0.0, dot(n, to_));
    c += own_ * smooth_ * (bronze ? vec3(1.0, 0.72, 0.38) : vec3(0.8)) * (pow(max(dot(R, to_), 0.0), 22.0) * 1.7 + pow(max(dot(R, to_), 0.0), 5.0) * 0.16) * smoothstep(-0.04, 0.14, dot(n, to_)); }
  // The lamp of a friend, plainer: nothing stands in its way.
  if (uFriend.w > 0.0 && distance(uFriendIn, uRoom[3].xyz) < 0.05) { vec3 to_ = transpose(mat3(uRoom)) * (uFriend.xyz - uRoom[3].xyz) - vPos; float q = dot(to_, to_); to_ /= max(sqrt(q), 1e-3); float low_ = smoothstep(-0.04, 0.14, dot(n, to_)); vec3 warm = LAMP * uLampTint * uFriend.w, own_ = warm * cage(-to_) / (${f(near)} + pow(q, ${f(power)}));
    c += colour * shade * lamps * LAMP * uFriend.w * ${f(back)} / (1.0 + 0.14 * q) + own_ * (colour * max(dot(N, to_), 0.0) * mix(0.55, 1.0, shade) + smooth_ * pow(max(dot(R, to_), 0.0), 22.0) * 1.2) * low_; }
`;
const HEAD = CAGE_GLSL + GRIT;

const RINGS = DOME.rings.length;
/** The hall's own: which holes of the dome are choked, where it has broken in, and what stands between a place and one's lamp. */
const HALL_HEAD = HEAD + THROUGH_GLSL + SAND_GLSL + /* glsl */`
const vec4 RING[${RINGS}] = vec4[${RINGS}](${DOME.rings.map((r) => "vec4(" + r.map(f).join(", ") + ")").join(", ")});
/** The next of the choked holes: how far from its edge (x), how far beside and below its middle (yz). */
vec3 choked(vec3 q) {
  float r = length(q.xz), a = turnOf(q.zx); vec3 best = vec3(9.0);
  for (int i = 0; i < ${RINGS}; i++) { vec4 g = RING[i]; if (abs(r - g.x) > 2.6) continue; float n = 6.2831853 / g.y, k = (floor(a / n - g.w + 0.5) + g.w) * n, y = ${f(DOME.foot)} + ${f(DOME.high)} * sqrt(1.0 - g.x * g.x / ${f(DOME.wide ** 2)}); float beside = abs(a - k) * r, d = distance(q, vec3(sin(k) * g.x, y, cos(k) * g.x)) - g.z; if (d < best.x || beside < 0.5 && q.y < y && y - q.y < best.z) best = vec3(min(d, best.x), beside, max(y - q.y, 0.0)); }
  return best;
}
bool bays_(float a) { return a < 0.0 ? a < ${f(GALLERY.to - Math.PI * 2)} : a > ${f(GALLERY.from)}; }
/** Where the way from \`p\` along \`d\` (all of it: 1) goes through the arcade: 1 it is open there, 0 stone. */
float arcade(vec3 p, vec3 d, float s) {
  if (s < 0.015 || s > 0.985) return 1.0; vec3 q = p + d * s; float a = turnOf(q.zx); if (!bays_(a) || q.y > ${f(HALL.rail)}) return 1.0; if (q.y > ${f(HALL.floor - 0.02)}) return 0.0;
  a = a < ${f(GALLERY.from)} ? a + 6.2831853 : a; float e = 0.02 + 0.05 * s, x = abs(fract((a - ${f(GALLERY.from)}) / ${f(BAY)}) - 0.5) * ${f(BAY * 9.45)}, h = max(0.0, (q.y - 2.07) / 1.68), wide = 1.45 * sqrt(max(0.0, 1.0 - h * h)); return smoothstep(wide + e, wide - e, x) * smoothstep(3.79 + e, 3.79 - e, q.y);
}
/** How much of the light of a flame at \`l\` reaches \`p\`: past the arcade, the floor of the gallery, the edge of the well, the bell. */
float past(vec3 p, vec3 l) {
  vec3 d = l - p; float a = dot(d.xz, d.xz) + 1e-5, b = dot(p.xz, d.xz), r2 = dot(p.xz, p.xz), h = b * b - a * (r2 - 89.3025), open_ = 1.0;
  if (h > 0.0) { h = sqrt(h); float in_ = arcade(p, d, (-b - h) / a), out_ = arcade(p, d, (-b + h) / a); open_ = min(in_, out_); }
  // (The gallery's floor, seen from above or below.)
  { float s = (4.97 - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y); if (s > 0.02 && s < 0.99) { vec2 q = p.xz + d.xz * s; float r = length(q); if (r > 9.12 && r < 12.9 && bays_(turnOf(q.yx))) open_ = 0.0; } }
  { float w = b * b - a * (r2 - 10.9); if (w > 0.0 && (p.y < 0.94 || l.y < 0.94)) { w = sqrt(w); float s0 = (-b - w) / a, s1 = (-b + w) / a, y0 = p.y + d.y * s0, y1 = p.y + d.y * s1; if (s0 > 0.02 && s0 < 0.98) open_ *= smoothstep(0.93, 0.99, y0); if (s1 > 0.02 && s1 < 0.98) open_ *= smoothstep(0.93, 0.99, y1); } }
  // The bell and the posts it hangs between.
  { vec3 C = uBell.xyz - p, k = vec3(1.0, 0.72, 1.0); vec3 e = d * k, o = C * k; float s = clamp(dot(o, e) / dot(e, e), 0.0, 1.0); if (s > 0.02 && s < 0.98) { float m = length(o - e * s); open_ *= smoothstep(0.62, 0.62 + 0.10 + 0.10 * s, m); } }
  { float s = -p.z / (abs(d.z) < 1e-4 ? 1e-4 : d.z); if (s > 0.02 && s < 0.98) { vec2 q = abs(vec2(p.x + d.x * s, p.y + d.y * s)); float e = 0.012 + 0.05 * s; if (q.y < 5.1) open_ *= max(smoothstep(0.13, 0.13 + e, abs(q.x - ${f(BELL.posts)})), 0.0); open_ *= max(smoothstep(0.12, 0.12 + e, abs(q.y - ${f(BELL.y + 0.72)})), step(4.4, q.x)); } }
  return open_;
}
/** What one sees through the break: rock on all sides, the brighter the nearer to the day, and a piece of it at the end. */
vec3 chimney(vec3 p, vec3 d) {
  vec3 o = p - (SPOT + UP * LONG_); float du = dot(d, UP); vec3 x = o - UP * dot(o, UP), y = d - UP * du; float a = max(dot(y, y), 1e-4), b = dot(x, y), h = max(b * b - a * (dot(x, x) - 1.10), 0.0), t = (-b + sqrt(h)) / a, up = dot(o, UP) + du * t; vec3 q = o + d * t; float turn = turnOf(q.zx), rock = 0.35 + 1.15 * textureLod(uStone, vec3(turn * 0.7, q.y * 0.42, 3.0), 1.0).a - 0.35 * textureLod(uStone, vec3(turn * 0.32, q.y * 0.21 + 0.4, 0.0), 2.0).b;
  vec3 light = through(); return mix(vec3(0.42, 0.33, 0.235) * rock * light * (0.010 + 0.34 * pow(clamp(up / 5.5, 0.0, 1.0), 2.1)), light * 0.95, smoothstep(5.2, 5.8, up));
}
`;
/** On the floor of the hall the sand runs out: over slabs that are nearly bare, a last thin sheet of it. Up in the dome it has choked the holes and run down below them; and there are the broken edges round the break. */
const HALL_FLOOR = /* glsl */`    if (n.y > 0.9 && vPos.y < 0.03 && vPos.y > -0.02 && !grit) { float h = sand(vPos.x, vPos.z) + 0.012 * (fine.a - 0.5) + 0.05 * clouds; veil = max(mix(0.30, 0.98, smoothstep(-0.055, -0.004, h)), veil * 0.7); }
    if (vPos.y > ${f(DOME.foot + 0.8)} && skin == 11) {
      vec3 h = choked(vPos); float in_ = smoothstep(0.02, -0.02, h.x + 0.05 * (fine.a - 0.5)), stain = smoothstep(0.34, 0.05, h.y + 0.10 * (g.a - 0.5)) * smoothstep(3.0, 0.2, h.z) * step(0.001, h.z); veil = max(veil, max(in_, 0.45 * stain)); shade *= 1.0 - 0.35 * smoothstep(0.10, 0.0, abs(h.x));
      vec2 s = inShaft(vPos); if (s.y > 6.0) { broken_ = (s.x - 1.0) * ${f(SHAFT.r1)} + 0.10 * (g.a - 0.5); if (broken_ < 0.30) { colour = mix(colour, vec3(0.62, 0.50, 0.36) * (0.6 + 0.6 * g.a), smoothstep(0.30, 0.10, broken_)); slope += (g.rg - 0.5) * 2.0 * smoothstep(0.30, 0.05, broken_); } }
    }
`;
/** Daylight in the hall: all of it has come down the shaft, straight or back from the spot on the sand. */
const HALL_DAY = (straight: number, back: number): string => /* glsl */`  { vec3 day = through(); c += colour * shade * sky * (day / max(uSkyTint, vec3(1e-5)) * ${f(back)} - 1.0); vec2 s = inShaft(vPos); if (s.x < 1.3 && s.y < LONG_ + 1.0 && (vPos.y > 6.05 || length(vPos.xz) < 9.42)) { float lies_ = smoothstep(1.16, 0.80, s.x) * (0.55 + 0.45 * smoothstep(1.0, 0.2, s.x)); c += (colour * max(dot(N, UP), 0.0) * smoothstep(-0.05, 0.1, dot(n, UP)) * mix(0.6, 1.0, shade) + smooth_ * pow(max(dot(R, UP), 0.0), 14.0)) * day * ${f(straight)} * lies_ + day * glint_ * lies_ * 2.0; } }
`;
const HALL_LAST = HALL_DAY(0.46, 1.8) + BY_LAMP(0.62, 0.40);
const SWAYS = { head: "uniform vec4 uLeans;\n", how: "if (free >= 8.0) return vec3(0.0, -80.0, 0.0); float k = (free - 5.0) / 0.9, t = uSeconds * 1.7 + lay.x * 5.0; p.xz += k * k * (uLeans.xz * (0.05 + 0.50 * uLeans.w) + vec2(sin(t), cos(t * 0.8)) * 0.018 * (1.0 + 5.0 * uLeans.w)); p.y += k * k * 0.10 * uLeans.w;" };

const DRIFTS = /* glsl */`${DRIFT_GLSL}
/** The drift before the hidden door: \`put.x\` tells how much of it has run out. */
void many(inout vec3 at, inout vec3 up, vec3 put) { float g = put.x, e = 0.06; at.y = drift(at.x, at.z, g); up = normalize(vec3(drift(at.x - e, at.z, g) - drift(at.x + e, at.z, g), 2.0 * e, drift(at.x, at.z - e, g) - drift(at.x, at.z + e, g))); }
`;
export const LEFT_HALL: Look = { moving: [1, 2, 3, 13, 15],
  ...PLAIN, sun: NO_SUN, unlit: true, rings: true, panes: "false", dust: 0, ends: "1.0", within: "false", foot: "vec3(0.74, 0.66, 0.56)", many: DRIFTS,
  own: { head: "uniform vec4 uBell;\n" + HALL_HEAD, stuff: DUSTY(HALL_FLOOR) + GREEN, glows: "glows = vec3(0.0);\n", still: "  { vec3 lamp = transpose(mat3(uRoom)) * (uLantern.xyz - uRoom[3].xyz); dark_ = past(vPos + n * 0.03, lamp); }\n", last: HALL_LAST + "  if (broken_ < 0.0) c = chimney(vPos, -v);\n", moves: SWAYS },
  uniforms: () => ({ ...lanternUniforms }),
};
/** The rooms behind its doors: no daylight at all. */
export const LEFT_ROOM: Look = { ...PLAIN, sun: NO_SUN, unlit: true, panes: "false", dust: 0, foot: "vec3(0.74, 0.66, 0.56)", paints: "left", own: { head: HEAD, stuff: DUSTY("") + GREEN, last: BY_LAMP(0.52, 0.17, 0.98, 0.85), moves: SWAYS }, uniforms: () => ({ ...lanternUniforms }) };
/** Where the boats are painted: whatever is gold in the picture is gold leaf, and gleams when one's lamp comes by. */
const GOLD = /* glsl */`  if (skin == 14 && vPos.y > 0.3) { float leaf = smoothstep(0.10, 0.22, colour.r - colour.b) * smoothstep(0.24, 0.42, colour.r) * smoothstep(0.55, 0.68, colour.g / max(colour.r, 1e-3)); smooth_ = mix(smooth_, 0.85, leaf); slope *= 1.0 - 0.5 * leaf; bronze = leaf > 0.5; }
`;
export const LEFT_PAINTED: Look = { ...LEFT_ROOM, own: { ...LEFT_ROOM.own, stuff: DUSTY("") + GREEN + GOLD } };
