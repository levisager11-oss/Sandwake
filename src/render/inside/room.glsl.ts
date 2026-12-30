// How a room looks: stone, plaster, wood and cloth in light that has been worked out beforehand (tools/bake), with the sun's own discs of light drawn live. Everything in the space of the room.
import { CLOTH, CURTAIN } from "../../inside/dunes/door";
import { ASHLAR, COURSES, LIMED, PAINTED, WORN, WOVEN, type Room, type Stuff } from "../../inside/form";
import type { IUniform } from "three";
import type { Shown } from "./part";
import { TURN_GLSL } from "../sure.glsl";
import { PROBE_GLSL } from "./probe.glsl";

export const f = (v: number): string => v.toFixed(5);
/** What is special about a room for whoever draws it (looks.ts knows them all). */
export interface Look {
  /** GLSL: which places the sun reaches: `vec2 hole(vec3 q)` (how far it is to the next hole, and how large that is) and `float sunlit(vec3 p)`. */
  sun: string;
  /** GLSL: whether a place that is in the sun by that belongs to this room at all (`p`, in the space of the hall). Only for the hall: people walk from it into the others. */
  within?: string;
  /** The stuff of all that moves in it, if somebody has looked that up (tests/works.test.ts does it again): their shader is as much shorter. */
  moving?: readonly number[];
  /** Its GLSL uses `die`, `cloud` and `clouds` (clouds.ts). */
  clouds?: boolean;
  /** Its floor is laid in rings round the middle. */
  rings?: boolean;
  /** GLSL: how dirt colours the foot of a wall. */
  foot?: string;
  /** GLSL, a condition: here a surface may have holes in it, that are drawn as panes before the sky (`vPos`, `skin`). */
  panes: string;
  /** GLSL: where a beam ends (`vW`), 0 to 1. */
  ends: string;
  /** How much dust there is in its air. */
  dust: number;
  /** Its walls know what light hangs in the air before them, and draw it themselves: no tubes under its holes. */
  air?: boolean;
  /** Its lamps are only worked out, none of them burns: what lies behind its walls is black. */
  unlit?: boolean;
  /** Bright sky behind its open windows. */
  windows?: boolean;
  /** How much of the light outside comes into the house, that of the sky and that of the sun (or the moon): by how high that stands, and how far the night has come. `pale`: how much of the colour of the sky is lost on its way. Without it: all of it, always. */
  comes?(up: number, night: number): readonly [sky: number, sun: number, pale: number];
  /** For people and moving things: how much of the light of the lamps is left at a place, by how much of it there is, and how far the night has come; if its walls do the same (`own.last`). */
  deepens?(lamps: number, night: number): number;
  /** GLSL before `main` of its walls; in it, once their stuff is known (`colour`, `slope`, `smooth_`, `g`, `lay`); and at its end, once their light is (`c`, `N`, `v`, `sky`, `lamps`, `sun`, `light`). */
  own?: { head?: string; stuff?: string; /** What glows (`glows`), if it is more than `vGlow` in a few clouds. */ glows?: string; last?: string; /** The same as `last`, and before it, but only for walls and what stands still: panes, light on a ceiling. (What moves need not know of it.) */ still?: string; /** GLSL before `main` of its vertices, and where whatever hangs is moved (`p`, `lay`, `free`: from 5 on it is nothing of what the others have): a door of planks, say. */ moves?: { head: string; how: string } };
  /** GLSL: `void many(inout vec3 at, inout vec3 up, vec3 put)` puts one of many moving things into its place. */
  many?: string;
  /** Its courses (COURSES) are none but rock as it grew: they need not be shifted against each other, that would be a straight line across it. They are bent instead, so that nobody finds the same crack twice. */
  grown?: boolean;
  /** Which stone and which paintings it is made of (stuff.ts). */
  stones?: string; paints?: string;
  uniforms?(): Record<string, IUniform>;
  /** Whether the beam of a hole has met something at that place, `t` metres from its hole; for whom the walls and the floor of a plain room are not enough. */
  reach?(x: number, y: number, z: number, t: number, room: Room): boolean;
  /** Hangs something of its own in the room, as soon as that is there: what one sees through its window. */
  view?(room: Shown): void;
}

