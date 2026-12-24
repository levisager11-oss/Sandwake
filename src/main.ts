import { createApp } from "./app";
import { TESTING } from "./ui";
import { lang, T } from "./ui/texts";
import { FORMS, growShape, type RockKind } from "./world/rockforms";

document.documentElement.lang = lang;
const canvas = document.querySelector<HTMLCanvasElement>("#stage")!, root = document.querySelector<HTMLElement>("#ui")!, splash = document.querySelector<HTMLElement>("#splash")!;

async function start(): Promise<void> {
  // The crest on the loading screen is drawn as far as everything is ready.
  const crest = splash.querySelector<SVGPathElement>("path")!, show = (share: number): void => { crest.style.strokeDashoffset = String(100 - 100 * share); };
  const breathe = (ms = 30): Promise<void> => new Promise((r) => setTimeout(r, ms));
  try {
    // Without this there is nothing to wait for. (A canvas of its own: the real one is set up later.)
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) throw new Error("no WebGL 2");
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    show(0.04); await breathe();
    // The rocks' forms take longest to work out: a little at a time, so that the crest keeps growing.
    const forms = (Object.keys(FORMS) as RockKind[]).flatMap((kind) => Array.from({ length: FORMS[kind] }, (_, i) => [kind, i] as const));
    for (const [n, [kind, i]] of forms.entries()) while (!growShape(kind, i, performance.now() + 14)) { show(0.04 + 0.24 * n / forms.length); await breathe(0); }
    show(0.28); await breathe();
    const app = createApp(canvas, root);
    show(0.4); await breathe();
    // Test builds can be looked into from outside.
    if (TESTING) (window as unknown as { sandwake: unknown }).sandwake = app;
    await app.ready((share) => show(0.4 + 0.6 * share));
    app.go();
    splash.classList.add("gone");
    setTimeout(() => splash.remove(), 900);
  } catch (e) {
    console.error(e);
    splash.classList.add("failed");
    splash.querySelector("p")!.textContent = T.noGraphics;
  }
}
// The lettering first, so that the name does not change its face in front of everybody.
void Promise.race([document.fonts.load("112px Federo", "SANDWAKE"), new Promise((r) => setTimeout(r, 1200))]).then(start, start);
