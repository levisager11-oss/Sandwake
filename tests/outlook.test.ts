import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { FIRST, kindOf } from "../src/inside/trail";
import { gate } from "../src/render/havens/gate";
import { Kit } from "../src/render/havens/kit";
import { outlook, UP, usual } from "../src/render/havens/outlook";
import { plan } from "../src/render/havens/plan";
import { survey } from "../src/render/havens/site";
import { havensNear } from "../src/world/havens";

const run = <T>(g: Generator<unknown, T>): T => { for (;;) { const s = g.next(); if (s.done) return s.value; } };
describe("the window to one's aircraft", () => {
  for (const kind of ["dunes", "salt", "iron", "canyon", "coast"] as const) it("nothing that has been built stands before it: " + kind, () => {
    for (const h of havensNear(FIRST[kind].x, FIRST[kind].z, 24000).filter((q) => kindOf(q) === kind).slice(0, kind === "canyon" ? 8 : 3)) {
      const s = run(survey(h)), k = new Kit(0); k.clear((h.i * 7919 + h.j * 104729) | 0, 1); k.table = s.far - 36; k.use(0, 0, 0.5); run(plan(k, s)); run(k.apart(gate(k, s))); k.close(); const [x, y, z] = run(outlook(k, s));
      const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(k.places.slice(0, k.points * 3), 3)); g.setIndex(new BufferAttribute(k.index.slice(0, k.big + k.small), 1)); const m = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })), eye = new Vector3(x, y, z);
      for (const [dx, dy] of [[0, 2], [5, 2.4], [-5, 2.4], [0, 4]]) { const to = new Vector3(dx, s.deck + dy, s.far).sub(eye), far = to.length(); expect(new Raycaster(eye, to.normalize(), 0, far).intersectObject(m).length, `${h.name} ${dx}`).toBe(0); expect(far).toBeGreaterThan(30); expect(far).toBeLessThan(72); }
      // (Where nothing is in the way everything stays as it was.)
      if (kind !== "canyon") expect([x, y, z]).toEqual([0, s.deck + UP, s.far - usual(s.far)]);
    }
  }, 60000);
});
