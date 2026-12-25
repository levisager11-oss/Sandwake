import { afterEach, describe, expect, it, vi } from "vitest";
import { CRAFTS } from "../src/flight/spec";
import { cleanName, fetchFallen, madeUp, reportFallen, type Fallen } from "../src/net/fallen";
// @ts-expect-error (plain JavaScript, as it is uploaded)
import { clean, siteOf } from "../server/fallen/fallen.js";

const DAY = "2026-12-25", HERE = "https://fallen.example", one: Fallen = { x: 100, z: -200, turn: 0.5, craft: "heron", leg: 2, name: "Mira" };
const answers = (body: unknown, status = 200): ReturnType<typeof vi.fn> => { const f = vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })); vi.stubGlobal("fetch", f); return f; };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("asking for the crash sites", () => {
  it("asks nobody and tells nobody as long as there is no server", async () => {
    const f = answers([one]);
    expect(await fetchFallen(DAY)).toEqual([]); reportFallen(DAY, one);
    expect(f).not.toHaveBeenCalled();
  });
  it("takes what is right out of whatever comes", async () => {
    const f = answers([one, { ...one, craft: "ufo" }, null, 7, { ...one, x: "1" }, { ...one, x: 1e9 }, { ...one, leg: 0 }, { ...one, turn: 99 }, { ...one, name: "<img>\u202e" }, { ...one, name: 5 }]);
    expect(await fetchFallen(DAY, HERE)).toEqual([one, { ...one, name: "img" }, { ...one, name: "" }]);
    expect(f.mock.calls[0][0]).toBe(HERE + "/day/" + DAY);
    answers(Array(900).fill(one)); expect(await fetchFallen(DAY, HERE)).toHaveLength(200);
  });
  it("is an empty list whatever goes wrong, and within four seconds", async () => {
    for (const [body, status] of [["<html>", 200], [{ a: 1 }, 200], ["null", 200], [[one], 500], ["", 204]] as const) { if (status === 204) vi.stubGlobal("fetch", async () => new Response(null, { status })); else answers(body, status); expect(await fetchFallen(DAY, HERE)).toEqual([]); }
    vi.stubGlobal("fetch", async () => { throw new TypeError("offline"); }); expect(await fetchFallen(DAY, HERE)).toEqual([]);
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_: string, { signal }: RequestInit) => new Promise((_ok, no) => { signal!.addEventListener("abort", () => no(signal!.reason)); }));
    let got: Fallen[] | null = null; void fetchFallen(DAY, HERE).then((v) => { got = v; });
    await vi.advanceTimersByTimeAsync(3900); expect(got).toBeNull(); await vi.advanceTimersByTimeAsync(200); expect(got).toEqual([]);
  });
  it("tells of a crash without waiting, in words the server takes, and does not mind if nobody hears it", async () => {
    const f = answers("", 200); expect(reportFallen(DAY, one, HERE)).toBeUndefined();
    const [url, how] = f.mock.calls[0] as [string, RequestInit]; expect(url).toBe(HERE + "/day/" + DAY); expect(how.keepalive).toBe(true); expect(how.headers).toBeUndefined();
    expect(siteOf(JSON.parse(how.body as string))).toEqual(one);
    vi.stubGlobal("fetch", async () => { throw new TypeError("offline"); }); reportFallen(DAY, one, HERE);
    vi.stubGlobal("fetch", () => { throw new TypeError("blocked"); }); reportFallen(DAY, one, HERE);
    await new Promise((r) => setTimeout(r, 5));
  });
  it("reads names exactly as the server does", () => {
    for (const name of ["Mira", "  dune   rider ", "Çağrı", "砂の鳥", "हिन्दी", "a_b-c.d", "Max🔥", "...", "x".repeat(21), "e\u0301\u0302\u0303\u0304", "\u3164", "<b>", "", null, 3]) expect(cleanName(name), String(name)).toBe(clean(name));
  });
  it("makes some up for test builds: the same all day, others tomorrow, each one the server would take", () => {
    const near = Array.from({ length: 40 }, (_, k) => ({ x: k * 900, z: -k * 400 })), all = madeUp(DAY, near);
    expect(all).toEqual(madeUp(DAY, near)); expect(all).not.toEqual(madeUp("2026-12-26", near)); expect(all).toHaveLength(40);
    all.forEach((f, k) => { expect(siteOf(f)).toBeTruthy(); expect(cleanName(f.name)).toBe(f.name); const far = Math.hypot(f.x - near[k].x, f.z - near[k].z); expect(far).toBeGreaterThan(59); expect(far).toBeLessThan(241); });
    expect(new Set(all.map((f) => f.craft)).size).toBe(CRAFTS.length); expect(all.some((f) => !f.name)).toBe(true);
  });
});
