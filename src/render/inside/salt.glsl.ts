// What is special about the long white house for whoever draws it: panes of salt with the daylight behind them, water in its pools with all colours that brine has, and the whole house upside down in that water.
import { BASIN, FAN, PANE, POOL, POOLS, ROSE, SALT, SIDES, THROUGH } from "../../inside/salt/hall";
import { TURN_GLSL } from "../sure.glsl";
import { GARDEN } from "../../inside/salt/garden";
import { SHELLS } from "../../inside/salt/shells";
import { f, PLAIN, PLAIN_SUN, type Look } from "./room.glsl";

/** How high the water stands in each pool and in the basin, when nobody has touched the sluices. */
export const LEVELS = [...POOLS.map((p) => p.level), BASIN.level];
/** What the water of each takes out of the light on every metre: clear, turquoise, jade, rose, and deep green in the basin. */
const TAKES = [[0.80, 0.14, 0.10], [1.55, 0.27, 0.20], [0.95, 0.20, 0.36], [0.16, 0.74, 0.46], [0.70, 0.15, 0.11]], POOLED = [...POOLS, BASIN];
const v3 = (c: readonly number[]): string => `vec3(${c.map(f).join(", ")})`;
export const WATER = /* glsl */`
uniform float uWater[5], uRuns;
const vec3 TAKES[5] = vec3[5](${TAKES.map(v3).join(", ")});
/** Which pool a place lies in, or -1. */
int poolAt(vec2 p) { if (abs(p.x) > ${f(POOL + 0.06)}) return -1; ${POOLED.map((q, k) => `if (p.y > ${f(q.z0 - (k === 4 ? 0.7 : 0.06))} && p.y < ${f(q.z1 + 0.06)}) return ${k};`).join(" ")} return -1; }
float level(int k) { return k == 0 ? uWater[0] : k == 1 ? uWater[1] : k == 2 ? uWater[2] : k == 3 ? uWater[3] : uWater[4]; }
vec3 takes(int k) { return k == 0 ? TAKES[0] : k == 1 ? TAKES[1] : k == 2 ? TAKES[2] : k == 3 ? TAKES[3] : TAKES[4]; }
`;
/** The net of light that ripples throw on whatever lies under them. */
const NET = /* glsl */`
float net(vec2 p, float t) { vec2 q = p * 2.3; float a = 0.0, s = 1.0; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.3 + t * 0.7 + float(i)), cos(q.x * 1.1 - t * 0.6 + float(i) * 2.0)) * 0.55; a += s * pow(1.0 - abs(sin(q.x + 0.6 * sin(q.y))) * abs(cos(q.y + 0.5 * sin(q.x))), 5.0); q *= 1.6; s *= 0.6; } return a * 0.62; }
`;
/** Panes: thin slabs, set in courses; no two let the same light through, and in each there are clouds and cracks. */
const PANES = /* glsl */`if (vGlow.w > 1.5 && vGlow.w < 2.5) {
    vec2 s = vLay / vec2(0.62, 0.44); s.x += 0.37 * mod(floor(s.y), 3.0) + 0.05 * sin(floor(s.y) * 7.0); vec2 at = fract(s), id = floor(s), wd = (abs(lx) + abs(ly)) / vec2(0.62, 0.44) + 1e-4; float dice = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453), other = fract(dice * 57.31);
    vec2 edge = min(at, 1.0 - at) * vec2(0.62, 0.44); float gap = 1.0 - smoothstep(0.005, 0.012 + wd.y * 0.44, min(edge.x, edge.y)), rim = 1.0 - smoothstep(0.0, 0.07, min(edge.x, edge.y));
    float cloud = textureGrad(uStone, vec3(vLay * vec2(0.62, 1.24) + dice * 9.0, 2.0), lx * vec2(0.62, 1.24), ly * vec2(0.62, 1.24)).a - 0.6, year = sin(vLay.y * 46.0 + 5.0 * dice + 9.0 * cloud) * 0.5 + 0.5;
    /* (Not as bright as it is: eyes that see the room as well do not take that in.) */ glows = vGlow.rgb * (uSkyTint * 0.93 + uSunTint_ * 0.42 * max(dot(-n, uSunAt), 0.0)); glows *= 0.62 / (1.0 + 0.50 * dot(glows, vec3(0.3, 0.5, 0.2))); glows *= (0.62 + 0.46 * dice) * (1.0 + 3.0 * cloud) * (1.0 - 0.16 * year * other) * (1.0 + 0.25 * rim); glows = pow(max(glows, 0.0), vec3(1.0) + vec3(-0.02, 0.05, 0.16) * (other - 0.3) * 2.0); glows *= 1.0 - 0.72 * gap;
  }
`;
/** Everything that lies in the water, or has just come out of it. */
/** The crust of a salt lake breaks into plates as wide as a stride, and along every crack white salt grows up into a ridge. `plates`: how near a place is to a ridge (x), and which way that lies (yz). */
const PLATES = /* glsl */`
vec3 plates(vec2 p) {
  vec2 i = floor(p), f0 = fract(p), a = vec2(0.0), b = vec2(0.0); float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), k = i + g, r = g + 0.5 + 0.40 * sin(vec2(dot(k, vec2(127.1, 311.7)), dot(k, vec2(269.5, 183.3)))) - f0; float d = dot(r, r); if (d < d1) { d2 = d1; b = a; d1 = d; a = r; } else if (d < d2) { d2 = d; b = r; } }
  vec2 way = normalize(b - a + 1e-5); return vec3(dot(0.5 * (a + b), way), way);
}
`;
/** The floor: white and rough at the edges, smooth where people walk; there the ridges are worn down. */
const FLOOR = /* glsl */`  if (n.y > 0.9 && vPos.y > -0.02 && vPos.y < 0.004 && skin == 13) {
    vec4 far_ = textureGrad(uStone, vec3(vLay * 0.13 + 0.31, 3.0), lx * 0.13, ly * 0.13); float x = abs(vPos.x), way = smoothstep(1.35, 0.30, abs(x - 3.75) + (far_.a - 0.6) * 2.2), cross_ = vPos.z > 12.9 || vPos.z < -15.4 ? smoothstep(4.4, 2.8, x) : 0.0; way = max(way, cross_);
    vec3 e = plates(vPos.xz * 1.15 + (far_.rg - 0.5) * 0.35); float wide = 0.055 + 0.05 * far_.a + 0.6 * length(vec2(lx.x, ly.y)), ridge = (1.0 - smoothstep(0.0, wide, e.x + 0.030 * (g.b - 0.5))) * mix(1.0, 0.62, way), fade = clamp(1.4 - dist / 16.0, 0.0, 1.0);
    colour *= mix(1.0, 0.90, way) * (1.0 + 0.24 * ridge) * (1.0 - 0.16 * exp(-e.x * 6.0) * (1.0 - ridge)); slope = slope * mix(1.1, 0.5, way) - e.yz * vec2(1.0, -1.0) * ridge * smoothstep(0.0, 0.03, e.x) * 0.95 * fade; smooth_ = mix(0.05, 0.16, way) * (1.0 - 0.7 * ridge);
  }
`;
/** Crystals: every face is flat and flashes when it stands right to a lamp; a little light goes through them. Shells: ribs from the hinge outwards, and the rings of their years. */
const GROWN = /* glsl */`  if (skin == 13 && vHow.z > 0.55) { vec3 face = normalize(cross(px, py) + 1e-9); face *= sign(dot(face, v) + 1e-6); tilt += (face - n) * 0.92; slope *= 0.2; colour *= 0.92 + 0.22 * fract(sin(dot(floor(face * 7.0), vec3(12.9, 78.2, 37.7))) * 4375.5); }
  else if (skin == 13 && vHow.z > 0.33 && vHow.z < 0.35) { float rib_ = vLay.x * 15.0, wr = abs(lx.x) * 15.0 + abs(ly.x) * 15.0, fine_ = clamp(0.8 / max(wr, 1e-3) - 0.4, 0.0, 1.0), years = vLay.y * 9.0 + 0.4 * sin(vLay.y * 31.0); slope = vec2(cos(rib_ * 6.2832) * 0.75, 0.0) * fine_; colour *= (1.0 - 0.20 * fine_ * (0.5 + 0.5 * sin(rib_ * 6.2832))) * (1.0 - 0.16 * smoothstep(0.6, 1.0, abs(fract(years) - 0.5) * 2.0)) * mix(0.72, 1.08, smoothstep(0.0, 0.55, vLay.y)); }
`;
/** A lump of rose salt with a lamp behind it: deep orange where it is thick, pale where the light finds a short way out; clouds, layers, cracks. */
const ROSE_SALT = /* glsl */`if (vGlow.w > 0.5 && vGlow.w < 1.5) { vec2 q = vLay * 1.7; float a = textureGrad(uStone, vec3(q * 0.5, 2.0), lx * 0.85, ly * 0.85).a - 0.6, b = textureGrad(uStone, vec3(q * vec2(0.9, 2.2) + 0.3, 0.0), lx * vec2(1.53, 3.74), ly * vec2(1.53, 3.74)).a - 0.62, thin = clamp(0.54 + 2.4 * a + 1.5 * b + 0.30 * (1.0 - max(dot(n, v), 0.0)) - 0.20 * (0.5 + 0.5 * n.y), 0.0, 1.0);
    glows = mix(vec3(0.34, 0.050, 0.010), vec3(1.0, 0.50, 0.24), thin * thin * (1.5 - 0.5 * thin)) * dot(vGlow.rgb, vec3(0.036)) * dot(uLampTint, vec3(1.0)); c *= 0.05; }
`;
const FLASHES = /* glsl */`  if (skin == 13 && vHow.z > 0.55) { c += colour * light * 0.22; float f1 = pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 40.0), f2 = pow(max(dot(R, normalize(sd + 1e-4)), 0.0), 26.0); c += (lamps * f1 * 5.0 + sky * f2 * 3.0) * 1.1; }
`;
/** The crust of the lake over the hidden room: thin in the middle, thick towards its edge, cracked into plates; and over it water moves in the sun. */
const CRUST_LIGHT = /* glsl */`if (vGlow.w > 1.5 && vGlow.w < 2.5) { vec2 q = vPos.xz - vec2(0.0, ${f(SHELLS.z)}); vec4 a = textureGrad(uStone, vec3(vLay * vec2(0.21, 0.42), 2.0), lx * vec2(0.21, 0.42), ly * vec2(0.21, 0.42)), b = textureGrad(uStone, vec3(vLay * vec2(0.42, 0.84) + 0.4, 3.0), lx * vec2(0.42, 0.84), ly * vec2(0.42, 0.84)); float r = length(q) + 2.6 * (a.a - 0.6) + 1.1 * (b.a - 0.6), thin = smoothstep(1.85, 0.25, r); glows = vGlow.rgb * (uSkyTint + uSunTint_ * 0.30 * max(uSunAt.y, 0.0)) * (0.10 + 1.55 * thin * thin) * (0.72 + 0.75 * net(q * 0.8, uSeconds * 0.8)) * (0.55 + 0.8 * b.b); }
`;
/** All other rooms of the house. */
export const SALT_ROOM: Look = { ...PLAIN, stones: "salt", foot: "vec3(0.86, 0.84, 0.81)", own: { stuff: GROWN, glows: ROSE_SALT, last: FLASHES } };
export const SALT_SHELLS: Look = { ...SALT_ROOM, own: { head: NET, stuff: GROWN, glows: CRUST_LIGHT, last: FLASHES } };
/** The crust round a bough is no smooth thing: near by one sees that it is all small crystals, and some of them flash. */
const FROSTED = /* glsl */`  if (skin == 13 && vHow.z > 0.55 && vGlow.w > 2.5) {
    float near = smoothstep(5.0, 1.2, dist); vec2 q1 = vLay * 5.0, q2 = vLay * vec2(3.0, 6.0); vec4 s1 = textureGrad(uSkins, vec3(q1, 1.0), lx * 5.0, ly * 5.0), s2 = textureGrad(uStone, vec3(q2, 3.0), lx * vec2(3.0, 6.0), ly * vec2(3.0, 6.0)); slope += (s1.rg - 0.5) * 3.0 * near + (s2.rg - 0.5) * 2.2;
    colour *= 0.70 + 0.55 * s2.a + 0.5 * (s1.a - 0.5) * near;
    // (Most of the light comes from the pane, and salt hands it on: what looks away from it is only a little darker.)
    vec3 pane = normalize(vec3(0.0, 1.8, ${f(GARDEN.z1 + 0.37)}) - vPos), face_ = normalize(n + tilt); shade *= 1.30 + 0.75 * max(dot(face_, pane), 0.0) + 0.25 * face_.y; }
`;
/** What has grown on the boughs is as clear as the pane they hang before: whoever looks towards the light sees it shine through them. */
const BACKLIT = /* glsl */`  if (skin == 13 && vHow.z > 0.55 && vGlow.w > 2.5) { vec3 pane = vec3(0.0, 1.62, ${f(GARDEN.z1 + 0.37)}) - vPos; float far = length(pane), through = pow(max(dot(-v, pane / far), 0.0), 5.0); c += vTint * uSkyTint * through * 0.38 * (0.45 + 0.9 * edge + 0.5 * (1.0 - abs(dot(N, v)))) / (0.6 + 0.16 * far); }
`;
/** The garden has a pane like those of the hall. */
export const SALT_GARDEN: Look = { ...SALT_ROOM, own: { stuff: GROWN + FROSTED, glows: PANES, last: FLASHES + BACKLIT } };
/** Everything that lies in the water. */
const UNDER = /* glsl */`  int pool = vPos.y < 0.06 ? poolAt(vPos.xz) : -1;
  if (pool >= 0) {
    float top = level(pool), was = pool == 4 ? ${f(BASIN.level)} : top, d = top - vPos.y;
    // (At its edge grows a crust, whiter than all else.)
    float line = exp(-pow((vPos.y - was) / 0.035, 2.0)) * step(abs(n.y), 0.6); c = mix(c, vec3(0.93, 0.92, 0.89) * light, line * 0.75);
    if (d > 0.0) {
      vec3 w = normalize(vec3(v.x, v.y * 1.333 + 0.45, v.z)); float path = d * (1.0 + 1.0 / max(w.y, 0.42)); vec3 open_ = sky + lamps + sun, takes_ = takes(pool);
      c *= 1.0 + 1.1 * net(vPos.xz + 0.4 * vPos.y, uSeconds) * exp(-0.5 * d) * clamp(dot(uSkyTint, vec3(0.3)) * 0.5 + 0.1, 0.0, 1.0); c *= exp(-takes_ * path); c += open_ * (1.0 - exp(-0.16 * path)) * exp(-takes_ * d * 0.8) * 0.55;
    } else if (vPos.y < was) { float wet = smoothstep(0.0, 0.45, was - vPos.y + 0.12 * (g.a - 0.6)); c *= mix(1.0, 0.66, wet); c += wet * ((sky + lamps) * 0.16 * pow(1.0 - max(dot(N, v), 0.0), 3.0) + lamps * pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 40.0) * 0.8); }
  }
`;
export const SALT_HALL: Look = {
  sun: PLAIN_SUN, within: `abs(p.x) < ${f(SALT.w + 0.1)}`, stones: "salt", foot: "vec3(0.86, 0.84, 0.81)", windows: true, dust: 0.0042, ends: `smoothstep(${f(SALT.w + 0.02)}, ${f(SALT.w - 0.1)}, abs(vW.x))`, panes: `skin == 11 && vPos.y > ${f(SALT.wall + 0.3)}`,
  reach: (x, y, _z, t) => t > 0.6 && Math.abs(x) > SALT.w || y > SALT.wall && t > 1 && (x / SALT.w) ** 2 + ((y - SALT.wall) / SALT.rise) ** 2 > 1.02,
  own: { head: WATER + NET + PLATES, stuff: FLOOR, glows: PANES, last: UNDER }, uniforms: () => ({ uWater: { value: Float32Array.from(LEVELS) }, uRuns: { value: 0 } }),
};

