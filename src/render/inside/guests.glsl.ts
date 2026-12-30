// What one's own aircraft and the room it stands in know of each other: its shadow on whatever lies below it, and the room as it is seen in its glass and on its plates (guests.ts works both out).
import { Matrix4, ShaderChunk, Vector4, type Material, type Texture } from "three";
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

/** The lamp in somebody's hand, for the aircraft it is held up to: where it is (in the room), and how much of what its one lamp gives is that (0 to 1). `uHandFar`: how far off it is from the middle of the aircraft, squared: there it is as bright as the lamp says. */
export const handUniforms = { uHandAt: { value: new Vector4() }, uHandFar: { value: 9 } };
/** Three.js knows only a far lamp here: it shines from one direction, and as brightly at the tail as at the bow. This makes it a near one: from where it really is, and the darker the farther away. */
const BY_HAND = /* glsl */`
		{ vec3 toHand_ = ( viewMatrix * vec4( uHandAt.xyz, 1.0 ) ).xyz + vViewPosition; float q_ = dot( toHand_, toHand_ ), fall_ = min( ( 0.62 + pow( uHandFar, 0.88 ) ) / ( 0.62 + pow( q_, 0.88 ) ), 2.6 ); directLight.color *= mix( 1.0, fall_, uHandAt.w ); directLight.direction = normalize( mix( directLight.direction, toHand_ / max( sqrt( q_ ), 1e-3 ), uHandAt.w ) ); }`;
export const LIT = "getDirectionalLightInfo( directionalLight, directLight );";
/** The same material for as long as it is in there: one's aircraft in the desert keeps its own, and pays nothing for this. */
export function byHand<M extends Material>(m: M): M {
  const near = m.clone() as M; near.onBeforeCompile = (shader, renderer) => { m.onBeforeCompile(shader, renderer); Object.assign(shader.uniforms, handUniforms); shader.fragmentShader = "uniform vec4 uHandAt; uniform float uHandFar;\n" + shader.fragmentShader.replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replace(LIT, LIT + BY_HAND)); };
  near.customProgramCacheKey = () => m.customProgramCacheKey() + " by hand"; return near;
}
