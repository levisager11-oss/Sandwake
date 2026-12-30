// Where guests sat and played: the low table still stands there with the board on it, and the stones lie in their hollows as if somebody had just got up. Two cushions are left, flat with age; the bed in the alcove has been made.
import { restRoom, REST } from "../dunes/rest";
import { clamp, mix, smooth, TAU, WORN, WOVEN, type P3, type Room, type Surface } from "../form";
import { LONG, midX, midZ, ROUND, TOP, WIDE, wood } from "../pebbles";
import { CLAY, of, picture } from "../things";
import { DULL, EARTH, GREY, made, SAND, SEES, strewn, tipped, unseen } from "./kit";

const GONE = /^(lamp|chain|cushion|back cushion|great carpet|small carpet|mat by|cup in|cup 2|on the chest|vessel [02]|kettle|spout|lute|pillow seam)/;
const HEAP = { x: 0.98, z: 17.35, r: 1.25, k: 0.62 } as const;
const spread = (x: number, z: number): number => { const d = Math.sqrt((x - HEAP.x) ** 2 + (z - HEAP.z) ** 2 + 0.03), v = (HEAP.r + 0.12 * Math.sin(x * 4 + z * 3.3) - d) / 0.16; return HEAP.k * 0.16 * Math.log(1 + Math.exp(Math.min(40, v))) + 0.020 * Math.sin(x * 2.1) * Math.sin(z * 1.7 + 1) - 0.018 + 0.12 * Math.exp((14 - z) * 2.0) * smooth(0.6, 1.5, Math.abs(x)); };
/** What lies in the hollows: the guest's row from the left, their bowl, the other row, the other bowl. One hollow has just been emptied, and three stones of it are still on the way. */
const LIES = [2, 0, 4, 4, 4, 1, 5, 3, 1, 0, 3, 2, 1, 6];
export function leftRest(): Room {
  const was = restRoom(), { w, z0, z1, table: [tx, tz], high } = REST, surfaces: Surface[] = was.surfaces.filter((s) => !GONE.test(s.name)), put = (...s: Surface[]): void => { surfaces.push(...s); }, faded = (t: P3): P3 => { const l = (t[0] + t[1] + t[2]) / 3; return [mix(t[0], l * 1.15, 0.55) * 0.62, mix(t[1], l, 0.55) * 0.62, mix(t[2], l * 0.8, 0.55) * 0.62]; };
  for (const [i, s] of surfaces.entries()) if (s.stuff === CLAY) surfaces[i] = { ...s, stuff: EARTH }; else if (s.stuff.skin === WOVEN) surfaces[i] = { ...s, stuff: { ...s.stuff, size: 0, tint: faded(s.stuff.tint) } }; else if (s.stuff.skin === 2 && !/^low/.test(s.name)) surfaces[i] = { ...s, stuff: { ...s.stuff, tint: mixed(s.stuff.tint, GREY.tint, 0.5), shine: 0.05 } };
  // The cloth on the wall has gone to rags below.
  for (const [i, s] of surfaces.entries()) if (s.name.startsWith("wall cloth")) { const { at } = s; surfaces[i] = { ...s, nu: 26, at: (u, v) => { const p = at(u, v), t = 1 - v; return [p[0], p[1] + t ** 3 * (0.28 + 0.22 * Math.sin(p[2] * 5.1) + 0.12 * Math.sin(p[2] * 13 + 1) + 0.07 * Math.sin(p[2] * 31)), p[2]]; } }; }
  put(strewn("sand ", -w + 0.02, w - 0.02, z0 + 0.02, z1 - 0.02, spread, 24, 24));
  // (In the hole of the vault it stands as well; and of the carpet one sees what it has not covered.)
  { const px = 0.18, y = REST.wall + REST.rise * Math.cos(px * Math.PI / 2) ** 0.8, zm = (z0 + z1) / 2; surfaces.push({ name: "sand in the hole", stuff: SAND, nu: 10, nv: 1, at: (u, v) => { const a = TAU * u, r = 0.30 * (1 - v), x = px * w + r * Math.sin(a); return [x, y - 0.015 - 0.11 * (x - px * w), zm + r * Math.cos(a)]; } }); }
  put(...made((m) => m.rug("great carpet", { ...picture(5), tint: [0.62, 0.60, 0.57] }, tx + 0.15, tz + 0.10, 3.5, 2.6, 0.04)));
  put(...made((m) => { for (const [k, x, z, turn, dye] of [[0, tx + 0.02, tz + 0.90, 0.05, [0.20, 0.090, 0.072]], [1, tx + 0.10, tz - 0.94, -0.35, [0.070, 0.082, 0.125]]] as const) m.soft("cushion " + k, { skin: WOVEN, size: 0, tint: dye as unknown as P3, shine: 0, rough: 1 }, x, 0.015, z, 0.33, 0.075, 0.30, turn, 0.25); m.turned("kettle", DULL, 1.08, 0.185, 15.91, [[0.055, 0], [0.095, 0.03], [0.10, 0.08], [0.06, 0.13], [0.03, 0.155], [0.035, 0.18], [0.008, 0.20], [0.012, 0.215]], { round: 18 }); m.log("spout", DULL, [1.00, 0.245, 15.93], [0.90, 0.345, 15.97], 0.014, 0.008, 6); }));
  // --- The board -----------------------------------------------------------------------------------------------------------------------------------------
  const by = high + 0.004, turn = 0.10, c = Math.cos(turn), s = Math.sin(turn), on = (x: number, y: number, z: number): P3 => [tx + c * x + s * z, by + y, tz - s * x + c * z], BOARD = { skin: 2, size: 0.62, tint: [0.150, 0.092, 0.055] as P3, shine: 0.14, rough: 0.8 } as const, deep = (x: number, z: number): number => { let y = TOP; for (let h = 0; h < 14; h++) if (Math.abs(x - midX(h)) < 0.06 && Math.abs(z - midZ(h)) < 0.13) y = Math.min(y, wood(h, x, z)); return y; };
  // (In four pieces: one alone would be too much work for one picture.)
  for (let k = 0; k < 4; k++) { const a = LONG * (k / 4 - 0.5), b = LONG * ((k + 1) / 4 - 0.5); surfaces.push({ name: "board " + k, stuff: BOARD, nu: 20, nv: 32, at: (u, v) => { const x = mix(a, b, u), z = mix(WIDE / 2, -WIDE / 2, v); return on(x, deep(x, z), z); }, lay: (_, u, v) => [(u + k) * LONG / 4, v * WIDE] }); }
  put(...made((m) => m.box("board rim", BOARD, 0, 0.002, 0, LONG / 2, TOP - 0.002, WIDE / 2, 0, { top: null, worn: 0.006 })).map((q) => ({ ...q, at: (u: number, v: number): P3 => { const p = q.at(u, v); return on(p[0], p[1], p[2]); } })));
  { let i = 0; const stone = (x: number, y: number, z: number): void => { const t = i * 2.4, a = 0.0125, b = 0.0100, h = 0.0068, tint: P3 = i % 3 === 0 ? [0.60, 0.56, 0.47] : i % 3 === 1 ? [0.13, 0.12, 0.115] : [0.30, 0.13, 0.085], k = i++; surfaces.push({ name: "pebble " + k, stuff: of(WORN, tint, 0.15, 0.35), nu: 9, nv: 5, at: (u, v) => { const g = TAU * u, e = Math.PI * (v - 0.5), px = a * Math.sin(g) * Math.cos(e), pz = b * Math.cos(g) * Math.cos(e); return on(x + Math.cos(t) * px + Math.sin(t) * pz, y + h * Math.sin(e), z - Math.sin(t) * px + Math.cos(t) * pz); }, loose: false }); };
    LIES.forEach((many, h) => { for (let k = 0; k < many; k++) { const a = k * 2.399 + h, r = many === 1 ? 0 : ROUND * 0.36 * Math.sqrt((k % 3 + 0.6) / 2.2), x = midX(h) + Math.sin(a) * r, z = midZ(h) + Math.cos(a) * r * (h % 7 === 6 ? 2.6 : 1); stone(x, wood(h, x, z) + 0.0066 + (k > 2 ? 0.0095 : 0), z); } }); for (const [x, z] of [[-0.10, 0.158 + 0.03], [0.02, 0.172 + 0.03], [0.05, 0.150 + 0.045]] as const) stone(x, 0.0045, z); }
  // The lute has slid down in its corner; its neck still leans on the wall.
  put(...tipped(made((m) => { m.box("lute body", GREY, 0, 0, 0, 0.15, 0.46, 0.05, 0, { worn: 0.045 }); m.log("lute neck", GREY, [0, 0.44, 0.01], [0, 1.02, 0.02], 0.022, 0.016, 6); }), [2.36, 0.05, 19.15], -0.5, 0.42, 1.2));
  const { solid } = was; return {
    ...was, name: "left-rest", surfaces, lamps: [], openings: [], beyond: unseen([[-1.6, 1.3, 15.3], [0.4, 1.2, 18.4], [1.7, 1.3, 15.2], [-1.9, 1.4, 18.3], [-0.5, 1.5, 16.8]]), ...SEES, white: undefined,
    floor: (x, z) => Math.max(0, z > z0 ? spread(clamp(x, -w, w), Math.min(z, z1)) : 0), solid,
  };
}
const mixed = (a: P3, b: P3, t: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
