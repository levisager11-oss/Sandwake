import { afterEach, describe, expect, it } from "vitest";
import { pageLine } from "../src/net/line";

/** The room of the test page, as its description has it: one's own state goes to all, everybody hears what has changed, oneself included. */
function rooms() {
  const pages: { peer: string; presence: Record<string, unknown>; fn?: (c: object) => void }[] = [];
  const tell = (part: "joined" | "updated" | "left", who: (typeof pages)[number]): void => { for (const p of pages) { const seen = (q: (typeof pages)[number]) => ({ peer: q.peer, sameTab: q === p, kind: "viewer", presence: q.presence }); p.fn?.({ peers: pages.map(seen), joined: [], updated: [], left: [], [part]: [seen(who)] }); } };
  return (peer: string) => ({ use: async (name: string) => name === "room" ? { join: async () => { const me: (typeof pages)[number] = { peer, presence: {} }; pages.push(me); return {
    presence: async (patch: object) => { me.presence = { ...me.presence, ...patch }; tell("updated", me); }, peers: () => pages.map((q) => ({ peer: q.peer, sameTab: q === me, kind: "viewer", presence: q.presence })),
    onPeers(fn: (c: object) => void) { me.fn = fn; tell("joined", me); return () => { me.fn = undefined; }; }, leave: async () => { pages.splice(pages.indexOf(me), 1); tell("left", me); } }; } } : null });
}
const world = globalThis as unknown as { window?: object };
const joined = async (host: object | undefined) => { world.window = { claude: host }; return pageLine("x"); };
afterEach(() => { delete world.window; });

describe("the line over the test page's room", () => {
  it("carries words to the others and not back to oneself, and tells who has left", async () => {
    const at = rooms(), a = (await joined(at("a")))!, b = (await joined(at("b")))!, heardA: unknown[] = [], heardB: unknown[] = [], gone: string[] = [];
    a.hear((from, w) => heardA.push([from, w])); b.hear((from, w) => heardB.push([from, w])); a.gone((who) => gone.push(who));
    expect(a.me).toMatch(/^a~[a-z0-9]+$/); a.say({ n: 1 }); b.say({ n: 2 }); const { me } = b;
    expect(heardB).toContainEqual([a.me, { n: 1 }]); expect(heardA).toEqual([[me, { n: 2 }]]);
    b.close(); await Promise.resolve(); expect(gone).toEqual([me]);
  });
  it("whoever opens a group anew on the same page is somebody new, and the old one is gone", async () => {
    const at = rooms(), a = (await joined(at("a")))!, first = (await joined(at("b")))!, heard: string[] = [], gone: string[] = []; a.hear((from) => heard.push(from)); a.gone((who, sure) => { if (sure) gone.push(who); }); first.say({ n: 1 });
    await new Promise((r) => setTimeout(r, 5)); const again = (await joined(at("b")))!; expect(again.me).not.toBe(first.me); again.say({ n: 1 }); expect(heard.at(-1)).toBe(again.me); expect(gone).toContain(first.me);
  });
  it("is not there anywhere else", async () => { expect(await joined(undefined)).toBe(null); expect(await joined({ use: async () => null })).toBe(null); expect(await joined({ use: async () => { throw new Error("no"); } })).toBe(null); });
});
