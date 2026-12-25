import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { placesNear } from "../src/world/places";
import { isShip } from "../src/world/ship";
import { deckAt } from "../src/world/ship-form";
import { hull, lies } from "../src/world/giant-ground";
import { solidAt } from "../src/world/ship-ground";
import { isGiant } from "../src/world/giant";
import { WHEEL } from "../src/world/ship-things";
it("map of floors", () => {
  let out = ""; const t0 = performance.now();
  const all = placesNear(-60000, 2000, 12000).filter(isShip);
  out += `${all.length} ships in ${(performance.now() - t0).toFixed(0)} ms: ${all.map((p) => p.x + "," + p.z + " " + (p.mirror ? "m" : "") + " " + p.finds.map((f) => f.kind).join("/")).join("; ")}\n`;
  const p = all[0]; let steps = 0, worst = 0; const t1 = performance.now(); let was = t1;
  for (const _ of p.ship.ready()) { steps++; const now = performance.now(); worst = Math.max(worst, now - was); was = now; }
  out += `floors: ${steps} steps, ${(performance.now() - t1).toFixed(0)} ms, longest ${worst.toFixed(2)}\n`;
  { const g = placesNear(0, 0, 9000).filter(isGiant)[0]; steps = 0; worst = 0; const t2 = performance.now(); was = t2; for (const _ of g.giant.ready()) { steps++; const now = performance.now(); worst = Math.max(worst, now - was); was = now; } out += `giant: ${steps} steps, ${(performance.now() - t2).toFixed(0)} ms, longest ${worst.toFixed(2)}\n`; }
  { const q = all[1]; steps = 0; worst = 0; const t2 = performance.now(); was = t2; const slow: string[] = []; for (const _ of q.ship.ready()) { steps++; const now = performance.now(); if (now - was > 1.5) slow.push(steps + ":" + (now - was).toFixed(1)); worst = Math.max(worst, now - was); was = now; } out += `second: ${steps} steps, ${(performance.now() - t2).toFixed(0)} ms, longest ${worst.toFixed(2)} ${slow.join(" ")}\n`; }
  { const { h, form } = p.ship; for (let s = 50; s < 54; s += 0.25) { const [X, , Z] = lies(h, s, 1.5, deckAt(s, 1.5)); out += s + " " + [0.4, 0.7, 1, 1.3, 1.6, 1.88, 2.06].map((b) => { const w = hull(h, X, lies(h, s, 1.5, deckAt(s, 1.5))[1] + b, Z); return solidAt(form, ...w) ? "X" : "."; }).join("") + "\n"; } }
  { const f = p.ship.ground()[1]; for (let x = -4; x <= 5; x += 0.25) { let r = x.toFixed(2).padStart(6) + " "; for (let s = 47; s < 63; s += 0.25) r += f.out.read(s - 32, x) < 0 ? "." : f.high.read(s - 32, x) === f.high.read(s - 32, x) ? [0.4, 0.7, 1, 1.3, 1.6, 1.88, 2.06].some((b) => solidAt(p.ship.form, ...hull(p.ship.h, x, f.high.read(s - 32, x) + b, s - 32))) ? "X" : "o" : " "; out += r + "\n"; } }
  out += "\n";
  for (const f of p.ship.ground()) {
    const { nu, nv, u0, v0 } = f.out;
    for (let j = 0; j < nv; j += 2) { let row = ""; for (let i = 0; i < nu; i += 1) { const o = j * nu + i, y = f.high.at[o] - p.ship.level; row += f.out.at[o] < 0 ? (y > 9.95 ? "@" : f.deep.at[o] > 0 ? (y < 1 ? "." : y < 5 ? ":" : "%") : "_abcdefghijklmnopqrstuvwxyz"[Math.max(0, Math.round(y * 2))]) : f.high.at[o] !== f.high.at[o] ? " " : "#"; } out += row.trimEnd() + "\n"; }
    out += "\n";
    void u0; void v0;
  }
  void WHEEL;
  writeFileSync("/tmp/claude-0/s/703125464966/scratchpad/h-ship/floors.txt", out);
}, 60000);
