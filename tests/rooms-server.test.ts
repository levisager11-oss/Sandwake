import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serverLine, type Line } from "../src/net/line";
// @ts-expect-error (plain JavaScript, as it is uploaded)
import * as all from "../server/rooms/rooms.js";

const { default: worker, Count, Room } = all, { CLOSES, ENDS, OPENS, TELLS } = Room.numbers as { CLOSES: Record<"full" | "rests" | "much" | "again", number>; ENDS: number; OPENS: number; TELLS: number };

const HOME = "https://sandwake.playtoki.app", ID = (n: number): string => ("friend" + n).padEnd(14, "x");
/** One end of a socket at the server, as Cloudflare has it. */
class Seat { kept: unknown = null; readyState = 1; got: string[] = []; why = 0; accept(): void {} send(s: string): void { if (this.readyState !== 1) throw new Error("closed"); this.got.push(s); } close(code: number): void { this.readyState = 3; this.why = code; } serializeAttachment(a: unknown): void { this.kept = structuredClone(a); } deserializeAttachment(): unknown { return this.kept; } }
class Storage { all = new Map<string, unknown>(); alarm = 0; async get(k: string): Promise<unknown> { return this.all.get(k); } async put(k: string, v: unknown): Promise<void> { this.all.set(k, v); } async setAlarm(t: number): Promise<void> { this.alarm = t; } async deleteAll(): Promise<void> { this.all.clear(); } }

let days: Map<string, Storage>, asked: string[];
const env = { REST: "0", COUNT: { idFromName: (n: string) => n, get: (n: string) => ({ fetch: (u: string) => { if (!days.has(n)) days.set(n, new Storage()); return new Count({ storage: days.get(n)! }).fetch(new Request(u)); } }) }, ROOMS: { idFromName: (n: string) => n, get: (n: string) => ({ fetch: async (u: string) => { asked.push(n + " " + u); return new Response("in"); } }) } };
function room() {
  const seats: Seat[] = [], state = { acceptWebSocket: (ws: Seat) => { seats.push(ws); }, getWebSockets: () => seats.filter((s) => s.readyState === 1) }; let r = new Room(state, env);
  return { seats, async join(n: number, rests = false, back = false): Promise<Seat> { const s = new Seat(); await r.join(s, ID(n), rests, back); return s; }, say: (s: Seat, what: string): Promise<void> => r.webSocketMessage(s, what), leave: (s: Seat): void => { s.readyState = 3; r.webSocketClose(s); }, /** As after a sleep. */ nap(): void { r = new Room(state, env); }, storage: state };
}
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2027-01-10T12:00:00Z")); days = new Map(); asked = []; env.REST = "0"; });
afterEach(() => { vi.useRealTimers(); });