/** For all other rooms: a few round holes, and what hangs in the way of the light. `hole` tells how near a place in a wall lies to the next of them. */
export const PLAIN_SUN = /* glsl */`
#define HOLES 3
#define VEILS 4
uniform vec4 uHoles[HOLES], uOut[HOLES], uVeils[VEILS]; // where and how large; which way is out; a sheet that hangs across: its z, from x to x, how low it comes
vec2 hole(vec3 q) { vec2 best = vec2(9.0, 0.0); for (int i = 0; i < HOLES; i++) if (uHoles[i].w > 0.0) { float d = distance(q, uHoles[i].xyz); if (d - uHoles[i].w < best.x - best.y) best = vec2(d, uHoles[i].w); } return best; }
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0; float lit = 0.0;
  for (int i = 0; i < HOLES; i++) { float o = dot(uSunAt, uOut[i].xyz); if (uHoles[i].w <= 0.0 || o < 0.05) continue; float t = dot(uHoles[i].xyz - p, uOut[i].xyz) / o; if (t < 0.03) continue; float d = distance(p + uSunAt * t, uHoles[i].xyz), soft = 0.010 + 0.0062 * t; lit = max(lit, smoothstep(uHoles[i].w + soft, uHoles[i].w - soft, d) * smoothstep(0.05, 0.25, o)); }
  if (lit > 0.0 && abs(uSunAt.z) > 1e-4) for (int i = 0; i < VEILS; i++) { if (uVeils[i].x <= 0.0) continue; float t = (uVeils[i].x - p.z) / uSunAt.z; vec3 q = p + uSunAt * t; if (t > 0.09 && q.x > uVeils[i].y && q.x < uVeils[i].z && q.y > uVeils[i].w && q.y < 3.5) lit = 0.0; }
  return lit;
}
`;
/** A room behind a door, with a few round holes at most. */
export const PLAIN: Look = { sun: PLAIN_SUN, panes: "skin == 10 || skin == 11", ends: "smoothstep(13.97, 14.03, vW.z)", dust: 0.011 };
/** Cloth that hangs: a slow swing, stronger towards its foot, and it gives way before somebody who comes near. */
const hangs = (moves?: { head: string; how: string }): string => /* glsl */`
uniform vec3 uOthers[2], uShut, uDoors[3]; // the curtains of its doors: how far shut; and which way they look, and where the middle is they are turned round (x, z)
${moves?.head ?? ""}vec3 gives(vec3 p, vec2 lay, float free) {
  float w = uSeconds * 1.1 + lay.x * 2.3; vec2 d = p.xz - uEyeAt.xz; float far = length(d), near = 1.0 - smoothstep(0.32, 0.95, far);
  vec2 off = vec2(sin(w) + 0.5 * sin(w * 2.7 + lay.y * 1.7), cos(w * 0.83 + 1.0) + 0.5 * sin(w * 2.1 + lay.y * 2.3)) * 0.028 * free * free * uDraught + d / max(far, 0.05) * near * 0.62 * smoothstep(0.0, 0.30, free);
  // (And before whoever else walks through.)
  for (int i = 0; i < 2; i++) { vec2 e = p.xz - uOthers[i].xz; float l = length(e), n = (1.0 - smoothstep(0.30, 0.85, l)) * step(-50.0, uOthers[i].y); off += e / max(l, 0.05) * n * 0.42 * smoothstep(0.0, 0.30, free); near = max(near, n); }
  return p + vec3(off.x, near * free * 0.10, off.y);
}
vec3 swayed(vec3 p, vec3 n, vec2 lay, float free) {
  if (free <= 0.0) return p;
${moves ? "  if (free >= 5.0) { " + moves.how + " return p; }\n" : ""}  if (free >= 2.0) {
    // The curtain of a door: spread before it (1) or drawn aside (0). It comes from the side on which it hangs.
    int j = clamp(int(free) - 2, 0, 2); free = fract(free) * 0.75; float shut = uShut[j];
    if (shut > 0.0) { vec3 D = uDoors[j]; vec2 along = vec2(cos(D.x), -sin(D.x)), out_ = vec2(-along.y, along.x), p0 = p.xz - D.yz; float u = lay.x / ${f(CLOTH)}, x = dot(p0, along), q = dot(p0, out_), k = smoothstep(0.0, 1.0, shut); x = mix(x, mix(${f(CURTAIN.x + CURTAIN.half)}, -1.02, u), k); q = ${f(CURTAIN.z)} + (q - ${f(CURTAIN.z)}) * mix(1.0, 0.30, k); p.xz = D.yz + along * x + out_ * q; }
  }
  // Whoever stands in it has it round them like a sleeve: then each of its two sides lies on its own side of the middle, or they would come through each other.
  float at_ = distance(p.xz, uEyeAt.xz); for (int i = 0; i < 2; i++) at_ = min(at_, distance(p.xz, uOthers[i].xz) + step(uOthers[i].y, -50.0) * 9.0);
  if (at_ > 1.1) return gives(p, lay, free);
  vec3 c = p - n * 0.012, t = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-5, 0.0, 0.0)), b = cross(n, t), m = gives(c, lay, free); return m + 0.012 * normalize(cross(gives(c + t * 0.02, lay, free) - m, gives(c + b * 0.02, lay, free) - m));
}
`;

