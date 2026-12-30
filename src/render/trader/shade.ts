// The shadows of the trader's ship. On itself: now and then it is drawn as the light sees it, in its own space, only as heights towards the light (its wings are left out: they are never still, look.glsl.ts works out theirs).
// On the sand below: over the finished picture, wherever the light has to come through the ship on its way there. The sun is wide, and the ship is high: the edge of that shadow is soft.
import { BoxGeometry, Camera, CustomBlending, DataTexture, GLSL3, HalfFloatType, MaxEquation, Mesh, NearestFilter, OneFactor, RedFormat, Scene, ShaderMaterial, SrcColorFactor, Vector3, Vector4, WebGLRenderTarget, ZeroFactor, type BufferGeometry, type IUniform, type WebGLRenderer } from "three";
import { height } from "../../world/dunes";
import { BORNE, MOVES_GLSL } from "./goat";
import { PAST_GLSL } from "./look.glsl";
import { BAG, FIN } from "../../world/trader-form";
import { DECK } from "../../world/ship-way";
import { LAMP, POLE, ROPE } from "../havens/kit";
import { overUniforms, OVER_GLSL, BEFORE_GLSL } from "../over";
import { drawInto, fill } from "../passes";
import { HAZE_GLSL } from "../sky";

/** All that throws a shadow lies in this box (m): aside, up and down, ahead and astern. */
const BOX = { x: DECK.wide / 2 + 3, low: -BAG.down - BAG.r - 1.5, high: 6, z0: -DECK.long / 2 - 15, z1: FIN.z1 + 2 } as const;
/** Texels along a side, for each level of quality. */
export const SIZES = [512, 1024, 1024, 1024, 2048] as const;

export interface ShipShade {
  uniforms: Record<string, IUniform>;
  /** Draws the ship as the light sees it now; `l`: towards the light, in the ship's own space. */
  draw(renderer: WebGLRenderer, solids: readonly BufferGeometry[], l: Vector3): void;
  /** How much of it is seen, 0 to 1. */
  strength(share: number): void;
  setSize(level: number): void;
  dispose(): void;
}
export function createShipShade(moves: Record<string, IUniform>): ShipShade {
  let size = 1024, target: WebGLRenderTarget | null = null; const X = new Vector4(), Y = new Vector4(), Z = new Vector4();
  // (Until it has been drawn for the first time there has to be something to read.)
  const none = new DataTexture(new Uint16Array([0]), 1, 1, RedFormat, HalfFloatType); none.needsUpdate = true;
  const uniforms: Record<string, IUniform> = { uShipCast: { value: none }, uShipX: { value: X }, uShipY: { value: Y }, uShipZ: { value: Z }, uShipSize: { value: [size, 0] } }, uFrom = { value: new Vector3() };
  const caster = new ShaderMaterial({
    name: "trader cast", glslVersion: GLSL3, side: 2, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uShipX: uniforms.uShipX, uShipY: uniforms.uShipY, uShipZ: uniforms.uShipZ, uFrom, ...moves },
    vertexShader: MOVES_GLSL + /* glsl */`
uniform vec4 uShipX, uShipY, uShipZ; uniform vec3 uFrom; uniform float uTime; in vec3 aAt; in vec4 aNormal, aOn, aHow; out float vNear;
void main() {
  int stuff = int(aHow.x * 255.0 + 0.5); vec3 p = aAt, n = aNormal.xyz; if (aOn.w > ${BORNE - 0.5}) moves(p, n, aOn.w, uTime); if (stuff == ${ROPE}) { vec3 side = cross(n, uFrom); side = dot(side, side) > 1e-6 ? normalize(side) : vec3(1.0, 0.0, 0.0); p += side * aOn.x * max(aOn.y, 0.035); } else if (stuff == ${POLE}) p += n * max(0.0, 0.05 - aOn.x);
  vec4 q = vec4(p, 1.0); vNear = dot(q, uShipZ); gl_Position = vec4(dot(q, uShipX), dot(q, uShipY), stuff == ${LAMP} || aOn.w > ${BORNE - 0.5} && aOn.w < ${BORNE}.5 ? 9.0 : 0.0, 1.0);
}
`,
    fragmentShader: "in float vNear; out vec4 oOut; void main() { oOut = vec4(vNear, 0.0, 0.0, 1.0); }",
  });
  const empty = fill("out vec4 oOut; void main() { oOut = vec4(-1e4); }", {}), scene = new Scene(), camera = new Camera(), things = [0, 1].map(() => new Mesh<BufferGeometry, ShaderMaterial>(undefined, caster)); for (const m of things) { m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); } scene.matrixWorldAutoUpdate = false;
  const ax = new Vector3(), ay = new Vector3(), up = new Vector3(0, 1, 0), v = new Vector3();
  return {
    uniforms,
    draw(renderer, solids, l) {
      target ??= new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, depthBuffer: false });
      ax.crossVectors(up, l); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize(); ay.crossVectors(l, ax); const lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (let k = 0; k < 8; k++) { v.set(k & 1 ? BOX.x : -BOX.x, k & 2 ? BOX.high : BOX.low, k & 4 ? BOX.z1 : BOX.z0); const a = v.dot(ax), b = v.dot(ay); lo[0] = Math.min(lo[0], a); hi[0] = Math.max(hi[0], a); lo[1] = Math.min(lo[1], b); hi[1] = Math.max(hi[1], b); }
      const hx = (hi[0] - lo[0]) / 2, hy = (hi[1] - lo[1]) / 2; X.set(ax.x / hx, ax.y / hx, ax.z / hx, -(lo[0] + hx) / hx); Y.set(ay.x / hy, ay.y / hy, ay.z / hy, -(lo[1] + hy) / hy); Z.set(l.x, l.y, l.z, 0); uFrom.value.copy(l);
      const was = renderer.getRenderTarget(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate; drawInto(renderer, target, empty); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; things.forEach((m, n) => { m.visible = n < solids.length; if (m.visible) m.geometry = solids[n]; }); renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows; renderer.setRenderTarget(was);
      uniforms.uShipCast.value = target.texture; (uniforms.uShipSize.value as number[])[0] = size;
    },
    strength(share) { (uniforms.uShipSize.value as number[])[1] = target ? share : 0; },
    setSize(level) { const next = SIZES[level]; if (next === size) return; size = next; target?.dispose(); target = null; uniforms.uShipCast.value = none; uniforms.uShipSize.value = [size, 0]; },
    dispose() { target?.dispose(); caster.dispose(); empty.dispose(); none.dispose(); },
  };
}

