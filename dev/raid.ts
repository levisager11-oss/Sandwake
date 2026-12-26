// A page for looking at raiders that are after a whole group. Three or four whole games fly one leg together in here, over a net as bad as the
// tests have it (tests/raidgames.ts), and each can be looked into: friends, raiders and darts are drawn just as that game has them.
//   `fly({ ... })` from outside sets up the games; `shot({ t, view, ... })` lets them fly on until then and draws what one of them sees.
import { Mesh, type Object3D, type ShaderMaterial } from "three";
import { createCrowd, type Flying } from "../src/crowd";
import type { Pose } from "../src/core/types";
import { newPose, poseWings } from "../src/flight/wings";
import { put } from "../src/formation";
import { createFriends } from "../src/friends";
import { createHunters } from "../src/hunters";
import { createCraft, type Craft as Model } from "../src/render/craft";
import { stoneUniforms } from "../src/render/cliff.glsl";
import { createDarts } from "../src/render/darts";
import { createRocks } from "../src/render/rocks";
import { createSkins } from "../src/render/rocks/skins";
import { createStage, type Quality } from "../src/render/stage";
import type { Craft } from "../src/flight/spec";
import { height, WIND, WIND_SPEED } from "../src/world/dunes";
import { beside, cruise, raidGames, type Game } from "../tests/raidgames";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other, DEG = Math.PI / 180;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16.4) }), sand = ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, rocks = createRocks(stage.uniforms, { level: quality });
stage.scene.add(rocks.group);
{ const skins = createSkins(); while (!skins.paint(performance.now() + 50)) { /* all of it at once */ } stoneUniforms.uSkins.value = skins.texture; }

/** All that is drawn of one of the games. */
interface Eyes { friends: ReturnType<typeof createFriends>; hunters: ReturnType<typeof createHunters>; darts: ReturnType<typeof createDarts>; crowd: ReturnType<typeof createCrowd>; body: Model; pose: Pose; /** Pennants and what else belongs to the crowd. */ more: Object3D[] }
let games: ReturnType<typeof raidGames>, eyes = new Map<number, Eyes>();
interface Fly { crafts: Craft[]; seed: number; leg: number; start: { x: number; z: number; heading: number }; high?: number; places?: [number, number, number][] }
function fly(o: Fly): string {
  games = raidGames({ crafts: o.crafts, seed: o.seed, leg: o.leg, start: o.start, pilots: o.crafts.map((_, k) => k ? beside(...(o.places?.[k - 1] ?? [-40 * k, 20 * k, 4 * k])) : (g: Game) => cruise(g, o.high ?? 90)) });
  return JSON.stringify(games.all.map((g) => g.course.raid?.raiders.length));
}
async function open(view: number): Promise<Eyes> {
  let e = eyes.get(view); if (e) return e;
  const kind = games.all[view].f.spec, body = createCraft((["heron", "swift", "lammer", "shrike", "fulmar"] as const).find((k) => k === kind.name.toLowerCase()) ?? "heron", { level: 2 });
  body.group.rotation.order = "YXZ"; stage.scene.add(body.group);
  const were = new Set([...stage.scene.children, ...stage.over.children]), crowd = createCrowd(stage, sand), more = [...stage.scene.children, ...stage.over.children].filter((o) => !were.has(o));
  e = { friends: createFriends(stage.scene, stage.renderer, 2), hunters: createHunters(stage.scene, stage.renderer, 2), darts: createDarts(stage.light), crowd, body, pose: newPose(), more };
  stage.over.add(e.darts.mesh); eyes.set(view, e); return e;
}
function show(view: number, e: Eyes, dt: number): void {
  const g = games.all[view], { raid } = g.course, { origin } = stage, others = [...g.crew.people.values()].filter((p) => !p.me && p.friend?.there), flying = new Map<string, Flying>();
  if (dt > 0) poseWings(g.f, g.hands, e.pose, dt); put(e.body as never, g.f, e.pose, origin, dt); e.body.group.updateMatrixWorld();
  e.friends.show(others.map((p) => [p.id, p.friend!] as const), origin, dt); for (const [k, v] of e.friends.flying) flying.set(k, v); flying.set(g.me, { body: e.body, f: g.f });
  e.hunters.want(raid?.raiders.length ?? 0); e.hunters.show(raid, (s, _last, f) => { Object.assign(s, f); }, origin, dt); e.darts.update(raid, e.hunters.seen, origin, stage.dim, g.f.t, dt);
  e.crowd.show({ people: g.crew.people.values(), flying, riders: new Map(), me: null, burns: () => -1, wind: { x: WIND.x * WIND_SPEED, z: WIND.z * WIND_SPEED }, ground: height, t: g.f.t, dt });
}
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