export const roomVertex = (look: Look): string => /* glsl */`
uniform vec3 uEyeAt; uniform float uSeconds, uDraught;
in vec2 aLight, aLay; in vec3 aTint, aSun; in vec4 aHow; in float aHang;
out vec3 vPos, vNormal_, vTint, vSun; out vec2 vLight, vLay; flat out vec4 vHow;
#ifdef GLOWS
in vec4 aGlow; flat out vec4 vGlow;
#endif
${hangs(look.own?.moves)}
void main() {
#ifdef GLOWS
  vGlow = aGlow;
#endif
  vPos = swayed(position, normal, aLay, aHang); vNormal_ = normal; vTint = aTint; vLight = aLight; vLay = aLay; vHow = aHow; vSun = aSun; gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0); }
`;
/** Uniforms every material of a room knows. */
export const ROOM_HEAD = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform vec3 uSunAt, uSunTint_, uSkyTint, uLampTint, uEyeAt; uniform float uSeconds, uDust;
`;
/** What lies in a room. Only that is in its shader: a computer's graphics card takes most of a second to finish the whole of it, and stands still meanwhile. */
export interface Holds { /** The stuff of its surfaces. */ skins: ReadonlySet<number>; /** A floor of slabs laid in rows. */ laid: boolean; /** Still water. */ water: boolean }
export const EVERYTHING: Holds = { skins: new Set([1, 2, 3, ASHLAR, COURSES, LIMED, WORN, PAINTED, WOVEN]), laid: true, water: true };
export const holds = (surfaces: readonly { stuff: Stuff }[]): Holds => ({ skins: new Set(surfaces.map((s) => s.stuff.skin)), laid: surfaces.some(({ stuff: s }) => s.skin === WORN && s.shine > 0.105 && s.shine < 0.135), water: surfaces.some(({ stuff: s }) => s.shine > 0.985) });
/** One after the other, the last of them without asking: whatever is none of the others is that. */
const oneOf = (all: readonly (readonly [is: boolean, when: string, then: string])[]): string => { const some = all.filter(([is]) => is); return some.map(([, when, then], k) => (k < some.length - 1 ? "if (" + when + ") " : "") + "{\n" + then + "  }").join(" else ") + "\n"; };
/** `moves`: something that moves in the room, and takes its light from the place it is at. */
export const roomFragment = (look: Look, moves = false, { skins: has, laid, water }: Holds = EVERYTHING): string => { const blocks = [ASHLAR, COURSES, LIMED, WORN].some((k) => has.has(k)), rings = !!look.rings && !moves; return ROOM_HEAD + /* glsl */`
uniform sampler2D uLight, uHue, uWays, uWays2; uniform sampler2DArray uSkins, uStone, uPaint; uniform vec3 uScale; // how much 1 in each map is: sky, lamps, sun
uniform vec4 uPool; // still water in a round room with a painted wall: its middle (x, z), how far off the wall is, 1 if there is any
${moves ? "uniform vec3 uProbe[4]; uniform vec3 uProbeSun;\n" + PROBE_GLSL : ""}uniform float uCold; in vec3 vPos, vNormal_, vTint, vSun; in vec2 vLight, vLay; flat in vec4 vHow;
#ifdef GLOWS
flat in vec4 vGlow; // what it glows with by itself (w 1), or how much daylight it lets through (w 2)
#endif
out vec4 oColour;
${TURN_GLSL}${look.sun}${look.own?.head ?? ""}
void main() {
  vec3 n = normalize(vNormal_), to = uEyeAt - vPos; float dist = length(to); vec3 v = to / dist;
  // Which way the stuff lies on the wall: across and up, from how both change over the picture.
  vec2 lay = vLay, lx = dFdx(vLay), ly = dFdy(vLay); vec3 px = dFdx(vPos), py = dFdy(vPos), cx = cross(py, n), cy = cross(n, px), T = cx * lx.x + cy * ly.x, B = cx * lx.y + cy * ly.y; float size_ = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); T *= size_; B *= size_;
  int skin = int(vHow.x + 0.5); vec4 g; vec2 slope; vec3 colour = vTint; float shade = 1.0, smooth_ = vHow.z, gone = 0.0;
  // Floors are laid in rings round the well, slab by slab, each of a stone of its own; no two are quite alike.
  vec3 tilt = vec3(0.0); bool slabs = ${rings ? "vHow.z > 0.23 && vHow.z < 0.3 && n.y > 0.9 && vPos.y < 0.01" : "false"}, stones = ${laid ? "!slabs && vHow.x > 12.5 && vHow.x < 13.5 && vHow.z > 0.11 && vHow.z < 0.13 && n.y > 0.9" : "false"}; float slab = 0.0, joint = 0.0;
  vec2 e_ = vec2(1.0); float r_ = length(vPos.xz), many = 1.0, u_ = 0.0, w_ = fwidth(r_) + 0.002;
