// Finds out what makes a device slow, all by itself, in real flight. An iPhone 17 draws everything at full speed for some
// 18 seconds of heavy work (light work does not count, nor does a finger on the glass) and is then half as fast. First:
// how long does it last now? Then, while it is slow, each suspect several times in a new order, always between two
// flights as the game is: the phone may change its speed by itself, and one sample could just have met such a moment.
// Only in builds for testing.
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

const ALL: Probe = { pace: false, scene: true, things: true, shadow: true, ground: true, after: true, glow: true, rays: true, dome: undefined };
/** Slower than this (ms) and the phone is saving its strength. */
const TIRED = 20.5;

const TIMES = 3;

export async function measure({ stage, parts, jobs, setLevel, fly }: Subject, say: (text: string) => void): Promise<string> {
  const was = stage.numbers.quality, before = { ...stage.probe }, lines: string[] = [], began = performance.now();
  let level: Quality = 2;
  const probe = (p: Partial<Probe>) => (): (() => void) => { Object.assign(stage.probe, p); return () => { Object.assign(stage.probe, ALL); }; };
  const without = (part: Object3D) => (): (() => void) => { const holder = part.parent; holder?.remove(part); return () => { holder?.add(part); }; };
  const like = (samples: number, scale: number) => (): (() => void) => { stage.force(level === 3 ? 120 : 104, samples, scale); return () => setLevel(stage.numbers.quality); };
  const suspects: [string, () => () => void][] = [
    ["glow", probe({ glow: false })], ["sand", without(parts.sand)], ["rocks", without(parts.rocks)], ["shadow", probe({ shadow: false })], ["samples 2", like(2, 1)], ["half", like(4, 0.7)],
  ];
  // Fingers on the glass, counted: a touch may wake the phone up.
  let touches = 0;
  const touched = (): void => { touches++; };
  addEventListener("pointerdown", touched, true);
  const all = 5 + TIMES * suspects.length;
  let at = 0;
  const step = (name: string): void => say(++at + " / " + all + "  " + name);
  const clock = (): string => "@" + ((performance.now() - began) / 1000).toFixed(0);
  const row = (name: string, f: Flown): void => { lines.push(name + " " + clock() + ": " + f.seconds.map((ms) => ms.toFixed(0)).join(" ") + "\n"); };
  const tire = async (): Promise<Flown> => { let slow = 0; return fly(30, (ms) => (slow = ms > TIRED ? slow + 1 : 0) >= 2); };
  Object.assign(stage.probe, ALL);
  try {
    // As it is played, for long: the picture may lose sharpness and win it back.
    setLevel(2); stage.probe.pace = true; step("as played"); await wait(4000);
    const from = stage.numbers.story.length;
    row("played", await fly(100)); lines.push("  " + stage.numbers.width + "×" + stage.numbers.height + ", " + stage.numbers.story.slice(from).join(" | ") + "\n");
    stage.probe.pace = false;
    for (const l of [2, 3] as const) { setLevel(l); step("level " + l); await wait(4000); row("L" + l + " " + stage.numbers.width + "×" + stage.numbers.height, await fly(l === 2 ? 30 : 40)); }
    // (If high no longer makes it slow, the suspects are looked for in ultra.)
    setLevel(level); step("tiring"); await wait(500);
    if ((await tire()).seconds.slice(-2).some((ms) => ms < TIRED)) { setLevel(level = 3); step("tiring"); row("L2 holds, L3", await tire()); } else at++;
    let spare = 3;
    for (let n = 0; n < TIMES; n++) {
      const order = suspects.map((s) => ({ s, k: Math.random() })).sort((a, b) => a.k - b.k).map((o) => o.s);
      for (const [name, off] of order) {
        step(name);
        let whole = await fly(2.2), again = 0;
        // (Fast again: such a pair would say nothing.)
        while (whole.ms < TIRED && again++ < 2 && spare-- > 0) { await tire(); whole = await fly(2.2); }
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
