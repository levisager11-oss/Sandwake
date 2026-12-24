// Asks a device what each part of the picture costs it. Only in builds for testing: the numbers of a real
// phone decide what is worth making cheaper, and what it could show on top.
import type { Object3D } from "three";
import type { LandscapeStage, Probe, Quality } from "./stage";

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const nextFrame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));

/** A few seconds of real flight: pictures a second, the share that came late, and the processor's work (typical and worst). */
export interface Flown { fps: number; late: number; work: number; worst: number }

export interface Subject {
  stage: LandscapeStage;
  /** Things that can be left out, by name. */
  parts: Record<string, Object3D>;
  setLevel(level: Quality): void;
  /** Lets the aircraft fly by itself for some seconds, drawn the way the game does it. */
  fly(seconds: number): Promise<Flown>;
}

const ALL: Probe = { pace: false, scene: true, things: true, shadow: true, ground: true, after: true };

export async function measure({ stage, parts, setLevel, fly }: Subject, say: (text: string) => void): Promise<string> {
  const gl = stage.renderer.getContext(), pixel = new Uint8Array(4), was = stage.numbers.quality, before = { ...stage.probe };
  const done = (): void => { stage.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  const set = (p: Partial<Probe>): void => { Object.assign(stage.probe, ALL, p); };
  /** Milliseconds a picture takes, drawn one after the other without a rest. */
  async function takes(p: Partial<Probe> = {}, least = 420): Promise<string> {
    set(p);
    for (let i = 0; i < 6; i++) stage.draw(0, 0);
    done();
    const from = performance.now();
    let n = 0;
    do { for (let i = 0; i < 12; i++) stage.draw(0, 0); done(); n += 12; } while (performance.now() - from < least && n < 240);
    const one = (performance.now() - from) / n;
    await wait(0);
    return one.toFixed(1);
  }
  const lines: string[] = [];
  const add = (text: string): void => { lines.push(text); say(lines.join("\n") + "\n…"); };
  say("…");
  try {
    set({});
    // First what counts: does it keep up in flight?
    for (const l of [2, 3] as const) {
      setLevel(l);
      const f = await fly(4);
      add("L" + l + " " + stage.numbers.width + "×" + stage.numbers.height + ": " + f.fps.toFixed(0) + " fps, " + Math.round(f.late * 100) + "% late, work " + f.work.toFixed(1) + " to " + f.worst.toFixed(1) + " ms");
    }
    // Then where the time goes, standing still.
    await takes({}, 900);
    for (const l of [3, 2] as const) {
      setLevel(l);
      const out = ["L" + l + " all " + await takes(), "scene " + await takes({ after: false }), "after " + await takes({ scene: false, shadow: false, ground: false }), "no shadow " + await takes({ shadow: false })];
      for (const [name, part] of Object.entries(parts)) { const holder = part.parent; holder?.remove(part); out.push("no " + name + " " + await takes()); holder?.add(part); }
      out.push("all " + await takes());
      add(out.join(", "));
    }
  } finally { Object.assign(stage.probe, before); setLevel(was); }
  return lines.join("\n");
}
