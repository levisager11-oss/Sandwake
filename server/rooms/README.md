# Sandwake: where friends meet

Passes on what up to four friends say to each other while they fly together, ten short words a second from each. It is a Cloudflare
Worker (`sandwake-rooms`) with one Durable Object for each group. The game's side is `serverLine` in `src/net/line.ts`; what goes back
and forth stands at the top of `rooms.js`. The server does not know what the words mean, and nothing in the game is decided there.

## What it keeps

Nothing. No codes, no names, no words, no addresses; logs are switched off. Only one number for each day: how much has been passed on. It is
deleted two days later.

## Who gets in

Games at `*.playtoki.app` (and on this computer), with a code of five letters or figures: the game makes 33 million different ones, and one has to be told the right one. Four
seats. Of more than some 14 words a second in the long run the rest is dropped; whoever goes on like that, or says one longer than 4,096 characters, is put out.

## Cost, and rest

Made for the free plan: 100,000 requests a day for everything on the account, and twenty words count as one. A full group uses some 7,200 an hour. From
50,000 on no new group is opened until midnight UTC, from 60,000 on all rest, so that the crash sites and the servers of a dozen other games on the same
account go on.

    ./deploy.sh rest     nobody can meet any more, and the game says so; without a new version of the game
    ./deploy.sh wake

## Putting it up

    CF_ACCOUNT=<account id> CF_TOKEN=<API token with Workers rights> ./deploy.sh

It is up since 2026-12-26, with the owner's yes, at `sandwake-rooms.levisager.workers.dev`. Its address stands in `HOME` in `src/net/line.ts`, for the released build only.

## Tests

`npx vitest run tests/rooms-server.test.ts` (with stand-ins). They cannot see everything: before putting it up, run it in Cloudflare's own runtime as well (Miniflare 4).
