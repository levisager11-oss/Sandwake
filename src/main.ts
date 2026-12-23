import { createApp } from "./app";
import { TESTING } from "./ui";
import { lang, T } from "./ui/texts";

document.documentElement.lang = lang;
const canvas = document.querySelector<HTMLCanvasElement>("#stage")!, root = document.querySelector<HTMLElement>("#ui")!, splash = document.querySelector<HTMLElement>("#splash")!;

function start(): void {
  try {
    const app = createApp(canvas, root);
    // Test builds can be looked into from outside.
    if (TESTING) (window as unknown as { sandwake: unknown }).sandwake = app;
    app.frame(0);
    app.go();
    // Two pictures later everything is on the graphics card, and the curtain can open.
    requestAnimationFrame(() => requestAnimationFrame(() => { splash.classList.add("gone"); setTimeout(() => splash.remove(), 900); }));
  } catch (e) {
    console.error(e);
    splash.classList.add("failed");
    splash.querySelector("p")!.textContent = T.noGraphics;
  }
}
// The lettering first, so that the name does not change its face in front of everybody.
void Promise.race([document.fonts.load("112px Federo", "SANDWAKE"), new Promise((r) => setTimeout(r, 1200))]).then(start, start);
