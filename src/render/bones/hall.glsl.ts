// The sun in the hall of the oldest skull. What falls in there comes through a few openings, metres above the floor, and the picture of the shadows of the whole graveyard (cast.ts) has only one point for every quarter or half
// of a metre: looked into for a few single points it gave a pile of tiles. So the hall has a small picture of its own: where the sun's rays get into it, as the sun sees it, four times side by side, each softer than the last. The farther
// a place is from the opening, the softer the picture it reads: a pool of light with a bright core and a rim that grows with the distance, and neither tiles nor grain, whatever the hour. Two looks into a picture instead of nine.
// (It stands in the same texture as the other one, below it: the sand has no room for one more.)

/** The hall is counted as a ball of 1: its middle is 0, and z points to the sun. Points of the small picture on a side, how many there are; how soft the first is and how much softer each next one, as shares of the ball's radius. */
export const SIDE = 160, SOFTER = 4, SOFT0 = 0.013, STEP = 1.9;
/** How soft the light is right at the opening, and how much softer it gets on its way. */
const AT_ONCE = 0.007, ON_ITS_WAY = 0.020;
const f = (v: number): string => v.toFixed(5);
/** So much of its square the ball fills. */
export const FILLS = 1 - 5 / SIDE;

export const HALL_GLSL = /* glsl */`
uniform mat4 uHall;     // from the scene into the hall as a ball
uniform vec4 uHallEar;  // the bone that lies in it: its middle there, and how large it is
uniform vec2 uHallPart; // how much of the texture one of its pictures takes up; 0: there is no hall near
// Share of the sun that gets in as far as a place of the ball.
float hallPast(vec3 q) {
  float way = sqrt(max(1.0 - dot(q.xy, q.xy), 0.0)) - q.z, level = clamp(log2((${f(AT_ONCE)} + ${f(ON_ITS_WAY)} * max(way, 0.0)) / ${f(SOFT0)}) / ${f(Math.log2(STEP))}, 0.0, ${f(SOFTER - 1.001)}), k = floor(level);
  vec2 at = (clamp(q.xy, -1.0, 1.0) * ${f(FILLS / 2)} + vec2(0.5 + k, 0.5)) * uHallPart;
  return mix(textureLod(uRuinMap, at, 0.0).r, textureLod(uRuinMap, at + vec2(uHallPart.x, 0.0), 0.0).r, level - k);
}
// The same for a place in the scene; y: whether it lies in the hall, 0 to 1.
vec2 hallSun(vec3 p) {
  vec2 sun = vec2(1.0, 0.0);
  if (uHallPart.x > 0.0) {
    vec3 q = (uHall * vec4(p, 1.0)).xyz; float r = dot(q, q);
    if (r < 1.42) { vec3 e = q - uHallEar.xyz; sun = vec2(hallPast(q) * (1.0 - smoothstep(1.35, 0.45, length(e.xy) / uHallEar.w) * smoothstep(0.0, uHallEar.w, -e.z)), smoothstep(1.42, 1.16, r)); }
  }
  return sun;
}
`;

/** What the bones themselves ask, and whatever else belongs to them: how much of the sun gets past all of them. */
export const PAST_GLSL = /* glsl */`
uniform highp sampler2D uRuinMap; uniform mat4 uRuinSun; uniform vec3 uRuinReal; uniform vec2 uRuinPart; // (the true width, height and depth of that picture, m; where in the texture it stands)
uniform float uOwnSun;
${HALL_GLSL}
// The nine points round a place, weighed so that nothing jumps from one to the next: an edge as soft as the picture is coarse, and no steps in it.
float smoothPast(vec3 q) {
  vec2 a = vec2(q.x, q.y * uRuinPart.x + uRuinPart.y) * vec2(textureSize(uRuinMap, 0)), c = floor(a), d = a - c - 0.5; ivec2 o = ivec2(c);
  vec3 x = vec3(0.5 * (0.5 - d.x) * (0.5 - d.x), 0.75 - d.x * d.x, 0.5 * (0.5 + d.x) * (0.5 + d.x)), y = vec3(0.5 * (0.5 - d.y) * (0.5 - d.y), 0.75 - d.y * d.y, 0.5 * (0.5 + d.y) * (0.5 + d.y));
  float sun = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) sun += x[i] * y[j] * step(q.z, texelFetch(uRuinMap, o + ivec2(i - 1, j - 1), 0).r);
  return sun;
}
// Share of the sun that gets past the bones. "before": so far towards the light it is asked (m).
float past(vec3 p, float before) {
  float sun = 1.0;
  if (uOwnSun > 0.0) {
    vec2 hall = hallSun(p);
    if (hall.y < 1.0) { vec3 q = (uRuinSun * vec4(p + uLamp * before, 1.0)).xyz * 0.5 + 0.5; if (all(lessThan(abs(q - 0.5), vec3(0.496)))) sun = smoothPast(q); }
    sun = mix(1.0, mix(sun, hall.x, hall.y), uOwnSun);
  }
  return sun;
}
`;
