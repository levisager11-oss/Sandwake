// Finds out what makes a device slow, all by itself, in real flight. A phone goes at full speed for some seconds and then
// slows down. Three questions: does it slow down because of the work or because of the time (a light flight first, then at
// once a heavy one)? Does a thumb on the glass change it? And what costs most while it is slow? For the last, every
// suspect is left out several times, in a new order each time, always next to a flight with everything: the phone
// changes its speed by itself, and one sample could just have met such a moment. Only in builds for testing.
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
  /** What to ask of the player for the test with the thumb. */
  words: { hold: string; lift: string };
  /** Lets the aircraft fly by itself, drawn the way the game does it. Ends early when `enough` says so (asked each second). */
  fly(seconds: number, enough?: (lastSecond: number) => boolean): Promise<Flown>;
}

const ALL: Probe = { pace: false, scene: true, things: true, shadow: true, ground: true, after: true, glow: true, rays: true, dome: true };
/** Slower than this (ms) and the phone is saving its strength. */
const TIRED = 20.5;

const TIMES = 3;

export async function measure({ stage, parts, jobs, setLevel, words, fly }: Subject, say: (text: string, bare?: boolean) => void): Promise<string> {
  const was = stage.numbers.quality, before = { ...stage.probe }, lines: string[] = [], began = performance.now();
  const probe = (p: Partial<Probe>) => (): (() => void) => { Object.assign(stage.probe, p); return () => { Object.assign(stage.probe, ALL); }; };
  const without = (part: Object3D) => (): (() => void) => { const holder = part.parent; holder?.remove(part); return () => { holder?.add(part); }; };
  const like = (side: number, samples: number, scale: number) => (): (() => void) => { stage.force(side, samples, scale); return () => setLevel(2); };
  const suspects: [string, () => () => void][] = [
    ["sand", without(parts.sand)], ["ground", probe({ ground: false })], ["glow", probe({ glow: false })], ["dome", probe({ dome: false })],
    ["after", probe({ after: false })], ["samples", like(104, 0, 1)], ["half", like(104, 4, 0.7)], ["picture", jobs.picture],
  ];
  // Fingers on the glass, counted: a touch may wake the phone up.
  let touches = 0;
  const touched = (): void => { touches++; };
  addEventListener("pointerdown", touched, true);
  const all = 6 + TIMES * suspects.length;
  let at = 0;
  const step = (name: string): void => say(++at + " / " + all + "  " + name);
  const clock = (): string => "@" + ((performance.now() - began) / 1000).toFixed(0);
  const row = (name: string, f: Flown): void => { lines.push(name + " " + clock() + ": " + f.seconds.map((ms) => ms.toFixed(0)).join(" ") + "\n"); };
  const tire = async (): Promise<Flown> => { let slow = 0; return fly(30, (ms) => (slow = ms > TIRED ? slow + 1 : 0) >= 2); };
  Object.assign(stage.probe, ALL);
  try {
    setLevel(3); step("heavy"); await wait(4000); row("heavy", await tire());
    // As little as possible for longer than the heavy flight lasted, and then heavy: slow at once means that time alone does it.
    step("light, then heavy"); await wait(4000);
    setLevel(0); stage.force(80, 0, 0.5); row("light", await fly(26));
    setLevel(3); row("heavy after light", await fly(9));
    setLevel(2); step("tiring"); row("tiring", await tire());
    at++; say(words.hold, true); row("thumb", await fly(9)); const held = touches;
    at++; say(words.lift, true); row("no thumb", await fly(7)); lines.push("touches " + held + "\n");
    step("tiring"); await tire();
    for (let n = 0; n < TIMES; n++) {
      const order = suspects.map((s) => ({ s, k: Math.random() })).sort((a, b) => a.k - b.k).map((o) => o.s);
      for (const [name, off] of order) {
        step(name);
        let whole = await fly(2.2), again = 0;
        // (Fast again: such a pair would say nothing.)
        while (whole.ms < TIRED && again++ < 2) { await tire(); whole = await fly(2.2); }
        const first = touches, on = off();
        let f: Flown;
        try { f = await fly(2.2); } finally { on(); }
        const next = await fly(1.6);
        lines.push(name + " " + clock() + " " + whole.ms.toFixed(1) + ">" + f.ms.toFixed(1) + ">" + next.ms.toFixed(1) + " w" + whole.work.toFixed(1) + ">" + f.work.toFixed(1) + (touches > first ? " TOUCHED" : "") + ", ");
      }
      lines.push("\n");
    }
  } finally { removeEventListener("pointerdown", touched, true); Object.assign(stage.probe, before); setLevel(was); }
  return lines.join("") + "touches in all " + touches;
}
