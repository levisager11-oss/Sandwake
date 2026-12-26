// The line to the others: says something to all of them and hears what they say. Nothing else is known here, neither aircraft nor groups.
// What is said last counts; a word may be lost or come twice.

export interface Line {
  /** What the others know one by. Empty until it is known. */
  readonly me: string;
  say(what: object): void;
  hear(fn: (from: string, what: unknown) => void): void;
  /** Somebody's line is cut; `sure`: they have left and do not come back under this name. */
  gone(fn: (who: string, sure?: boolean) => void): void;
  /** The server has closed it for good, and why. */
  ended?(fn: (why: Refused) => void): void;
  close(): void;
}

// --- The server ----------------------------------------------------------------------------------------------------------------
/** Where the server is (wss://...). Null: there is none yet, and friends can only meet on the test page. */
const HOME: string | null = import.meta.env.MODE === "release" ? "wss://sandwake-rooms.levisager.workers.dev" : null;
/** (A build for trying it out can be told another one.) */
export const ROOMS: string | null = (import.meta.env.VITE_ROOMS as string | undefined) || HOME;
/** Why one has no seat: all four are taken; or flying together rests until tomorrow. */
export type Refused = "full" | "rests";
/** What the server says when it closes a line, see server/rooms. */
const FULL = 4001, RESTS = 4002, AGAIN = 4004;
/** How long one waits for it (ms), and before one tries again after a break: longer each time. */
const PATIENT = 9000, TRIES = [250, 800, 2000, 4000, 8000];
/** So much still waits to be sent (bytes): the net is slower than one speaks, and what is said now would only arrive too late. */
const CROWDED = 6000;
type Socket = Pick<WebSocket, "send" | "close" | "readyState" | "bufferedAmount" | "onopen" | "onmessage" | "onclose">;

/** A line over the server at `home` to everybody with the same code. Null: it cannot be reached. */
export function serverLine(home: string, code: string, open: (url: string) => Socket = (url) => new WebSocket(url)): Promise<Line | Refused | null> {
  const me = Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => (v % 36).toString(36)).join("");
  return new Promise((done) => {
    let hears: (from: string, what: unknown) => void = () => {}, leaves: (who: string) => void = () => {}, ends: (why: Refused) => void = () => {}, ws: Socket | null = null, closed = false, there = false, tried = 0, again: ReturnType<typeof setTimeout> | undefined;
    const line: Line = {
      me,
      say(what) { if (ws?.readyState === 1 && ws.bufferedAmount < CROWDED) ws.send(JSON.stringify(what)); },
      hear(fn) { hears = fn; }, gone(fn) { leaves = fn; }, ended(fn) { ends = fn; },
      close() { closed = true; clearTimeout(again); wake?.removeEventListener("visibilitychange", back); globalThis.removeEventListener?.("online", back); ws?.close(1000); ws = null; },
    };
    const end = (what: Refused | null): void => { clearTimeout(late); if (!there) { line.close(); done(what); } };
    const late = setTimeout(() => end(null), PATIENT);
    function connect(): void {
      clearTimeout(again); if (closed) return;
      const mine = ws = open(home + "/room/" + code + "?me=" + me + (there ? "&back=1" : "")); let asked = false;
      // (A seat is only sure once the server has had time to refuse it.)
      mine.onopen = () => { if (mine !== ws) return; asked = true; setTimeout(() => { if (mine !== ws || mine.readyState !== 1) return; tried = 0; if (!there && !closed) { there = true; clearTimeout(late); done(line); } }, there ? 0 : 350); };
      mine.onmessage = ({ data }) => {
        if (mine !== ws || typeof data !== "string") return;
        if (data[0] === "-") { leaves(data.slice(1)); return; }
        const cut = data.indexOf(" "); if (cut < 1) return;
        let what: unknown; try { what = JSON.parse(data.slice(cut + 1)); } catch { return; }
        hears(data.slice(0, cut), what);
      };
      mine.onclose = ({ code: why }) => {
        if (mine !== ws) return;
        ws = null; if (closed) return;
        if (!there && why === FULL) end("full"); else if (!there && why === RESTS) end("rests");
        else if (why === FULL || why === RESTS) ends(why === FULL ? "full" : "rests");
        else if (why !== AGAIN) again = setTimeout(connect, TRIES[Math.min(tried++, TRIES.length - 1)] * (asked || there ? 1 : 1.5));
      };
    }
    // A phone cuts the line when the game is put away: back as soon as somebody looks again, or the net is there again.
    const wake = globalThis.document, back = (): void => { if (closed || wake?.hidden || ws && ws.readyState < 2) return; tried = 0; connect(); };
    wake?.addEventListener("visibilitychange", back); globalThis.addEventListener?.("online", back);
    connect();
  });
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
  let hears: (from: string, what: unknown) => void = () => {}, leaves: (who: string, sure?: boolean) => void = () => {};
  // (The room gives the same page the same name again. But whoever opens a group anew is somebody new to it: so each time has a name of its own.)
  const turn = Date.now().toString(36), names = new Map<string, string>();
  const off = room.onPeers(({ joined, updated, left }) => {
    for (const p of left) if (!p.sameTab && names.has(p.peer)) { leaves(names.get(p.peer)!); names.delete(p.peer); }
    for (const list of [joined, updated]) for (const p of list) if (!p.sameTab && p.kind === "viewer" && p.presence.w) {
      const who = p.peer + "~" + (typeof p.presence.i === "string" ? p.presence.i.slice(0, 12) : ""), was = names.get(p.peer); if (was && was !== who) leaves(was, true);
      names.set(p.peer, who); hears(who, p.presence.w);
    }
  });
  return {
    get me() { const mine = room.peers().find((p) => p.sameTab)?.peer; return mine ? mine + "~" + turn : ""; },
    // (A word that cannot be sent is a word that was lost.)
    say(what) { room.presence({ w: what, i: turn }).catch(() => {}); },
    hear(fn) { hears = fn; }, gone(fn) { leaves = fn; },
    close() { off(); room.leave().catch(() => {}); },
  };
}
