// The bays of src/world/bays.ts once more, for the graphics card. Heights must come out the same to the centimetre: change both files together.
import { AWAY, BAR, BASIN, BAYS, CREST, HALVES, LONG, RISE, ROUND, SURF } from "../world/bays";
import { TURN_GLSL } from "./sure.glsl";

const f = (v: number): string => Number.isInteger(v) ? v.toFixed(1) : String(v);
/** Cosine and sine of one of the headings of a bay whose number is n. */
const turns = (of: "open" | "turn"): string => BAYS.map((q, i) => (i < 3 ? `${of === "open" ? "bay.z" : "n"} < ${i}.5 ? ` : "") + `vec2(${Math.cos(q[of]).toFixed(12)}, ${Math.sin(q[of]).toFixed(12)})`).join(" : ");
/** Needs `noise` (and with that `turnOf`). `bayBy`: the middle of the nearest bay (xy) and which one it is (z); `bayFar`: how far a place is from that, as its bar sees it; `bed`: the height of its floor. */
export const BAYS_GLSL = TURN_GLSL + /* glsl */`
vec3 bayBy(vec2 w) { return ${HALVES.map((h, i) => `w.x < ${f(h)} ? vec3(${f(BAYS[i].x)}, ${f(BAYS[i].z)}, ${f(i)}) : `).join("")}vec3(${f(BAYS[3].x)}, ${f(BAYS[3].z)}, 3.0); }
float aroundBay(vec2 w, vec3 bay) {
  vec2 t = ${turns("open")}, d = w - bay.xy;
  return length(vec2((t.x * d.x + t.y * d.y) * ${(1 / LONG).toFixed(9)}, t.x * d.y - t.y * d.x));
}
float joined(float a, float b, float k) { float off = max(0.0, k - abs(a - b)); return max(a, b) + off * off / (4.0 * k); }
float hollowed(vec2 w, float outward, float b, float c) {
  vec3 bay = bayBy(w); vec2 off = abs(w - bay.xy); if (max(off.x, off.y) > ${f(AWAY)}) return outward;
  float d = aroundBay(w, bay);
  return joined(outward, ${f(ROUND)} - d + 0.25 * b + c - 5.0 * max(0.0, d - 350.0), 130.0);
}
float bayFar(vec2 w, vec3 bay) { return aroundBay(w, bay) + 24.0 * noise(w / 231.0, 508u) + 11.0 * noise(w / 97.0, 501u) + 3.0 * noise(w / 31.0, 502u); }
float ashore(float far, float outward) { return joined(${f(SURF)} - far, min(68.0 - outward, 40.0) - 0.7 * max(0.0, far - 330.0), 120.0); }
// How far along the wall round it a place lies (m), counted from its middle at the back.
float bayAlong(vec2 w) { vec3 bay = bayBy(w); vec2 t = ${turns("open")}, d = w - bay.xy; return turnOf(vec2(t.x * d.y - t.y * d.x, t.x * d.x + t.y * d.y)) * ${f(ROUND)}; }
vec2 bayOwn(vec2 d, float n) {
  vec3 t = vec3(${turns("turn")}, n < 0.5 ? ${f(BAYS[0].side)} : n < 1.5 ? ${f(BAYS[1].side)} : n < 2.5 ? ${f(BAYS[2].side)} : ${f(BAYS[3].side)});
  return vec2((t.x * d.x + t.y * d.y) * t.z, t.x * d.y - t.y * d.x);
}
// (fine: how much is left of what is small.)
float bed(vec2 w, vec3 bay, float far, float outward, float fine) {
  float top = ${f(CREST)} + 0.9 * noise(w / 83.0, 503u);
  if (far > ${f(BAR)}) return top - (top + 2.0) * (1.0 - smoothstep(-14.0, ${f(SURF - BAR)}, ashore(far, outward)));
  vec2 own = bayOwn(w - bay.xy, bay.z);
  float rise = 1.0 - smoothstep(0.0, ${f(RISE.soft)}, length(max(abs(own - vec2(${f(RISE.x)}, ${f(RISE.z)})) - vec2(${f(RISE.a)}, ${f(RISE.b)}), 0.0)));
  float h = -0.45 + 0.60 * noise(w / 74.0, 504u) * (1.0 - 0.55 * rise) + 0.17 * fine * noise(w / 16.0, 505u) + ${f(RISE.up)} * rise;
  float way = abs(noise((w + 19.0 * vec2(noise(w / 57.0, 507u), noise(w / 57.0 + vec2(5.2, 0.0), 507u))) / 139.0, 506u));
  h -= 1.35 * (1.0 - smoothstep(0.015, 0.115, way)) * (1.0 - rise);
  h = mix(h, top, smoothstep(${f(BAR - 62)}, ${f(BAR)}, far));
  vec2 from = max(abs(own - vec2(${f(BASIN.x)}, ${f(BASIN.z)})) - vec2(${f(BASIN.a)}, ${f(BASIN.b)}), 0.0);
  return mix(${f(BASIN.low)}, min(h, ${f(BASIN.under)} + 0.25 * max(0.0, max(from.x, from.y) - ${f(BASIN.apron)})), smoothstep(0.9, 1.5, length(from)));
}
`;
