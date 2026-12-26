// Only in builds for testing: writes down by itself how good the line to the others is, how far off the guesses are, and what friends cost this device. Whatever one flies is a measurement.
import type { Crew } from "./net/crew";
import { store } from "./store";

/** What a device needed for its pictures with so many friends in sight. */
interface Cost { pictures: number; sum: number; late: number; longest: number; work: number }
const round = (v: number): number => Math.round(v * 100) / 100;

export interface Gauge { /** Once a picture: how long the last one took, all of it and the processor's part (ms). */ frame(crew: Crew, inSight: number, ms: number, work: number): void }
export function createGauge(): Gauge {
  const costs = new Map<number, Cost>(), id = Date.now(), silences: number[] = []; let noted = 0, worst = 0;
  return {
    frame(crew, inSight, ms, work) {
      if (ms > 0 && ms < 1000) {
        let c = costs.get(inSight); if (!c) costs.set(inSight, c = { pictures: 0, sum: 0, late: 0, longest: 0, work: 0 });
        c.pictures++; c.sum += ms; c.work += work; if (ms > 24) c.late++; c.longest = Math.max(c.longest, ms);
      }
      for (const p of crew.people.values()) if (p.friend) worst = Math.max(worst, p.friend.silent);
      const now = performance.now(); if (now - noted < 10000 || crew.people.size < 2) return;
      noted = now; if (silences.push(round(worst)) > 60) silences.shift(); worst = 0;
      void store().then((db) => db?.doc("measures/crew-" + id).set({
        at: new Date().toISOString(), build: String(import.meta.env.VITE_BUILD ?? ""), screen: innerWidth + "x" + innerHeight + "@" + devicePixelRatio, kind: "together", people: crew.people.size, stage: crew.shared.stage, leg: crew.shared.leg?.n ?? 0, epoch: crew.shared.epoch, keeps: crew.keeper === crew.me,
        net: Object.fromEntries(Object.entries(crew.numbers).map(([k, v]) => [k, round(v)])), silent: silences.join(" "),
        pictures: Object.fromEntries([...costs].map(([many, c]) => [many + " in sight", c.pictures + " pictures, " + round(c.sum / c.pictures) + " ms, " + round(100 * c.late / c.pictures) + "% late, longest " + Math.round(c.longest) + ", work " + round(c.work / c.pictures)])),
      })).catch(() => {});
    },
  };
}
