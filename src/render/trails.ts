// Two thin threads of torn air behind the wingtips: they show when the wings pull hard, and draw
// the curve one has just flown into the sky.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type Object3D } from "three";
import type { Flight } from "../flight/flight";
import type { Light } from "./api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "./over";

/** Points each thread remembers, the way between two of them (m), and how long it stays (s). */
const POINTS = 96, STEP = 1.2, STAYS = 1.5;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export interface Trails {
  mesh: Mesh;
  update(f: Flight, tips: { left: Vector3; right: Vector3 }, body: Object3D, origin: { x: number; z: number }, dim: { sun: number; sky: number }, t: number): void;
  clear(): void;
  dispose(): void;
}

export function createTrails(light: Light): Trails {
  const geo = new BufferGeometry(), count = POINTS * 2 * 2;
  const place = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage), along = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage), look = new BufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage);
  geo.setAttribute("position", place); geo.setAttribute("aAlong", along); geo.setAttribute("aLook", look);
  const index: number[] = [];
  for (let w = 0; w < 2; w++) for (let i = 0; i < POINTS - 1; i++) { const a = (w * POINTS + i) * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  geo.setIndex(index);
  const dim = { value: [1, 1] };
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: { ...overUniforms, uSun: { value: light.sun }, uSky: { value: light.sky }, uDim: dim },
    vertexShader: /* glsl */`
      attribute vec3 aAlong; attribute vec2 aLook; // which side of the thread; how strong
      varying float vSide, vA, vFar;
      ${BEFORE_GLSL}
      void main() {
        vec3 eye = cameraPosition - position;
        float far = length(eye);
        vec3 wide = normalize(cross(aAlong, eye) + 1e-5);
        // Never thinner than about a pixel, or it would come and go.
        vec3 p = position + wide * aLook.x * max(0.07, far * 0.0016);
        vSide = aLook.x; vA = aLook.y * smoothstep(3.0, 11.0, far) * unveiled(p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); vFar = gl_Position.w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun, uSky; uniform vec2 uDim; varying float vSide, vA, vFar;
      ${OVER_GLSL}
      void main() {
        float q = 1.0 - vSide * vSide, a = vA * q * q * free(vFar, 0.3);
        gl_FragColor = vec4(film(uSun * 0.52 * uDim.x + uSky * 0.75 * uDim.y) * a, a);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 8;

  // World places, so that a moving origin does not tear them.
  const px = new Float64Array(POINTS * 2), py = new Float64Array(POINTS * 2), pz = new Float64Array(POINTS * 2), born = new Float64Array(POINTS * 2).fill(-99), force = new Float32Array(POINTS * 2);
  let head = 0, strong = 0;
  const at = new Vector3();

  return {
    mesh,
    clear() { born.fill(-99); },
    update(f, tips, body, origin, dimmed, t) {
      const speed = Math.hypot(f.vx, f.vy, f.vz), wide = 1 - f.fold;
      // Hard pulls, best seen when fast; a beat tears the air too.
      strong = f.crashed || f.onSand ? 0 : wide * (smooth(1.45, 2.5, Math.abs(f.load)) * smooth(24, 40, speed) + 0.35 * f.power * smooth(0.02, 0.2, f.phase) * smooth(0.5, 0.34, f.phase));
      const was = (head + POINTS - 1) % POINTS;
      for (let w = 0; w < 2; w++) {
        at.copy(w ? tips.right : tips.left).applyMatrix4(body.matrixWorld);
        const x = at.x + origin.x, z = at.z + origin.z, k = w * POINTS + head;
        px[k] = x; py[k] = at.y; pz[k] = z; born[k] = t; force[k] = strong;
      }
      // A new point begins after some way; until then the newest one travels with the wingtip.
      const a = head, moved = Math.hypot(px[a] - px[was], py[a] - py[was], pz[a] - pz[was]);
      if (moved > STEP || t - born[was] > 1) head = (head + 1) % POINTS;
      if (head !== a) for (let w = 0; w < 2; w++) { const k = w * POINTS + head, o = w * POINTS + a; px[k] = px[o]; py[k] = py[o]; pz[k] = pz[o]; born[k] = born[o]; force[k] = force[o]; }

      let any = 0;
      const P = place.array as Float32Array, A = along.array as Float32Array, L = look.array as Float32Array;
      for (let w = 0; w < 2; w++) for (let i = 0; i < POINTS; i++) {
        const k = w * POINTS + (head - i + POINTS) % POINTS, n = w * POINTS + (head - Math.min(POINTS - 1, i + 1) + POINTS) % POINTS, age = t - born[k], v = (w * POINTS + i) * 2;
        const life = age >= 0 && age < STAYS && Math.hypot(px[k] - px[n], pz[k] - pz[n]) < 30 ? (1 - age / STAYS) ** 1.6 * force[k] * Math.min(1, i / 5) : 0;
        any += life;
        for (let side = 0; side < 2; side++) {
          const q = v + side;
          P[q * 3] = px[k] - origin.x; P[q * 3 + 1] = py[k]; P[q * 3 + 2] = pz[k] - origin.z;
          A[q * 3] = px[k] - px[n]; A[q * 3 + 1] = py[k] - py[n]; A[q * 3 + 2] = pz[k] - pz[n];
          L[q * 2] = side * 2 - 1; L[q * 2 + 1] = 0.55 * life;
        }
      }
      mesh.visible = any > 0.01;
      if (mesh.visible) place.needsUpdate = along.needsUpdate = look.needsUpdate = true;
      dim.value[0] = dimmed.sun; dim.value[1] = dimmed.sky;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
