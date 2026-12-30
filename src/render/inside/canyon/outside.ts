// The canyon behind the openings of the hanging village and under its floor (canyon.glsl.ts): one large box round the whole house, seen from inside, on which every ray is followed out into the open. It is drawn last, and so only where nothing stands before it.
// And the same canyon, another stretch of it, behind the window of the room where one rests: one shader for both, so it has to be built only once.
import { BoxGeometry, BufferAttribute, BufferGeometry, GLSL3, Matrix3, Mesh, RawShaderMaterial, Vector3, type IUniform } from "three";
import { L2 } from "../../../inside/canyon/plan";
import { REST } from "../../../inside/canyon/rest";
import { CANYON_AIR, CANYON_OUT, CANYON_SUN } from "../canyon.glsl";
import type { Shown } from "../part";
import { ROOM_HEAD } from "../room.glsl";
import { TURN_GLSL } from "../../sure.glsl";

/** `uLies`, `uPut`: how the room lies in the canyon; `uBright`: how bright that looks from there (against the hall); `uFrom`: 1 for the hall, that hangs in its air, 0 for a window somewhere else in the rock. */
const material = (uniforms: Record<string, IUniform>): RawShaderMaterial => new RawShaderMaterial({ name: "canyon outside", glslVersion: GLSL3, side: 2, uniforms, vertexShader: "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(position, 1.0); }",
  fragmentShader: ROOM_HEAD + TURN_GLSL + "uniform sampler2DArray uStone; uniform mat3 uLies; uniform vec3 uPut; uniform float uBright, uFrom; vec3 sun_; in vec3 vW; out vec4 oColour;\n" + CANYON_SUN + CANYON_OUT.replaceAll("uSunAt", "sun_") + CANYON_AIR + "void main() { vec3 d = normalize(vW - uEyeAt); pixel_ = clamp(length(fwidth(d)) * 0.7, 0.0003, 0.01); sun_ = uLies * uSunAt; vec3 c = outside(uLies * uEyeAt + uPut, uLies * d, uFrom > 0.5) * OUT * uBright; if (uFrom > 0.5) c += air(uEyeAt, d, 900.0); oColour = vec4(max(c, 0.0), 1.0); }" });
export function showOutside(hall: Shown): void {
  const box = new BoxGeometry(120, 120, 120); box.deleteAttribute("normal"); box.deleteAttribute("uv");
  hall.hang(new Mesh(box, material({ ...hall.uniforms, uLies: { value: new Matrix3() }, uPut: { value: new Vector3() }, uBright: { value: 1 }, uFrom: { value: 1 } })), 1);
}
/** Behind the window at the end of that room. Whoever looks out of it does not look straight at the wall opposite (that is a carpet hung before the panes), but along the canyon: a valley that comes in from the side, a tower of rock, and cliffs one behind the other until the air swallows them.
 * How far that way is turned from straight across (radians); where the eyes of somebody who stands at the window are in the canyon (m); how bright it is out there (against the hall: eyes that have got used to this room see it brighter than it is). */
const TURN = -0.7, EYE = [-6, 14, -2] as const, BRIGHT = 0.52;
export function showView(rest: Shown): void {
  const c = Math.cos(TURN), s = Math.sin(TURN), lies = new Matrix3().set(s, 0, -c, 0, 1, 0, c, 0, s); /* (No larger than the opening: or it would shine through the finest crack beside it.) */ const z = REST.z1 + 0.42, w = 1.74, low = L2 + 0.55, high = L2 + 1.845, g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([w, low, z, -w, low, z, -w, high, z, w, high, z]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  rest.hang(new Mesh(g, material({ ...rest.uniforms, uOpened: { value: 0 }, uLies: { value: lies }, uPut: { value: new Vector3(...EYE).sub(new Vector3(0, L2 + 1.5, REST.z1 - 1).applyMatrix3(lies)) }, uBright: { value: BRIGHT }, uFrom: { value: 0 } })), 1);
}
