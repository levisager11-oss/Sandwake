// What one's own aircraft and the room it stands in know of each other: its shadow on whatever lies below it, and the room as it is seen in its glass and on its plates (guests.ts works both out).
import { Matrix4, Vector4, type Texture } from "three";
import { HEAD } from "../passes";
import { PROBE_GLSL } from "./probe.glsl";

/** Its two shadows, both soft: `uUnder`: what it keeps from the light of the room, that comes from above and from everywhere (it stands still, and so does this one); `uBeside`: what it keeps from the lamp in somebody's hand, which goes about. `...At`: into that picture (0 to 1), and how far off the lamp; `uUnderOf`: how much each takes, 0 while there is no aircraft, and how far from its lamp the middle of the aircraft is (m). */
export const underUniforms = { uUnder: { value: null as Texture | null }, uBeside: { value: null as Texture | null }, uUnderAt: { value: new Matrix4() }, uBesideAt: { value: new Matrix4() }, uUnderOf: { value: new Vector4() } };
export const UNDER_GLSL = /* glsl */`
uniform sampler2D uUnder, uBeside; uniform mat4 uUnderAt, uBesideAt; uniform vec4 uUnderOf;
/** Where a place in the room lies in the picture of a shadow (xy), and how much farther from the lamp than the aircraft (z, m): what lies nearer to it than that has nothing before it. */
vec3 shadowAt(mat4 at, float far, vec3 p) { vec4 q = at * (uRoom * vec4(p, 1.0)); return vec3(q.xy / max(q.w, 0.1), q.w - far); }
float inPicture(vec3 q) { vec2 e = abs(q.xy - 0.5); return e.x < 0.5 && e.y < 0.5 ? smoothstep(-0.5, 0.7, q.z) : 0.0; }
/** How much is left there of the light of the room (x) and of that of the lamp (y). */
vec2 beside(vec3 p) {
  if (uUnderOf.x <= 0.0) return vec2(1.0); vec3 a = shadowAt(uUnderAt, uUnderOf.z, p), b = shadowAt(uBesideAt, uUnderOf.w, p);
  return 1.0 - uUnderOf.xy * vec2(textureLod(uUnder, a.xy, 0.0).r * inPicture(a), textureLod(uBeside, b.xy, 0.0).r * inPicture(b));
}
`;

/** The room as a mirror ball sees it that hangs where the aircraft stands: the light that comes there from all sides, without what its lamp gives (`uTaken`, from `uFrom`), and darker below, where its own shadow lies. For `drawBall` in light.ts. */
export const BALL = HEAD + PROBE_GLSL + /* glsl */`
uniform vec3 uProbe[4], uTaken, uFrom; uniform float uBelow, uSize, uRough; uniform int uFace; out vec4 oOut;
void main() {
  vec2 c = gl_FragCoord.xy / uSize * 2.0 - 1.0;
  vec3 d = normalize(uFace == 0 ? vec3(1, -c.y, -c.x) : uFace == 1 ? vec3(-1, -c.y, c.x) : uFace == 2 ? vec3(c.x, 1, c.y) : uFace == 3 ? vec3(c.x, -1, -c.y) : uFace == 4 ? vec3(c.x, -c.y, 1) : vec3(-c.x, -c.y, -1)), matt = shone(d, uProbe[0], uProbe[1]) + shone(d, uProbe[2], uProbe[3]), least = 0.12 * (uProbe[0] + uProbe[2]);
  // (What is matt sees half of the room at once. What shines sees more of a difference between where the light comes from and where it does not.)
  vec3 sharp = uProbe[0] * max(0.10, 1.0 + 2.5 * dot(d, uProbe[1])) + uProbe[2] * max(0.10, 1.0 + 2.5 * dot(d, uProbe[3]));
  oOut = vec4(max(mix(sharp, matt, uRough) - uTaken * max(dot(d, uFrom), 0.0), least) * mix(uBelow, 1.0, smoothstep(-0.95, 0.15, d.y)), 1.0);
}
`;