${rings ? `  if (slabs) { float row = floor(r_ / 1.15); many = floor(6.2831853 * (row + 0.5) * 1.15 / 1.45); u_ = (turnOf(vPos.zx) / 6.2831853 + 0.5) * many + 0.5 * mod(row, 2.0); slab = fract(sin(row * 12.99 + mod(floor(u_), many) * 78.23) * 4375.5); lay += vec2(slab * 7.0, slab * 13.0); e_ = vec2((0.5 - abs(fract(u_) - 0.5)) * 6.2831853 * r_ / many, (0.5 - abs(fract(r_ / 1.15) - 0.5)) * 1.15); }
` : ""}  // In smaller rooms they lie in rows.
${laid ? `  if (stones) { float row = floor(lay.y / 0.62), len = 0.78 + 0.30 * fract(sin(row * 91.7) * 43.5); u_ = lay.x / len + fract(sin(row * 17.3) * 437.5); slab = fract(sin(row * 12.99 + floor(u_) * 78.23) * 4375.5); w_ = fwidth(lay.x) + 0.002; e_ = vec2((0.5 - abs(fract(u_) - 0.5)) * len, (0.5 - abs(fract(lay.y / 0.62) - 0.5)) * 0.62); lay += vec2(slab * 7.0, slab * 13.0); }
` : ""}  ${oneOf([[blocks, `skin >= ${ASHLAR} && skin < ${PAINTED}`, `    float kind = vHow.x - ${ASHLAR}.0; vec2 size = kind < 0.5 ? vec2(4.8, 2.4) : kind < 1.5 ? vec2(3.2, 1.6) : kind < 2.5 ? vec2(4.8, 2.4) : vec2(2.4, 1.2), gx = lx / size, gy = ly / size, q = lay / size;
    // (Every time the courses begin anew they are shifted: nobody finds the same stone twice.)
    ${look.grown ? "if (kind > 0.5 && kind < 1.5) { float w = 1.9 * q.y + 0.7 * sin(1.3 * q.x); q.x += 0.24 * sin(w); gx.x += 0.456 * cos(w) * gx.y; gy.x += 0.456 * cos(w) * gy.y; } else if (kind < 0.5) q.x += 0.381 * floor(q.y);" : "if (kind < 1.5) q.x += 0.381 * floor(q.y);"}
    // One looks into the joints: the farther a place lies back, the more it moves as one passes by.
    vec3 vt = vec3(dot(v, normalize(T)), dot(v, normalize(B)), max(dot(v, n), 0.30)); float deep = (kind < 2.5 ? 0.036 : 0.010) * smoothstep(11.0, 5.0, dist) * smoothstep(0.12, 0.35, dot(v, n)); vec2 move = vt.xy / vt.z * deep / size, at = q;
    g = textureGrad(uStone, vec3(at, kind), gx, gy);
    if (deep > 0.0) for (int i = 0; i < 3; i++) { at = q - move * (1.0 - g.b); g = textureGrad(uStone, vec3(at, kind), gx, gy); }
    slope = (g.rg - 0.5) * 3.0 * vHow.w;
    // Right before one's eyes one sees its grains.
    if (dist < 3.5) { float near = smoothstep(3.5, 1.0, dist); vec4 s = textureGrad(uSkins, vec3(lay * 2.3, 1.0), lx * 2.3, ly * 2.3); slope += (s.rg - 0.5) * 0.9 * near; g.a += (s.a - 0.5) * 0.30 * near; }
    float tone = g.a + (kind > 2.5 ? (slab - 0.5) * 0.34 : 0.0), slow = textureGrad(uStone, vec3(at * 0.23 + 0.37, 3.0), gx * 0.23, gy * 0.23).a - 0.5;
    // Darker stone is also redder, and over whole walls the colour drifts a little.
    tone = 0.56 + (tone - 0.56) * 0.62; colour = pow(vTint, vec3(1.0) + vec3(0.35, 0.80, 1.20) * (0.56 - tone) * 1.3) * (0.50 + 0.90 * tone) * (1.0 + vec3(0.12, 0.08, 0.03) * slow);
    shade = kind > 1.5 && kind < 2.5 ? 1.0 : kind < 2.5 ? mix(0.42, 1.0, smoothstep(0.02, 0.62, g.b)) : mix(0.75, 1.0, g.b);
${has.has(LIMED) ? `    if (kind > 1.5 && kind < 2.5) {
      // Here and there the plaster has fallen from the blocks, more of it low down where the wall is damp: what is behind lies deeper, and its edge is broken.
      float f = textureGrad(uStone, vec3(lay * vec2(0.031, 0.062) + 0.13, 2.0), gx * 0.15, gy * 0.15).a * 1.6 + textureGrad(uStone, vec3(lay * vec2(0.09, 0.18) + 0.61, 3.0), gx * 0.43, gy * 0.43).a * 0.55 + (textureGrad(uStone, vec3(lay * vec2(0.5, 1.0), 1.0), gx * 2.4, gy * 2.4).a - 0.5) * 0.10, least = ${f(1.375)} + 0.05 * smoothstep(0.3, 2.2, vPos.y), fw = fwidth(f) + 0.003, off_ = smoothstep(least - fw, least + fw, f);
      if (off_ > 0.0) {
        vec4 s = textureGrad(uStone, vec3(q - move * 0.7 + vec2(0.29, 0.0), 0.0), gx, gy); float st = 0.50 + (s.a - 0.56) * 0.6, edge2 = exp(-max(f - least, 0.0) * 26.0); vec3 bare = pow(vTint * 0.93, vec3(1.0) + vec3(0.35, 0.80, 1.20) * (0.56 - st) * 1.3) * (0.44 + 0.85 * st);
        colour = mix(colour * (1.0 + 0.10 * exp(-abs(f - least) * 60.0)), bare, off_); slope = mix(slope, (s.rg - 0.5) * 3.0 * vHow.w, off_); shade = mix(1.0, mix(0.42, 1.0, smoothstep(0.02, 0.62, s.b)) * (1.0 - 0.55 * edge2), off_);
      } else colour *= 1.0 + 0.10 * exp(-abs(f - least) * 40.0);
    }
` : ""}    // What is carved of one piece is still made of pieces, set end to end.
    if (vHow.y > 0.0) { float x = lay.x / vHow.y, d = abs(fract(x) - 0.5), wj = fwidth(x) , gap = smoothstep(0.5 - 0.005 - 1.2 * wj + 0.006 * (g.b - 0.5), 0.5 - 0.002, d) * clamp(0.02 / max(wj, 1e-4), 0.0, 1.0); colour *= (1.0 - 0.5 * gap) * (0.93 + 0.14 * fract(sin(floor(x + 0.5) * 91.7) * 437.5)); shade *= 1.0 - 0.3 * gap; }
    // Where people walk and lean the foot of a wall is dark and greasy, and sand lies in the corner.
    if (abs(n.y) < 0.5 && vPos.y < 1.2 && vPos.y > -0.5) colour *= mix(${look.foot ?? "vec3(0.66, 0.60, 0.53)"}, vec3(1.0), smoothstep(0.0, 0.55 + 1.3 * (g.a - 0.3), vPos.y));
`], [has.has(PAINTED), `skin == ${PAINTED}`, `    // A picture on old plaster (or knotted into a carpet): its colours, and the relief of what it is painted on.
    // (What lies on the floor is knotted: near by every knot has one colour, a round back and its own bath.)
    bool wool = vPos.y < 0.05 && n.y > 0.9; vec2 spot = lay; float knots = 0.0, bath = 0.5; vec2 round_ = vec2(0.0);
    if (wool) { vec2 N_ = vHow.y < 1.5 ? vec2(820.0, 610.0) : vec2(352.0, 398.0); float px = 1.0 / max(max(length(dFdx(lay * N_)), length(dFdy(lay * N_))), 1e-4); knots = smoothstep(1.6, 4.5, px); vec2 k = lay * N_, i = floor(k); round_ = fract(k) - 0.5; spot = mix(lay, (i + 0.5) / N_, knots); bath = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }
    colour = textureGrad(uPaint, vec3(spot, vHow.y), lx, ly).rgb * vTint; vec2 q = vPos.y > 0.05 ? vec2(vPos.x + vPos.z, vPos.y) * 0.21 : lay * 9.0; vec2 qx = dFdx(q), qy = dFdy(q);
    g = textureGrad(uStone, vec3(q * vec2(1.0, 2.0), 2.0), qx * vec2(1.0, 2.0), qy * vec2(1.0, 2.0)); slope = (g.rg - 0.5) * 1.6 * vHow.w; T = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-4, 0.0, 0.0)); B = normalize(cross(n, T)); colour *= wool ? 0.92 : 0.62 + 0.62 * g.a;
    if (wool) { slope = slope * 0.5 + round_ * 1.5 * knots; colour *= 1.0 + knots * ((bath - 0.5) * 0.34 - 0.30 * smoothstep(0.30, 0.52, max(abs(round_.x), abs(round_.y)))); }
`], [has.has(WOVEN), `skin == ${WOVEN}`, `    // Threads across and along; near by one sees them, from farther off only that it is no smooth thing. Stripes, if it has any, are of the same wool in another bath.
    vec2 q = lay * 210.0; float fine = clamp(0.55 / max(max(length(lx), length(ly)) * 210.0, 1e-3) - 0.35, 0.0, 1.0); vec2 c = sin(q * 3.14159); slope = vec2(cos(q.x * 3.14159) * sign(c.y), cos(q.y * 3.14159) * sign(c.x)) * 0.35 * fine; g = textureGrad(uSkins, vec3(lay * 1.3, 1.0), lx * 1.3, ly * 1.3);
    // (Yarn spun by hand is now thick, now thin, along and across; and the dye has taken here better than there.)
    vec2 ta = lay * vec2(1.7, 23.0), tb = lay * vec2(23.0, 1.7); float yarn = textureGrad(uSkins, vec3(ta, 1.0), lx * vec2(1.7, 23.0), ly * vec2(1.7, 23.0)).a + textureGrad(uSkins, vec3(tb, 1.0), lx * vec2(23.0, 1.7), ly * vec2(23.0, 1.7)).a - 1.0, dye = textureGrad(uStone, vec3(lay * 0.43 + 0.2, 3.0), lx * 0.43, ly * 0.43).a - 0.5; colour *= (1.0 + 0.55 * yarn) * (1.0 + 0.45 * dye);
    slope += (g.rg - 0.5) * 0.7; colour *= (0.72 + 0.5 * g.a) * (1.0 - 0.22 * fine * (0.5 + 0.5 * c.x * c.y)); if (vHow.y > 0.0) { float s = lay.y / vHow.y, d = abs(fract(s) - 0.5), w2 = fwidth(s) + 0.01, thin = smoothstep(0.035 + w2, 0.035, abs(d - 0.36)), broad = smoothstep(0.16 + w2, 0.16 - w2, d); colour = mix(colour, mix(colour * 0.42, vec3(0.62, 0.55, 0.43) * (0.72 + 0.5 * g.a), step(0.10, dot(vTint, vec3(-0.5, -0.3, 0.0)) + 0.32)), max(broad * 0.85, thin)); }
`], [has.has(1) || has.has(2) || has.has(3), "", `    vec2 q = lay / vHow.y; g = texture(uSkins, vec3(q, vHow.x)); slope = (g.rg - 0.5) * 1.5 * vHow.w; colour *= (0.80 + 0.40 * g.a) * mix(0.78, 1.0, clamp(g.b * 1.3, 0.0, 1.0));
`]])}${rings || laid ? `  if (slabs || stones) { // (Their edges are broken, not drawn.)
    float ragged = 0.020 * (g.b - 0.55), d = min(e_.x, e_.y) + ragged, gap = 1.0 - smoothstep(0.006, 0.008 + 1.5 * w_, d), fade = clamp(0.03 / w_, 0.0, 1.0), rim = (1.0 - smoothstep(0.0, 0.055, d)) * fade, a = turnOf(vPos.zx);
    colour *= 1.0 - 0.55 * gap * fade; shade *= 1.0 - 0.35 * gap * fade; smooth_ *= 1.0 - gap; tilt = (e_.x < e_.y ? (stones ? vec3(1.0, 0.0, 0.0) : vec3(cos(a), 0.0, -sin(a))) * sign(fract(u_) - 0.5) : stones ? vec3(0.0, 0.0, 1.0) * sign(fract((lay.y - slab * 13.0) / 0.62) - 0.5) : vec3(sin(a), 0.0, cos(a)) * sign(fract(r_ / 1.15) - 0.5)) * rim * 0.30 + vec3(slab - 0.5, 0.0, fract(slab * 7.0) - 0.5) * 0.03; }
` : ""}${look.own?.stuff ?? ""}  vec3 N = normalize(n - (T * slope.x + B * slope.y) + tilt);
  // What has been worked out, turned to the relief by the direction it mostly comes from.
  ${moves ? `vec3 sd = uProbe[1], ld = uProbe[3], m = N - n, sky = shone(N, uProbe[0], sd) * uSkyTint, lamps = shone(N, uProbe[2], ld) * uLampTint, sun = uProbeSun * uSunTint_ * 0.9;` : `vec2 both = texture(uLight, vLight).rg; vec4 hue = texture(uHue, vLight); hue /= max(1.0 - hue, 0.02); both *= both * uScale.xy;
  vec3 s = vec3(hue.x, 1.0, hue.y) * both.x / (0.6 + 0.3 * hue.x + 0.1 * hue.y), l = vec3(hue.z, 1.0, hue.w) * both.y / (0.6 + 0.3 * hue.z + 0.1 * hue.w), sd = texture(uWays, vLight).rgb * 2.0 - 1.0, ld = texture(uWays2, vLight).rgb * 2.0 - 1.0, m = N - n;
  float ks = clamp(1.0 + 1.5 * dot(m, sd) / (0.22 + max(dot(n, sd), 0.0)), 0.25, 2.2), kl = clamp(1.0 + 1.5 * dot(m, ld) / (0.22 + max(dot(n, ld), 0.0)), 0.25, 2.2);
  vec3 sky = s * uSkyTint * ks, lamps = l * uLampTint * kl, sun = vSun * uSunTint_ * (1.0 + 0.6 * dot(m, sd));`}
