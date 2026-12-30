# 1.3.2: the big screen. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native, one session) with up to two helpers in their own worktrees for tasks 2 and 3. Steps use checkbox syntax.

**Goal:** On a computer one flies where the mouse points, strong computers get a fifth level, every device helps itself honestly, and the water on the salt looks and sounds as shallow as it is.

**Spec:** `docs/superpowers/specs/2026-12-30-alive-design.md`, section 8. **Style of the code:** as in the files around it (long lines, comments that say why, no abbreviations in what a player reads); texts in English and German in `src/ui/texts.ts`.

## Global constraints

- 60 pictures a second on the iPhone 17 and the owner's laptop; **nothing changes for phones** but the honest line in the menu and the water.
- Extreme is never chosen by itself and never offered on touch devices.
- No new shader without a run of the Windows compiler; no `Math.random` in anything friends or the daily run share.
- The keys steer as before; the old mouse stays in the menu.
- Pointer lock may be refused (Toki's frame): everything works without it.

## Review focus

1. The mouse leaves the window, or the page around the game, in the middle of a turn: the aircraft must not circle for ever.
2. The menu, the map, the photo, a sheet or the walk on foot opens while the mouse is caught: the cursor has to be back at once, and flight must not jump when it is caught again.
3. Landing with the mouse: pointing up while slow and low has to mean "set down", pointing up in a climb must not.
4. A level stored as 4 in the settings of a phone, or of an older version: it must fall back to 3, not break.
5. A held level on a screen with one pixel per CSS pixel: sharpness gives way below 1, and comes back.

## Task 1: one flies where the mouse points (session)

**Files:** create `src/input/aim.ts`, `src/flight/aiming.ts`, `tests/aiming.test.ts`, `tests/aim.test.ts`; change `src/input/index.ts`, `src/render/camera.ts`, `src/flight/landing.ts`, `src/core/types.ts`, `src/app.ts`, `src/ui/index.ts` (the ring), `src/ui/menu.ts`, `src/ui/settings.ts`, `src/ui/texts.ts`, `src/ui/style.css`.

**Interfaces**
- `aim.ts`: `interface Aim { yaw: number; pitch: number; on: boolean }`, `createAim(): { aim: Aim; move(dx: number, dy: number, per: number): void; edge(x: number, y: number, dt: number): void; reset(yaw: number, pitch: number): void }`. `move` takes CSS pixels and radians per pixel; pitch is held within ± 1.25; `edge` turns on while an uncaught mouse rests at the rim of the window (outer 8 %, up to 1.1 rad/s) and does nothing once it has left.
- `aiming.ts`: `steer(f: Flight, aim: { yaw: number; pitch: number }, c: Controls): void` sets `c.x`, `c.y` and `c.pulls` only (never beat or fold); from `guide()`.
- `Controls` gets `pulls?: number`: how far one means to hold the nose up (0 to 1), where the stick is not one's own. `helping`, `alight` read `hands.pulls ?? hands.y`.
- `Chase` gets `aim: { yaw: number; pitch: number } | null`: it looks where one points, the aircraft swings there before it.
- `Settings` gets `mouse: "aim" | "stick"`, default `"aim"`.

- [ ] Test `aiming`: for all five aircraft, from level flight at 35 m/s, aims at yaw ± 0.6, ± 2.8 and pitch - 0.7, 0, + 0.35: within 7 s the way of flight lies within 6° of the aim (pitch: as far as the aircraft can climb), no crash in free air, and at rest on the aim the roll stays below 2° and does not swing (highest `|rollRate|` in the last 2 s < 0.05).
- [ ] Test `aiming`: pointing 0.35 rad up, 8 m over flat sand, at 16 m/s, without beating, the aircraft sets down within 6 s without harm; the same while beating it does not set down.
- [ ] Test `aim`: moves add up, pitch is held, `edge` turns only at the rim and stops when the mouse has left, `reset` puts it ahead.
- [ ] Build `aim`, `steer`, `pulls`; the camera; the ring in the picture (where one points) and a small dot (where the nose points).
- [ ] Catching the mouse: with the first press in flight; let go for menu, map, photo, sheets, the title; after that the aim starts from where one flies.
- [ ] Menu row "Mouse: aim / stick" (only with a mouse), texts, README.
- [ ] Check in the real game: a flight with real mouse events through a gate of rock, a landing at a haven, the menu in between, the whole of it again without pointer lock.

## Task 2: Extreme, and honest help (helper A)

**Files:** `src/render/stage.ts`, `pacer.ts`, `sand.ts`, `smoke.ts`, `scatter/*`, `storm/*`, `race.ts`, `rocks/index.ts`, `havens/index.ts`, `places/index.ts`, `clouds.ts` (sky), `dust.ts`, `src/ui/menu.ts` (row of the levels only), `src/ui/settings.ts` (validation of `quality`), `src/ui/texts.ts`, dev pages, their tests.

- [ ] `Quality` becomes 0 to 4 everywhere levels are taken for 0 to 3 (types, arrays, buffers sized by `[3]`, texts, tests). A test fails if any table of levels has fewer than five entries.
- [ ] Values: pixels up to 8.3 million (4K) and pixel ratio 3; samples 4; mirror images 2560 across and 2048 for the aircraft; stones 1000 m; crest smoke 80; sky 4096; rocks 200,000 triangles; haven detail 400 m, haven shadow 2048; places 200 m; storm divisor 1, 110 steps; streaks 2500; dust twice as many; the aircraft's shadow 2048. The net of sand stays at 120.
- [ ] Never chosen by itself, not offered on touch; stored 4 on a touch device reads as 3.
- [ ] A held level gives way in sharpness on every device: on a screen with one pixel per CSS pixel down to 0.6 of it; and it comes back. Test with the pacer's own clock.
- [ ] The menu says it: "Ultra, a little less sharp" / "Ultra, etwas weniger scharf" while the resolution stands below full, also in Auto.
- [ ] Pictures of all lands at level 3 are unchanged, pixel by pixel; one picture of each at 4.

## Task 3: water one believes (helper B)

**Files:** `src/render/salt.glsl.ts`, `src/render/stirs.ts`, `src/render/stage.ts` (only where stirs are fed), `src/render/tracks*` if needed, `src/audio/index.ts`, `src/app.ts` (feeding steps), tests.

- [ ] On foot over water: every step makes a ring that spreads and dies, and a few drops that fly up and fall back; running makes more. Standing still: nothing moves.
- [ ] Landing and taking off on water: spray to both sides from the feet, for as long as the feet are in it.
- [ ] One sees that it is shallow: near the eye the crust shines through (cells of salt, a few centimetres deep), farther off it mirrors as today.
- [ ] Wet prints on dry crust for the first steps out of the water, they dry within 20 s.
- [ ] Sound of steps in shallow water (from what is there: `src/audio` makes its sounds itself), and of the landing.
- [ ] Budget: 0.3 ms more on the iPhone's level at most: no new pass, no loop over more than 12 rings; Windows compiler; pictures from the eye of a walker at 8, 13 and 21 o'clock, and from the air (unchanged beyond 60 m).

## Task 4: together (session)

- [ ] Merge, all tests, Windows compiler, release build in a foreign frame, test link, the owner tries it on laptop and phone, then live as 1.3.2.
