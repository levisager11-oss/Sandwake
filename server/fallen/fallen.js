// Where others came down today: the crash sites of Sandwake's daily run.
// Runs as a Cloudflare Worker with one Durable Object for each day (UTC), see README.md beside this.
//
//   GET  /day/2026-12-25   [{x, z, turn, craft, leg, name}, ...]: at most MOST, spread out over the desert
//   POST /day/2026-12-25   {x, z, turn, craft, leg, name}: only while it is that day; answers 204
//
// These six things are kept and nothing else; and how often something has come from an address, not under the address
// but under a salted number so short that some 65,000 of them share each. Two hours after the day is over all of it is deleted.

const MOST = 200, PER_ADDRESS = 6;
/** The world ends nowhere, but nobody flies farther than this from its middle in a day (m). */
const WORLD = 250_000, LEGS = 40, CRAFTS = ['heron', 'swift', 'lammer', 'shrike'];
/** No clock is quite right: so long before and after midnight a day is taken as well. And so long after it, it is forgotten (ms). */
const SLACK = 5 * 60_000, DAY = 24 * 3_600_000, FORGET = 2 * 3_600_000;
/** Longer than any message of the game (bytes). */
const LONG = 1000;

const HOMES = /^(https:\/\/([a-z0-9-]+\.)+playtoki\.app|http:\/\/127\.0\.0\.1(:\d{1,5})?)$/;

/** When a day began, or NaN if there is no such day. */
function began(day) {
  const at = Date.parse(day + 'T00:00:00Z');
  return at === at && new Date(at).toISOString().slice(0, 10) === day ? at : NaN;
}

/** Letters of any script, digits, space, _ - and . are left of a name; nothing if that is not 1 to 20 long. (The game does the same with what it gets, see src/net/fallen.ts.) */
export function clean(name) {
  if (typeof name !== 'string') return '';
  // (Some letters cannot be seen; and more than two marks on one letter are no name but a tower.)
  const s = name.normalize('NFC').replace(/[^\p{L}\p{M}\p{Nd} _.-]|[\u115f\u1160\u3164\uffa0]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/ +/g, ' ').trim();
  return [...s].length <= 20 && /[\p{L}\p{Nd}]/u.test(s) ? s : '';
}

/** A crash site as it is kept, or null if something about it cannot be. */
export function siteOf(told) {
  const { x, z, turn, craft, leg, name } = told ?? {};
  if (![x, z, turn, leg].every(Number.isFinite) || Math.abs(x) > WORLD || Math.abs(z) > WORLD) return null;
  if (!CRAFTS.includes(craft) || !Number.isInteger(leg) || leg < 1 || leg > LEGS) return null;
  return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, turn: Math.round(Math.atan2(Math.sin(turn), Math.cos(turn)) * 100) / 100, craft, leg, name: clean(name) };
}

/** Leaves at most `most`: those go first that lie closest to others. */
export function spread(sites, most = MOST) {
  const left = [...sites];
  while (left.length > most) {
    let worst = 0, least = [Infinity, Infinity];
    left.forEach((a, k) => {
      let first = Infinity, second = Infinity;
      for (const b of left) if (b !== a) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < first) { second = first; first = d; } else if (d < second) second = d; }
      // (Of the two that are nearest to each other the one goes that has another close by.)
      if (first < least[0] || (first === least[0] && second < least[1])) { least = [first, second]; worst = k; }
    });
    left.splice(worst, 1);
  }
  return left;
}

/** What somebody has sent, but never more than the start of it; null if it is too long or makes no sense. */
async function told(req) {
  if (!req.body) return null;
  const reader = req.body.getReader(), parts = [];
  let many = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((many += value.length) > LONG) { await reader.cancel(); return null; }
    parts.push(...value);
  }
  try { return JSON.parse(new TextDecoder().decode(new Uint8Array(parts))); } catch { return null; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('origin') ?? '', home = HOMES.test(origin);
    const answer = (status, body = null, more = {}) => new Response(body, { status, headers: { vary: 'origin', ...(home ? { 'access-control-allow-origin': origin } : {}), ...more } });
    const day = url.pathname.match(/^\/day\/(\d{4}-\d\d-\d\d)$/)?.[1], from = day ? began(day) : NaN, now = Date.now();
    if (url.pathname === '/') return answer(200, 'Sandwake: where others came down today\n', { 'content-type': 'text/plain' });
    if (from !== from) return answer(404);
    if (req.method === 'OPTIONS') return answer(204, null, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
    const kept = () => env.DAYS.get(env.DAYS.idFromName(day));
    if (req.method === 'GET') {
      // (No object is woken, or even made, for a day of which nothing can be there.)
      const there = now >= from - SLACK && now < from + DAY + FORGET, list = there ? await (await kept().fetch('https://day/')).text() : '[]';
      return answer(200, list, { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' });
    }
    if (req.method !== 'POST') return answer(405);
    if (!home) return answer(403);
    if (now < from - SLACK || now >= from + DAY + SLACK) return answer(410);
    const site = siteOf(await told(req));
    if (!site) return answer(400);
    const { status } = await kept().fetch('https://day/', { method: 'POST', body: JSON.stringify({ site, address: req.headers.get('cf-connecting-ip') ?? '', until: from + DAY + FORGET }) });
    return answer(status);
  },
};

/** All that is known of one day. */
export class Day {
  constructor(state) { this.storage = state.storage; }

  async fetch(req) {
    if (req.method !== 'POST') return Response.json(await this.storage.get('sites') ?? []);
    const { site, address, until } = await req.json();
    return new Response(null, { status: await this.add(site, address, until) });
  }

  async add(site, address, until) {
    let salt = await this.storage.get('salt');
    if (!salt) {
      // The first of this day: from now on it is also known when to forget it.
      salt = crypto.randomUUID();
      await this.storage.put('salt', salt);
      await this.storage.setAlarm(until);
    }
    const from = 'from:' + await number(salt + house(address)), times = await this.storage.get(from) ?? 0;
    if (times >= PER_ADDRESS) return 429;
    await this.storage.put({ [from]: times + 1, sites: spread([...(await this.storage.get('sites') ?? []), site]) });
    return 204;
  }

  async alarm() { await this.storage.deleteAll(); }
}

/** What one house has: an address of the old kind, or the first three parts of one of the new kind (many houses have all below that to themselves). */
export function house(address) {
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::').map((s) => s ? s.split(':') : []);
  return (tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head).slice(0, 3).join(':');
}
/** 0 to 65535 for a text. */
async function number(text) {
  const all = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return all[0] * 256 + all[1];
}
