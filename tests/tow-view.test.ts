// What hangs from one's own rope is in the picture, over the marks at its foot, on a wide screen and on a tall one, and one's own aircraft is neither tiny nor does it dance about there.
import { Euler, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { VIEW } from "../src/formation";
import { createChase } from "../src/render/camera";
import { launch } from "../src/run/journey";
import { newRun, runStep } from "../src/run/run";
import { newTow, towStep } from "../src/run/tow";
import { havensNear } from "../src/world/havens";
import { nearestStone } from "../src/world/places";

const [FROM, TO] = (() => { const all = havensNear(0, 0, 40000).filter((h) => !h.land); for (const a of all) for (const b of all) { const far = Math.hypot(a.x - b.x, a.z - b.z); if (far > 8000 && far < 11000) return [a, b]; } throw new Error("none"); })();
const DT = 1 / 120;
interface Seen { load: [number, number][]; craft: [number, number][]; wide: number[]; look: number[] }
/** Half a minute with it over the dunes, as one flies: beating and gliding, a bend now and then. What one sees of it, from -1 to 1. */
function flown(craft: Craft, what: "bell" | "mast", wide: number, high: number, hands: (t: number, c: Controls) => void = () => {}): Seen {
  const spec = SPECS[craft], way = Math.atan2(TO.x - FROM.x, -(TO.z - FROM.z)), a = launch(FROM.x, FROM.table.top + 3, FROM.z, way), f = createFlight(spec, { x: FROM.x + 4, z: FROM.z - 3, y: FROM.table.top + spec.stand, heading: a, speed: 0 }); f.onSand = true; f.rest = 1;
  const run = newRun(f, way, 3, 1e5, FROM.table, 1, TO.table), q = newTow(what, f, FROM.table, TO.table, a), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, chase = createChase(), cam = new PerspectiveCamera(60, wide / high, 0.5, 9000), v = new Vector3(), out: Seen = { load: [], craft: [], wide: [], look: [] };
  chase.distance = VIEW[craft].far; chase.quick = VIEW[craft].quick; chase.reset(f); let up = false, rest = false, since = 0;
  for (let i = 0; i < 120 * 60 && !run.end; i++) {
    if (f.strain > 0.72) rest = true; else if (f.strain < 0.35) rest = false;
    if (!up) { Object.assign(c, { x: 0, y: 0.34, beat: 1, fold: 0 }); up = f.y - FROM.table.top > 45 || f.strain > 0.72; }
    else { autopilot(f, run.world, c, nearestStone, Math.atan2(TO.x - f.x, -(TO.z - f.z))); if (f.above > 75) { c.y = Math.min(c.y, -0.1); c.beat = 0; } if (rest && f.above > 40) c.beat = 0; c.fold = 0; }
    if (q.load.up) { since += DT; hands(since, c); }
    towStep(q, run, f, DT); runStep(run, f, c, DT); f.events.length = 0;
    if (i % 2) continue;
    chase.hangs = q.load.up ? 1 : 0; chase.tows = q.load.up ? q.load : null; chase.update(f, run.world, wide / high, 2 * DT);
    if (since < 6) continue;
    cam.position.set(chase.x, chase.y, chase.z); cam.quaternion.setFromEuler(new Euler(chase.look + chase.lookY + chase.shakeY, -chase.heading - chase.lookX + chase.shakeX, -chase.roll + chase.shakeR, "YXZ")); cam.fov = chase.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const at = (x: number, y: number, z: number): [number, number] => { v.set(x, y, z).project(cam); return v.z > 1 ? [9, 9] : [v.x, v.y]; };
    out.load.push(at(q.load.x, q.load.y - 1, q.load.z)); out.craft.push(at(f.x, f.y, f.z)); out.look.push(chase.look); const s = Math.sin(f.heading), k = Math.cos(f.heading), l = at(f.x - k * 5, f.y, f.z - s * 5), r = at(f.x + k * 5, f.y, f.z + s * 5); out.wide.push((r[0] - l[0]) / 2);
  }
  return out;
}
const share = (list: readonly [number, number][], fits: (p: [number, number]) => boolean): number => list.filter(fits).length / list.length;
const bends = (t: number, c: Controls): void => { if (t % 14 > 9) c.x = t % 28 > 14 ? 0.45 : -0.45; };

describe("the view of a load on one's own rope", () => {
  for (const [wide, high] of [[844, 390], [844, 350], [568, 320], [390, 844], [1280, 720]]) it(`${wide} x ${high}: the load and the aircraft are both in it, with bends and all`, () => {
    for (const [craft, what] of [["heron", "mast"], ["lammer", "bell"], ["swift", "bell"]] as const) {
      const o = flown(craft, what, wide, high, bends); expect(o.load.length).toBeGreaterThan(1000);
      expect(share(o.load, ([x, y]) => Math.abs(x) < 1 && y > -0.95 && y < 0.95), `${craft}: load`).toBeGreaterThan(wide > high ? 0.99 : 0.85);
      // (The wings and the numbers lie in the lowest sixth.)
      expect(share(o.load, ([, y]) => y > -0.7 && y < 0.6), `${craft}: load over the marks`).toBeGreaterThan(0.9);
      expect(share(o.craft, ([x, y]) => Math.abs(x) < 0.8 && y > -0.3 && y < 0.8), `${craft}: aircraft`).toBeGreaterThan(0.95);
    }
  }, 60000);
  it("leaves the aircraft large enough, and moves without a jerk", () => {
    const o = flown("heron", "mast", 844, 390, bends), mean = o.wide.reduce((a, b) => a + b, 0) / o.wide.length; expect(mean).toBeGreaterThan(0.085); // (ten metres of it: some 75 px of 844)
    let worst = 0; for (let i = 2; i < o.look.length; i++) worst = Math.max(worst, Math.abs(o.look[i] - 2 * o.look[i - 1] + o.look[i - 2]) * 3600); expect(worst).toBeLessThan(6); // (radians per s², as seen sixty times a second)
  }, 60000);
});
