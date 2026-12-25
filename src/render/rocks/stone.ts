// Draws all rocks of one sheet of forms in two calls: a patch of 8 by 8 quads, many times, and a coarser
// one for what is far away.
import { TURN_GLSL } from "../sure.glsl";
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Texture } from "three";
import { KINDS, LEVELS, PATCH, ROWS, SPAN, type Sheet } from "./forms";
import { LIT_GLSL } from "./lit.glsl";
import type { Patches } from "./patches";
import { CROWN, CROWN_M, FACE, FACE_M, GRAIN, TILE, WALL, WALL_M } from "./skins";
import { RANGES } from "./walls";
import { OTHERS_GLSL, STANDS_GLSL, type Stands } from "./stands";

/** Between which distances the points of a patch glide into the next coarser net, in shares of the distance at
 * which that takes over. A patch is drawn from one half on. The longer the way, the less one sees of it. */
export const GLIDE = [0.52, 0.98] as const;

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
out vec3 vBand;    // beds of colour by height, and how rough the wall is here

void main() {
  int slot = int(aPatch.x);
  float size = exp2(aPatch.y);
  vec4 s0 = stand(slot, 0), m = stand(slot, 1), s2 = stand(slot, 2), s3 = stand(slot, 3);
  vec2 g = position.xy * size + aPatch.zw;
  // Where this point lies, and how far away: from that, how much of the way it has gone to the coarser net
  // that follows farther out. A patch reaches over a long way, so its far end may already be on the way to the
  // net after that one, just as the larger patch is that will take its place: without this step the rock
  // would jump when they are exchanged.
  float sink = (1.0 - s3.y) * s0.w * 1.05, sized = s2.w * uNear * size, y = 0.0, k = 0.0;
  vec3 p; bool last = aPatch.y > ${LEVELS - 1.5};
  for (int n = 0; n < 3; n++) {
    vec2 f = textureLod(uForms, vec3((g + 0.5) / vec2(uColumns, ${ROWS + 1}.0), s2.z), 0.0).xy;
    float a = g.x / uColumns * 6.283185307; y = f.y;
    vec2 b = vec2(cos(a), sin(a)) * f.x;
    p = vec3(s0.x + m.x * b.x + m.y * b.y + s2.x * y * y, s0.z + y * s0.w - sink, s0.y + m.z * b.x + m.w * b.y + s2.y * y * y);
    if (n == 2 || (n == 1 && (last || k < 1.0))) break;
    k = clamp((distance(p, uEye) / (sized * float(n + 1)) - ${GLIDE[0]}) / ${(GLIDE[1] - GLIDE[0]).toFixed(3)}, 0.0, 1.0);
    if (k <= 0.0) break;
    float wide = size * float(n + 1);
    g -= mod(floor(g / wide + 0.5), 2.0) * wide * k;
  }
  vPos = p;
  vRel.xy = p.xz - s0.xy;
  // The line where blown sand begins, and other rock that stands close by and takes some of the sky.
  float round = turnOf(vRel.xy) / 6.283185307, off = length(vRel.xy);
  vec4 foot = footAt(slot, round, 0), by = footAt(slot, round, 1);
  off -= length(foot.xy);
  vAt = vec4(g / vec2(uColumns, ${ROWS}.0), y, p.y - by.x - ramp(foot, min(off, 0.0)));
  float over = max(by.y - p.y, 0.0) / max(by.z - off, 8.0);
  vRel.z = 1.0 - 0.62 * by.w * over * over / (0.5 + over * over);
  vTurn = m; vLean = vec4(s2.xy, s0.w, s2.z);
  vec4 kind = uKinds[int(s3.w)];
  vMore = vec4(s3.x, s3.z, s3.w, kind.x);
  float det = m.x * m.w - m.y * m.z;
  vec2 ray = vec2(m.w * uLamp.x - m.y * uLamp.z, m.x * uLamp.z - m.z * uLamp.x) / det;
  float flatly = max(length(ray), 1e-6), rise = uLamp.y / s0.w / flatly;
  vRay = vec4(turnOf(ray), clamp((rise - kind.y) / (kind.z - kind.y), 0.0, 1.35), s2.w, float(slot));
  // (How steep the light is, it knows by itself: only from which side it comes is as old as the table.)
  vOwn = vec4(stand(slot, 4).xyz, uLamp.y / max(length(uLamp.xz), 1e-3));
  float dice = s3.z;
  vBand = 0.5 + 0.5 * vec3(sin(y * (19.0 + 9.0 * dice) + dice * 40.0 + 1.3 * sin((vRel.x - vRel.y) * 0.013)), sin(y * (7.0 + 5.0 * dice) + dice * 91.0), sin(p.y * 0.017 + 2.1 * sin((vRel.x + vRel.y) * 0.011 + dice * 50.0) + dice * 30.0));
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
in vec3 vBand;
out vec4 oColour;

// (Never without an answer, even where two slopes cancel each other out.)
vec3 unit(vec3 v) { return v / max(length(v), 1e-4); }

// A skin of the stone laid on from the two sides a place faces most: its slopes as a push on the way
// the place faces, how high it stands (m), and how pale it is.
struct Skin { vec3 push; float high, tone; };
void add(inout Skin s, vec4 t, float w, vec3 across, vec3 up, vec3 range) {
  s.push += w * (across * (t.x - 0.498) + up * (t.y - 0.498)) / range.z;
  s.high += w * (range.x + range.y * t.z); s.tone += w * t.w;
}
/** Another skin, laid on only from the side the place faces most (0: along z, 1: from above, 2: along x). */
Skin lay(vec3 q, vec3 dx, vec3 dy, int side, float size, float layer, vec2 shift, vec3 range) {
  Skin s = Skin(vec3(0.0), 0.0, 0.0);
  vec2 u = side == 0 ? q.zy : side == 1 ? q.xz : q.xy, ux = side == 0 ? dx.zy : side == 1 ? dx.xz : dx.xy, uy = side == 0 ? dy.zy : side == 1 ? dy.xz : dy.xy;
  add(s, textureGrad(uSkins, vec3(u / size + shift, layer), ux / size, uy / size), 1.0, side == 0 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), side == 1 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), range);
  return s;
}
const vec3 WALLS = vec3(${RANGES.wall.low.toFixed(2)}, ${(RANGES.wall.high - RANGES.wall.low).toFixed(2)}, ${RANGES.wall.steep.toFixed(3)}), CROWNS = vec3(${RANGES.crown.low.toFixed(2)}, ${(RANGES.crown.high - RANGES.crown.low).toFixed(2)}, ${RANGES.crown.steep.toFixed(3)}), FACES = vec3(${RANGES.face.low.toFixed(2)}, ${(RANGES.face.high - RANGES.face.low).toFixed(2)}, ${RANGES.face.steep.toFixed(3)});

