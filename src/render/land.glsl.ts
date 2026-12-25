// The look of the lands beyond the dunes: a shader of its own for each, so that nobody pays for a land that is not there.
// Where a land begins it is drawn once more over the last dunes and lets them through: `share` is how much of it covers a place.
import { GROUND_GLSL } from "./sand.glsl";
import { SALT, WIDE, type Land } from "../world/lands";

/** What a place is made of. Each land fills this in for itself; `w` are metres across and along the wind, `p` the place in the scene. */
const LOOKS: Record<Land, string> = {
  salt: /* glsl */`
void look(Spot s, vec2 w, vec2 wx, vec2 wy, float dist, inout vec3 ground, inout vec2 bump, inout float share) {
  vec4 broad = textureGrad(uVeil, w / 1370.0 + uTile[3], wx / 1370.0, wy / 1370.0);
  ground = vec3(0.86, 0.85, 0.83) * (0.92 + 0.16 * broad.z);
  share = 1.0 - smoothstep(0.05, 0.9 + 1.4 * broad.y, vPos.y - ${SALT.toFixed(1)});
}`,
  black: /* glsl */`
void look(Spot s, vec2 w, vec2 wx, vec2 wy, float dist, inout vec3 ground, inout vec2 bump, inout float share) {
  vec4 broad = textureGrad(uVeil, w / 1370.0 + uTile[3], wx / 1370.0, wy / 1370.0), small = textureGrad(uVeil, w / 34.0 + uTile[4], wx / 34.0, wy / 34.0);
  ground = mix(vec3(0.060, 0.056, 0.055), vec3(0.12, 0.095, 0.080), broad.z) * (0.75 + 0.5 * small.z);
  bump = (small.zw - 0.5) * 0.5 * (1.0 - smoothstep(200.0, 900.0, dist));
  share = smoothstep(0.42, 0.52, vDeep / ${WIDE.toFixed(1)} + (broad.z - 0.5) * 0.9 + (small.y - 0.5) * 0.25);
}`,
  canyon: /* glsl */`
void look(Spot s, vec2 w, vec2 wx, vec2 wy, float dist, inout vec3 ground, inout vec2 bump, inout float share) {
  vec4 broad = textureGrad(uVeil, w / 1370.0 + uTile[3], wx / 1370.0, wy / 1370.0);
  float layer = vPos.y / 13.0 + (broad.y - 0.5) * 2.2, thin = fwidth(layer), band = mix(0.5 + 0.5 * sin(layer * 6.2832) * cos(layer * 2.7), 0.5, smoothstep(0.3, 1.2, thin));
  ground = mix(vec3(0.50, 0.245, 0.150), vec3(0.62, 0.40, 0.27), band) * (0.86 + 0.28 * broad.z);
  share = smoothstep(0.42, 0.52, vDeep / ${WIDE.toFixed(1)} + (broad.z - 0.5) * 0.9);
}`,
  coast: /* glsl */`
void look(Spot s, vec2 w, vec2 wx, vec2 wy, float dist, inout vec3 ground, inout vec2 bump, inout float share) {
  vec4 broad = textureGrad(uVeil, w / 1370.0 + uTile[3], wx / 1370.0, wy / 1370.0);
  ground = mix(vec3(0.62, 0.55, 0.43), vec3(0.48, 0.43, 0.32), broad.z) * (0.9 + 0.2 * broad.y);
  if (vPos.y < 0.4) ground = vec3(0.030, 0.085, 0.100);
  share = smoothstep(0.42, 0.52, vDeep / ${WIDE.toFixed(1)} + (broad.z - 0.5) * 0.9);
}`,
};

export const landFragment = (land: Land): string => GROUND_GLSL + /* glsl */`
in float vDeep; // how far inside its border a place lies (m)
${LOOKS[land]}
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround);
  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph);
  }
  vec2 w = vec2(vPos.z * uWind.x - vPos.x * uWind.y, dot(vPos.xz, uWind));
  vec2 wx = vec2(px.y * uWind.x - px.x * uWind.y, dot(px, uWind)), wy = vec2(py.y * uWind.x - py.x * uWind.y, dot(py, uWind));
  vec3 ground = vec3(0.5); vec2 g = vec2(0.0); float share = 1.0;
  look(s, w, wx, wy, dist, ground, g, share);
  if (share < 0.004) discard;

  vec2 bump = vec2(-uWind.y * g.x + uWind.x * g.y, uWind.x * g.x + uWind.y * g.y);
  vec3 N = normalize(vec3(-s.slope - bump, 1.0).xzy), G = normalize(vec3(-s.slope, 1.0).xzy);
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
  vec3 colour = ground * (uSunLight * sunny * max(dot(N, uLamp), 0.0) + open * 0.5 * s.sky + uBounce * ((1.0 - s.sky) * 0.20 + 0.12));
  colour *= stormShade(vPos, uEye);
  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(mix(stormColour(-V, vPos.y, max(uSky0, 0.0), uSunLight), oColour.rgb, exp(-0.6 * stormMurk(-V, dist))));
}
`;
