// Draws all rocks of one sheet of forms in a single call: a patch of 8 by 8 quads, many times.
import { TURN_GLSL } from "../sure.glsl";
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Texture } from "three";
import { KINDS, LEVELS, PATCH, ROWS, SPAN, type Sheet } from "./forms";
import { LIT_GLSL } from "./lit.glsl";
import type { Patches } from "./patches";
import { GRAIN, STONE, TILE } from "./skins";
import { OTHERS_GLSL, STANDS_GLSL, type Stands } from "./stands";

const VERTEX = STANDS_GLSL + /* glsl */`
uniform highp sampler2DArray uForms;
uniform float uColumns, uNear;
uniform vec3 uEye, uLamp;
uniform vec4 uKinds[3]; // aspect, low, high
in vec4 aPatch;
out vec3 vPos;
out vec4 vAt;      // place on the sheet (0 to 1), height over the foot (0 to 1), height over the sand at the wall (m)
out vec3 vRel;     // from the axis, on the ground (m); how much of its view other rock leaves
flat out vec4 vTurn;   // from the bare form into the world
flat out vec4 vLean;   // lean (xz), height (m), layer
flat out vec4 vMore;   // shade of the dunes (height), dice, kind, aspect
flat out vec4 vRay;    // the light in the bare form: azimuth, how steep between the two painted ones; finest quads (m); slot
flat out vec4 vOwn;    // for "others"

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
  vRel.xy = p.xz - s0.xy;
  // The line where blown sand begins, and other rock that stands close by and takes some of the sky.
  float round = turnOf(vRel.xy) / 6.283185307, off = length(vRel.xy);
  vec4 foot = footAt(slot, round, 0), by = footAt(slot, round, 1);
  off -= length(foot.xy);
  vAt = vec4(g / vec2(uColumns, ${ROWS}.0), f.y, p.y - by.x - ramp(foot, min(off, 0.0)));
  float over = max(by.y - p.y, 0.0) / max(by.z - off, 8.0);
  vRel.z = 1.0 - 0.62 * by.w * over * over / (0.5 + over * over);
  vTurn = m; vLean = vec4(s2.xy, s0.w, s2.z);
  vec4 kind = uKinds[int(s3.w)];
  vMore = vec4(s3.x, s3.z, s3.w, kind.x);
  float det = m.x * m.w - m.y * m.z;
  vec2 ray = vec2(m.w * uLamp.x - m.y * uLamp.z, m.x * uLamp.z - m.z * uLamp.x) / det;
  float flatly = max(length(ray), 1e-6), rise = uLamp.y / s0.w / flatly;
  vRay = vec4(turnOf(ray), clamp((rise - kind.y) / (kind.z - kind.y), 0.0, 1.35), s2.w, float(slot));
  vOwn = stand(slot, 4);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = LIT_GLSL + OTHERS_GLSL + /* glsl */`${TURN_GLSL}
precision highp sampler2DArray;
uniform sampler2DArray uSkin, uWindow, uSkins;
uniform int uLevel;
uniform float uNight, uDirect;
in vec3 vPos;
in vec4 vAt;
in vec3 vRel;
flat in vec4 vTurn, vLean, vMore, vRay, vOwn;
out vec4 oColour;