describe("the server where friends meet", () => {
  it("gives out nothing but what Cloudflare takes", () => { for (const [name, v] of Object.entries(all)) expect(name === "default" ? typeof (v as { fetch: unknown }).fetch : typeof v, name).toBe("function"); });
  it("lets only games from Toki in, only with a code, and only over a socket", async () => {
    const ask = async (path: string, origin: string | null = HOME, upgrade = "websocket"): Promise<number> => (await worker.fetch(new Request("https://rooms.example" + path, { headers: { ...(origin ? { origin } : {}), ...(upgrade ? { upgrade } : {}) } }), env)).status;
    const good = "/room/AB2CD?me=" + ID(1); expect(await ask(good)).toBe(200); expect(asked).toEqual(["AB2CD https://room/?me=" + ID(1)]);
    for (const origin of [null, "https://playtoki.app.evil.example", "http://sandwake.playtoki.app", "https://evil.example"]) expect(await ask(good, origin), String(origin)).toBe(403);
    for (const path of ["/room/ab2cd?me=" + ID(1), "/room/AB2CD", "/room/AB2CD?me=x", "/room/AB2CD?me=a%20b%20c%20d%20e%20f%20g", "/room/AB2CD/x?me=" + ID(1), "/x"]) expect(await ask(path), path).toBe(404);
    expect(await ask(good, HOME, "")).toBe(426); expect(await ask("/", null, "")).toBe(200); expect(asked.length).toBe(1);
  });
  it("passes on what is said to all others, just as it was said, and tells who has left", async () => {
    const g = room(), a = await g.join(1), b = await g.join(2), c = await g.join(3); await g.say(a, '{"n":1}'); expect(a.got).toEqual([]); for (const o of [b, c]) expect(o.got).toEqual([ID(1) + ' {"n":1}']);
    g.nap(); await g.say(b, "x"); expect(a.got).toEqual([ID(2) + " x"]); g.leave(b); expect(a.got.at(-1)).toBe("-" + ID(2)); expect(c.got.at(-1)).toBe("-" + ID(2)); g.leave(b); expect(a.got.length).toBe(2);
  });
  it("has four seats; who comes back has theirs again, and who has long been silent gives theirs up", async () => {
    const g = room(), all = [await g.join(1), await g.join(2), await g.join(3), await g.join(4)]; expect((await g.join(5)).why).toBe(CLOSES.full);
    const back = await g.join(2); expect(back.readyState).toBe(1); expect(all[1].why).toBe(CLOSES.again); expect(all[0].got).toEqual([]);
    vi.setSystemTime(Date.now() + 25_000); for (const s of [all[0], back, all[3]]) await g.say(s, "here"); const five = await g.join(5); expect(five.readyState).toBe(1); expect(all[2].why).toBe(CLOSES.full); expect(all[0].got.at(-1)).toBe("-" + ID(3));
  });
  it("throws out who says too much at once, or too long a word; ten a second are fine for ever", async () => {
    const g = room(), a = await g.join(1), b = await g.join(2), c = await g.join(3);
    for (let i = 0; i < 6000; i++) { if (i % 10 === 0) vi.setSystemTime(Date.now() + 1000); await g.say(a, "x"); } expect(a.readyState).toBe(1);
    const was = a.got.length; for (let i = 0; i < 90; i++) await g.say(b, "x"); expect(b.readyState).toBe(1); expect(a.got.length - was).toBe(60); // (a net that has stood still: what is too much is dropped)
    for (let i = 0; i < 400; i++) await g.say(b, "x"); expect(b.why).toBe(CLOSES.much); await g.say(c, "x".repeat(5000)); expect(c.why).toBe(CLOSES.much); expect(a.got.slice(-1)).toEqual(["-" + ID(3)]);
  });
  it("opens no new group once enough of the day is used up, lets the others go on for a while, and is awake again the next day", async () => {
    const g = room(), a = await g.join(1); days.get("2027-01-10")?.all.set("spent", OPENS) ?? days.set("2027-01-10", Object.assign(new Storage(), { all: new Map([["spent", OPENS]]) }));
    expect((await room().join(9)).why).toBe(CLOSES.rests); expect((await room().join(9, false, true)).readyState).toBe(1); /* (whose line was only cut) */ const b = await g.join(2); expect(b.readyState).toBe(1);
    days.get("2027-01-10")!.all.set("spent", ENDS); for (let i = 0; i < TELLS; i++) { if (i % 10 === 0) vi.setSystemTime(Date.now() + 1000); await g.say(a, "x"); } expect(a.why).toBe(CLOSES.rests); expect(b.why).toBe(CLOSES.rests); expect((await g.join(1)).why).toBe(CLOSES.rests);
    vi.setSystemTime(new Date("2027-01-11T00:01:00Z")); expect((await g.join(1)).readyState).toBe(1); expect((await room().join(9)).readyState).toBe(1);
  });
  it("rests when it is told to, and keeps nothing but one number for the day", async () => {
    env.REST = "1"; await worker.fetch(new Request("https://rooms.example/room/AB2CD?me=" + ID(1), { headers: { origin: HOME, upgrade: "websocket" } }), env); expect(asked[0]).toContain("rests=1"); const g = room(); expect((await g.join(1, true)).why).toBe(CLOSES.rests);
    env.REST = "0"; const a = await g.join(1); await g.join(2); for (let i = 0; i < TELLS; i++) { if (i % 10 === 0) vi.setSystemTime(Date.now() + 1000); await g.say(a, '{"p":{"name":"Mira"}}'); } expect([...days.get("2027-01-10")!.all]).toEqual([["spent", TELLS / 20]]); expect(days.get("2027-01-10")!.alarm).toBeGreaterThan(Date.now());
  });
});