#ifdef GLOWS
  // (Small things that hang free know only how bright it is where they are, and from which side the lamps shine.)
  if (vGlow.w > 2.5) { float up = 0.72 + 0.28 * N.y; ld = normalize(vec3(sin(vGlow.z), 0.45, cos(vGlow.z))); sd = vec3(0.0, 1.0, 0.0); sky = vGlow.x * uSkyTint * up; lamps = vGlow.y * vec3(1.0, 0.66, 0.38) * uLampTint * (0.55 + 0.75 * max(dot(N, ld), 0.0)); }
#endif
  // (In a cold haven everything has lost some of its colour.)
  if (uCold > 0.0) colour = mix(colour, dot(colour, vec3(0.30, 0.56, 0.14)) * vec3(0.93, 1.0, 1.08), uCold * 0.52);
  float lit = max(dot(N, uSunAt), 0.0) * (dot(n, uSunAt) > 0.0 ? sunlit(vPos + n * 0.02) : 0.0);
  vec3 light = (sky + lamps + sun) * shade + uSunTint_ * lit * 0.42 * mix(0.6, 1.0, shade), c = colour * light;
  // What is smooth throws back some of it.
  vec3 R = reflect(-v, N); float edge = pow(1.0 - max(dot(N, v), 0.0), 5.0);
  c += smooth_ * (lamps * pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 18.0) * 1.6 + sky * pow(max(dot(R, normalize(sd + 1e-4)), 0.0), 9.0) * 1.2) + smooth_ * edge * (sky + lamps) * 0.5;
  // Wool and linen are never smooth: seen along them, their finest hairs catch the light.
  if (skin == ${WOVEN} || skin == ${PAINTED} && vPos.y < 0.05) c += colour * light * 0.55 * pow(1.0 - max(dot(N, v), 0.0), 2.5);
