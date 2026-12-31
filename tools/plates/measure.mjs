// Opens every plate of the game (dev/ui.ts) in a real browser, on every size of screen from the smallest phone on and in both languages, and says what cannot be read there: node tools/plates/measure.mjs
// Only some of them: the sizes one wants, as 844x350. With --shots <folder> it takes a picture of each as well. It needs Playwright with its Chromium (npm i -g playwright), but no graphics card.
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "vite";

const args = process.argv.slice(2), k = args.indexOf("--shots"), shots = k < 0 ? null : args.splice(k, 2)[1];
/** Phones on their side, with and without the bar of the browser; the same upright; a tablet, computers. "+" stands for the notch and the line at the bottom of an iPhone. */
const SIZES = args.length ? args : ["568x320", "640x320", "667x331", "667x375", "740x360", "844x320", "844x340+", "844x350+", "844x360", "844x390+", "932x430+", "1024x768", "1280x720", "1920x1080", "360x640", "375x667", "375x812+", "390x664", "390x844+", "412x915", "768x1024"];
const here = createRequire(import.meta.url); let chromium; try { ({ chromium } = here("playwright")); } catch { ({ chromium } = here(execSync("npm root -g").toString().trim() + "/playwright")); }
const root = new URL("../..", import.meta.url).pathname, server = await createServer({ root, cacheDir: process.env.PLATES_CACHE, logLevel: "error", server: { port: Number(process.env.PLATES_PORT ?? 5260), hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch(), from = Date.now(); let bad = 0, seen = 0;
for (const locale of ["en-GB", "de-CH"]) {
  const page = await (await browser.newContext({ locale })).newPage(), cdp = await page.context().newCDPSession(page); page.on("pageerror", (e) => { bad++; console.log("broken:", e.message); });
  await page.goto(server.resolvedUrls.local[0] + "dev/ui.html"); await page.waitForFunction(() => window.done); await page.evaluate(() => document.fonts.ready); await page.addStyleTag({ content: "* { transition: none !important; animation: none !important; }" });
  for (const size of SIZES) {
    const [width, height] = size.split("x").map((v) => parseInt(v)), upright = height > width, notch = size.endsWith("+");
    await page.setViewportSize({ width, height }); await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: !notch ? {} : upright ? { top: 47, bottom: 34 } : { left: 47, right: 47, bottom: 21 } });
    for (const guests of [false, true]) for (const [n, name] of (await page.evaluate(() => window.PLATES.map((p) => p.name))).entries()) {
      const wrong = await page.evaluate(async ([n, guests]) => { const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); window.show(n, guests); await wait(); await wait(); return window.faults(); }, [n, guests]); seen++;
      if (wrong.length) { bad++; console.log(`${size} ${locale.slice(0, 2)} ${name}${guests ? ", one could climb out" : ""}: ${wrong.join("; ")}`); }
      if (shots && (guests || height > 400)) await page.screenshot({ path: `${shots}/${size.replace("+", "")}-${locale.slice(0, 2)}-${n}${guests ? "g" : ""}.png` });
    }
  }
  await page.close();
}
await browser.close(); await server.close(); console.log(`${seen} plates in ${((Date.now() - from) / 1000).toFixed(0)} s, ${bad ? bad + " of them cannot be read" : "all of them can be read"}`); process.exit(bad ? 1 : 0);