interface Shot {
  /** Whose games to look into, and until when they fly first (s since they set out). */
  views: number[]; t: number; w?: number; h?: number; hour?: number; fov?: number;
  /** The eye: `behind` metres behind somebody's aircraft (as the first of `views` has it) and `up` over it, looking at somebody, a raider (0 or 1), or right between the two; the same eye for all views. */
  from: number; behind?: number; up?: number; right?: number; at: { friend?: number; raider?: number; low?: number };
}
let last = { hour: NaN, x: NaN, z: NaN };
async function shot(s: Shot): Promise<string[]> {
  const all = await Promise.all(s.views.map(open)); stage.time = s.hour ?? stage.time;
  if (games.t < s.t - 5) games.run(s.t - 5 - games.t);
  // All models have to be there before the last seconds, so that wings, smoke and pennants have been moving for a while.
  const mid = games.all[s.from].f; stage.begin(mid.x, mid.z);
  for (let i = 0; i < 400; i++) { s.views.forEach((v, k) => show(v, all[k], 0)); if (all.every((e, k) => e.friends.awaited === 0 && e.friends.many >= games.all[s.views[k]].crew.people.size - 1 && e.hunters.bodies.length >= (games.all[s.views[k]].course.raid?.raiders.length ?? 0))) break; await wait(100); }
  while (games.t < s.t) games.run(1 / 60, () => { const f = games.all[s.from].f; stage.begin(f.x, f.z); s.views.forEach((v, k) => show(v, all[k], 1 / 60)); });
  const g = games.all[s.views[0]], person = (i: number): { x: number; y: number; z: number } => i === s.views[0] ? g.f : g.crew.people.get("p" + i)!.friend!.f, raider = s.at.raider === undefined ? null : games.raider(g, s.at.raider).f, friend = s.at.friend === undefined ? null : person(s.at.friend), aim = raider && friend ? { x: (raider.x + friend.x) / 2, y: (raider.y + friend.y) / 2, z: (raider.z + friend.z) / 2 } : raider ?? friend!;
  const f = person(s.from), look = Math.atan2(aim.x - f.x, -(aim.z - f.z)), far = s.behind ?? 16, ex = f.x - Math.sin(look) * far + Math.cos(look) * (s.right ?? 0), ez = f.z + Math.cos(look) * far + Math.sin(look) * (s.right ?? 0), ey = Math.max(f.y + (s.up ?? 4), height(ex, ez) + 2), W = s.w ?? 640, H = s.h ?? 360, c = stage.camera, out: string[] = [];
  const see = (): void => { stage.begin(ex, ez); c.fov = s.fov ?? 45; c.updateProjectionMatrix(); c.position.set(ex - stage.origin.x, ey, ez - stage.origin.z); c.lookAt(aim.x - stage.origin.x, aim.y + (s.at.low ?? 0), aim.z - stage.origin.z); c.updateMatrixWorld(); };
  const only = (n: number): void => all.forEach((e, k) => { const on = k === n; e.body.group.visible = on; for (const v of e.friends.flying.values()) v.body.group.visible = on; if (!on) for (const o of [...e.hunters.bodies, ...e.more, e.darts.mesh]) o.visible = false; });
  see(); const jump = !(Math.abs(stage.time - last.hour) < 0.01) || !(Math.hypot(ex - last.x, ez - last.z) < 400); last = { hour: stage.time, x: ex, z: ez };
  if (jump) await stage.near(ex, ez);
  stage.resize(64, 36); for (let i = 0, calm = 0; calm < (jump ? 60 : 12) && i < 500; i++) { rocks.update(ex, ez, stage.origin, [], g.f.t, 1 / 60); stage.draw(g.f.t, 1 / 60); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; }
  stage.resize(W, H);
  for (const [k, v] of s.views.entries()) { see(); s.views.forEach((w, n) => show(w, all[n], 0)); only(k); void v; stage.draw(g.f.t, 1 / 60); s.views.forEach((w, n) => show(w, all[n], 0)); only(k); stage.draw(g.f.t, 1 / 60); out.push(canvas.toDataURL("image/png")); }
  return out;
}
/** Where everything is just now in one of the games. */
const facts = (view: number): string => { const g = games.all[view]; return JSON.stringify({ t: games.t, me: [g.f.x, g.f.y, g.f.z].map(Math.round), raiders: g.course.raid?.raiders.map((r) => [r.mood, r.told, r.other, ...[r.f.x, r.f.y, r.f.z].map((v) => Math.round(v * 10) / 10)]), darts: g.course.raid?.darts.length, prey: g.crew.shared.prey }); };
Object.assign(window, { stage, fly, shot, facts, __ready: true });
