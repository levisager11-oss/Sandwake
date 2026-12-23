import { createApp } from "./app";
import { TESTING } from "./ui";
import { lang, T } from "./ui/texts";

document.documentElement.lang = lang;
const canvas = document.querySelector<HTMLCanvasElement>("#stage")!, root = document.querySelector<HTMLElement>("#ui")!, splash = document.querySelector<HTMLElement>("#splash")!;

async function start(): Promise<void> {
  // The crest on the loading screen is drawn as far as everything is ready.
  const crest = splash.querySelector<SVGPathElement>("path")!, show = (share: number): void => { crest.style.strokeDashoffset = String(100 - 100 * share); };
  const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 30));
  try {
    show(0.08); await breathe();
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
