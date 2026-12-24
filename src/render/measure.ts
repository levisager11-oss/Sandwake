// Finds out what makes a device slow, in real flight: one suspect after the other is left out for a few seconds, and the
// time from picture to picture tells what it was worth. In between always the whole, because a phone that gets warm
// becomes slower meanwhile. Only in builds for testing.
import type { Object3D } from "three";
import type { LandscapeStage, Probe, Quality } from "./stage";

export const nextFrame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));

/** Some seconds of flight: from picture to picture (ms, mean), the share that came late, and the processor's work (ms). */
export interface Flown { ms: number; late: number; work: number }

export interface Subject {
  stage: LandscapeStage;
  /** Things in the scene that can be left out, by name. */
  parts: Record<string, Object3D>;
  /** Things that do something in every picture: each switches itself off and gives back how to switch it on again. */
  jobs: Record<string, () => () => void>;
  setLevel(level: Quality): void;
  /** Lets the aircraft fly by itself, drawn the way the game does it. */
  fly(seconds: number): Promise<Flown>;
}

const ALL: Probe = { pace: false, scene: true, things: true, shadow: true, ground: true, after: true };

export async function measure({ stage, parts, jobs, setLevel, fly }: Subject, say: (text: string) => void): Promise<string> {
  const was = stage.numbers.quality, before = { ...stage.probe }, lines: string[] = [];
  const probe = (p: Partial<Probe>) => (): (() => void) => { Object.assign(stage.probe, p); return () => { Object.assign(stage.probe, ALL); }; };
  const without = (part: Object3D) => (): (() => void) => { const holder = part.parent; holder?.remove(part); return () => { holder?.add(part); }; };
  const suspects: [string, () => () => void][] = [
    ...Object.entries(jobs), ["scene", probe({ scene: false })], ["after", probe({ after: false })], ["shadow", probe({ shadow: false })], ["ground", probe({ ground: false })],
    ...Object.entries(parts).map(([name, part]): [string, () => () => void] => [name, without(part)]),
  ];
  const show = (name: string, f: Flown): void => { lines.push(name + " " + f.ms.toFixed(1) + (f.late > 0.02 ? " (" + Math.round(f.late * 100) + "%)" : "") + " w" + f.work.toFixed(1)); say(lines.join(", ") + " …"); };
  say("…");
  Object.assign(stage.probe, ALL);
  try {
    setLevel(2);
    show("all " + stage.numbers.width + "×" + stage.numbers.height, await fly(3));
    let n = 0;
    for (const [name, off] of suspects) {
      const on = off();
      try { show("no " + name, await fly(2.2)); } finally { on(); }
      if (++n % 4 === 0) show("all", await fly(2.2));
    }
    for (const l of [0, 3, 2] as const) { setLevel(l); show("L" + l, await fly(2.6)); }
  } finally { Object.assign(stage.probe, before); setLevel(was); }
  return lines.join(", ");
}
