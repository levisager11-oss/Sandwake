import { createApp } from "./app";
import { noCard } from "./render/stage";
import { store } from "./store";
import { TESTING } from "./ui";
import { lang, T } from "./ui/texts";
import { FORMS, growShape, type RockKind } from "./world/rockforms";

document.documentElement.lang = lang;
const canvas = document.querySelector<HTMLCanvasElement>("#stage")!, root = document.querySelector<HTMLElement>("#ui")!, splash = document.querySelector<HTMLElement>("#splash")!;

/** Whether there is WebGL 2 now: null, or what the browser says about it. (A canvas of its own: the real one is set up later.) */
function missing(): string | null {
  const probe = document.createElement("canvas"); let why = "";
  probe.addEventListener("webglcontextcreationerror", (e) => { why = (e as WebGLContextEvent).statusMessage; });
  const gl = probe.getContext("webgl2"); if (!gl) return why || "nothing";
  gl.getExtension("WEBGL_lose_context")?.loseContext(); return null;
}

async function start(): Promise<void> {
  // The crest on the loading screen is drawn as far as everything is ready.
  const crest = splash.querySelector<SVGPathElement>("path")!, show = (share: number): void => { crest.style.strokeDashoffset = String(100 - 100 * share); };
  const breathe = (ms = 30): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const words = splash.querySelector("p")!, say = (text: string): void => { splash.classList.toggle("failed", !!text); words.textContent = text; };
  let app: ReturnType<typeof createApp> | null = null;
  /** Builds for testing write down why it did not go on. */
  const failed = async (why: string): Promise<void> => {
    if (!TESTING) return;
    const n = app?.stage.numbers; await (await store())?.doc("loads/" + Date.now()).set({ at: new Date().toISOString(), build: String(import.meta.env.VITE_BUILD ?? ""), screen: innerWidth + "x" + innerHeight + "@" + devicePixelRatio, failed: why.slice(0, 600), browser: navigator.userAgent, lost: n?.lost ?? 0, fell: n?.fell.join(", ") ?? "", phase: n?.phase ?? "" });
  };
  try {
    // Without this there is nothing to wait for. A browser that knows it but does not give it has been startled: it blocks a page for two minutes after
    // its graphics have failed. So it is asked again and again.
    if (!("WebGL2RenderingContext" in window)) { say(T.noGraphics); return; }
    for (let why = missing(), told = false; why !== null; why = missing()) { say(T.blocked); if (!told) { told = true; failed("no WebGL 2: " + why).catch(() => {}); } await breathe(5000); }
    say("");
    show(0.04); await breathe();
    // The rocks' forms take longest to work out: a little at a time, so that the crest keeps growing.
    const forms = (Object.keys(FORMS) as RockKind[]).flatMap((kind) => Array.from({ length: FORMS[kind] }, (_, i) => [kind, i] as const));
    for (const [n, [kind, i]] of forms.entries()) while (!growShape(kind, i, performance.now() + 14)) { show(0.04 + 0.24 * n / forms.length); await breathe(0); }
    show(0.28); await breathe();
    app = createApp(canvas, root); const game = app;
    show(0.4); await breathe();
    // Test builds can be looked into from outside.
    if (TESTING) (window as unknown as { sandwake: unknown }).sandwake = game;
    // If it takes long, it says so; and builds for testing write down where the time goes, even if nobody waits for the end.
    const n = game.stage.numbers, from = performance.now(), id = Date.now();
    let at = 0.4, done = false;
    if (noCard(n.card)) words.textContent = T.noCard;
    const note = async (): Promise<void> => {
      const db = await store(), seconds = Math.round((performance.now() - from) / 1000);
      await db?.doc("loads/" + id).set({ at: new Date().toISOString(), build: String(import.meta.env.VITE_BUILD ?? ""), screen: innerWidth + "x" + innerHeight + "@" + devicePixelRatio, card: n.card, cores: navigator.hardwareConcurrency ?? 0,
        seconds, share: Math.round(at * 100), done, lost: n.lost, fell: n.fell.join(", "), phase: n.phase, plain: n.plain, browser: navigator.userAgent, used: n.used.map((u) => u.name + ": " + u.ms).join(", "), built: n.built.map((b) => b.name + ": " + (b.ms ?? "...")).join(", "), guess: n.guess.join(" "), tried: n.tried.map((ms) => ms.toFixed(1)).join(" "), picture: n.width + "x" + n.height + " level " + n.quality });
    };
    const slow = setInterval(() => { words.textContent ||= T.firstTime; if (TESTING) note().catch(() => {}); }, 8000);
    try { await game.ready((share) => show(at = 0.4 + 0.6 * share)); } finally { clearInterval(slow); }
    done = true;
    if (TESTING && (n.lost || performance.now() - from > 8000)) note().catch(() => {});
    game.go();
    splash.classList.add("gone");
    setTimeout(() => splash.remove(), 900);
  } catch (e) {
    console.error(e);
    say(app && app.stage.numbers.lost ? T.blocked : T.broke); failed(String((e as Error)?.stack ?? e)).catch(() => {});
    // (Its graphics may be there again in two minutes. But whether it is tried again is for whoever sits there to say: it must not go round in circles.)
    if (app && app.stage.numbers.lost) { while (missing() !== null) await breathe(5000); say(T.lost); addEventListener("pointerdown", () => location.reload(), { once: true }); }
  }
}
// The lettering first, so that the name does not change its face in front of everybody.
void Promise.race([document.fonts.load("112px Federo", "SANDWAKE"), new Promise((r) => setTimeout(r, 1200))]).then(start, start);