#ifdef GLOWS
  // What glows by itself; and what is thin, with the daylight behind it. (veins: here a little more of it, there less.)
  float veins = 0.55 + 0.9 * g.a; vec3 glows = vec3(0.0); if (vGlow.w > 1.5 && vGlow.w < 2.5) glows = vGlow.rgb * (uSkyTint * mix(0.93, 1.05, abs(n.y)) + uSunTint_ * 0.42 * max(dot(-n, uSunAt), 0.0)) * veins; else if (vGlow.w > 0.5 && vGlow.w < 1.5) glows = vGlow.rgb * uLampTint * veins;
  ${look.own?.glows ?? ""}  c += glows;
#endif
  // Holes in dome or wall are panes of old glass before a bright sky.
  { if (${look.panes}) { vec2 h = hole(vPos); float w = 0.7 * length(fwidth(vPos)) + 0.012, in_ = smoothstep(h.y + w, h.y - w, h.x); vec3 look = -v; float glare = pow(max(dot(look, uSunAt), 0.0), 60.0);
    c = mix(c * mix(1.0, 0.55, smoothstep(h.y + 0.14, h.y, h.x)), (uSkyTint * 0.85 + uSunTint_ * 0.55 * glare) * (0.8 + 0.4 * g.a), in_); } }
