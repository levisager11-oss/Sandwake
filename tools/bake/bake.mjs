// Works out the light of a room and writes public/inside/<name>.*: node tools/bake/bake.mjs <name> [samples] [threads]   (needs gcc, and Python with Pillow, numpy and scipy)
// With "pack" instead of the samples it only packs once more what the rays have found the last time.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";

const [name, samples = "192", threads = "4"] = process.argv.slice(2), root = new URL("../..", import.meta.url).pathname, dir = join(root, "node_modules/.bake", name); mkdirSync(dir, { recursive: true });
const server = await createServer({ root, server: { middlewareMode: true }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { ROOMS } = await server.ssrLoadModule("/src/inside/rooms.ts"), { layOut, raise, sumOf } = await server.ssrLoadModule("/src/inside/form.ts"), { SUNS } = await server.ssrLoadModule("/src/inside/light.ts");
const room = ROOMS[name](), SIDE = room.side, work = raise(room, SIDE); let built; for (;;) { const s = work.next(); if (s.done) { built = s.value; break; } }
const { charts, dense } = layOut(room.surfaces, SIDE), P = built.position, N = built.normal, tris = [], spots = [];
// (Lamps would stand in their own light, and chains cast shadows nobody sees.)
const light = (s) => !/^(lamp|chain|glass)/.test(s.name) && !s.loose; // (nor do panes stop any)
// (Behind open doors: a dark sheet, seen from both sides, and the light that falls through.)
const beyond = room.beyond ?? [];
// (Whatever glows by itself and is small is looked for as a lamp is: hardly a ray would find it by chance. Half of what leaves it on the far side is hidden by itself.)
const small = new Map(); room.surfaces.forEach((s, k) => { if (!s.gives || s.broad) return; let area = 0, at = [0, 0, 0]; const n = 16, P = (i, j) => s.at(i / n, j / n), cross = (a, b) => Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]), sub = (a, b) => a.map((v, i) => v - b[i]); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = P(i, j), q = cross(sub(P(i + 1, j), a), sub(P(i, j + 1), a)); area += q; at = at.map((v, c) => v + a[c] * q); } if (area < 2) small.set(k, { at: at.map((v) => v / area), size: 1.12 * Math.sqrt(area / (4 * Math.PI)), light: s.gives.map((v) => v * 1.8 * area / (4 * Math.PI)) }); });
const lamps = [...room.lamps, ...beyond.map((b) => b.glow), ...small.values()], tints = [...room.surfaces.map((s) => s.stuff.tint), [0.04, 0.03, 0.02]].flat(); for (const { sheet: [a, b, c, d] } of beyond) for (const t of [[a, b, d], [a, d, c], [b, a, d], [d, a, c]]) tris.push(...t.flat(), room.surfaces.length + 1);
let from = 0; room.surfaces.forEach((s, k) => {
  const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], nm = (i) => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], c = charts[k], w = s.nu + 1;
  if (light(s)) for (let j = 0; j < s.nv; j++) for (let i = 0; i < s.nu; i++) { const o = from + j * w + i, r = o + w; for (const t of [[o, o + 1, r + 1], [o, r + 1, r]]) tris.push(...at(t[0]), ...at(t[1]), ...at(t[2]), /^vault/.test(s.name) ? -k - 1 : k + 1); }
  // Every texel where it lies on the mesh, not where the form would have it: else it would lie behind a flat piece of a bent wall.
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const u = x / (c.w - 1) * s.nu, v = y / (c.h - 1) * s.nv, i = Math.min(s.nu - 1, Math.floor(u)), j = Math.min(s.nv - 1, Math.floor(v)), a = u - i, b = v - j, o = from + j * w + i, r = o + w;
    const [t, g] = a >= b ? [[o, o + 1, r + 1], [1 - a, a - b, b]] : [[o, r + 1, r], [1 - b, a, b - a]], sum = (f) => [0, 1, 2].map((q) => f(t[0])[q] * g[0] + f(t[1])[q] * g[1] + f(t[2])[q] * g[2]);
    spots.push(...sum(at), ...sum(nm), (c.y + y) * SIDE + c.x + x);
  }
  from += w * (s.nv + 1);
});
const glows = (k) => [...room.surfaces.map((s, i) => k === "gives" && small.has(i) ? [0, 0, 0] : s[k] ?? [0, 0, 0]), [0, 0, 0]].flat();
const F = (a) => Buffer.from(new Float32Array(a).buffer), opens = room.openings.map((o) => [new Int32Array([o.kind === "hole" ? 0 : 1]), new Float32Array(o.kind === "hole" ? [...o.at, ...o.n, o.r, 0] : [o.turn, o.near, o.far, o.wide, o.low, o.high, o.aside, 0])]);
const head = Buffer.from(new Int32Array([tris.length / 10, tints.length / 3, lamps.length, room.openings.length, spots.length / 7, P.length / 3, SUNS.length, SIDE]).buffer), verts = []; for (let i = 0; i < P.length / 3; i++) verts.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
writeFileSync(join(dir, "room.bin"), Buffer.concat([head, F(tris), F(tints), F(glows("gives")), F(glows("lets")), F(lamps.flatMap((l) => [...l.at, l.size, ...l.light])), ...opens.flatMap(([k, p]) => [Buffer.from(k.buffer), Buffer.from(p.buffer)]), F(spots), F(verts), F(SUNS.flat())]));
console.log(name, room.surfaces.length, "surfaces,", tris.length / 10, "triangles,", spots.length / 7, "texels,", dense.toFixed(1), "to a metre,", P.length / 3, "points");
writeFileSync(join(dir, "spots.bin"), Buffer.concat([F(spots.filter((_, i) => i % 7 !== 6)), F(verts)]));
const { from: g0, to: g1, step, up } = room.probes, grid = [Math.round((g1[0] - g0[0]) / step) + 1, Math.round((g1[1] - g0[1]) / up) + 1, Math.round((g1[2] - g0[2]) / step) + 1], places = [];
for (let y = 0; y < grid[1]; y++) for (let z = 0; z < grid[2]; z++) for (let x = 0; x < grid[0]; x++) places.push(g0[0] + x * step, g0[1] + y * up, g0[2] + z * step);
writeFileSync(join(dir, "places.bin"), Buffer.concat([Buffer.from(new Int32Array([places.length / 3]).buffer), F(places)]));
if (samples !== "pack") {
execFileSync("gcc", ["-O3", "-march=native", "-ffast-math", "-o", join(dir, "bake"), join(root, "tools/bake/bake.c"), "-lm", "-lpthread"]);
const t0 = Date.now(); execFileSync(join(dir, "bake"), [join(dir, "room.bin"), join(dir, "light.bin"), samples, threads, join(dir, "places.bin"), join(dir, "probes.bin"), String(room.bounces ?? 4)], { stdio: "inherit" }); console.log("light followed in", ((Date.now() - t0) / 1000).toFixed(0), "s");
}
const loose = []; { let p = 0; for (const s of room.surfaces) { const n = (s.nu + 1) * (s.nv + 1); if (s.loose) loose.push([p, p + n]); p += n; } }
mkdirSync(join(root, "public/inside"), { recursive: true }); writeFileSync(join(dir, "charts.json"), JSON.stringify({ side: SIDE, charts, spots: spots.length / 7, verts: P.length / 3, suns: SUNS.length, sum: sumOf(room.surfaces), grid, loose }));
execFileSync("python3", [join(root, "tools/bake/pack.py"), dir, join(root, "public/inside", name)], { stdio: "inherit" });
// (A room no sun gets into needs no picture of what the sun throws back: whoever draws it never looks into that.)
if (room.sunless) execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.new('RGB', (4, 4)).save(sys.argv[1])", join(root, "public/inside", name + ".sun.webp")]);
for (const e of ["light.webp", "hue.webp", "ways.webp", "sun.webp", "bin", "json"]) console.log(e, Math.round(statSync(join(root, "public/inside", name + "." + e)).size / 1024), "KB");
await server.close(); process.exit(0);
