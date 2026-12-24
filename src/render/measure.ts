// Asks a device what each part of the picture costs it. Only in builds for testing: the numbers of a real
// phone decide what is worth making cheaper, and what it could show on top.
import type { Object3D } from "three";
import type { LandscapeStage, Quality } from "./stage";

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const frame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));

export interface Subject {
  stage: LandscapeStage;
  /** Things that can be left out, by name. */
  parts: Record<string, Object3D>;
  /** Turns the camera: ahead, or back towards the storm. */
  look(back: boolean): void;
  setLevel(level: Quality): void;
}

export async function measure({ stage, parts, look, setLevel }: Subject, say: (text: string) => void): Promise<string> {
  const gl = stage.renderer.getContext(), pixel = new Uint8Array(4), was = stage.numbers.quality, veil = stage.veil;
  const done = (): void => { stage.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  let work = 0, drawn = 0;
  /** Milliseconds a picture takes, drawn one after the other without a rest. */
  async function takes(least = 350): Promise<string> {
    for (let i = 0; i < 4; i++) stage.draw(0, 0);
    done();
    await wait(0);
    const from = performance.now();
    let n = 0;
    do { for (let i = 0; i < 6; i++) { const a = performance.now(); stage.draw(0, 0); work += performance.now() - a; drawn++; } done(); n += 6; } while (performance.now() - from < least && n < 90);
    const one = (performance.now() - from) / n;
    await wait(0);
    return one.toFixed(1);
  }

  say("…");
  const beats: number[] = [];
  let last = await frame();
  for (let i = 0; i < 40; i++) { const now = await frame(); beats.push(now - last); last = now; }
  beats.sort((a, b) => a - b);
  const lines = ["screen " + beats[20].toFixed(1) + " ms (" + beats[4].toFixed(1) + " to " + beats[36].toFixed(1) + ")"];
  const add = (text: string): void => { lines.push(text); say(lines.join("\n") + "\n…"); };

  // A graphics card that has rested is slow at first.
  setLevel(1); look(false); await takes(900);
  for (const back of [false, true]) {
    look(back);
    const all: string[] = [];
    for (const l of [0, 1, 2, 3] as const) { setLevel(l); all.push(await takes() + " (" + stage.numbers.width + "×" + stage.numbers.height + ")"); }
    add((back ? "storm " : "ahead ") + all.join(", "));
  }
  setLevel(1);
  stage.veil = null; const bare = await takes(); stage.veil = veil;
  add("level 1 towards the storm without it " + bare);
  look(false);
  const less: string[] = ["all " + await takes()];
  for (const [name, part] of Object.entries(parts)) { const seen = part.visible, holder = part.parent; holder?.remove(part); less.push("no " + name + " " + await takes()); holder?.add(part); part.visible = seen; }
  add("level 1: " + less.join(", "));
  const some: string[] = [];
  for (const samples of [0, 2, 4]) { stage.force(1, samples); some.push(samples + ": " + await takes()); }
  stage.force(0.5, 4); some.push("half size: " + await takes());
  add("samples " + some.join(", "));
  add("own work " + (work / drawn).toFixed(1) + " ms");
  setLevel(was);
  return lines.join("\n");
}
