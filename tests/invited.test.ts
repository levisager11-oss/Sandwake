import { afterEach, describe, expect, it, vi } from "vitest";
import { hosts, invited, room } from "../src/toki";

describe("friends through Toki", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it("takes the code out of the address, whatever else is there", () => {
    expect(invited("?room=AB2CD")).toBe("AB2CD"); expect(invited("?lang=de&room=ab2cd")).toBe("AB2CD"); expect(invited("")).toBe(null);
    for (const odd of ["", "ABCD", "ABCDEF", "AB CD", "<b>x</b>", "ÄBCDE"]) expect(invited("?room=" + encodeURIComponent(odd))).toBe(null);
  });
  it("tells Toki the room, and hears the name; without Toki, or with an old one, nothing happens", () => {
    vi.stubGlobal("window", {}); room("AB2CD"); hosts(() => {}, () => {});
    const said: (string | null)[] = [], names: string[] = []; let open = 0;
    vi.stubGlobal("window", { toki: { room: (c: string | null) => { said.push(c); }, onHost: (fn: () => void) => fn(), onName: (fn: (n: unknown) => void) => { fn("  Kim  "); fn(7); fn("x".repeat(80)); } } });
    room("AB2CD"); room(null); hosts(() => { open++; }, (n) => { names.push(n); }); expect(said).toEqual(["AB2CD", null]); expect(open).toBe(1); expect(names).toEqual(["Kim", "x".repeat(24)]);
    vi.stubGlobal("window", { toki: { room() { throw new Error("Toki's own trouble"); } } }); expect(() => room("AB2CD")).not.toThrow();
  });
});
