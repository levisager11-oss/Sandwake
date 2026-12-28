// The threads on the great loom that are not woven yet: two sheets of them, one behind the other, from the edge of the work up to the beam under the crack in the roof. Each thread is worked out for every pixel by how much of it that covers: near by one sees single threads, from farther off an even veil, and never anything that flickers.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial } from "three";
import { LOOM, woven } from "../../../inside/canyon/plan";
import type { Shown } from "../part";
import { ROOM_HEAD } from "../room.glsl";

/** At so many heights the light is asked for. */
const LIGHTS = 6, LOW = 5, HIGH = 13.4;
export function showWarp(hall: Shown): { show(): void } {
  const at: number[] = [], which: number[] = [], index: number[] = [], { x0, x1, z, top } = LOOM, nx = 40, ny = 3;
  for (const s of [1, 0]) { const from = at.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, low = woven(x) - 0.06, y = low + (top - low) * j / ny; at.push(x, y, z - 0.015 - s * 0.13 * Math.sin(Math.PI * Math.min(1, (y - low) / (top - low) * 1.6 + 0.1) * 0.5)); which.push(s); if (i < nx && j < ny) { const o = from + j * (nx + 1) + i; index.push(o, o + 1, o + nx + 2, o, o + nx + 2, o + nx + 1); } } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("aSheet", new BufferAttribute(new Float32Array(which), 1)); g.setIndex(index); const lit = Array.from({ length: LIGHTS }, () => new Color()), probe = new Float32Array(12);
  hall.hang(new Mesh(g, new RawShaderMaterial({ name: "warp", glslVersion: GLSL3, side: 2, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...hall.uniforms, uLit: { value: lit } },
    vertexShader: `precision highp float; uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform vec3 uLit[${LIGHTS}]; in vec3 position; in float aSheet; out vec3 vAt, vLit; flat out float vSheet;
void main() { vAt = position; vSheet = aSheet; float k = clamp((position.y - ${LOW.toFixed(1)}) / ${(HIGH - LOW).toFixed(2)}, 0.0, 1.0) * ${(LIGHTS - 1).toFixed(1)}; vLit = vec3(0.0); for (int i = 0; i < ${LIGHTS}; i++) vLit += uLit[i] * max(0.0, 1.0 - abs(k - float(i))); gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(position, 1.0); }`,
    fragmentShader: ROOM_HEAD + `in vec3 vAt, vLit; flat in float vSheet; out vec4 oColour;\n${hall.sunlit}
void main() {
  const float S = 0.0125, W = 0.0036; float x = vAt.x / S + 0.5 * vSheet, px = max(length(vec2(dFdx(vAt.x), dFdy(vAt.x))), 1e-5), j = floor(x), off = (x - j - 0.5) * S, dice = fract(sin(j * 12.9898 + vSheet) * 43758.5453), w = W * (0.8 + 0.4 * dice);
  float one = clamp((w * 0.5 + px * 0.5 - abs(off)) / px, 0.0, 1.0) * min(1.0, w / px), far = smoothstep(0.30, 0.75, px / S);
  // (No warp is quite even: here the threads stand close, there one sees through between them.)
  float close_ = 1.0; for (int i = 0; i < 4; i++) { float per = 0.047 * pow(2.3, float(i)), a = vAt.x / per + 2.0 * float(i) + vSheet * 0.37 + 0.015 * vAt.y, k = floor(a), e = fract(a); float d0 = fract(sin(k * 78.233 + float(i)) * 43758.5453), d1 = fract(sin((k + 1.0) * 78.233 + float(i)) * 43758.5453); close_ += (mix(d0, d1, e * e * (3.0 - 2.0 * e)) - 0.5) * 0.85 * smoothstep(1.0, 0.3, px / per); }
  float all = mix(one, W / S * max(close_, 0.12), far);
  // (Seen from the side the sheet is denser; and every hundred threads one bundle has been dyed.)
  float side = abs(normalize(uEyeAt - vAt).z); all = 1.0 - pow(1.0 - all, 1.0 / max(side, 0.25)); float round_ = mix(1.0, 0.55 + 0.45 * sqrt(max(0.0, 1.0 - 3.6 * off * off / (w * w))), smoothstep(0.7, 0.2, px / w)), bundle = smoothstep(0.47, 0.49, abs(fract(vAt.x / 1.04 + 0.31) - 0.5));
  vec3 c = mix(vec3(0.88, 0.80, 0.66) * (0.82 + 0.36 * mix(dice, 0.5, smoothstep(0.3, 0.7, px / S))), vec3(0.50, 0.20, 0.12), bundle * 0.6) * round_ * (vLit * 2.7 + uSunTint_ * 0.42 * 1.1 * sunlit(vAt + vec3(0.0, 0.0, 0.03))); c *= mix(1.0, 0.6, vSheet);
  oColour = vec4(max(c, 0.0) * all, all);
}` })), 4);
  return { show() { for (let i = 0; i < LIGHTS; i++) { hall.probe(-0.2, LOW + (HIGH - LOW) * i / (LIGHTS - 1), LOOM.z + 0.6, probe); lit[i].setRGB(probe[0] + probe[6], probe[1] + probe[7], probe[2] + probe[8]); } } };
}