${water ? `  if (vHow.z > 0.99) {
    // Still water: the wall and the vault stand in it upside down, and tremble a little.
    vec2 w = vPos.xz; float t = uSeconds; vec3 W = normalize(vec3(0.010 * sin(w.x * 9.0 + t * 0.9) + 0.007 * sin(w.y * 17.0 - t * 1.3 + w.x * 5.0), 1.0, 0.010 * sin(w.y * 8.0 - t * 0.8) + 0.007 * sin(w.x * 15.0 + t * 1.1))), M = reflect(-v, W); float f0 = 0.10 + 0.90 * pow(1.0 - max(dot(W, v), 0.0), 3.4); vec3 seen = (sky + lamps) * 0.55 * vec3(0.80, 0.74, 0.62);
    if (uPool.w > 0.5) { vec2 o = w - uPool.xy, d = M.xz; float A = dot(d, d) + 1e-6, B = dot(o, d), C = dot(o, o) - uPool.z * uPool.z, h = (-B + sqrt(max(B * B - A * C, 0.0))) / A; vec3 q = vPos + M * h; float turn = turnOf(vec2(q.z - uPool.y, q.x - uPool.x)), at = 1.0 - mod(turn - 3.14159265 - 0.255, 6.2831853) / (6.2831853 - 0.51); if (q.y > 0.36 && q.y < 2.76 && at > 0.0) seen = textureLod(uPaint, vec3(fract(at * 3.0), (q.y - 0.36) / 2.4, 3.0 + floor(at * 3.0)), 1.0).rgb * (sky + lamps) * 1.1; }
    c = c * (1.0 - f0) * 0.6 + seen * f0 + smooth_ * lamps * pow(max(dot(M, normalize(ld + 1e-4)), 0.0), 300.0) * 6.0;
  }
` : ""}${moves ? "" : look.own?.still ?? ""}${look.own?.last ?? ""}  oColour = vec4(max(c, 0.0), 1.0);
}
`; };

/** The same for what moves: `uPlace` puts it into the room. */
export const movingVertex = (look: Look): string => /* glsl */`
uniform mat4 uPlace;
#ifdef MANY
in vec3 aPut; // each in its own place
${look.many ?? "void many(inout vec3 at, inout vec3 up, vec3 put) { at += put; }"}
#endif
in vec2 aLight, aLay; in vec3 aTint; in vec4 aHow; in float aHang;
out vec3 vPos, vNormal_, vTint, vSun; out vec2 vLight, vLay; flat out vec4 vHow;
#ifdef GLOWS
in vec4 aGlow; flat out vec4 vGlow;
#endif
void main() {
#ifdef GLOWS
  vGlow = aGlow;
#endif
  vec3 at = position, up = normal;
#ifdef MANY
  many(at, up, aPut);
#endif
  vPos = (uPlace * vec4(at, 1.0)).xyz; vNormal_ = mat3(uPlace) * up; vTint = aTint; vLight = vec2(0.0); vLay = aLay; vHow = aHow; vSun = vec3(0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0); }
`;
/** Water that runs and falls: threads of it that slide along, clear in between. `aFlow`: how far down the way it is (m), and 0 to 1 across it. */
export const FLOW_VERTEX = /* glsl */`
in vec2 aFlow; out vec2 vFlow; out vec3 vAt; void main() { vFlow = aFlow; vAt = position; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(position, 1.0); }
`;
export const FLOW_FRAGMENT = ROOM_HEAD + /* glsl */`
in vec2 vFlow; in vec3 vAt; out vec4 oColour; uniform float uRuns; uniform vec3 uLit;
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() { float t = uSeconds, x = vFlow.y, y = vFlow.x; float n = grain(vec2(x * 13.0, y * 3.1 - t * 6.5)) * 0.6 + grain(vec2(x * 29.0 + 3.0, y * 6.3 - t * 9.0)) * 0.4, edge = smoothstep(0.0, 0.22, x) * smoothstep(1.0, 0.78, x), much = clamp((n - 0.72 + 0.62 * uRuns) * 2.4, 0.0, 1.0) * edge * smoothstep(0.02, 0.25, uRuns);
  oColour = vec4(uLit * (0.35 + 0.9 * smoothstep(0.55, 0.95, n)) * much, much * 0.62); }
`;
/** Burning wood under a hood: tongues of flame that rise and tear off, the glow at their foot, and now and then a spark. */
export const FIRE_VERTEX = /* glsl */`
in vec2 aCorner; in vec4 aAt; in float aWide; out vec2 vC; out float vDice; uniform float uSeconds;
void main() { vec4 p = viewMatrix * uRoom * vec4(aAt.xyz, 1.0); vC = vec2(aCorner.x, aCorner.y * 0.5 + 0.5); vDice = aAt.w; vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; p.xyz += vec3(1.0, 0.0, 0.0) * aCorner.x * aWide * 0.62 + up * (vC.y * 1.55 - 0.30) * aWide; gl_Position = projectionMatrix * p; }
`;
export const FIRE_FRAGMENT = /* glsl */`
precision highp float; in vec2 vC; in float vDice; out vec4 oColour; uniform float uSeconds;
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float t = uSeconds + vDice * 31.0, y = vC.y, x = vC.x; vec2 q = vec2(x * 2.1, y * 2.6 - t * 1.75);
  float n = grain(q) * 0.55 + grain(q * 2.1 + vec2(3.1, -t * 0.9)) * 0.30 + grain(q * 4.3 + vec2(1.7, -t * 1.8)) * 0.15, bend = (grain(vec2(y * 1.6 - t * 0.8, vDice * 9.0)) - 0.5) * 0.75 * y;
  float wide = mix(0.80, 0.10, pow(y, 0.72)) * (0.80 + 0.35 * grain(vec2(t * 1.3, vDice))), edge = 1.0 - abs(x - bend) / max(wide, 0.02), heat = clamp(edge * 1.25 + (n - 0.62) * 2.1 - y * 0.85, 0.0, 1.0) * smoothstep(0.0, 0.10, y);
  vec3 c = mix(vec3(0.75, 0.10, 0.015), vec3(1.0, 0.44, 0.10), smoothstep(0.02, 0.35, heat)); c = mix(c, vec3(1.0, 0.80, 0.42), smoothstep(0.35, 0.85, heat)); c *= heat * heat * 11.0 + heat * 1.2;
  c += vec3(1.0, 0.33, 0.07) * 0.55 * exp(-x * x * 3.5 - (y - 0.17) * (y - 0.17) * 38.0) * (0.85 + 0.3 * n);
  for (int i = 0; i < 4; i++) { float k = float(i), life = fract(t * (0.23 + 0.07 * k) + k * 0.37 + vDice), go = floor(t * (0.23 + 0.07 * k) + k * 0.37 + vDice); vec2 at = vec2((dice(vec2(go, k)) - 0.5) * 0.9 + 0.25 * sin(life * 7.0 + k), 0.18 + life * 0.85); float d = length((vC - at) * vec2(1.0, 1.25)); c += vec3(1.0, 0.50, 0.16) * smoothstep(0.016, 0.004, d) * (1.0 - life) * 6.0 * step(0.45, dice(vec2(go, k + 5.0))); }
  oColour = vec4(c * smoothstep(1.0, 0.75, abs(x)) * smoothstep(1.0, 0.85, y), 0.0);
}
`;
/** The flames: a small bright core and a wide, weak glow. */
export const FLAME_VERTEX = /* glsl */`
in vec2 aCorner; in vec4 aAt; out vec2 vC; out float vLit; uniform float uSeconds, uFlames;
void main() { vec4 p = viewMatrix * uRoom * vec4(aAt.xyz, 1.0); float f = 0.86 + 0.14 * sin(uSeconds * (7.0 + aAt.w * 5.0) + aAt.w * 40.0) * sin(uSeconds * (3.1 + aAt.w * 2.0) + aAt.w * 17.0); vC = aCorner; vLit = f * uFlames; p.xy += aCorner * 0.55;
  // (Nearer than its pot, so that this does not swallow it; but only in depth: moved for real it would stand beside its lamp at the edge of the picture.)
  gl_Position = projectionMatrix * p; p.z += 0.12; vec4 near = projectionMatrix * p; gl_Position.z = near.z / near.w * gl_Position.w; }