// Where on the great skin of the wall a place lies. Every hundred metres or so a joint runs down the
// cliff, and behind it another piece of the skin goes on, a little higher or lower: so nobody sees it repeat.
// z: how near that joint is (m).
vec3 course(float s, float y, float dice, float size) {
  float way = 5.0 * sin(y * 0.031 + dice * 40.0) + 1.7 * sin(y * 0.11 + dice * 90.0) + 0.5 * sin(y * 0.41), c = (s + way) / 0.82 / size + dice * 7.0, id = floor(c), f = c - id;
  vec2 other = fract(sin(vec2(id * 12.9898 + dice * 78.2, id * 39.425 + dice * 11.7)) * 4375.85);
  return vec3(s / size + other.x, y / size + (other.y - 0.5) * 0.10 + dice * 3.0, min(f, 1.0 - f) * 0.82 * size);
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

  // The stone's own skins: the cliff of a hundred metres, closer by its face, and at last the grain.
  vec3 q = vec3(vRel.x, vPos.y, vRel.y), qx = dFdx(q), qy = dFdy(q);
  bool head = vMore.z > 1.5 && vAt.z > 0.999;
  vec2 shift = vec2(vMore.y * 7.0, vMore.y * 3.0);
  vec3 stone, N, colour; float open = skin.b / 0.92, sandy, dusty = 0.0, crack = 1.0, shut = 0.0;
  if (!head) {
    float size = vMore.z < 0.5 ? ${WALL_M.toFixed(1)} : ${(WALL_M * 0.62).toFixed(1)}, scale = size / ${WALL_M.toFixed(1)}, coarse = max(length(qx), length(qy));
    // How much each of the three sides counts. The least of them is left out; farther off only one is left,
    // and it changes along a ragged line, like an edge of the rock itself.
    vec3 a = abs(G), w = a * a, walls = WALLS * vec3(scale, scale, 1.0); w *= w * a * vec3(1.0, 0.8, 1.0); w -= min(w.x, min(w.y, w.z)); w /= w.x + w.y + w.z;
    float ragged = 0.16 * sin(q.y * 1.7 + 1.3 * sin(q.y * 0.6));
    int side = w.y > max(w.x, w.z) ? 1 : w.x > w.z + ragged ? 0 : 2;
    w = mix(w, side == 0 ? vec3(1.0, 0.0, 0.0) : side == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0), uLevel < 1 ? 1.0 : smoothstep(130.0, 240.0, dist));
    vec4 gx = vec4(qx.zy, qy.zy) / size, gz = vec4(qx.xy, qy.xy) / size;
    vec3 zy = vec3(0.0, 0.0, 99.0), xy = zy;
    Skin big = Skin(vec3(0.0), 0.0, 0.0);
    if (w.x > 0.05) { zy = course(q.z, q.y, vMore.y, size); add(big, textureGrad(uSkins, vec3(zy.xy, ${WALL}.0), gx.xy, gx.zw), w.x, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), walls); }
    if (w.z > 0.05) { xy = course(q.x, q.y, fract(vMore.y + 0.37), size); add(big, textureGrad(uSkins, vec3(xy.xy, ${WALL}.0), gz.xy, gz.zw), w.z, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), walls); }
    if (w.y > 0.05) add(big, textureGrad(uSkins, vec3(q.xz / ${CROWN_M.toFixed(1)} + shift, ${CROWN}.0), qx.xz / ${CROWN_M.toFixed(1)}, qy.xz / ${CROWN_M.toFixed(1)}), w.y, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), CROWNS);
    big.tone /= max(dot(w, step(vec3(0.05), w)), 0.5);
    // Some of the wall is broken and rough, some of it smooth and massive.
    // (Seen from very near its points are as large as a hand: there the face takes over.)
    float strong = mix(0.62, 1.12, vBand.z) * mix(0.62, 1.0, smoothstep(25.0, 110.0, dist));
    big.push *= strong; big.tone = 0.535 + (big.tone - 0.535) * strong;
    float split = clamp((w.x * (1.0 - smoothstep(0.0, 0.9 + coarse, zy.z)) + w.z * (1.0 - smoothstep(0.0, 0.9 + coarse, xy.z))) * min(1.0, 1.4 / (1.0 + coarse)), 0.0, 1.0);
    big.tone -= 0.22 * split;
    // The face from close by, and the grain: only as far as one can see them.
    Skin face = Skin(vec3(0.0), 0.0, 0.485), fine = Skin(vec3(0.0), 0.74, 0.492);
    float end = uLevel < 2 ? 420.0 : uLevel < 3 ? 600.0 : 900.0;
    if (uLevel > 0 && dist < end) { float k = 1.0 - smoothstep(0.5 * end, end, dist); face = lay(q, qx, qy, side, ${FACE_M.toFixed(1)}, ${FACE}.0, shift.yx, FACES); face.push *= k; face.high *= k; face.tone = mix(0.485, face.tone, k); }
    if (uLevel > 1 && dist < 120.0) { float k = 1.0 - smoothstep(45.0, 120.0, dist); fine = lay(q, qx, qy, side, ${TILE[1].toFixed(1)}, ${GRAIN}.0, shift.yx, vec3(0.0, 1.0, 1.0)); fine.push *= k; fine.high = mix(0.74, fine.high, k); fine.tone = mix(0.492, fine.tone, k); }

    // Sand: a dusting just over the ramps, pockets of it on what lies flat, and a little on every ledge.
    float loose = (big.tone - 0.535) * 1.2 + (face.tone - 0.485) * 1.1 + (fine.tone - 0.5) * 0.7;
    sandy = smoothstep(0.80, 0.99, G.y + loose * 0.55 - (vMore.z < 0.5 ? 0.02 : 0.0));
    sandy = max(sandy, 1.0 - smoothstep(-0.8, 2.2 + 3.5 * max(G.y, 0.0), vAt.w + loose * 5.0));
    float bite = 1.0 - sandy * 0.8;
    vec3 ledge = unit(G - big.push * bite);
    dusty = (1.0 - smoothstep(0.0, 26.0, vAt.w + loose * 22.0)) * mix(0.22, 0.62, smoothstep(-0.05, 0.45, ledge.y + loose * 0.5));
    dusty = max(dusty, smoothstep(0.42, 0.86, ledge.y + loose * 0.6) * 0.62);
    N = unit(G - (big.push + face.push * 0.9 + fine.push * 1.5) * bite);

    // Pale stone, a little darker and cooler than the sand: rose, ochre and cream in broad beds, bone where
    // slabs have come off, nearly black where the varnish hangs down.
    float tone = skin.a + (big.tone - 0.535) * 1.15 + (face.tone - 0.485) * 0.95 + (fine.tone - 0.492) * 0.42 + (vMore.y - 0.5) * 0.07;
    tone = 0.56 + (tone - 0.56) * 1.2;
    vec3 body = mix(mix(vec3(0.300, 0.234, 0.196), vec3(0.318, 0.246, 0.184), vBand.x), vec3(0.330, 0.278, 0.228), vBand.y * 0.55);
    stone = tone < 0.55 ? mix(vec3(0.060, 0.050, 0.045), body, smoothstep(0.06, 0.57, tone)) : mix(body, vec3(0.470, 0.402, 0.328), smoothstep(0.54, 1.0, tone));
    crack = clamp(fine.high * 1.35, 0.0, 1.0) * clamp(1.0 + min(face.high + 0.08, 0.0) * 1.9, 0.35, 1.0) * clamp(1.0 + min(big.high / scale + 0.9, 0.0) * 0.16, 0.4, 1.0) * (1.0 - 0.5 * split);
    stone *= mix(0.66, 1.0, crack);
    vec3 sand = SAND * (0.95 + (fine.tone - 0.5) * 0.3);
    colour = mix(mix(stone, sand * 0.86, dusty), sand, sandy);
    // The shadows that ledges throw on the wall below them, and joints into themselves: two looks towards the light.
    float NL = dot(G, uLamp);
    if (uLevel > 2 && dist < 900.0 && NL > 0.0 && side != 1) {
      bool aside = side == 0;
      vec3 way = (uLamp - G * NL) / max(NL, 0.10); float far = length(way);
      vec2 u = (aside ? way.zy : way.xy), a = u * min(0.55, 5.0 / max(far, 1e-3)) * scale, b = u * min(1.7, 14.0 / max(far, 1e-3)) * scale;
      float h1, h2, up1 = min(0.55, 5.0 / max(far, 1e-3)) * scale, up2 = min(1.7, 14.0 / max(far, 1e-3)) * scale;
      if (aside) { h1 = textureGrad(uSkins, vec3(zy.xy + a / size, ${WALL}.0), gx.xy, gx.zw).z; h2 = textureGrad(uSkins, vec3(zy.xy + b / size, ${WALL}.0), gx.xy, gx.zw).z; }
      else { h1 = textureGrad(uSkins, vec3(xy.xy + a / size, ${WALL}.0), gz.xy, gz.zw).z; h2 = textureGrad(uSkins, vec3(xy.xy + b / size, ${WALL}.0), gz.xy, gz.zw).z; }
      vec2 over = vec2(h1, h2) * walls.y + walls.x - big.high - vec2(up1, up2);
      shut = clamp(max(over.x * 1.6, over.y * 1.1) / scale, 0.0, 1.0) * strong * (1.0 - smoothstep(550.0, 900.0, dist)) * bite;
    }
  } else {
    // The landing table: worn stone, a wide ring of lime laid into it, a dark heart to aim for, and
    // twelve short strokes at the rim. Sand has blown over it from one side.
    float r = length(vRel.xy), turn = turnOf(vRel.xy) / 6.283185307 * 12.0;
    vec4 T = textureGrad(uSkins, vec3(vRel.xy / 38.0, ${CROWN}.0), qx.xz / 38.0, qy.xz / 38.0), mean = vec4(0.498, 0.498, 0.74, 0.492), t = uLevel > 1 && dist < 160.0 ? mix(textureGrad(uSkins, vec3(vRel.xy / 4.7 + 0.3, ${GRAIN}.0), qx.xz / 4.7, qy.xz / 4.7), mean, smoothstep(90.0, 155.0, dist)) : mean, F = textureGrad(uSkins, vec3(vRel.yx / 21.0, ${FACE}.0), qx.zx / 21.0, qy.zx / 21.0);
    float low = T.z * 2.0 - 1.2, wear = (T.a - 0.58) * 1.8 + (t.a - 0.5) * 1.1 + (F.a - 0.485) * 1.2, soft = 0.03 + dist * 0.0012;
    // The rim is laid of great blocks, and so is the ring: people have levelled this place.
    float blocks = r > 28.6 ? 36.0 : 60.0, laid = max(smoothstep(-soft, soft, r - 28.6), smoothstep(-soft, soft, 2.6 - abs(r - 21.0)));
    float seam = min(abs(fract(turn / 12.0 * blocks + (r > 28.6 ? 0.0 : 0.5)) - 0.5) * 6.2832 * r / blocks, min(abs(r - 28.6), min(abs(r - 23.6), abs(r - 18.4))));
    float joint = laid * (1.0 - smoothstep(0.03, 0.10 + soft, seam)) * min(1.0, 0.13 / soft), id = fract(sin(floor(turn / 12.0 * blocks + (r > 28.6 ? 0.5 : 0.0)) * 12.99 + blocks) * 4375.5);
    float ring = smoothstep(-soft, soft, 1.25 - abs(r - 21.0)), rim = smoothstep(-soft, soft, 0.16 - abs(r - 23.2)) + smoothstep(-soft, soft, 0.16 - abs(r - 18.8));
    float stroke = smoothstep(-soft, soft, 0.34 - abs(fract(turn + 0.5) - 0.5) / 12.0 * 6.2832 * r) * smoothstep(-soft, soft, 2.1 - abs(r - 26.4));
    float lime = max(max(ring, rim), stroke) * smoothstep(-0.46, 0.02, wear + 0.12 + 0.2 * (id - 0.5)), dark = smoothstep(-soft, soft, 3.4 - r) + smoothstep(-soft, soft, 0.22 - abs(r - 5.2));
    float gap = (1.0 - smoothstep(-0.36, -0.16, low)) * (1.0 - laid * 0.8);
    colour = mix(vec3(0.345, 0.280, 0.225), vec3(0.420, 0.352, 0.285), clamp(0.5 + wear * 0.9 + (id - 0.5) * 0.5 * laid, 0.0, 1.0)) * mix(0.6, 1.0, clamp(t.b * 1.35, 0.0, 1.0)) * (1.0 - 0.32 * gap) * (1.0 - 0.6 * joint);
    colour = mix(colour, vec3(0.70, 0.655, 0.575) * (1.0 + wear * 0.2) * (1.0 - 0.35 * joint), lime * 0.88);
    colour = mix(colour, vec3(0.105, 0.095, 0.088), dark * smoothstep(-0.5, 0.1, wear + 0.15) * 0.85);
    // Dust in cracks and in the lee, and round the rim where nobody sweeps it.
    float dust = smoothstep(0.20, 0.85, (T.a - 0.3) * 1.2 + 0.5 * smoothstep(20.0, 33.0, r) + 0.012 * dot(vRel.xy, vec2(0.88, 0.47)) - 0.12 * laid);
    dust = max(dust, 0.9 * smoothstep(0.30, 0.8, gap + (t.a - 0.5) * 1.5 + 0.25 * (T.a - 0.55)));
    colour = mix(colour, SAND, dust * 0.72);
    vec2 push = ((T.xy - 0.498) / CROWNS.z * 0.26 * (1.0 - laid * 0.75) + (F.yx - 0.498) / FACES.z * 0.16 * (1.0 - dust * 0.7) + (t.xy - 0.498) * 1.0);
    N = normalize(vec3(-push.x, 1.0, -push.y));
    sandy = 1.0; open = 1.0 - 0.45 * gap - 0.35 * joint; crack = 1.0 - 0.6 * gap * (1.0 - dust * 0.5);
  }

  // Does the sun reach this place? The windows are painted for a low and a high sun.
  // (Its blur goes by distance alone: at the edge of a pillar the usual way would draw a dark line.)
  vec4 w = (textureLod(uWindow, vec3(vAt.xy, vLean.w), log2(max(1.0, dist * 0.0009 / vRay.z))) * 2.0 - 1.0) * ${SPAN.toFixed(5)};
  vec2 free = mix(w.xy, w.zw, vRay.y);
  float to = vRay.x - round; to -= 6.283185307 * floor(to / 6.283185307 + 0.5);
  float soft = 0.035 + 0.05 * uNight;
  // (Nothing stands over the table: at its rim the painted windows would still tell of the wall below.)
  float sunny = mix(smoothstep(-soft, soft, to - free.x) * smoothstep(-soft, soft, free.y - to), 1.0, vMore.z > 1.5 ? smoothstep(0.93, 0.975, vAt.z) : 0.0) * smoothstep(-0.03, 0.08, dot(G, uLamp));
  // The dunes throw their shadows on its foot when the sun is low, and other rock at any hour.
  sunny *= smoothstep(-9.0, 9.0, vPos.y - vMore.x) * reaches(vPos) * others(vRel.xy, vPos.y, vOwn, vRay.w);
  if (uLevel > 0) sunny *= shaded(vPos);
  sunny *= 1.0 - shut;
  // Cracks lie in the dark, and so does the last bit above the sand.
  if (!head) crack = mix(1.0, crack, 0.85 * (1.0 - sandy));
  open *= crack * vRel.z * (0.62 + 0.38 * smoothstep(-1.0, 9.0, vAt.w));

  // Sand on it is warmed in the shade by the sand all round, as the ground itself is, or it would lie there grey.
  colour *= mix(vec3(1.0), vec3(1.09, 1.02, 0.95), max(sandy, dusty) * (1.0 - max(sunny * uDirect, uNight)) * (head ? 0.0 : 1.0));
  colour *= uSunLight * sunny * rough(N, V) * mix(1.0, crack, 0.6) + around(N, open) * (1.0 + 0.9 * uNight); // at night eyes get used to the dark: rock keeps its form
  oColour = vec4(through(colour, vPos, V, dist), 1.0);
}
`;

export interface Stone { readonly meshes: readonly Mesh[]; uniforms: Record<string, IUniform>; update(): void; dispose(): void }

/** The patch: a square of 8 by 8 quads, or for what is far away of 4 by 4 over the same place. */
function square(step: 1 | 2): BufferGeometry {
  const g = new BufferGeometry(), at: number[] = [], index: number[] = [];
  const n = PATCH / step;
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) at.push(x * step, y * step, 0);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = y * (n + 1) + x, b = a + n + 1;
    // (All cut along the same diagonal. Turned about from quad to quad it looks more even, but then a net that
    // has glided into the coarser one is not the coarser one: every other quad is folded the other way, and
    // the rock jumps by several pixels when they are exchanged.)
    index.push(a, b, b + 1, a, b + 1, a + 1);
  }
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

export function createStone(sheet: Sheet, stands: Stands, patches: Patches, skins: Texture, shared: Record<string, IUniform>, own: Record<string, IUniform>): Stone {
  const kinds = [KINDS.cliff, KINDS.needle, KINDS.table].flatMap((k) => [k.aspect, k.low, k.high, 0]);
  const uniforms: Record<string, IUniform> = {
    ...shared, ...own,
    uForms: { value: sheet.shape }, uSkin: { value: sheet.skin }, uWindow: { value: sheet.window }, uSkins: { value: skins }, uOthers: { value: stands.veils },
    uStands: { value: stands.table }, uFeet: { value: stands.feet }, uColumns: { value: sheet.columns }, uKinds: { value: new Float32Array(kinds) },
  };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
  const part = (step: 1 | 2, data: Uint16Array) => {
    const base = square(step), geometry = new InstancedBufferGeometry(), list = new InstancedBufferAttribute(data, 4), mesh = new Mesh(geometry, material);
    geometry.index = base.index; geometry.setAttribute("position", base.getAttribute("position"));
    list.setUsage(DynamicDrawUsage); geometry.setAttribute("aPatch", list); geometry.instanceCount = 0;
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1;
    return {
      mesh,
      show(count: number): void { geometry.instanceCount = count; mesh.visible = count > 0; if (!count) return; list.clearUpdateRanges(); list.addUpdateRange(0, count * 4); list.needsUpdate = true; },
      dispose(): void { base.dispose(); geometry.dispose(); },
    };
  };
  const near = part(1, patches.data), far = part(2, patches.far);
  return {
    meshes: [near.mesh, far.mesh], uniforms,
    update() { near.show(patches.count); far.show(patches.distant); },
    dispose() { near.dispose(); far.dispose(); material.dispose(); },
  };
}
