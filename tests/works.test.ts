import { holdAt } from "../src/inside/whale/visit";
import { Color, Group, InstancedBufferAttribute, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector3, Vector4, type IUniform } from "three";
import { describe, expect, it } from "vitest";
import type { Surface } from "../src/inside/form";
import type { House } from "../src/inside/house";
import { HOUSES } from "../src/inside/kinds";
import type { Inside } from "../src/render/inside";
import { WORKS } from "../src/render/inside/kinds";
import { LOOKS, PLAIN } from "../src/render/inside/looks";
import type { Moving, Shown } from "../src/render/inside/part";

/** A room as part.ts raises it, without pictures: what is hung in it later lies in a group of its own, unseen until somebody lets it be seen. */
function room(house: House, k: number): Shown & { hung: Mesh[] } {
  const { name, room } = house.parts[k], group = new Group(), fresh: Group[] = [], hung: Mesh[] = [], own: Record<string, IUniform> = { uSunAt: { value: new Vector3(0.3, 0.8, 0.5) }, uSunTint_: { value: new Color(5, 5, 4) }, uSkyTint: { value: new Color(1, 1, 1) }, uLampTint: { value: new Color(1, 1, 1) }, uEyeAt: { value: new Vector3() }, uOthers: { value: [new Vector3(0, -99, 0), new Vector3(0, -99, 0)] }, uSeconds: { value: 0 }, uFlare: { value: 1 }, uDust: { value: 0.01 }, uDraught: { value: 1 }, uShut: { value: new Vector3() }, uCold: { value: 0 }, uLantern: { value: new Vector4() }, uHoles: { value: [] }, uSkins: { value: null }, uStone: { value: null }, uPaint: { value: null }, uRoom: { value: null }, ...(LOOKS[name] ?? PLAIN).uniforms?.() };
  // (What every room has from the beginning.)
  for (const what of ["room", "flames", "beams"]) group.add(new Mesh(undefined, new ShaderMaterial({ name: what }))); const late = (o: Group | Mesh): void => { const h = new Group(); h.visible = false; h.add(o); group.add(h); fresh.push(h); };
  return { room, group, fresh, hung, behind: new Color(), uniforms: own, sunlit: PLAIN.sun, late: late as Shown["late"], hang(m) { hung.push(m); late(m); }, update() {}, probe(_x, _y, _z, out) { out.fill(0.2); }, dispose() {},
    moving(s: readonly Surface[], many = 0): Moving { const mine = moved.get(name) ?? new Set(); moved.set(name, mine); for (const q of s) mine.add(q.stuff.skin); /* (A skein on its bar never moves: canyon.glsl.ts.) */ if (name === "canyon-hall") expect(s.some((q) => q.stuff.skin === 15 && q.stuff.shine > 0.085 && q.stuff.shine < 0.095)).toBe(false); const one = (): Moving => { const mesh = new Mesh(); hung.push(mesh); late(mesh); return { mesh, each: many ? new InstancedBufferAttribute(new Float32Array(many * 3), 3) : null, twin: one, put() {} } as Moving; }; return one(); } };
}

/** The stuff of all that has moved so far. */
const moved = new Map<string, Set<number>>();

describe("what works in the houses", () => {
  for (const [kind, make] of Object.entries(WORKS)) it("is made and goes, though what is hung up is not seen yet: " + kind, () => {
    moved.clear(); const house = HOUSES[kind as keyof typeof HOUSES]!(0), parts = house.parts.map((_, k) => room(house, k)), scene = new Scene(), inside = { house, scene, others: [new Vector3(), new Vector3()], part: (k: number) => parts[k] ?? null, ready: () => true, open: () => true, drawn: [], over: 0, update: () => 1, probe(_x: number, _y: number, _z: number, out: Float32Array) { out.fill(0.2); } } as unknown as Inside, g = make!(inside, house); let s = g.next(); for (let n = 0; !s.done && n < 5000; n++) s = g.next(); expect(s.done).toBe(true); if (!s.done) return;
    // (In the belly of the whale one has to stand at something: it is one's aircraft that is held.)
    if (house.whale) { Object.assign(house.berth!, { long: 4, wide: 1.6, back: 1 }); const [x, , z] = holdAt(house.berth!, 1); house.whale.me = { x: x - 0.6, y: 0, z, yaw: Math.PI / 2 }; }
    const w = s.value, cam = new PerspectiveCamera(); cam.position.set(0, 1.6, 4); let t = 0; for (let i = 0; i < 240; i++) { t += 1 / 30; w.step(i > 30, 1 / 30, () => {}); w.show(t, 0, cam); } expect(parts[0].hung.length + scene.children.length).toBeGreaterThan(0); if (!w.rides) expect(house.whale ? house.whale.visit.much[1] : w.much).toBeGreaterThan(0);
    // Their shaders have only this in them, and nothing that has been forgotten.
    for (const [name, skins] of moved) expect([...skins].sort((a, b) => a - b), name).toEqual([...((LOOKS[name as keyof typeof LOOKS] ?? PLAIN).moving ?? [])].sort((a, b) => a - b));
  }, 30000);
});
