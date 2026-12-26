// Two thin threads of torn air behind the wingtips: they show when the wings pull hard, and draw
// the curve one has just flown into the sky.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type Object3D } from "three";
import type { Flight } from "../flight/flight";
import type { Light } from "./api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "./over";

/** Points each thread remembers, the way between two of them (m), and how long it stays (s). */
const POINTS = 96, STEP = 1.2, STAYS = 1.5;
/** Pieces drawn between two of them, along a curve through all: right beside the eye a straight one would show its corners. */
const FINE = 5, DRAWN = (POINTS - 1) * FINE + 1;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export interface Trails {
  mesh: Mesh;
  update(f: Flight, tips: { left: Vector3; right: Vector3 }, body: Object3D, origin: { x: number; z: number }, dim: { sun: number; sky: number }, t: number, /** So strongly the whole time, from the very tips; instead of `always`. */ least?: number): void;
  clear(): void;
  dispose(): void;
}

/** `always`: drawn at least so strongly the whole time, close behind the body: the way somebody has flown, for whoever follows. */
export function createTrails(light: Light, always = 0): Trails {
  const geo = new BufferGeometry(), count = DRAWN * 2 * 2;
  const place = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage), along = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage), look = new BufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage);
  geo.setAttribute("position", place); geo.setAttribute("aAlong", along); geo.setAttribute("aLook", look);
  const index: number[] = [];
  for (let w = 0; w < 2; w++) for (let i = 0; i < DRAWN - 1; i++) { const a = (w * DRAWN + i) * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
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
        vSide = aLook.x; vA = aLook.y * smoothstep(5.0, 18.0, far) * unveiled(p); // (right beside the eye it would be out of focus)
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
  const px = new Float64Array(POINTS * 2), py = new Float64Array(POINTS * 2), pz = new Float64Array(POINTS * 2), born = new Float64Array(POINTS * 2).fill(-99), force = new Float32Array(POINTS * 2), lives = new Float32Array(POINTS);
  let head = 0, strong = 0, pull = 1, last = 0;
  const at = new Vector3();
  /** Where the point is held that is `back` places older than the newest one of a wing. */
  const heldAt = (wing: number, back: number): number => wing * POINTS + (head - clamp(back, 0, POINTS - 1) + POINTS) % POINTS;

  return {
    mesh,
    clear() { born.fill(-99); },
    update(f, tips, body, origin, dimmed, t, least) {
      const speed = Math.hypot(f.vx, f.vy, f.vz), wide = 1 - f.fold;
      // Hard turns and the pull out of a dive, best seen when fast. A single beat draws nothing: what it tears
      // off hangs from the wingtips like a rope, in loops. So what counts is the pull that lasts.
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      pull += (Math.abs(f.load) - pull) * (1 - Math.exp(-dt / 0.35));
      strong = f.crashed || f.onSand ? 0 : wide * smooth(1.45, 2.5, pull) * smooth(24, 40, speed) * Math.max(smooth(0.35, 0.8, Math.abs(Math.sin(f.roll))), smooth(46, 60, speed)) * (1 - 0.85 * f.power);
      if ((least ?? always) && !f.crashed && !f.onSand) strong = Math.max(strong, least ?? always);
      const was = (head + POINTS - 1) % POINTS;
      for (let w = 0; w < 2; w++) {
        at.copy(w ? tips.right : tips.left).multiplyScalar(always ? 0.24 : 1).applyMatrix4(body.matrixWorld);
        const x = at.x + origin.x, z = at.z + origin.z, k = w * POINTS + head;
        px[k] = x; py[k] = at.y; pz[k] = z; born[k] = t; force[k] = strong;
      }
      // A new point begins after some way; until then the newest one travels with the wingtip.
      const a = head, moved = Math.hypot(px[a] - px[was], py[a] - py[was], pz[a] - pz[was]);
      if (moved > STEP || t - born[was] > 1) head = (head + 1) % POINTS;
      if (head !== a) for (let w = 0; w < 2; w++) { const k = w * POINTS + head, o = w * POINTS + a; px[k] = px[o]; py[k] = py[o]; pz[k] = pz[o]; born[k] = born[o]; force[k] = force[o]; }

      let any = 0;
      const P = place.array as Float32Array, A = along.array as Float32Array, L = look.array as Float32Array;
      for (let w = 0; w < 2; w++) {
        for (let i = 0; i < POINTS; i++) {
          const k = heldAt(w, i), n = heldAt(w, i + 1), age = t - born[k];
          lives[i] = age >= 0 && age < STAYS && Math.hypot(px[k] - px[n], pz[k] - pz[n]) < 30 ? (1 - age / STAYS) ** 1.6 * force[k] * Math.min(1, i / 5) : 0;
          any += lives[i];
        }
        for (let j = 0; j < DRAWN; j++) {
          const i = Math.min(POINTS - 2, Math.floor(j / FINE)), u = j / FINE - i, v = (w * DRAWN + j) * 2, life = lives[i] + (lives[i + 1] - lives[i]) * u;
          // Through the four points round this piece. (Behind a tear there is nothing to follow.)
          const b = heldAt(w, i), c = heldAt(w, i + 1);
          if (lives[i] <= 0 && lives[i + 1] <= 0) {
            for (let q = v; q < v + 2; q++) { P[q * 3] = px[b] - origin.x; P[q * 3 + 1] = py[b]; P[q * 3 + 2] = pz[b] - origin.z; L[q * 2] = L[q * 2 + 1] = 0; }
            continue;
          }
          let a = heldAt(w, i - 1), d = heldAt(w, i + 2);
          if (Math.hypot(px[a] - px[b], pz[a] - pz[b]) > 30) a = b;
          if (Math.hypot(px[d] - px[c], pz[d] - pz[c]) > 30) d = c;
          const wa = ((2 - u) * u - 1) * u / 2, wb = ((3 * u - 5) * u * u + 2) / 2, wc = ((4 - 3 * u) * u + 1) * u / 2, wd = (u - 1) * u * u / 2;
          const da = ((4 - 3 * u) * u - 1) / 2, db = (9 * u - 10) * u / 2, dc = ((8 - 9 * u) * u + 1) / 2, dd = (3 * u - 2) * u / 2;
          const x = wa * px[a] + wb * px[b] + wc * px[c] + wd * px[d], y = wa * py[a] + wb * py[b] + wc * py[c] + wd * py[d], z = wa * pz[a] + wb * pz[b] + wc * pz[c] + wd * pz[d];
          const ax = da * px[a] + db * px[b] + dc * px[c] + dd * px[d], ay = da * py[a] + db * py[b] + dc * py[c] + dd * py[d], az = da * pz[a] + db * pz[b] + dc * pz[c] + dd * pz[d];
          for (let side = 0; side < 2; side++) {
            const q = v + side;
            P[q * 3] = x - origin.x; P[q * 3 + 1] = y; P[q * 3 + 2] = z - origin.z;
            A[q * 3] = -ax; A[q * 3 + 1] = -ay; A[q * 3 + 2] = -az;
            L[q * 2] = side * 2 - 1; L[q * 2 + 1] = 0.55 * life;
          }
        }
      }
      mesh.visible = any > 0.01;
      if (mesh.visible) place.needsUpdate = along.needsUpdate = look.needsUpdate = true;
      dim.value[0] = dimmed.sun; dim.value[1] = dimmed.sky;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
