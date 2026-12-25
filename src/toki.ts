// Toki, where the game lives: points for its lists, and badges. Anywhere else all of this does nothing.
interface Host { score?(points: number, list?: string): void; achievement?(id: string): void }
const host = (): Host | undefined => (window as unknown as { toki?: Host }).toki;

/** The lists: the best journey (Toki's main one), today's run, and how many havens one has reached. */
export type List = "" | "today" | "havens";
export function score(points: number, list: List = ""): void { try { host()?.score?.(Math.round(points), list || undefined); } catch { /* Toki's own trouble */ } }
export function achieve(id: string): void { try { host()?.achievement?.(id); } catch { /* the same */ } }