// A skin of the stone laid on from the two sides a place faces most (one: only the first of them).
// The slopes come back as a push on the way the place faces.
struct Skin { vec3 push; float deep, tone; };
Skin lay(vec3 q, vec3 dx, vec3 dy, vec3 n, float size, float layer, vec2 shift, bool one) {
  vec3 a = abs(n), w = a * a; w *= w * a * vec3(1.0, 0.8, 1.0);
  // The least of the three is left out, and fades before it is.
  float most = max(w.x, max(w.y, w.z));
  w = one ? step(vec3(most), w) : w - min(w.x, min(w.y, w.z));
  w /= w.x + w.y + w.z;
  Skin s = Skin(vec3(0.0), 0.0, 0.0);
  if (w.x > 0.01) { vec4 t = textureGrad(uSkins, vec3(q.zy / size + shift, layer), dx.zy / size, dy.zy / size); s.push += w.x * vec3(0.0, t.y - 0.5, t.x - 0.5); s.deep += w.x * t.z; s.tone += w.x * t.w; }
  if (w.y > 0.01) { vec4 t = textureGrad(uSkins, vec3(q.xz / size + shift + 0.37, layer), dx.xz / size, dy.xz / size); s.push += w.y * vec3(t.x - 0.5, 0.0, t.y - 0.5); s.deep += w.y * t.z; s.tone += w.y * t.w; }
  if (w.z > 0.01) { vec4 t = textureGrad(uSkins, vec3(q.xy / size + shift + 0.71, layer), dx.xy / size, dy.xy / size); s.push += w.z * vec3(t.x - 0.5, t.y - 0.5, 0.0); s.deep += w.z * t.z; s.tone += w.z * t.w; }
  return s;
}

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

  // The stone's own skins: the wall of a hundred metres, and close by the grain of ten.
  vec3 q = vec3(vRel.x, vPos.y, vRel.y), qx = dFdx(q), qy = dFdy(q);
  bool head = vMore.z > 1.5 && vAt.z > 0.999;
  vec2 shift = vec2(vMore.y * 7.0, vMore.y * 3.0);
  Skin big = lay(q, qx, qy, G, vMore.z < 0.5 ? ${TILE[0].toFixed(1)} : ${(TILE[0] * 0.55).toFixed(1)}, ${STONE}.0, shift, false), fine = Skin(vec3(0.0), 0.74, 0.5);
  float close = 1.0 - smoothstep(90.0, 340.0, dist);
  if (close > 0.0 && uLevel > 0 && !head) { fine = lay(q, qx, qy, G, ${TILE[1].toFixed(1)}, ${GRAIN}.0, shift.yx, uLevel < 2); fine.push *= close; fine.deep = mix(0.74, fine.deep, close); fine.tone = mix(0.5, fine.tone, close); }

  float open = skin.b / 0.92;
  // Sand: a dusting just over the ramps, and pockets of it on what lies flat.
  float loose = (big.tone - 0.5) * 1.6 + (big.deep - 0.74) * 0.9 + (fine.tone - 0.5) * 0.7;
  float sandy = smoothstep(0.80, 0.99, G.y + loose * 0.55 - (vMore.z < 0.5 ? 0.02 : 0.0));
  sandy = max(sandy, 1.0 - smoothstep(-0.8, 2.2 + 3.5 * max(G.y, 0.0), vAt.w + loose * 5.0));
  float dusty = (1.0 - smoothstep(0.0, 26.0, vAt.w + loose * 22.0)) * 0.55;

  float bite = (1.0 - sandy * 0.8) * (head ? 0.0 : 1.0);
  vec3 N = normalize(G - (big.push * 2.3 + fine.push * 1.5) * bite);

  // Pale stone, a little darker and cooler than the sand: rose-grey and ochre beds, bone where slabs
  // have come off, nearly black where the varnish hangs down.
  float tone = skin.a + (big.tone - 0.5) * 0.85 + (fine.tone - 0.5) * 0.42 + (vMore.y - 0.5) * 0.07;
  float bed = 0.5 + 0.5 * sin(vAt.z * (19.0 + 9.0 * vMore.y) + vMore.y * 40.0 + (big.tone - 0.5) * 3.0);
  tone = 0.55 + (tone - 0.56) * 1.25;
  vec3 mid = mix(vec3(0.272, 0.222, 0.196), vec3(0.284, 0.233, 0.188), bed);
  vec3 stone = tone < 0.55 ? mix(vec3(0.062, 0.053, 0.049), mid, smoothstep(0.08, 0.57, tone)) : mix(mid, vec3(0.445, 0.383, 0.318), smoothstep(0.54, 1.0, tone));
  float pits = clamp(big.deep * 1.35, 0.0, 1.0) * clamp(fine.deep * 1.35, 0.0, 1.0);
  stone *= mix(0.62, 1.0, pits);
  vec3 sand = SAND * (0.95 + (fine.tone - 0.5) * 0.3);
  vec3 colour = mix(mix(stone, sand * 0.86, dusty), sand, sandy);
  if (head) {
    // The landing table: worn stone, a wide ring of lime laid into it, a dark heart to aim for, and
    // twelve short strokes at the rim. Sand has blown over it from one side.
    float r = length(vRel.xy), turn = turnOf(vRel.xy) / 6.283185307 * 12.0;
    vec4 T = texture(uSkins, vec3(vRel.xy / 31.0, ${STONE}.0)), t = texture(uSkins, vec3(vRel.xy / 4.7 + 0.3, ${GRAIN}.0));
    float wear = (T.a - 0.5) * 1.8 + (t.a - 0.5) * 1.1 + (T.b - 0.74) * 0.8, soft = 0.08 + dist * 0.0012;
    float ring = smoothstep(-soft, soft, 1.25 - abs(r - 21.0)), rim = smoothstep(-soft, soft, 0.16 - abs(r - 23.2)) + smoothstep(-soft, soft, 0.16 - abs(r - 18.8));
    float stroke = smoothstep(-soft, soft, 0.34 - abs(fract(turn + 0.5) - 0.5) / 12.0 * 6.2832 * r) * smoothstep(-soft, soft, 2.1 - abs(r - 26.4));
    float lime = max(max(ring, rim), stroke) * smoothstep(-0.42, 0.05, wear + 0.16), dark = smoothstep(-soft, soft, 3.4 - r) + smoothstep(-soft, soft, 0.22 - abs(r - 5.2));
    colour = vec3(0.372, 0.312, 0.258) * (1.0 + wear * 0.5) * mix(0.55, 1.0, clamp(t.b * 1.3, 0.0, 1.0)) * mix(0.6, 1.0, clamp(T.b * 1.3, 0.0, 1.0));
    colour = mix(colour, vec3(0.70, 0.655, 0.575) * (1.0 + wear * 0.2), lime * 0.9);
    colour = mix(colour, vec3(0.105, 0.095, 0.088), dark * smoothstep(-0.5, 0.1, wear + 0.15) * 0.85);
    // Dust in the lee, and round the rim where nobody sweeps it.
    float dust = smoothstep(0.15, 0.85, T.a * 1.3 - 0.25 + 0.55 * smoothstep(20.0, 33.0, r) + 0.012 * dot(vRel.xy, vec2(0.88, 0.47)));
    colour = mix(colour, SAND, dust * 0.80);
    N = normalize(vec3((t.x - 0.5) * 0.7 + (T.x - 0.5) * 0.9, 1.0, (t.y - 0.5) * 0.7 + (T.y - 0.5) * 0.9) * vec3(1.0 - dust * 0.8, 1.0, 1.0 - dust * 0.8));
    pits = 1.0; sandy = 1.0; open = 1.0;
  }

  // Does the sun reach this place? The windows are painted for a low and a high sun.
  // (Its blur goes by distance alone: at the edge of a pillar the usual way would draw a dark line.)
  vec4 w = (textureLod(uWindow, vec3(vAt.xy, vLean.w), log2(max(1.0, dist * 0.0009 / vRay.z))) * 2.0 - 1.0) * ${SPAN.toFixed(5)};
  vec2 free = mix(w.xy, w.zw, vRay.y);
  float to = vRay.x - round; to -= 6.283185307 * floor(to / 6.283185307 + 0.5);
  float soft = 0.035 + 0.05 * uNight;
  float sunny = smoothstep(-soft, soft, to - free.x) * smoothstep(-soft, soft, free.y - to) * smoothstep(-0.03, 0.08, dot(G, uLamp));
  // The dunes throw their shadows on its foot when the sun is low, and other rock at any hour.
  sunny *= smoothstep(-9.0, 9.0, vPos.y - vMore.x) * reaches(vPos) * others(vRel.xy, vPos.y, vOwn, vRay.w);
  if (uLevel > 0) sunny *= shaded(vPos);
  // Cracks lie in the dark, and so does the last bit above the sand.
  float crack = mix(1.0, pits, 0.85 * (1.0 - sandy));
  open *= crack * vRel.z * (0.62 + 0.38 * smoothstep(-1.0, 9.0, vAt.w));

  // Sand on it is warmed in the shade by the sand all round, as the ground itself is, or it would lie there grey.
  colour *= mix(vec3(1.0), vec3(1.09, 1.02, 0.95), max(sandy, dusty) * (1.0 - max(sunny * uDirect, uNight)) * (head ? 0.0 : 1.0));
  colour *= uSunLight * sunny * rough(N, V) * mix(1.0, crack, 0.6) + around(N, open) * (1.0 + 0.9 * uNight); // at night eyes get used to the dark: rock keeps its form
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

export function createStone(sheet: Sheet, stands: Stands, patches: Patches, skins: Texture, shared: Record<string, IUniform>, own: Record<string, IUniform>): Stone {
  const base = square(), geometry = new InstancedBufferGeometry();
  geometry.index = base.index; geometry.setAttribute("position", base.getAttribute("position"));
  const list = new InstancedBufferAttribute(patches.data, 4);
  list.setUsage(DynamicDrawUsage);
  geometry.setAttribute("aPatch", list);
  geometry.instanceCount = 0;
  const kinds = [KINDS.cliff, KINDS.needle, KINDS.table].flatMap((k) => [k.aspect, k.low, k.high, 0]);
  const uniforms: Record<string, IUniform> = {
    ...shared, ...own,
    uForms: { value: sheet.shape }, uSkin: { value: sheet.skin }, uWindow: { value: sheet.window }, uSkins: { value: skins }, uOthers: { value: stands.veils },
    uStands: { value: stands.table }, uFeet: { value: stands.feet }, uColumns: { value: sheet.columns }, uKinds: { value: new Float32Array(kinds) },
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
