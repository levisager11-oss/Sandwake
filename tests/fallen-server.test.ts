import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error (plain JavaScript, as it is uploaded)
import worker, { clean, Day, house, siteOf, spread } from "../server/fallen/fallen.js";

const DAY = "2026-12-25", HOME = "https://sandwake.playtoki.app", at = (time: string): void => { vi.setSystemTime(new Date(time)); };
const crash = { x: 1200.44, z: -5300, turn: 1, craft: "swift", leg: 3, name: "Mira" };

/** Stands in for Cloudflare: storage that hands out copies, one object for each name, and an alarm that one can let ring. */
class Storage {
  readonly all = new Map<string, unknown>(); alarm = 0;
  async get(key: string): Promise<unknown> { return structuredClone(this.all.get(key)); }
  async put(key: string | Record<string, unknown>, value?: unknown): Promise<void> { for (const [k, v] of typeof key === "string" ? [[key, value]] : Object.entries(key)) this.all.set(k as string, structuredClone(v)); }
  async setAlarm(t: number): Promise<void> { this.alarm = t; }
  async deleteAll(): Promise<void> { this.all.clear(); }
}
let kept: Map<string, Storage>;
// (A new object every time, as after a nap: whatever counts has to be in the storage.)
const env = { DAYS: { idFromName: (name: string) => name, get: (name: string) => ({ fetch: (url: string, init?: RequestInit) => { if (!kept.has(name)) kept.set(name, new Storage()); return new Day({ storage: kept.get(name) }).fetch(new Request(url, init)); } }) } };
const ask = (path: string, init: RequestInit = {}, origin = HOME, ip = "203.0.113.7"): Promise<Response> => worker.fetch(new Request("https://fallen.example" + path, { ...init, headers: { origin, "cf-connecting-ip": ip } }), env);
const send = (what: unknown, day = DAY, ip?: string, origin?: string): Promise<Response> => ask("/day/" + day, { method: "POST", body: typeof what === "string" ? what : JSON.stringify(what) }, origin, ip);
const list = async (day = DAY): Promise<{ x: number; z: number; name: string }[]> => (await ask("/day/" + day)).json();

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); kept = new Map(); at(DAY + "T12:00:00Z"); });
afterEach(() => { vi.useRealTimers(); });

