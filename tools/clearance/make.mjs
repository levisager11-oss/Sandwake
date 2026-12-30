// Walks everywhere in every house and measures how near one's eyes come to whatever is drawn there; wherever that is too near, a small round place is shut (src/inside/clearance.ts). Writes src/inside/tight.ts: node tools/clearance/make.mjs
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const root = new URL("../..", import.meta.url).pathname, server = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { HOUSES } = await server.ssrLoadModule("/src/inside/kinds.ts"), { TIGHT } = await server.ssrLoadModule("/src/inside/tight.ts"), { CLEAR } = await server.ssrLoadModule("/src/inside/clearance.ts"), { drawn, places, tight } = await server.ssrLoadModule("/tests/reachable.ts");
// (A hand's breadth more than has to be: a step is never as fine as somebody who presses their nose against it.)
const LEAST = CLEAR + 0.015, ROOM = CLEAR + 0.035, only = process.argv.slice(2); for (const k of Object.keys(TIGHT)) delete TIGHT[k];
const count = (h) => { let n = 0; for (const p of places(h)) { void p; n++; } return n; }, o = { x: 0, z: 0 };
for (const [kind, build] of Object.entries(HOUSES)) {
  if (only.length && !only.includes(kind)) continue; let before = 0, after = 0, left = 0, turns = 0;
  // (Three arrangements of the same rooms: what is shut for one of them moves whoever walks in the next, so all of them are gone through again until none has anything left.)
  const houses = (kind === "sea" ? [0] : [0, 1, 2]).map((v) => { const house = build(v); return { house, d: drawn(house), before: count(house) }; }); before = houses.reduce((n, h) => n + h.before, 0);
  for (let round = 0; round < 3; round++) for (const [variant, { house, d }] of houses.entries()) {
    for (let turn = 0; turn < 14; turn++) {
      const all = [...tight(house, d, LEAST)].sort((a, b) => a.far - b.far); left = all.length; turns = Math.max(turns, turn); if (!all.length) break; let some = 0;
      for (const n of all) {
        const up = n.hy - (n.y + 1.66), r = Math.sqrt(Math.max(0, ROOM * ROOM - Math.max(0, Math.abs(up) - 0.03) ** 2)); if (r < 0.03) continue; const name = house.parts[n.k].name, list = (TIGHT[name] ??= []); house.into(n.k, n.hx, n.hz, o); const x = Math.round(o.x * 100), z = Math.round(o.z * 100), y = Math.round(n.y * 100), R = Math.ceil(r * 100) + Math.min(turn, 4);
        let there = false; for (let i = 0; i < list.length; i += 4) if (Math.abs(list[i + 3] - y) < 25 && Math.hypot(list[i] - x, list[i + 1] - z) < 7 + (turn ? 0 : 2) && list[i + 2] >= R - 1) { there = true; break; } if (there) continue; list.push(x, z, R, y); some++;
      }
      if (!some) break;
    }
    if (round < 2) continue; after += count(house); if (left) { const worst = new Map(); for (const n of tight(house, d, LEAST)) { const w = n.part + " / " + n.what, was = worst.get(w); if (!was || n.far < was.far) worst.set(w, n); } console.log(kind, variant, "still too near:", [...worst].map(([w, n]) => w + " " + (n.far * 100).toFixed(0) + " cm at " + [n.x, n.y, n.z].map((v) => v.toFixed(2)).join()).join("; ")); }
  }
  console.log(kind, "places", before, "->", after, "turns", turns, Object.entries(TIGHT).filter(([, l]) => l.length).map(([k, l]) => k + " " + l.length / 4).join(", "));
}
const text = `// Made by tools/clearance: do not change it by hand. Where somebody's eyes would come too near to something, in the space of each room: x, z, how far round it nobody can stand, the height of the floor there (all in cm).
import type { RoomName } from "./rooms";
export const TIGHT: Partial<Record<RoomName, readonly number[]>> = {
${Object.entries(TIGHT).filter(([, l]) => l.length).map(([k, l]) => `  ${/^\w+$/.test(k) ? k : JSON.stringify(k)}: [${l.join(", ")}],`).join("\n")}
};
`; if (!only.length) writeFileSync(root + "src/inside/tight.ts", text); await server.close(); process.exit(0);