describe("the line over the server", () => {
  /** The browser's end of a socket. */
  class Wire { readyState = 0; bufferedAmount = 0; sent: string[] = []; onopen: (() => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null; onclose: ((e: { code: number }) => void) | null = null; constructor(readonly url: string) {} send(s: string): void { this.sent.push(s); } close(): void { this.readyState = 3; } open(): void { this.readyState = 1; this.onopen?.(); } cut(code = 1006): void { this.readyState = 3; this.onclose?.({ code }); } }
  const begin = () => { vi.useFakeTimers(); const wires: Wire[] = [], line = serverLine("wss://rooms.example", "AB2CD", (url) => { const w = new Wire(url); wires.push(w); return w as never; }); return { wires, line }; };
  it("says and hears, and does not trust what it hears to be anything", async () => {
    const { wires: [w], line } = begin(); w.open(); await vi.advanceTimersByTimeAsync(400); const l = await line as Line, heard: unknown[] = [], gone: string[] = []; l.hear((from, what) => heard.push([from, what])); l.gone((who) => gone.push(who));
    expect(w.url).toBe("wss://rooms.example/room/AB2CD?me=" + l.me); expect(l.me).toMatch(/^[a-z0-9]{12}$/); l.say({ n: 1 }); expect(w.sent).toEqual(['{"n":1}']); w.bufferedAmount = 9000; l.say({ n: 2 }); expect(w.sent.length).toBe(1);
    for (const data of ['abc {"n":3}', "abc {bad", " x", "", 7, "-abc"]) w.onmessage?.({ data }); expect(heard).toEqual([["abc", { n: 3 }]]); expect(gone).toEqual(["abc"]);
  });
  it("comes back by itself after a break with the same name, and no more once it is closed", async () => {
    const { wires, line } = begin(); wires[0].open(); await vi.advanceTimersByTimeAsync(400); const l = await line as Line; wires[0].cut(); await vi.advanceTimersByTimeAsync(300); expect(wires.length).toBe(2); expect(wires[1].url).toBe(wires[0].url + "&back=1"); wires[1].cut(); await vi.advanceTimersByTimeAsync(300); expect(wires.length).toBe(2); await vi.advanceTimersByTimeAsync(600); expect(wires.length).toBe(3);
    const why: string[] = []; l.ended!((w) => why.push(w)); wires[2].open(); l.say({ a: 1 }); expect(wires[2].sent.length).toBe(1); wires[2].cut(CLOSES.rests); await vi.advanceTimersByTimeAsync(60_000); expect(why).toEqual(["rests"]); expect(wires.length).toBe(3); l.close(); await vi.advanceTimersByTimeAsync(60_000); expect(wires.length).toBe(3);
  });
  it("says why there is no seat", async () => {
    for (const [code, what] of [[CLOSES.full, "full"], [CLOSES.rests, "rests"]] as const) { const { wires: [w], line } = begin(); w.open(); await vi.advanceTimersByTimeAsync(50); w.cut(code); expect(await line).toBe(what); vi.useRealTimers(); }
    const { wires, line } = begin(); wires[0].cut(); await vi.advanceTimersByTimeAsync(12_000); expect(await line).toBe(null); const many = wires.length; await vi.advanceTimersByTimeAsync(60_000); expect(wires.length).toBe(many);
  });
});
