// The canyon behind the openings of the hanging village and under its floor (canyon.glsl.ts): one large box round the whole house, seen from inside, on which every ray is followed out into the open. It is drawn last, and so only where nothing stands before it.
import { BoxGeometry, GLSL3, Mesh, RawShaderMaterial } from "three";
import { CANYON_AIR, CANYON_OUT } from "../canyon.glsl";
import type { Shown } from "../part";
import { ROOM_HEAD } from "../room.glsl";
import { TURN_GLSL } from "../../sure.glsl";

export function showOutside(hall: Shown): void {
  const box = new BoxGeometry(120, 120, 120); box.deleteAttribute("normal"); box.deleteAttribute("uv");
  hall.hang(new Mesh(box, new RawShaderMaterial({ name: "canyon outside", glslVersion: GLSL3, side: 1, uniforms: hall.uniforms, vertexShader: "precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(position, 1.0); }",
    fragmentShader: ROOM_HEAD + TURN_GLSL + "uniform sampler2DArray uStone; in vec3 vW; out vec4 oColour;\n" + hall.sunlit + CANYON_OUT + CANYON_AIR + "void main() { vec3 d = normalize(vW - uEyeAt); pixel_ = clamp(length(fwidth(d)) * 0.7, 0.0003, 0.01); oColour = vec4(max(outside(uEyeAt, d) * OUT + air(uEyeAt, d, 900.0), 0.0), 1.0); }" })), 1);
}