/** Where its shadow falls: down along the light until there is land. `drop`: how far that is (m); less than 0: nowhere near enough to be seen. */
export function falls(x: number, y: number, z: number, l: { x: number; y: number; z: number }, out: { x: number; y: number; z: number; drop: number }): typeof out {
  out.drop = -1; if (l.y < 0.10) return out; let t = 30; for (let n = 0; n < 40 && t < 1500; n++) { const over = y - l.y * t - height(x - l.x * t, z - l.z * t); if (over < 0.4) { out.x = x - l.x * t; out.z = z - l.z * t; out.y = y - l.y * t; out.drop = t; return out; } t += Math.max(0.8, over / l.y * 0.75); }
  return out;
}

/** The shadow on the land: a box round the place where it falls; through each of its points one looks up what is there, and from there back towards the light. */
export function groundShade(shade: ShipShade, own: Record<string, IUniform>): Mesh {
  const material = new ShaderMaterial({
    name: "trader shadow", glslVersion: GLSL3, side: 1, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, uniforms: { ...overUniforms, ...own, ...shade.uniforms },
    vertexShader: "out vec3 vPos; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: HAZE_GLSL + /* glsl */`
uniform vec3 uLamp, uSunLight, uSky0, uSkyY, uBounce; uniform sampler2D uScene;
uniform mat4 uShip; uniform mat3 uShipTurn; uniform vec4 uFalls; // where it falls, and how much of it there is
in vec3 vPos; out vec4 oColour;
#define texture2D texture
${OVER_GLSL}
${BEFORE_GLSL}
${PAST_GLSL}
void main() {
  // What is there: as far along this line of sight as the picture's own depth says.
  vec3 way = vPos - cameraPosition; float d = texture(uDepth, gl_FragCoord.xy * uOver).r, z = uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), p = cameraPosition + way * (z / max(dot(way, ahead), 1e-3));
  vec3 q = (p - uShip[3].xyz) * uShipTurn, l = uLamp * uShipTurn; float far = distance(p, cameraPosition), shut = 0.0;
  if (q.y < -28.0) {
    float t = -q.y / max(l.y, 0.05), soft = 0.0065 * t; // (half as wide as the sun is at that distance)
    float s = 0.0; for (int k = 0; k < 6; k++) { float a = float(k) * 2.4 + 0.5, r = soft * sqrt((float(k) + 0.5) / 6.0); vec3 off = vec3(cos(a) * r, 0.0, sin(a) * r); s += pastThings(q + off, vec3(0.0), 0.0); }
    shut = 1.0 - s / 6.0 * pastWings(q, l, 1.0);
  }
  // As dark as it is where only the sky shines: the share of the light that comes straight from the sun. (A slope that is turned away from it lies in its own shade already.)
  vec3 N = cross(dFdx(p), dFdy(p)); N *= sign(N.y) / max(length(N), 1e-6); vec3 sun = uSunLight * max(dot(N, uLamp), 0.0) * 0.9, sky = max(uSky0 + uSkyY, 0.0) * 0.5 + uBounce * 0.05, k = 1.0 - shut * uFalls.w * clear(cameraPosition.y, p.y, far) * unveiled(p) * sun / max(sun + sky, vec3(1e-6));
  vec3 was = max(texture(uScene, gl_FragCoord.xy * uOver).rgb, vec3(1e-4)); oColour = vec4(clamp(film(was * k) / max(film(was), vec3(1e-4)), 0.0, 1.0), 1.0);
}
`,
  });
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -5; return mesh;
}
