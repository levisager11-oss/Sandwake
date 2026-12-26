// Toki, where the game lives: points for its lists, and badges. Anywhere else all of this does nothing.
interface Host { score?(points: number, list?: string): void; achievement?(id: string): void; room?(code: string | null): void; onHost?(fn: () => void): void; onName?(fn: (name: string) => void): void }
const host = (): Host | undefined => (window as unknown as { toki?: Host }).toki;

/** The lists: the best journey (Toki's main one), today's run, how many havens one has reached, and the best journey with friends. */
export type List = "" | "today" | "havens" | "together";
export function score(points: number, list: List = ""): void { try { host()?.score?.(Math.round(points), list || undefined); } catch { /* Toki's own trouble */ } }
export function achieve(id: string): void { try { host()?.achievement?.(id); } catch { /* the same */ } }

/** The group one is in: with this Toki can bring friends into it. Null: in none. */
export function room(code: string | null): void { try { host()?.room?.(code); } catch { /* the same */ } }
/** `open` is called when somebody invites friends before there is a group; `named` with what they are called, and again when that changes. */
export function hosts(open: () => void, named: (name: string) => void): void { try { host()?.onHost?.(open); host()?.onName?.((name) => { if (typeof name === "string") named(name.trim().slice(0, 24)); }); } catch { /* the same */ } }
/** The code somebody was invited with, from the address the game was opened with. (It may be anything: only what a code can look like counts.) */
export function invited(search: string): string | null {
  const code = new URLSearchParams(search).get("room")?.trim().toUpperCase() ?? "";
  return /^[A-Z0-9]{5}$/.test(code) ? code : null;
}
