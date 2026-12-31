# 1.4, part 2: the proof. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans; tasks 2 and 3 may go to helpers in their own worktrees. Steps use checkbox syntax.

**Goal:** The three things nobody has built here before stand as bare shapes in the testing build, and the owner's phone and laptop have measured them, before anything is made beautiful.

**Spec:** `docs/superpowers/specs/2026-12-30-alive-design.md` (sections 4, 5 and "What it stands on, and what is hard").

## Global constraints

- Only in the testing build (`TESTING` in `src/ui/index.ts`): nothing of it can be reached in a release. No picture of the live game changes by a pixel.
- 60 pictures a second on the iPhone 17 and the laptop, nothing later than 50 ms, no making step longer than 4 ms.
- Everything that decides something (where the wave is, where the deck is) is a pure function of a clock and a seed: friends and the daily run will need that.
- Bare shapes, one plain material each. No detail, no sound, no text. Numbers, not beauty.
- `window.sandwake` gets a handle for each, so that Measure and the scripts can reach it.

## Review focus

1. The wave passes under a standing aircraft, a walker, a table of a haven: nobody falls through, nobody is thrown.
2. The picture and the ground one touches differ: at the crest of the wave, at the rings of the sand's net, far from the origin.
3. Taking off from the moving deck, falling off its edge, landing across its way, landing while it is far from the origin.
4. The walker on the deck while the picture rate drops to 20: they must not tremble against it.
5. The aircraft in the belly after the graphics context was lost.

## Task 1: a wave under the sand, and a bare body (session)

**Files:** create `src/world/swell.ts`, `src/render/whale/bare.ts`, `tests/swell.test.ts`; change `src/render/sand.ts` and `sand.glsl.ts` (vertex height, slope of the fragment), `src/run/run.ts` (`world.ground`), `src/app.ts` (`soil`), `src/run/sight.ts` (raiders), `src/render/stage.ts` (uniforms).

**Interfaces**
- `interface Swell { x: number; z: number; way: number; bend: number; high: number }` (metres; `way` like a heading; `bend`: curvature of its way, 1/m; `high` 0 = none).
- `swellAt(s: Swell, x: number, z: number): number` and `slopeOf(s, x, z, out: { x: number; z: number }): void`; `SWELL_GLSL`: `float swell(vec2 at)` and `vec2 swellSlope(vec2 at)` with the uniforms `uSwellA` (x, z in the scene, sin, cos), `uSwellB` (bend, high).
- Shape: a back 44 m wide, steep before (18 m), long behind (46 m), `high` up to 14 m; behind it two ridges that part at 18° and a trough between them, gone after 260 m. Nothing at all farther than 320 m from it.

- [ ] Test: `slopeOf` is the derivative of `swellAt` (differences, 400 places, 1 %); 0 beyond 320 m; continuous everywhere (no step over 0.05 m within 0.1 m).
- [ ] Test: the text of the shader, translated and evaluated in the test, gives the same height as `swellAt` within 1 cm at 400 places.
- [ ] Test: an aircraft standing on the sand is lifted and set down again by a wave that swims through under it at 16 m/s, without harm, without `liftoff`; a walker likewise.
- [ ] Build it into sand, flight, feet and raiders; with `high` 0 the shader costs one comparison and every picture is the same as before.
- [ ] The body: 112 m, 9 points of a spine, one mesh (at most 9,000 triangles for now), bent in the vertex shader; it swims half out of the wave and once jumps out of it.
- [ ] Measure: "whale" flies past it at 60 m, over it at 15 m, and through its jump.

## Task 2: a deck that flies (helper)

**Files:** create `src/world/ship-way.ts` (where it is at a time), `src/run/aboard.ts` (the ship's frame for flight and feet), `src/render/trader/bare.ts`, tests; change `src/run/run.ts`, `src/app.ts` as little as possible.

**Interfaces**
- `shipAt(seed: number, t: number, out: Pose): Pose` with `Pose { x; y; z; way; vx; vz }`: straight on at 9 m/s, 150 m over the land below (smoothed), rolling and nodding by less than 1°.
- `aboard.step(f: Flight, hands: Controls, world: World, ship: Pose, dt: number): void`: near the ship everything is reckoned from it (position and speed minus the ship's, wind minus its speed), then put back; the deck is ground there for whoever is above it. `DECK = { long: 80, wide: 26, up: 0 }`.
- `helping` and `help` work unchanged with a place in the ship's frame.

- [ ] Tests: every aircraft lands on it by the landing help from behind, from the side and from ahead, stands on it for 60 s without sliding (< 5 cm against the deck), takes off again; falling off the edge is falling; nobody lands on it from below.
- [ ] The walker walks in the ship's frame: standing still, the eye does not move against the deck by more than 1 mm from picture to picture, at 60, 30 and an uneven 20 pictures a second, 50 km from the origin.
- [ ] Bare shapes: deck, hull as a box, four bags as spheres, two pairs of wings that beat slowly: at most 12 calls.
- [ ] Measure: "ship" lands on it, walks 20 s on it, takes off.

## Task 3: one's own aircraft in a room (helper)

**Files:** create `src/inside/whale/*` as a bare house (one room 40 m long, form as in `docs/inside.md`), `src/render/inside/guests.ts` (an aircraft in a room); change `src/inside/kinds.ts`, `src/render/inside/kinds.ts`, `src/stay.ts` (a stay that begins without a gate and ends in the air).

- [ ] The aircraft one flies stands in the room, folded, lit so that it belongs there (a dim light from above, one's lamp), without a second build of its shaders at the moment one arrives: made ready beforehand, no step over 4 ms.
- [ ] A stay begins from flight (darkness, then one stands beside it) and ends in flight (darkness, then one is thrown up at 120 m with 30 m/s).
- [ ] It breathes: walls and light move with a slow heartbeat, a few centimetres.
- [ ] Tests: begins and ends as told, five times in a row, also after the context was lost; the desert's own picture is unchanged afterwards.
- [ ] Measure: "belly" goes in, turns round for 10 s, comes out.

## Task 4: together (session)

- [ ] Merge, all tests, Windows compiler, the test link, Measure's new rows; the owner measures on phone and laptop. Whatever does not hold 60 is changed here, before the beautiful one is built.