/** So many lamps stand in the water upside down, and so many people. */
export const LIGHTS = 16, SHADES = 5;
export const MIRROR_VERTEX = /* glsl */`precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform float uWater[5];
in vec3 position; in float aPool; out vec3 vP; flat out float vPool;
void main() { int k = int(aPool + 0.5); vP = vec3(position.x, k == 0 ? uWater[0] : k == 1 ? uWater[1] : k == 2 ? uWater[2] : k == 3 ? uWater[3] : uWater[4], position.z); vPool = aPool; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vP, 1.0); }
`;
/** The surface of the water: what it throws back is not drawn a second time but looked for: a ray from there up to the walls, the panes, the vault with its ribs. It always goes to the right place, whatever pool it starts from. */
export const MIRROR_FRAGMENT = /* glsl */`precision highp float; precision highp sampler2DArray;
uniform vec3 uEyeAt, uSunAt, uSunTint_, uSkyTint, uLampTint; uniform float uSeconds, uFlames; uniform sampler2DArray uStone; uniform sampler2D uAround; uniform vec4 uLights[${LIGHTS}], uShades[${SHADES}], uFalls[5];
in vec3 vP; flat in float vPool; out vec4 oColour;
${WATER.replace("float uWater[5], uRuns", "float uRuns").replace(/float level[^\n]*\n/, "")}
${TURN_GLSL}const float W = ${f(SALT.w)}, WALL = ${f(SALT.wall)}, RISE = ${f(SALT.rise)}, Z0 = ${f(SALT.z0)}, Z1 = ${f(SALT.z1)}, BAY = ${f(SALT.bay)};
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), g.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), g.x), g.y); }
/** The light on the walls: along the house, and from one foot over the vault to the other. */
vec3 lit(vec3 q) { float up = q.y < WALL ? q.y / WALL * 0.30 : 0.30 + 0.20 * clamp(turnOf(vec2(abs(q.x) / W + 1e-4, (q.y - WALL) / RISE)) / 1.5708, 0.0, 1.0); return texture(uAround, vec2((q.z - Z0) / (Z1 - Z0), q.x < 0.0 ? up : 1.0 - up)).rgb; }
vec3 day(vec3 out_, float k) { vec3 l = ${v3(THROUGH)} * (uSkyTint * 0.93 + uSunTint_ * 0.42 * max(dot(out_, uSunAt), 0.0)); return l * 0.62 * k / (1.0 + 0.50 * dot(l, vec3(0.3, 0.5, 0.2))); }
vec3 house(vec3 p, vec3 d, float far) {
  float dx = abs(d.x) < 1e-4 ? 1e-4 : d.x, dz = abs(d.z) < 1e-4 ? 1e-4 : d.z, t = ((dx > 0.0 ? W : -W) - p.x) / dx; vec3 q = p + d * t; bool vault = q.y > WALL;
  if (vault) { vec2 o = vec2(p.x / W, (p.y - WALL) / RISE), e = vec2(d.x / W, d.y / RISE); float a = dot(e, e), b = dot(o, e), k = dot(o, o) - 1.0; t = (-b + sqrt(max(b * b - a * k, 0.0))) / a; q = p + d * t; }
  float tz = ((dz > 0.0 ? Z1 : Z0) - p.z) / dz; bool end_ = tz < t; if (end_) { t = tz; q = p + d * t; }
  float soft = 0.02 + 0.012 * t + far; vec3 light = lit(q); vec2 lay = end_ ? vec2(q.x, q.y) : vec2(q.z, q.y < WALL ? q.y : WALL + 8.05 * turnOf(vec2(abs(q.x), q.y - WALL)) / 1.5708); float tone = textureLod(uStone, vec3(lay / (vault && !end_ ? vec2(3.2, 1.6) : vec2(4.8, 2.4)), vault && !end_ ? 1.0 : 0.0), 2.5 + far * 20.0).a;
  vec3 c = vec3(0.84, 0.83, 0.79) * light * (0.5 + 0.9 * tone);
  if (end_) { vec2 m = q.xy - vec2(0.0, dz > 0.0 ? ${f(FAN.y)} : ${f(ROSE.y)}); float r = length(m), R = dz > 0.0 ? ${f(FAN.r)} : ${f(ROSE.r)}; c = mix(c, day(vec3(0.0, 0.0, sign(dz)), 0.85 + 0.3 * dice(floor(m / vec2(0.62, 0.44)))), smoothstep(R + soft, R - soft, r)); if (dz > 0.0) c *= 1.0 - 0.75 * smoothstep(${f(SALT.gate)} + soft, ${f(SALT.gate)} - soft, abs(q.x)) * step(q.y, ${f(SALT.tall)}); }
  else if (!vault) {
    float s = (q.z - Z0) / BAY, k = floor(s), x = abs(fract(s) - 0.5) * BAY, y = q.y; bool door = ${SIDES.map((s) => `(${s.side > 0 ? "dx > 0.0" : "dx < 0.0"} && k == ${f(Math.floor((s.z - SALT.z0) / SALT.bay))})`).join(" || ")};
    float h = door ? 1.31 : ${f(PANE.high - PANE.half * 0.95)}, w = door ? 0.85 : ${f(PANE.half)}, foot = door ? 0.0 : ${f(PANE.sill)}, bow = door ? 0.89 : ${f(PANE.half * 0.95)}, top = foot + h + bow * sqrt(max(0.0, 1.0 - x * x / (w * w))), in_ = smoothstep(w + soft, w - soft, x) * smoothstep(foot - soft, foot + soft, y) * smoothstep(top + soft, top - soft, y);
    c = mix(c, door ? light * 0.10 : day(vec3(sign(dx), 0.0, 0.0), 0.72 + 0.46 * dice(floor(vec2(q.z, y) / vec2(0.62, 0.44)) + k)), in_);
  }
  // The ribs stand a little before the walls, the backbone hangs under the vault.
  if (!end_) { vec3 e = p + d * t * 0.87; float r = abs(fract((e.z - Z0) / BAY + 0.5) - 0.5) * BAY; c = mix(c, vec3(0.74, 0.68, 0.565) * light * 0.95, smoothstep(0.20 + soft, 0.20 - soft, r) * step(0.4, e.y)); }
  { float k = (8.30 - p.y) / max(d.y, 1e-3); vec3 e = p + d * k; if (k < t) { float bone = 0.16 + 0.42 * pow(max(0.0, cos((fract(e.z / 0.68) - 0.5) * 3.9)), 1.6); c = mix(c, vec3(0.70, 0.64, 0.53) * lit(vec3(e.x, 8.2, clamp(e.z, Z0, Z1))) * 0.8, smoothstep(bone + soft, bone - soft, abs(e.x))); } }
  // Whoever stands beside the water.
  for (int i = 0; i < ${SHADES}; i++) { vec4 s = uShades[i]; if (s.w <= 0.0) continue; vec2 g = normalize(d.xz + 1e-5), o = s.xy - p.xz; float along = dot(o, g); if (along < 0.0) continue; float off = abs(o.x * g.y - o.y * g.x), y = p.y + d.y * along / max(length(d.xz), 1e-3) - s.z, wide = 0.27 * smoothstep(1.72, 1.45, y) * (0.75 + 0.35 * smoothstep(1.5, 0.2, y)); if (y > 0.0 && along / max(length(d.xz), 1e-3) < t) c = mix(c, vec3(0.16, 0.13, 0.11) * lit(vec3(s.x, 1.2, s.y)), smoothstep(wide + soft, wide - soft, off)); }
  for (int i = 0; i < ${LIGHTS}; i++) { vec4 l = uLights[i]; if (l.w <= 0.0) continue; vec3 o = l.xyz - p; float along = dot(o, d); if (along < 0.0) continue; float off = length(o - d * along); c += (vec3(1.0, 0.62, 0.26) * 7.0 * smoothstep(0.045 + 0.4 * soft, 0.0, off) / (1.0 + 60.0 * soft * soft) + vec3(1.0, 0.50, 0.19) * 0.30 * exp(-9.0 * off)) * uFlames * l.w; }
  return c;
}
void main() {
  vec3 to = uEyeAt - vP; float dist = length(to); vec3 v = to / dist; vec2 p = vP.xz; float t = uSeconds; int k = int(vPool + 0.5);
  // Hardly a breath of wind goes over it; where water falls into it rings run outwards, and it is white.
  float fine = clamp(1.0 - dist / 22.0, 0.0, 1.0), foam = 0.0; vec2 g = vec2(cos(p.x * 5.1 + 0.9 * t + sin(p.y * 2.3)) + 0.7 * cos(p.x * 11.0 - 1.3 * t + p.y * 7.0), cos(p.y * 4.3 - 0.8 * t + sin(p.x * 2.9 + 1.0)) + 0.7 * cos(p.y * 12.0 + 1.1 * t + p.x * 5.0)) * 0.0022;
  for (int i = 0; i < 5; i++) { vec4 q = uFalls[i]; if (abs(q.w - vPool) > 0.5) continue; vec2 o = p - q.xy; o.x = sign(o.x) * max(abs(o.x) - q.z, 0.0); float r = length(o) + 1e-3; g += o / r * cos(r * 17.0 - t * 9.0 + 2.0 * grain(p * 3.0)) * 0.085 * uRuns * exp(-1.1 * r); foam += uRuns * smoothstep(0.62, 0.0, r + 0.42 * grain(vec2(p.x * 9.0, p.y * 9.0) + vec2(0.0, -t * 2.2)) - 0.10) * (0.55 + 0.6 * grain(p * 23.0 + t * 3.0)); }
  if (k == 4 && uRuns > 0.0) g += vec2(0.0, 0.03 * cos(p.y * 9.0 + t * 5.0 + 3.0 * grain(p * 2.0 + t))) * uRuns;
  vec3 N = normalize(vec3(-g.x * (0.35 + 0.65 * fine), 1.0, -g.y * (0.35 + 0.65 * fine))); vec3 M = reflect(-v, N); M.y = max(M.y, 0.02); float edge = 1.0 - max(dot(N, v), 0.0), throws = 0.028 + 0.972 * edge * edge * edge * edge * edge; vec3 around = lit(vec3(p.x, 0.6, clamp(vP.z, Z0, Z1)));
  vec3 c = house(vec3(vP.x, vP.y, vP.z), normalize(M), 0.0); foam = clamp(foam, 0.0, 0.9); oColour = vec4(c * throws * (1.0 - foam) + vec3(0.95) * around * foam, throws + (1.0 - throws) * foam);
}
`;
