// What only whoever stands in or before a cave sees, in one draw: the dark that lies on the sand at its mouth, and the shafts
// of sun with the dust in them. And where those meet the floor, which lights the room.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, GLSL3, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4, type IUniform, type Texture } from "three";
import { between } from "../../world/cave-ground";
import { isCave, type CavePlace } from "../../world/caves";
import { rand2 } from "../../world/noise";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST } from "../rocks/skins";
import { TORCH_GLSL } from "../torch";
import { sheetFor } from "./cave";
import { artOf, forget } from "./cave-art";
import { SHEET, type Sheet } from "./cave-sheet";
import { CAVE_GLOW_GLSL, caveUniforms } from "./cave-stone.glsl";
import { PAST_GLSL } from "./past.glsl";
import type { Caster } from "./past";
import type { Inside } from "./index";
import { BIRD } from "./mould";

/** Threads of light in all shafts together, pieces along each, and grains of dust. */
const THREADS = 12, ALONG = 6, DUST = 110;
/** Seen from so near (m). */
const SEEN = 95;

const VERTEX = /* glsl */`
in vec3 aAt; in vec4 aOn, aHow;
uniform vec3 uEye, uLamp; uniform float uTime, uOnly; // uOnly 1: nothing is painted, only told how near the stone is
uniform vec4 uThreads[${THREADS}]; // where each begins in the scene, and how long it is
uniform vec2 uStrong[${THREADS}];  // how bright, how wide (m)
out vec3 vPos, vNormal; out vec4 vOn; flat out float vKind;
void main() {
  vKind = aHow.w; vOn = aOn; vNormal = aHow.xyz; vec3 seen;
  if (uOnly > 0.5) seen = vPos = (modelMatrix * vec4(aAt, 1.0)).xyz;
  else if (aHow.w < 0.5) {
    // The sheet on the sand: as if it lay a little nearer, but only for what hides it (see past.ts).
    vPos = (modelMatrix * vec4(aAt, 1.0)).xyz;
    float d = distance(vPos, uEye);
    seen = mix(vPos, uEye, min((0.02 + 0.0012 * d) / max(uEye.y - vPos.y, 0.6), 0.10));
  } else {
    int k = int(aAt.x + 0.5); vec4 from = uThreads[k]; vec2 how = uStrong[k]; vec3 way = -uLamp;
    if (aHow.w < 1.5) {
      // A band along the light that always turns its broad side to the eye.
      vec3 mid = from.xyz + way * from.w * aOn.y, side = cross(way, uEye - mid);
      vPos = mid + side / max(length(side), 1e-3) * aOn.x * how.y * (1.0 + 0.10 * aOn.y);
      vOn = vec4(aOn.xy, how.x, aAt.x);
    } else {
      // Dust: it sinks, and is carried about a little.
      float t = uTime * (0.010 + 0.012 * aHow.y) + aHow.x, s = fract(t);
      vec3 across = normalize(cross(way, vec3(0.31, 0.9, 0.2))), up = cross(across, way);
      vec2 at = (aOn.zw * 1.7 - 0.85) * how.y + 0.05 * vec2(sin(uTime * 0.31 + aHow.x * 40.0), cos(uTime * 0.23 + aHow.y * 40.0));
      vec3 mid = from.xyz + way * from.w * s + across * at.x + up * at.y;
      float d = distance(mid, uEye), wide = max(0.0022 + 0.003 * aHow.z * aHow.z, d * 0.0011);
      vec3 to = (uEye - mid) / max(d, 1e-3), side = normalize(cross(vec3(0.0, 1.0, 0.0), to)), top = cross(to, side);
      vPos = mid + (side * aOn.x + top * aOn.y) * wide * step(0.01, how.x);
      vOn = vec4(aOn.xy, how.x * smoothstep(0.0, 0.08, s) * smoothstep(1.0, 0.92, s) * (0.4 + 0.6 * sin(uTime * (0.6 + aHow.z) + aHow.x * 60.0)) * min(1.0, 0.0045 / wide) * smoothstep(0.25, 0.7, d), 0.0);
    }
    seen = vPos;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(seen, 1.0);
  // (The birds are not where their points are, the shader of the stone moves them; and what is torn has holes through which one sees.)
  if (uOnly > 0.5 && ((int(aHow.x * 255.0 + 0.5) & 15) == ${BIRD} || aOn.z < 1.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const FRAGMENT = LIT_GLSL + PAST_GLSL + TORCH_GLSL + CAVE_GLOW_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform float uTime, uOnly;
in vec3 vPos, vNormal; in vec4 vOn; flat in float vKind;
out vec4 oColour;
void main() {
  if (uOnly > 0.5) { oColour = vec4(0.0); return; }
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / max(dist, 1e-3);
  if (vKind < 0.5) {
    // (It lies nearer than it is: what is already within the stone would shine through its foot as a dark line.)
    if (vOn.w < -0.10) discard;
    // The sand of the desert as it lies there has all the sky over it. Here it loses what the stone hides, gets the light of the
    // lamp, and farther in turns into the sand on the floor of the cave, which is drawn with the stone.
    vec3 N = normalize(vNormal), sand = caveSand(uSkins, vPos.xz, vOn.z, dist, N);
    float day = vOn.x * vOn.x * vOn.x, own = vOn.y;
    float free = reaches(vPos); vec3 sun = uSunLight * free * sunIn(vPos, N, 0.02) * untold(vPos, day) * shaded(vPos), sky = around(N, 1.0), bare = sun * rough(N, V), lamp = torch(vPos, N) + (glow(vPos, N) + room(vPos)) * own;
    float left_ = dot(bare + sky * day, vec3(1.0)) / max(dot(bare + sky, vec3(1.0)), 1e-6);
    oColour = vec4(sand * (own * (bare + (sky + uSunLight * vec3(1.0, 0.80, 0.58) * free * 0.24) * day) * stormShade(vPos, uEye) + lamp), 1.0 - (1.0 - own) * left_) * smoothstep(${SEEN.toFixed(1)}, ${(SEEN * 0.7).toFixed(1)}, dist);
  } else if (vKind < 1.5) {
    float x = 1.0 - vOn.x * vOn.x, along = vOn.y;
    // Thicker here and thinner there, as smoke is.
    vec2 q = vec2(vOn.x * 0.10 + vOn.w * 0.08, along * 0.9 - uTime * 0.004);
    float murk = textureLod(uSkins, vec3(q * 0.7, ${RUST}.0), 3.5).a * 0.7 + textureLod(uSkins, vec3(q * 1.6 + uTime * 0.003, ${GRAIN}.0), 3.0).a * 0.3;
    float ahead = max(dot(-V, uLamp), 0.0), light = vOn.z * x * x * smoothstep(0.0, 0.10, along) * smoothstep(1.0, 0.72, along) * smoothstep(0.3, 2.2, dist) * (0.6 + 0.9 * smoothstep(0.34, 0.58, murk));
    oColour = vec4(uSunLight * vec3(1.0, 0.90, 0.76) * light * (0.55 + 0.7 * ahead * ahead) * 0.021 * reaches(vPos), 0.0);
  } else {
    float r = dot(vOn.xy, vOn.xy);
    oColour = vec4(uSunLight * vec3(1.0, 0.92, 0.80) * max(vOn.z, 0.0) * smoothstep(1.0, 0.2, r) * 0.55 * reaches(vPos), 0.0);
  }
}
`;

