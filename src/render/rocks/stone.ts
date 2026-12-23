// Draws all rocks of one sheet of forms in a single call: a patch of 8 by 8 quads, many times.
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Texture } from "three";
import { KINDS, LEVELS, PATCH, ROWS, SPAN, type Sheet } from "./forms";
import { LIT_GLSL } from "./lit.glsl";
import type { Patches } from "./patches";
import { STANDS_GLSL, type Stands } from "./stands";

const VERTEX = STANDS_GLSL + /* glsl */`
uniform highp sampler2DArray uForms;
uniform float uColumns, uNear;
uniform vec3 uEye, uLamp;
uniform vec4 uKinds[3]; // aspect, low, high
in vec4 aPatch;
out vec3 vPos;
out vec4 vAt;      // place on the sheet (0 to 1), height over the foot (0 to 1), height over the sand (m)
out vec2 vRel;     // from the axis, on the ground (m)
flat out vec4 vTurn;   // from the bare form into the world
flat out vec4 vLean;   // lean (xz), height (m), layer
flat out vec4 vMore;   // shade of the dunes (height), dice, kind, aspect
flat out vec3 vRay;    // the light in the bare form: azimuth, how steep between the two painted ones, width
flat out vec3 vWide;   // radius, 1 where the wind blows against, and the finest quads (m)

void main() {
  int slot = int(aPatch.x);
  float size = exp2(aPatch.y);
  vec4 s0 = stand(slot, 0), m = stand(slot, 1), s2 = stand(slot, 2), s3 = stand(slot, 3);
  vec2 g = position.xy * size + aPatch.zw;
  // Where this point lies, and how far away: from that, how much of the way it has gone to the
  // coarser net that follows farther out.
  vec2 f = textureLod(uForms, vec3((g + 0.5) / vec2(uColumns, ${ROWS + 1}.0), s2.z), 0.0).xy;
  float a = g.x / uColumns * 6.283185307, sink = (1.0 - s3.y) * s0.w * 1.05;
  vec2 b = vec2(cos(a), sin(a)) * f.x;
  vec3 p = vec3(s0.x + m.x * b.x + m.y * b.y + s2.x * f.y * f.y, s0.z + f.y * s0.w - sink, s0.y + m.z * b.x + m.w * b.y + s2.y * f.y * f.y);
  float k = clamp((distance(p, uEye) / (s2.w * uNear * size) - 0.70) / 0.28, 0.0, 1.0);
  if (k > 0.0 && aPatch.y < ${LEVELS - 1}.0) {
    g -= mod(position.xy, 2.0) * size * k;
    f = textureLod(uForms, vec3((g + 0.5) / vec2(uColumns, ${ROWS + 1}.0), s2.z), 0.0).xy;
    a = g.x / uColumns * 6.283185307;
    b = vec2(cos(a), sin(a)) * f.x;
    p = vec3(s0.x + m.x * b.x + m.y * b.y + s2.x * f.y * f.y, s0.z + f.y * s0.w - sink, s0.y + m.z * b.x + m.w * b.y + s2.y * f.y * f.y);
  }
  vPos = p;
  vec4 foot = footAt(slot, g.x / uColumns, 0);
  vAt = vec4(g / vec2(uColumns, ${ROWS}.0), f.y, p.y - foot.z);
  vRel = p.xz - s0.xy;
  vTurn = m; vLean = vec4(s2.xy, s0.w, s2.z);
  vec4 kind = uKinds[int(s3.w)];
  vMore = vec4(s3.x, s3.z, s3.w, kind.x);
  float det = m.x * m.w - m.y * m.z;
  vec2 ray = vec2(m.w * uLamp.x - m.y * uLamp.z, m.x * uLamp.z - m.z * uLamp.x) / det;
  float flatly = max(length(ray), 1e-6), rise = uLamp.y / s0.w / flatly;
  vRay = vec3(atan(ray.y, ray.x), clamp((rise - kind.y) / (kind.z - kind.y), 0.0, 1.35), 0.0);
  vWide = vec3(sqrt(abs(det)), foot.w, s2.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = LIT_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkin, uWindow;
uniform sampler2D uGrain;
uniform vec2 uTiles;  // width of the two repeats of the stone's skin (m)
uniform int uLevel;
uniform float uNight;
in vec3 vPos;
in vec4 vAt;
in vec2 vRel;
flat in vec4 vTurn, vLean, vMore;
flat in vec3 vRay;
flat in vec3 vWide;
out vec4 oColour;

void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec4 skin = texture(uSkin, vec3(vAt.xy, vLean.w));

  // The way the wall faces: from the bare form into the world.
  float round = vAt.x * 6.283185307, c = cos(round), s = sin(round);
  vec2 e = skin.xy * 2.0 - 1.0;
  float o = sqrt(max(0.0, 1.0 - dot(e, e)));
  vec2 h = o * vec2(c, s) + e.x * vec2(-s, c);
  float det = vTurn.x * vTurn.w - vTurn.y * vTurn.z;
  vec3 G = vec3((vTurn.w * h.x - vTurn.z * h.y) / det, e.y * vMore.w / vLean.z, (vTurn.x * h.y - vTurn.y * h.x) / det);
  G.y -= 2.0 * vAt.z / vLean.z * dot(vLean.xy, G.xz) * step(vAt.z, 0.999);
  G = normalize(G);

  // The stone's own skin, laid on from the two sides (and once more, finer, close by).
  vec3 q = vec3(vRel.x, vPos.y, vRel.y);
  vec2 wall = pow(abs(G.zx) + 0.02, vec2(5.0)); wall /= wall.x + wall.y;
  vec2 shift = vec2(vMore.y * 7.0, vMore.y * 3.0);
  vec4 A = texture(uGrain, q.xy / uTiles.x + shift), B = texture(uGrain, q.zy / uTiles.x + shift.yx + 0.37);
  vec4 big = A * wall.x + B * wall.y;
  float close = uLevel > 0 ? 1.0 - smoothstep(uTiles.y * 22.0, uTiles.y * 60.0, dist) : 0.0;
  vec4 fine = vec4(0.5, 0.5, 0.74, 0.5), C = fine, D = fine;
  if (close > 0.0) {
    if (uLevel > 1) {
      C = texture(uGrain, q.xy / uTiles.y + shift.yx); D = texture(uGrain, q.zy / uTiles.y + shift + 0.61);
    } else if (wall.x > 0.5) C = texture(uGrain, q.xy / uTiles.y + shift.yx);
    else D = texture(uGrain, q.zy / uTiles.y + shift + 0.61);
    fine = mix(fine, uLevel > 1 ? C * wall.x + D * wall.y : wall.x > 0.5 ? C : D, close);
  }

  // Sand lies on every ledge that is flat enough, and high up the side the wind comes from.
  float up = G.y, drift = max(vWide.y, 0.0);
  float loose = (big.a - 0.5) * 0.5 + (big.b - 0.74) * 0.35 + (fine.a - 0.5) * 0.3;
  float sandy = smoothstep(0.42, 0.62, up - 0.16 * step(1.5, vMore.z) + loose * 0.7 + 0.22 * drift * (1.0 - smoothstep(20.0, 90.0, vAt.w)));
  sandy = max(sandy, 1.0 - smoothstep(-0.4, 1.4 + 2.6 * drift, vAt.w + loose * 5.0));
  bool head = vMore.z > 1.5 && vAt.z > 0.999;

  float bite = (1.0 - sandy * 0.85) * 1.15;
  vec2 gA = (A.xy - 0.5) * wall.x * 2.0 + (C.xy - 0.5) * wall.x * 1.1 * close, gB = (B.xy - 0.5) * wall.y * 2.0 + (D.xy - 0.5) * wall.y * 1.1 * close;
  vec3 N = normalize(G - vec3(gA.x, gA.y + gB.y, gB.x) * bite * (head ? 0.0 : 1.0));

  // Pale stone, a little darker and cooler than the sand, with darker varnish.
  float tone = skin.a + (big.a - 0.5) * 0.60 + (fine.a - 0.5) * 0.28 + (vMore.y - 0.5) * 0.10;
  vec3 stone = mix(vec3(0.135, 0.124, 0.115), vec3(0.470, 0.415, 0.355), clamp(tone, 0.0, 1.0));
  stone *= mix(0.6, 1.0, clamp(big.b * 1.35, 0.0, 1.0)) * mix(0.65, 1.0, clamp(fine.b * 1.35, 0.0, 1.0));
  vec3 colour = mix(stone, SAND * (0.93 + (fine.a - 0.5) * 0.2), sandy);
  float open = 0.24 + 0.76 * skin.b / 0.9;
  if (head) {
    // The landing table: worn stone, a wide ring of lime laid into it, a dark heart to aim for, and
    // twelve short strokes at the rim. Sand has blown over it from one side.
    float r = length(vRel), turn = atan(vRel.y, vRel.x) / 6.283185307 * 12.0;
    vec4 T = texture(uGrain, vRel / 23.0), t = texture(uGrain, vRel / 4.7 + 0.3);
    float wear = (T.a - 0.5) * 1.2 + (t.a - 0.5) * 0.9 + (T.b - 0.74) * 0.5, soft = 0.08 + dist * 0.0012;
    float ring = smoothstep(-soft, soft, 1.25 - abs(r - 21.0)), rim = smoothstep(-soft, soft, 0.16 - abs(r - 23.2)) + smoothstep(-soft, soft, 0.16 - abs(r - 18.8));
    float stroke = smoothstep(-soft, soft, 0.34 - abs(fract(turn + 0.5) - 0.5) / 12.0 * 6.2832 * r) * smoothstep(-soft, soft, 2.1 - abs(r - 27.6));
    float lime = max(max(ring, rim), stroke) * smoothstep(-0.42, 0.05, wear + 0.16), dark = smoothstep(-soft, soft, 3.4 - r) + smoothstep(-soft, soft, 0.22 - abs(r - 5.2));
    colour = vec3(0.355, 0.312, 0.265) * (1.0 + wear * 0.45) * mix(0.6, 1.0, clamp(t.b * 1.3, 0.0, 1.0));
    colour = mix(colour, vec3(0.70, 0.655, 0.575) * (1.0 + wear * 0.2), lime * 0.9);
    colour = mix(colour, vec3(0.105, 0.095, 0.088), dark * smoothstep(-0.5, 0.1, wear + 0.15) * 0.85);
    // Scrapes of many landings, and dust in the lee.
    colour *= 1.0 - 0.28 * smoothstep(0.52, 0.66, texture(uGrain, vec2(vRel.x * 0.012, vRel.y * 0.11) + 0.2).a) * smoothstep(17.0, 6.0, r);
    float dust = smoothstep(0.1, 0.9, T.a * 0.9 + 0.35 * smoothstep(12.0, 34.0, r) - 0.25 + 0.012 * dot(vRel, vec2(0.88, 0.47)));
    colour = mix(colour, SAND, dust * 0.75);
    N = normalize(vec3((t.x - 0.5) * 0.35 * (1.0 - dust), 1.0, (t.y - 0.5) * 0.35 * (1.0 - dust)));
    fine = big = vec4(0.5, 0.5, 0.80, 0.5); sandy = 1.0; open = 1.0;
  }

  // Does the sun reach this place? The windows are painted for a low and a high sun.
  // (Its blur goes by distance alone: at the edge of a pillar the usual way would draw a dark line.)
  vec4 w = (textureLod(uWindow, vec3(vAt.xy, vLean.w), log2(max(1.0, dist * 0.0009 / vWide.z))) * 2.0 - 1.0) * ${SPAN.toFixed(5)};
  vec2 free = mix(w.xy, w.zw, vRay.y);
  float to = vRay.x - round; to -= 6.283185307 * floor(to / 6.283185307 + 0.5);
  float soft = 0.035 + 0.05 * uNight;
  float sunny = smoothstep(-soft, soft, to - free.x) * smoothstep(-soft, soft, free.y - to) * smoothstep(-0.03, 0.08, dot(G, uLamp));
  // The dunes throw their shadows on its foot when the sun is low.
  sunny *= smoothstep(-9.0, 9.0, vPos.y - vMore.x) * smoothstep(-0.02, 0.01, uLamp.y);
  if (uLevel > 0) sunny *= shaded(vPos);
  // Cracks lie in the dark, and so does the last bit above the sand.
  float crack = clamp(big.b * 1.3, 0.0, 1.0) * clamp(fine.b * 1.3, 0.0, 1.0);
  open *= mix(1.0, crack, 0.7 * (1.0 - sandy)) * (0.55 + 0.45 * smoothstep(-1.0, 7.0 + vWide.x * 0.05, vAt.w));

  colour *= uSunLight * sunny * rough(N, V) * mix(1.0, crack, 0.4) + around(N, open);
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

export interface Stone { mesh: Mesh; uniforms: Record<string, IUniform>; update(): void; dispose(): void }

/** The patch: a square of 8 by 8 quads. */
function square(): BufferGeometry {
  const g = new BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let y = 0; y <= PATCH; y++) for (let x = 0; x <= PATCH; x++) at.push(x, y, 0);
  for (let y = 0; y < PATCH; y++) for (let x = 0; x < PATCH; x++) {
    const a = y * (PATCH + 1) + x, b = a + PATCH + 1;
    if ((x + y) % 2) index.push(a, b, a + 1, a + 1, b, b + 1); else index.push(a, b, b + 1, a, b + 1, a + 1);
  }
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

export function createStone(sheet: Sheet, stands: Stands, patches: Patches, grain: Texture, shared: Record<string, IUniform>, own: Record<string, IUniform>, tiles: [number, number]): Stone {
  const base = square(), geometry = new InstancedBufferGeometry();
  geometry.index = base.index; geometry.setAttribute("position", base.getAttribute("position"));
  const list = new InstancedBufferAttribute(patches.data, 4);
  list.setUsage(DynamicDrawUsage);
  geometry.setAttribute("aPatch", list);
  geometry.instanceCount = 0;
  const kinds = [KINDS.cliff, KINDS.needle, KINDS.table].flatMap((k) => [k.aspect, k.low, k.high, 0]);
  const uniforms: Record<string, IUniform> = {
    ...shared, ...own,
    uForms: { value: sheet.shape }, uSkin: { value: sheet.skin }, uWindow: { value: sheet.window }, uGrain: { value: grain },
    uStands: { value: stands.table }, uFeet: { value: stands.feet }, uColumns: { value: sheet.columns }, uKinds: { value: new Float32Array(kinds) }, uTiles: { value: tiles },
  };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1;
  return {
    mesh, uniforms,
    update() {
      geometry.instanceCount = patches.count;
      mesh.visible = patches.count > 0;
      list.clearUpdateRanges(); list.addUpdateRange(0, patches.count * 4);
      list.needsUpdate = true;
    },
    dispose() { base.dispose(); geometry.dispose(); material.dispose(); },
  };
}
