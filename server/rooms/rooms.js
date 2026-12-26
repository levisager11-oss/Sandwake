// Where friends meet to fly together in Sandwake: passes on what each of them says, and nothing else.
// Runs as a Cloudflare Worker with one Durable Object for each group, see README.md beside this.
//
//   GET /room/ABCDE?me=<id>   (a web socket): one's seat in the group with this code. What one says goes to all others as "<id> <what was said>";
//                             "-<id>" means that somebody has left. Refused seats are closed at once with one of the numbers in CLOSES.
//
// Nothing is kept and nothing is written down: neither codes nor names nor what is said. Only how much has been passed on today (one number).

const CLOSES = { full: 4001, rests: 4002, much: 4003, again: 4004 };
/** Seats in a group; the longest word (characters), and how many a second somebody may say in the long run and all at once. */
const SEATS = 4, LONG = 4096, RATE = 14, BURST = 60, FLOOD = 300;
/** Whoever has not been heard for so long gives up their seat if somebody else wants it (ms). */
const QUIET = 20_000;
/** What Cloudflare gives for free in a day (requests; twenty words count as one). The crash sites and a dozen other games of the same account live on it too:
 *  from OPENS on no new group is opened, from ENDS on all of them rest until the next day (UTC). */
const FREE = 100_000, WORDS = 20;
const OPENS = 0.5 * FREE, ENDS = 0.6 * FREE;
/** A group says how much it has passed on every so many words. */
const TELLS = 1200;

const HOMES = /^(https:\/\/([a-z0-9-]+\.)+playtoki\.app|http:\/\/127\.0\.0\.1(:\d{1,5})?)$/;
const CODE = /^[A-Z0-9]{5}$/, ID = /^[a-z0-9]{12,40}$/;
const today = () => new Date().toISOString().slice(0, 10);
const counter = (env) => env.COUNT.get(env.COUNT.idFromName(today()));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), code = url.pathname.match(/^\/room\/([^/]+)$/)?.[1], me = url.searchParams.get('me') ?? '';
    if (url.pathname === '/') return new Response('Sandwake: where friends meet\n', { headers: { 'content-type': 'text/plain' } });
    if (!code || !CODE.test(code) || !ID.test(me)) return new Response(null, { status: 404 });
    // (A browser always says from which page it comes.)
    if (!HOMES.test(req.headers.get('origin') ?? '')) return new Response(null, { status: 403 });
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    // (Told to rest: then no group is even woken.)
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/?me=' + me + (env.REST === '1' ? '&rests=1' : '') + (url.searchParams.has('back') ? '&back=1' : ''), { headers: { upgrade: 'websocket' } });
  },
};

/** One group. It sleeps whenever nobody says anything, and then forgets all but the sockets themselves. */
export class Room {
  /** (For the tests. A Worker may give out nothing but functions and classes, or Cloudflare does not start it.) */
  static numbers = { CLOSES, OPENS, ENDS, TELLS };
  constructor(state, env) { this.state = state; this.env = env; this.said = 0; this.over = ''; // (the day on which it was too much)
     this.heard = new Map(); }

  async fetch(req) {
    const url = new URL(req.url), pair = new WebSocketPair(), [theirs, ours] = [pair[0], pair[1]];
    await this.join(ours, url.searchParams.get('me'), url.searchParams.has('rests'), url.searchParams.has('back'));
    return new Response(null, { status: 101, webSocket: theirs });
  }

  /** Those who are here, but not `but`. */
  others(but) { return this.state.getWebSockets().filter((ws) => ws !== but && ws.readyState === 1 && name(ws)); }

  async join(ws, me, rests = false, back = false) {
    const refuse = (why) => { ws.accept(); close(ws, why); }, here = this.others(ws), old = here.find((o) => name(o) === me);
    // Whoever is there already goes on after a break in the line; a new group is opened only while there is enough left of the day.
    if (rests || this.over === today() || !here.length && await this.spent(0) >= (back ? ENDS : OPENS)) { refuse('rests'); return; }
    if (old) { old.serializeAttachment(null); close(old, 'again'); }
    else if (here.length >= SEATS) {
      const now = Date.now(), last = (o) => this.heard.get(name(o))?.at ?? now - QUIET, quiet = here.reduce((a, b) => last(b) < last(a) ? b : a);
      if (now - last(quiet) < QUIET) { refuse('full'); return; }
      this.leave(quiet, 'full');
    }
    this.state.acceptWebSocket(ws); ws.serializeAttachment(me); this.heard.set(me, { at: Date.now(), left: BURST });
  }

  async webSocketMessage(ws, what) {
    const me = name(ws); if (!me) return;
    const now = Date.now(), h = this.heard.get(me) ?? { at: now, left: BURST };
    h.left = Math.min(BURST, h.left + (now - h.at) / 1000 * RATE) - 1; h.at = now; this.heard.set(me, h);
    if (typeof what !== 'string' || what.length > LONG || h.left < -FLOOD) { this.leave(ws, 'much'); return; }
    // (After a net has stood still all of it comes at once: too much is only dropped, as long as it does not go on.)
    if (h.left < 0) return;
    for (const o of this.others(ws)) try { o.send(me + ' ' + what); } catch { /* it is gone already */ }
    if (++this.said % TELLS === 0 && await this.spent(TELLS / WORDS) >= ENDS) { this.over = today(); for (const o of this.others(null)) this.leave(o, 'rests'); }
  }

  webSocketClose(ws) { this.leave(ws); }
  webSocketError(ws) { this.leave(ws); }

  /** Somebody goes, or has to go: the others hear of it. */
  leave(ws, why) {
    const me = name(ws); if (!me) return;
    ws.serializeAttachment(null); this.heard.delete(me); close(ws, why);
    for (const o of this.others(ws)) try { o.send('-' + me); } catch { /* the same */ }
  }

  /** Counts so many requests more, and says how many there have been today. If nobody can tell, it is as if there had been none. */
  async spent(more) { try { return Number(await (await counter(this.env).fetch('https://count/?more=' + more)).text()) || 0; } catch { return 0; } }
}

const name = (ws) => ws.deserializeAttachment() ?? '';
const close = (ws, why) => { try { ws.close(why ? CLOSES[why] : 1000, why ?? ''); } catch { /* it was closed */ } };

/** How much has been passed on in one day. Two days later it is forgotten. */
export class Count {
  constructor(state) { this.storage = state.storage; }
  async fetch(req) {
    const more = Number(new URL(req.url).searchParams.get('more')) || 0, was = await this.storage.get('spent') ?? 0;
    if (more > 0) { if (!was) await this.storage.setAlarm(Date.now() + 48 * 3_600_000); await this.storage.put('spent', was + more); }
    return new Response(String(was + more));
  }
  async alarm() { await this.storage.deleteAll(); }
}
