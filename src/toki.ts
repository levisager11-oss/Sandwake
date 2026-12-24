// Toki, where the game lives: points for its lists, badges, and the player's name. Anywhere else all of this does nothing.
interface Host { score?(points: number, list?: string): void; achievement?(id: string): void; name?: string | null; onName?(fn: (name: string) => void): void }
const host = (): Host | undefined => (window as unknown as { toki?: Host }).toki;

/** The lists: the best journey (Toki's main one), today's run, and how many havens one has reached. */
export type List = "" | "today" | "havens";
export function score(points: number, list: List = ""): void { try { host()?.score?.(Math.round(points), list || undefined); } catch { /* Toki's own trouble */ } }
export function achieve(id: string): void { try { host()?.achievement?.(id); } catch { /* the same */ } }
/** The player's name, "" while nobody has said it. */
export const nameNow = (): string => host()?.name ?? "";
/** Asks for the name once: it is only wanted where something carries it. */
let asked = false;
export function askName(): void { if (asked) return; asked = true; try { host()?.onName?.(() => {}); } catch { /* without a name then */ } }
