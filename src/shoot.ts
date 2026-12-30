// The shutter: draws the picture once larger and finer than the screen shows it, takes it as a file, and gives it to whoever
// pressed. Afterwards everything is as it was.
import type { Mesh, ShaderMaterial } from "three";
import { noCard, type LandscapeStage, type PerLevel, type Quality } from "./render/stage";

/** As many pixels as a device can surely draw once (its graphics memory holds some forty to sixty bytes for each of them): phones by
 * the level they keep up, computers likewise. A weak one gets what it draws all the time. */
export const PHONE: PerLevel = [1.9e6, 2.8e6, 3.3e6, 3.3e6, 3.3e6], DESK: PerLevel = [2.1e6, 4.2e6, 8.2944e6, 8.2944e6, 8.2944e6];

/** How large the picture is to be. `now`: the size at which the canvas is drawn. */
export function sizeFor(now: { w: number; h: number }, touch: boolean, level: Quality, weak: boolean, most: number): { w: number; h: number } {
  const room = weak ? now.w * now.h : Math.max(now.w * now.h, (touch ? PHONE : DESK)[level]), k = Math.min(Math.sqrt(room / (now.w * now.h)), most / Math.max(now.w, now.h), 4);
  // (Whole pairs of pixels: some programmes for films want that.)
  return { w: Math.round(now.w * k / 2) * 2, h: Math.round(now.h * k / 2) * 2 };
}

/** Draws and takes it, all in one go, so that the screen never shows it. `w`, `h`: the size of the page; `t`: the flight's clock. */
export function shoot(stage: LandscapeStage, w: number, h: number, t: number): Promise<Blob | null> {
  const { renderer, numbers, probe } = stage, canvas = renderer.domElement, gl = renderer.getContext(), paced = probe.pace;
  const size = sizeFor({ w: canvas.width, h: canvas.height }, matchMedia("(pointer: coarse)").matches, numbers.quality, noCard(numbers.card) || numbers.plain > 0, Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, 8192));
  const side = ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms.uSide.value as number, full = numbers.width / numbers.scale;
  probe.pace = false; // (such a picture says nothing about the next ones)
  try {
    renderer.setPixelRatio(1); renderer.setSize(size.w, size.h, false);
    stage.force(side, numbers.plain > 1 ? 0 : 4, size.w / full);
    // (The storm is drawn coarser than the rest, in a share of this size, and grows clear over some pictures.)
    numbers.width = size.w; numbers.height = size.h;
    for (let n = stage.veil?.active ? 6 : 1; n > 0; n--) stage.draw(t, 0);
    // What the canvas shows is copied at once; only the packing takes its time, beside everything else.
    return new Promise((done) => canvas.toBlob(done, "image/png"));
  } finally {
    stage.resize(w, h);
    stage.draw(t, 0);
    probe.pace = paced;
  }
}

/** What became of a picture: given away, put off by the player, or neither is allowed here and it has to be shown. */
export type Given = "given" | "refused" | "shown";
const framed = (): boolean => { try { return self !== top; } catch { return true; } };
/** Whether something can be shared from here, asked with an empty file. */
const shares = (file: File): boolean => { try { return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [file] }); } catch { return false; } };

/** The share sheet on a phone, a download on a computer. Inside a closed frame a download fails without a word: there it is only shown. */
export async function give(blob: Blob, name: string): Promise<Given> {
  const file = new File([blob], name, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && shares(file)) {
    try { await navigator.share({ files: [file] }); return "given"; } catch (e) { return (e as Error).name === "AbortError" ? "refused" : "shown"; }
  }
  if (framed()) return "shown";
  save(blob, name);
  return "given";
}
export function save(blob: Blob, name: string): void {
  const a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
/** sandwake-2026-12-24-2145.png, by the clock on the wall. */
export function fileName(at: Date): string { const two = (n: number): string => String(n).padStart(2, "0"); return `sandwake-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.png`; }
