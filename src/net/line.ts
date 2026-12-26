// The line to the others: says something to all of them and hears what they say. Nothing else is known here, neither aircraft nor groups.
// What is said last counts; a word may be lost or come twice.

export interface Line {
  /** What the others know one by. Empty until it is known. */
  readonly me: string;
  say(what: object): void;
  hear(fn: (from: string, what: unknown) => void): void;
  /** Somebody has left, or is said to have left. */
  gone(fn: (who: string) => void): void;
  close(): void;
}

// --- The room of the test page: phone and laptop meet there before there is a server -------------------------------------------
interface Peer { peer: string; sameTab: boolean; kind: string; presence: Readonly<Record<string, unknown>> }
interface Change { peers: readonly Peer[]; joined: readonly Peer[]; left: readonly Peer[]; updated: readonly Peer[] }
interface Room { presence(patch: Record<string, unknown>): Promise<void>; peers(): readonly Peer[]; onPeers(fn: (c: Change) => void, bad?: (e: { code: string }) => void): () => void; leave(): Promise<void> }
interface Host { use?(name: string): Promise<unknown> }

/** Null where there is no such room (anywhere but on the test page). */
export async function pageLine(name: string): Promise<Line | null> {
  const host = (window as Window & { claude?: Host }).claude, lobby = await host?.use?.("room").catch(() => null) as { join(name: string): Promise<Room> } | null | undefined;
  const room = await lobby?.join(name).catch(() => null);
  if (!room) return null;
  let hears: (from: string, what: unknown) => void = () => {}, leaves: (who: string) => void = () => {};
  const off = room.onPeers(({ joined, updated, left }) => {
    for (const p of left) if (!p.sameTab) leaves(p.peer);
    for (const list of [joined, updated]) for (const p of list) if (!p.sameTab && p.kind === "viewer" && p.presence.w) hears(p.peer, p.presence.w);
  });
  return {
    get me() { return room.peers().find((p) => p.sameTab)?.peer ?? ""; },
    // (A word that cannot be sent is a word that was lost.)
    say(what) { room.presence({ w: what }).catch(() => {}); },
    hear(fn) { hears = fn; }, gone(fn) { leaves = fn; },
    close() { off(); room.leave().catch(() => {}); },
  };
}