/** One thread: where it passes the narrowest place, in the cave's own space, half its width, and how much of the hole is its own (m2). */
interface Thread { x: number; y: number; z: number; r: number; share: number; lit: number; long: number; on: number; is: number; end: Vector3 }

export function createInside(shared: Record<string, IUniform>, past: Record<string, IUniform>, eye: Vector3, skins: Texture): Inside {
  const corners = (THREADS * ALONG + DUST) * 6 + SHEET * 6, points = SHEET + THREADS * (ALONG + 1) * 2 + DUST * 4;
  const at = new Float32Array(points * 3), on = new Float32Array(points * 4), how = new Float32Array(points * 4), index = new Uint16Array(corners), geometry = new BufferGeometry();
  const threads = Array.from({ length: THREADS }, () => new Vector4()), strong = new Float32Array(THREADS * 2), time = { value: 0 };
  for (const [name, a, n] of [["aAt", at, 3], ["aOn", on, 4], ["aHow", how, 4]] as const) geometry.setAttribute(name, new BufferAttribute(a, n));
  geometry.setIndex(new BufferAttribute(index, 1)); geometry.setDrawRange(0, 0);
  const look = { name: "inside a cave", glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: 2, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
  const uniforms = { ...shared, ...past, ...caveUniforms, uEye: { value: eye }, uSkins: { value: skins }, uTime: time, uThreads: { value: threads }, uStrong: { value: strong } };
  const material = new ShaderMaterial({ ...look, uniforms: { ...uniforms, uOnly: { value: 0 } } }), mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 0.16; // (after the sand, its shade and the stone)
  // From inside, the walls hide nearly all of the desert, and each other. So before anything is painted the depth of all of it is laid
  // down, by the same shader: then neither the sand nor the stone is worked out where it cannot be seen.
  const veil = new Mesh(geometry, new ShaderMaterial({ ...look, uniforms: { ...uniforms, uOnly: { value: 1 } }, depthWrite: true, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }));
  veil.frustumCulled = false; veil.visible = false; veil.renderOrder = 0.05; mesh.add(veil);

  // Shafts and dust are the same for all caves: only where they are changes.
  const fixed: number[] = []; let n = SHEET;
  for (let k = 0; k < THREADS; k++) for (let j = 0; j <= ALONG; j++) { for (const e of [-1, 1]) { at[n * 3] = k; on.set([e, j / ALONG, 0, 0], n * 4); how[n * 4 + 3] = 1; n++; } if (j < ALONG) fixed.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  for (let k = 0; k < DUST; k++) {
    const d = (i: number): number => rand2(k, i, 951);
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { at[n * 3] = k % THREADS; on.set([x, y, d(1), d(2)], n * 4); how.set([d(3), d(4), d(5), 2], n * 4); n++; }
    fixed.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
  }

  let of: CavePlace | null = null, beams: Thread[] = [], cs = 1, sn = 0, side = 1, turn = 0, looks = 0;
  /** Takes up another cave. Its sheet has been worked out with it: that is only copied. */
  function lay(p: CavePlace, sheet: Sheet, zero: number): void {
    cs = Math.cos(p.turn); sn = Math.sin(p.turn); side = p.mirror ? -1 : 1;
    at.set(sheet.at.subarray(0, sheet.points * 3)); on.set(sheet.on.subarray(0, sheet.points * 4)); how.set(sheet.how.subarray(0, sheet.points * 4));
    // (Shafts shine through what lies behind them: they come last.)
    index.set(sheet.index); for (let k = 0; k < fixed.length; k++) index[sheet.index.length + k] = fixed[k];
    for (const name of ["aAt", "aOn", "aHow"]) geometry.getAttribute(name).needsUpdate = true;
    geometry.index!.needsUpdate = true;
    geometry.setDrawRange(0, sheet.index.length + fixed.length);
    // Threads through the narrowest place of every hole.
    const { holes } = p.cave.form, each = Math.floor(THREADS / holes.length);
    beams = [];
    for (const h of holes) for (let k = 0; k < each; k++) {
      const flat = Math.hypot(h.dx, h.dz), tall = h.high > h.wide, u = tall ? 0 : ((k + 0.5) / each * 2 - 1) * 0.86, v = tall ? ((k + 0.5) / each * 2 - 1) * 0.86 : ((k * 0.618) % 1 * 2 - 1) * 0.8 * Math.sqrt(1 - u * u);
      beams.push({ x: h.x - h.dz / flat * u * h.wide, y: h.y + v * h.high, z: h.z + h.dx / flat * u * h.wide, r: tall ? 0.42 : h.wide / each * 2.5, share: (tall ? 4 : Math.PI) * h.wide * h.high / each, lit: Math.min(1, h.wide * 1.6 + 0.25), long: 0, on: 0, is: 0, end: new Vector3() });
    }
    const wall = p.cave.form.wall, tx = wall.nz, tz = -wall.nx, put = (name: string, ax: number, ay: number, az: number, by: number, zeroAt: number): void => {
      const wx = (cs * ax * side - sn * az) / by, wz = (sn * ax * side + cs * az) / by, y0 = p.cave.base(wall.x, wall.z) - zero + wall.y, x0 = cs * wall.x * side - sn * wall.z, z0 = sn * wall.x * side + cs * wall.z;
      (caveUniforms[name].value as Vector4).set(wx, ay / by, wz, zeroAt - wx * x0 - ay / by * y0 - wz * z0);
    };
    put("uWallX", tx * side, 0, tz * side, wall.wide, 0.5); put("uWallY", 0, 1, 0, wall.high, 0.5); put("uWallZ", wall.nx, 0, wall.nz, 1, 0);
    caveUniforms.uDrawn.value = artOf(p.layout);
  }
  const own = new Vector3(), sun = new Vector3();
  /** From the cave's own space into the scene: `to` gets the place. */
  const scene = (p: CavePlace, x: number, y: number, z: number, origin: { x: number; z: number }, to: Vector4): Vector4 => { const q = x * side; to.x = p.x + cs * q - sn * z - origin.x; to.y = y + p.cave.base(x, z); to.z = p.z + sn * q + cs * z - origin.z; return to; };
  /** How far the light gets along one of the threads now. */
  function follow(p: CavePlace, b: Thread): void {
    const { rock } = p.cave.form;
    // (The way out to the sky first.)
    let free = sun.y > 0.03;
    for (let s = 0.15; s < 9 && free; ) { const d = rock(b.x + sun.x * s, b.y + sun.y * s, b.z + sun.z * s); if (d < -0.15) free = false; s += Math.max(0.14, d * 0.8); }
    b.on = free ? 1 : 0;
    if (!free) return;
    let s = 0.1;
    for (; s < 16; ) { const x = b.x - sun.x * s, y = b.y - sun.y * s, z = b.z - sun.z * s, d = Math.min(rock(x, y, z), y - between(p.cave.ground().on, x, z)); if (d < 0.03) break; s += Math.max(0.05, d * 0.8); }
    b.long = s; b.end.set(b.x - sun.x * s, b.y - sun.y * s, b.z - sun.z * s);
  }
  const glow = caveUniforms.uGlow.value as Vector4;
  return {
    mesh,
    show(place, far, zero, caster, _again, light, origin, t, dt, drawn) {
      const p = place && isCave(place) ? place : null;
      const sheet = p && sheetFor(p);
      if (!p || !sheet || far > SEEN) { mesh.visible = false; glow.w = 0; if (!p) of = null; return; }
      const fresh = p !== of;
      if (fresh) { of = p; lay(p, sheet, zero); turn = 0; looks = 0; }
      sun.set((cs * light.x + sn * light.z) * side, light.y, cs * light.z - sn * light.x);
      if (fresh) for (const b of beams) follow(p, b);
      time.value = t % 3600;
      veil.visible = !!drawn && p.shelter!(eye.x + origin.x, eye.z + origin.z) > 0; if (drawn) veil.geometry = drawn.geometry;
      mesh.visible = true; mesh.position.set(p.x - origin.x, zero, p.z - origin.z);
      // Two threads in every picture: the sun goes slowly.
      for (let k = 0; k < 2; k++) follow(p, beams[turn = (turn + 1) % beams.length]);
      let sum = 0; own.set(0, 0, 0);
      for (let k = 0; k < THREADS; k++) {
        const b = beams[k];
        if (!b) { strong[k * 2] = 0; continue; }
        b.is += (b.on - b.is) * (1 - Math.exp(-1.5 * dt));
        scene(p, b.x, b.y, b.z, origin, threads[k]).w = b.long; strong[k * 2] = b.is * b.lit; strong[k * 2 + 1] = b.r;
        const share = b.is * b.share; own.addScaledVector(b.end, share); sum += share;
      }
      if (sum > 1e-4) { own.multiplyScalar(1 / sum); scene(p, own.x, own.y, own.z, origin, glow).w = sum * 0.27 * (past.uPastHow.value as number[])[0]; } else glow.w = 0;
      // Whoever is inside sees the edges of the light from near by: the shadows are worked out finer there, but only there.
      if (caster) {
        // (In the great room it is that they are told for; elsewhere it is what lies about the eye, in steps of some metres.)
        const dx = eye.x + origin.x - p.x, dz = eye.z + origin.z - p.z, [x, z, r] = p.cave.form.rooms[0], mx = cs * x * side - sn * z, mz = sn * x * side + cs * z;
        const room = Math.hypot(dx - mx, dz - mz) < r + (looks === 2 ? 2.5 : 0.5) && p.dark!(dx + p.x, dz + p.z) > 0.4, now = room ? 2 : p.shelter!(dx + p.x, dz + p.z) > (looks ? 0 : 0.1) ? 1 : 0, was = caster.look;
        if (now !== looks || now === 1 && was && Math.hypot(dx - was.x, dz - was.z) > 5) { looks = now; caster.look = !now ? null : room ? { x: mx, y: p.cave.base(x, z) - zero + 1.6, z: mz, r: r + 1.9 } : { x: dx, y: eye.y - zero, z: dz, r: 12.5 }; }
      }
    },
    dispose() { geometry.dispose(); material.dispose(); veil.material.dispose(); forget(); },
  };
}
