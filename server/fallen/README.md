# Sandwake: crash sites

A small server that remembers for one day where others came down in the daily run, so that their aircraft lie there as
wrecks. It is a Cloudflare Worker (`sandwake-fallen`) with one Durable Object for each day (UTC). The game's side is
`src/net/fallen.ts`; what goes back and forth stands at the top of `fallen.js`.

## What it keeps

For each crash: place, direction, aircraft, leg and Toki name. At most 200 a day; when there are more, those go that lie
closest to others. Two hours after the day is over an alarm deletes everything.

So that nobody fills the desert, an address can send six a day. The address itself is never kept: it is counted under a
salted number from 0 to 65535, which tens of thousands of addresses share, and that goes with the rest of the day. Logs
are switched off.

It cannot check a name or whether a crash happened. It lets through letters, digits, space, `_`, `-` and `.`, at most 20.

## Putting it up

It is up since 2026-12-24, with the owner's yes, at `https://sandwake-fallen.levisager.workers.dev`. After a change:

```bash
CF_ACCOUNT=<account id> CF_TOKEN=<API token with Workers rights> ./deploy.sh
```

Its address stands in `SERVER` in `src/net/fallen.ts`, for the released build only: builds for testing ask and tell nobody,
and invent their wrecks. It takes crashes only from games at `*.playtoki.app` (and from this computer).

## Cost

Made for the free plan (100,000 requests a day). Each run asks once for the list and sends one crash for each try. Past
the limit the server stops answering until the next day, and there are no wrecks of others: the game goes on without a word.

## Tests

`npx vitest run tests/fallen-server.test.ts` (with a stand-in for the storage).