`;
export const FLAME_FRAGMENT = /* glsl */`
precision highp float; in vec2 vC; in float vLit; out vec4 oColour;
void main() { vec2 q = vC * vec2(1.0, 1.0); float d = length(q), y = q.y; float core = smoothstep(0.085, 0.02, length(vec2(q.x * (1.25 + 3.0 * max(y, 0.0)), y * 0.62 - 0.02))); float halo = exp(-9.0 * d) * smoothstep(1.0, 0.5, d); oColour = vec4((vec3(1.0, 0.62, 0.26) * core * 9.0 + vec3(1.0, 0.50, 0.19) * halo * 0.34) * vLit, 0.0); }
`;
/** Light in the dust: a slanting tube under every hole. How long one looks through it tells how bright it is. */
export const BEAM_VERTEX = ROOM_HEAD + /* glsl */`
in vec3 aRound; in vec4 aFrom; in float aLong; out vec3 vN, vW; out float vAlong; flat out float vR;
void main() { vec3 s = uSunAt, t = normalize(cross(abs(s.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), s)), u = cross(s, t); vN = t * aRound.x + u * aRound.y; vR = aFrom.w; vAlong = aRound.z * aLong; vW = aFrom.xyz + vN * aFrom.w * (1.0 + 0.006 * vAlong) - s * vAlong; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vW, 1.0); }
`;
/** (A beam is a cone that knows no walls: where one can look through a door it has to end with the wall it falls on.) */
export const beamFragment = (look: Look): string => ROOM_HEAD + /* glsl */`
in vec3 vN, vW; in float vAlong; flat in float vR; out vec4 oColour;
void main() { vec3 v = normalize(uEyeAt - vW); float along = dot(v, uSunAt), across = sqrt(max(1.0 - along * along, 0.02)); vec3 w = (v - uSunAt * along) / across; float thick = pow(abs(dot(normalize(vN), w)), 1.5) * 2.0 * vR / across;
  float drift = 0.75 + 0.25 * sin(dot(vW, vec3(1.3, 2.1, 0.7)) + uSeconds * 0.35) * sin(dot(vW, vec3(-0.7, 1.1, 1.9)) - uSeconds * 0.22), near = smoothstep(0.3, 2.0, distance(uEyeAt, vW)), ahead = 0.55 + 0.9 * pow(max(-along, 0.0), 4.0);
  oColour = vec4(uSunTint_ * uDust * thick * drift * near * ahead * smoothstep(0.0, 0.5, vAlong) * exp(-0.03 * vAlong) * ${look.ends}, 0.0); }
`;
/** Steam over a pan: soft clouds that rise, turn and are gone. They have the light of the place they rise from. */
export const STEAM_VERTEX = /* glsl */`
in vec2 aCorner; in vec4 aAt; in vec2 aWide; out vec2 vC; out float vAge; flat out float vDice; uniform float uSeconds;
void main() { float age = fract(uSeconds * (0.13 + 0.05 * fract(aAt.w * 7.0)) + aAt.w); vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; vec4 p = viewMatrix * uRoom * vec4(aAt.xyz + vec3(0.22 * sin(aAt.w * 40.0 + age * 3.0), 0.0, 0.22 * cos(aAt.w * 31.0 + age * 2.0)) * aWide.x, 1.0); p.xyz += up * (0.10 + 1.55 * age * aWide.x); p.xy += aCorner * aWide.x * (0.34 + 0.62 * age); vC = aCorner; vAge = age; vDice = aAt.w; gl_Position = projectionMatrix * p; }
`;
export const STEAM_FRAGMENT = /* glsl */`
precision highp float; in vec2 vC; in float vAge; flat in float vDice; out vec4 oColour; uniform float uSeconds; uniform vec3 uSteam;
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() { vec2 q = vC * 1.7 + vDice * 19.0 + vec2(0.0, -uSeconds * 0.35); float n = grain(q) * 0.6 + grain(q * 2.3 + 5.0) * 0.4, a = smoothstep(1.0, 0.25, length(vC)) * smoothstep(0.28, 0.85, n) * sin(3.14159 * min(1.0, vAge * 1.15)) * 0.30; oColour = vec4(uSteam * a, a); }
`;
