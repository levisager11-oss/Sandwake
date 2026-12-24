// Finds out what makes a device slow, all by itself, in real flight. A phone goes at full speed for some seconds and then
// saves its strength: only what is measured after that counts. So first each level is flown for long, from picture to
// picture, second by second; then, when the phone has slowed down, one suspect after the other is left out, and in
// between always the whole. Only in builds for testing.
import type { Object3D } from "three";
import type { LandscapeStage, Probe, Quality } from "./stage";

export const nextFrame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Some seconds of flight: from picture to picture (ms), in all and in each second, the share that came late, and the processor's work (ms). */
export interface Flown { ms: number; late: number; work: number; seconds: number[] }

export interface Subject {
  stage: LandscapeStage;
  /** Things in the scene that can be left out, by name. */
  parts: Record<string, Object3D>;
  /** Things that do something in every picture: each switches itself off and gives back how to switch it on again. */
  jobs: Record<string, () => () => void>;
  setLevel(level: Quality): void;
  /** Lets the aircraft fly by itself, drawn the way the game does it. Ends early when `enough` says so (asked each second). */
  fly(seconds: number, enough?: (lastSecond: number) => boolean): Promise<Flown>;
}

const ALL: Probe = { pace: false, scene: true, things: true, shadow: true, ground: true, after: true, glow: true, rays: true, dome: true };
/** Slower than this (ms) and the phone is saving its strength. */
const TIRED = 20.5;

export async function measure({ stage, parts, jobs, setLevel, fly }: Subject, say: (text: string) => void): Promise<string> {
  const was = stage.numbers.quality, before = { ...stage.probe }, lines: string[] = [];
  const probe = (p: Partial<Probe>) => (): (() => void) => { Object.assign(stage.probe, p); return () => { Object.assign(stage.probe, ALL); }; };
  const without = (part: Object3D) => (): (() => void) => { const holder = part.parent; holder?.remove(part); return () => { holder?.add(part); }; };
  const like = (side: number, samples: number, scale: number) => (): (() => void) => { stage.force(side, samples, scale); return () => setLevel(2); };
  const { picture, ...busy } = jobs;
  const suspects: [string, () => () => void][] = [
    ...Object.entries(parts).map(([name, part]): [string, () => () => void] => ["no " + name, without(part)]),
    ["no shadow", probe({ shadow: false })], ["no ground", probe({ ground: false })], ["no glow", probe({ glow: false })], ["no rays", probe({ rays: false })], ["no dome", probe({ dome: false })],
    ...Object.entries(busy).map(([name, job]): [string, () => () => void] => ["no " + name, job]),
    ["net 72", like(72, 4, 1)], ["net 136", like(136, 4, 1)], ["samples 2", like(104, 2, 1)], ["samples 0", like(104, 0, 1)], ["half size", like(104, 4, 0.7)],
    ["no after", probe({ after: false })], ["no scene", probe({ scene: false })], ["no picture", picture],
  ];
  const all = 3 + 1 + suspects.length + Math.floor(suspects.length / 3);
  let at = 0;
  const step = (name: string): void => say(++at + " / " + all + "  " + name);
  const put = (name: string, f: Flown): void => { lines.push(name + " " + f.ms.toFixed(1) + (f.late > 0.02 ? " (" + Math.round(f.late * 100) + "%)" : "") + " w" + f.work.toFixed(1)); };
  Object.assign(stage.probe, ALL);
  try {
    for (const l of [1, 2, 3] as const) {
      setLevel(l); step("level " + l);
      await wait(3000); // (a rest makes it fresh again)
      const f = await fly(36);
      lines.push("L" + l + " " + stage.numbers.width + "×" + stage.numbers.height + " " + stage.numbers.triangles + " sand, each second: " + f.seconds.map((ms) => ms.toFixed(0)).join(" ") + "\n");
    }
    setLevel(2); step("tiring");
    const tire = async (): Promise<Flown> => { let slow = 0; return fly(30, (ms) => (slow = ms > TIRED ? slow + 1 : 0) >= 2); };
    await tire();
    let n = 0;
    for (const [name, off] of suspects) {
      step(name);
      const on = off();
      try { put(name, await fly(2.4)); } finally { on(); }
      if (++n % 3 === 0) {
        step("all");
        const f = await fly(2.4);
        put("ALL", f);
        if (f.ms < TIRED) { lines.push("(fresh again)"); await tire(); }
      }
    }
  } finally { Object.assign(stage.probe, before); setLevel(was); }
  return lines.join(", ");
}