describe("the server of the crash sites", () => {
  it("takes a crash and tells everybody of it, and nothing more than was asked for", async () => {
    expect((await send({ ...crash, mail: "x@y.z", more: 1 })).status).toBe(204);
    expect(await list()).toEqual([{ x: 1200.4, z: -5300, turn: 1, craft: "swift", leg: 3, name: "Mira" }]);
    const r = await ask("/day/" + DAY); expect(r.headers.get("cache-control")).toBe("public, max-age=60"); expect(r.headers.get("content-type")).toBe("application/json");
    // In all that is stored there is no address, in no form in which one could read it.
    const all = JSON.stringify([...kept.get(DAY)!.all]); expect(all).not.toContain("203.0.113"); expect(all).not.toContain("x@y.z");
    expect([...kept.get(DAY)!.all.keys()].filter((k) => !/^(sites|salt|from:\d{1,5})$/.test(k))).toEqual([]);
  });

  it("only on the day itself and a few minutes round midnight", async () => {
    for (const [time, status] of [["2026-12-24T23:54:00Z", 410], ["2026-12-24T23:56:00Z", 204], ["2026-12-25T23:59:59Z", 204], ["2026-12-26T00:04:00Z", 204], ["2026-12-26T00:06:00Z", 410]] as const) { at(time); expect((await send(crash)).status, time).toBe(status); }
    for (const day of ["2026-13-01", "2026-02-30", "26-1-1", "today", DAY + "/x"]) expect((await ask("/day/" + day)).status, day).toBe(404);
  });

  it("forgets all of it two hours after the day, and wakes nobody for a day of which there is nothing", async () => {
    await send(crash); const s = kept.get(DAY)!;
    expect(new Date(s.alarm).toISOString()).toBe("2026-12-26T02:00:00.000Z");
    at("2026-12-26T01:00:00Z"); expect(await list()).toHaveLength(1);
    await new Day({ storage: s }).alarm(); expect(s.all.size).toBe(0);
    at("2026-12-26T03:00:00Z"); kept.clear();
    expect(await list()).toEqual([]); expect(await list("2031-01-01")).toEqual([]); expect(kept.size).toBe(0);
  });

  it("six from one house, however it is written, and as many again from the next one", async () => {
    for (let k = 0; k < 6; k++) expect((await send({ ...crash, x: k * 900 }, DAY, `2001:db8:1:2:${k}::9`)).status).toBe(204);
    expect((await send(crash, DAY, "2001:db8:1:2::77")).status).toBe(429);
    expect((await send(crash, DAY, "2001:db8:1:3::9")).status).toBe(204); expect(await list()).toHaveLength(7);
    expect(house("203.0.113.7")).toBe("203.0.113.7"); expect(house("2001:db8::1")).toBe("2001:db8:0:0"); expect(house("::1")).toBe("0:0:0:0"); expect(house("1:2:3:4:5:6:7:8")).toBe("1:2:3:4");
    // What it refuses for another reason does not count.
    for (let k = 0; k < 9; k++) await send({ ...crash, leg: 0 }, DAY, "198.51.100.1");
    expect((await send(crash, DAY, "198.51.100.1")).status).toBe(204);
  });

  it("nothing that is not a crash", async () => {
    const bad = ["", "nonsense", "null", "[]", '{"x":1e999}', { ...crash, x: 2e6 }, { ...crash, z: "5" }, { ...crash, turn: null }, { ...crash, craft: "ufo" }, { ...crash, leg: 41 }, { ...crash, leg: 1.5 }, { ...crash, name: "a".repeat(2000) }];
    for (const [k, b] of bad.entries()) expect((await send(b, DAY, "10.0.0." + k)).status, JSON.stringify(b).slice(0, 60)).toBe(400);
    expect(kept.size).toBe(0);
    expect(siteOf({ ...crash, turn: 7 }).turn).toBeCloseTo(7 - 2 * Math.PI, 2); expect(siteOf({ ...crash, name: undefined }).name).toBe("");
  });

  it("answers the game wherever Toki shows it, and nobody else's page", async () => {
    for (const good of [HOME, "https://preview-7.sandwake.playtoki.app", "http://127.0.0.1:5250", "http://127.0.0.1"]) { expect((await ask("/day/" + DAY, {}, good)).headers.get("access-control-allow-origin"), good).toBe(good); }
    for (const bad of ["https://playtoki.app.evil.com", "https://evilplaytoki.app", "http://sandwake.playtoki.app", "https://sandwake.playtoki.app:81", "http://127.0.0.1.evil.com", "null", ""]) {
      expect((await ask("/day/" + DAY, {}, bad)).headers.get("access-control-allow-origin"), bad).toBeNull(); expect((await send(crash, DAY, undefined, bad)).status, bad).toBe(403);
    }
    const asked = await ask("/day/" + DAY, { method: "OPTIONS" }); expect(asked.status).toBe(204); expect(asked.headers.get("access-control-allow-methods")).toContain("POST"); expect(asked.headers.get("vary")).toBe("origin");
    expect((await ask("/day/" + DAY, { method: "DELETE" })).status).toBe(405);
  });

  it("of more than two hundred it keeps those that are spread out", () => {
    // Three hundred on one heap, forty far out: all of those stay.
    const heap = Array.from({ length: 300 }, (_, k) => ({ x: Math.sin(k * 7.1) * 300, z: Math.cos(k * 3.3) * 300 })), far = Array.from({ length: 40 }, (_, k) => ({ x: 20000 + k * 4000, z: k * 1500 })), left = spread([...heap, ...far]);
    expect(left).toHaveLength(200); for (const f of far) expect(left).toContain(f);
    const least = (all: { x: number; z: number }[]): number => Math.min(...all.map((a) => Math.min(...all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.z - b.z)))));
    expect(least(left)).toBeGreaterThan(least(heap) * 3);
    expect(spread([{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 9, z: 0 }], 2)).toEqual([{ x: 0, z: 0 }, { x: 9, z: 0 }]);
  });

  it("letters of every script, and nothing one could not read", () => {
    for (const [from, to] of [["Mira", "Mira"], ["  dune   rider ", "dune rider"], ["a_b-c.d 9", "a_b-c.d 9"], ["Çağrı Ünsal", "Çağrı Ünsal"], ["Мария", "Мария"], ["砂の鳥", "砂の鳥"], ["हिन्दी", "हिन्दी"], ["<b>x</b>", "bxb"], ["Max\u202e🔥", "Max"], ["...", ""], ["\u3164\u3164", ""], ["", ""], ["x".repeat(21), ""], ["x".repeat(20), "x".repeat(20)], ["e\u0301\u0302\u0303\u0304\u0305", "é\u0302\u0303"], [7, ""]] as const) expect(clean(from), String(from)).toBe(to);
  });
});
