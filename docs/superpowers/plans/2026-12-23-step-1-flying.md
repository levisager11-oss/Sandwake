# Step 1, flying only: implementation plan

> **For agentic workers:** carried out natively in one session (the owner's go covers building it).
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One Heron over endless dunes that feels great to fly on a phone and on a computer.

**Architecture:** A flight model without any screen (`src/flight`, fixed steps of 1/120 s) over a
world given by plain functions (`src/world`). The picture (`src/render`) reads the state in between
two steps. The dunes are one height function, worked out on the processor into toroidal height
textures (a geometry clipmap), so what is drawn is what you touch.

**Tech stack:** TypeScript, Vite, Three.js 0.187 (WebGL2, own shaders), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-sandwake-design.md`

## Global constraints

- 60 pictures a second on an iPhone 13 class phone; detail falls by itself.
- Works at 390x291, 320x568, 390x844, 844x390, 820x1100, 1280x760, 1920x1080. Top right 56x56 free.
- English and German, "ss" never "ß". Nothing loaded from other servers. All paths relative.
- Outside view: only a few thin marks. No pop-ups. No standard look.
- No `toki.yml` that publishes and nothing on `main` before the owner approves 1.0.

## Review focus

1. The tab is hidden or a frame takes seconds: the flight pauses or goes on smoothly, never jumps.
2. A finger leaves the screen, a call comes in, the window loses focus: the wings stop beating.
3. Flying 100 km out: no trembling picture, no broken dunes.
4. The phone is turned while flying: picture, stick and marks fit at once.
5. No WebGL2, or the graphics are lost: a plain sentence, not a black page.

## Tasks

### 1. World: dunes and air

Files: `src/world/noise.ts`, `src/world/dunes.ts`, `src/world/air.ts`; `tests/world.test.ts`

- `height(x: number, z: number): number`, metres; `normalAt(x, z, out)`; `WIND = {x, z}` (unit)
- `windAt(x, y, z, t, out: Vec3): Vec3`; `columnsNear(x, z, r): Column[]` with `{x, z, r, up}`

- [ ] Tests: same input, same height; heights within 0..170 m over 20 km; steepest slope is on the
  lee side and at most 36°; windward slopes under 22° on average; continuous (|Δh| < 0.2 m for
  0.1 m); lift over windward slopes, sinking air over lee slopes, nothing of either at 400 m; in a
  column's core the air rises at least 4 m/s; same results 100 km out.
- [ ] Implement, run, commit.

### 2. Flight model

Files: `src/flight/spec.ts` (`Spec`, `HERON`, `Tuning`), `src/flight/flight.ts`, `src/flight/wings.ts`;
`tests/flight.test.ts`

- `Controls = { x, y, beat, fold }`, x and y in -1..1 (y up = nose up), beat and fold in 0..1
- `createFlight(spec, x, y, z, heading, speed): Flight`, `step(f, controls, world, dt)`,
  `World = { ground(x, z), wind(x, y, z, t, out) }`; one-off happenings in `f.events`
- `wingPose(f, out)`: joint angles for the picture and the sound, from the beat's phase, the fold and the load

- [ ] Tests, hands off unless said (still air, flat ground, 600 m up):
  glides at 30 to 46 m/s and sinks 1.5 to 3.5 m/s; beating climbs at least 5 m/s; folding for 4 s
  gains at least 27 m/s (the drop allows 30) and loses at least 110 m; opening again after the dive climbs back at
  least 45 % of the lost height with the stick up; full stick turns 90° in 2 to 4.5 s and loses
  speed; beating from rest on the sand lifts off within 3 s; full beating seizes the wings after 9 to
  20 s and gliding frees them within 7 s; a pull-out at 100 m/s strains more than one at 50;
  near the sand it glides further than high up; a soft touch at under 6 m/s downward is no crash, 25 m/s
  is; steps of 1/60 and 1/120 end within 3 % of each other; never NaN with random controls for
  10 minutes; tuning values change the matching result in the right direction.
- [ ] Implement, tune with a printed flight log, run, commit.

### 3. Steering

Files: `src/input/stick.ts` (pure touch logic), `src/input/index.ts` (touch, mouse, keys, gamepad);
`tests/input.test.ts`

- `createTouch(width)`: `.down(id, x, y)`, `.move(id, x, y)`, `.up(id)`, `.clear()`, `.controls`
- `createInput(el): { controls, source, update(dt), clear(), dispose() }`

- [ ] Tests: left finger steers from where it lands and full at 64 px; right finger held beats,
  pulled down 34 px folds, back up beats again, let go glides; both at once; a cancelled finger lets
  go; `clear()` lets go of everything; a third finger changes nothing.
- [ ] Implement; blur, hidden tab and pointer cancel call `clear()`. Commit.

### 4. Picture: dunes, sky, light

Files: `src/render/clipmap.ts`, `src/render/sand.ts`, `src/render/sky.ts`, `src/render/light.ts`,
`src/render/post.ts`, `src/render/pacer.ts`, `src/render/index.ts`; `tests/clipmap.test.ts`, `tests/pacer.test.ts`

- Rings of cells of 1 m, 2 m, 4 m … out past 12 km. Heights in a float texture, slopes in a
  half-float texture, both wrapped round, only new rows worked out. Joins morph.
- Each ring gets its light worked out on the graphics card in turn: soft shadow of the dunes along
  the sun and open sky, so long evening shadows cost one look-up.
- Sand: ripples and grain that fade with distance, smooth slip faces, sand streaming over crests,
  glitter close by, haze from the sky behind it. Sky: scattering with dust, one small table.
- The world moves round the camera (positions relative to it), so 100 km out nothing trembles.

- [ ] Tests: new rows cover exactly what moved; ring heights equal `height()`; pacer steps down on
  slow frames and back up.
- [ ] Implement, look at pictures at dawn, noon, evening and from 3 m, 40 m, 400 m; commit.

### 5. The Heron

Files: `src/render/heron/` (`body.ts`, `wing.ts`, `tail.ts`, `skin.ts` painted surfaces, `index.ts`)

- Hull from cross-sections, canopy with a pilot, chest with the drive; arm, forearm, wrist and four
  fingers per wing with skin between them that billows with load, lets light through and folds
  along the body; tail fan; two legs that come out near the sand.
- `createHeron(): { group, update(f, pose, dt) }`

- [ ] Implement, look at it from all sides in glide, downstroke, upstroke, fold and turn; commit.

### 6. Camera, dust, sound

Files: `src/render/camera.ts`, `src/render/dust.ts`, `src/audio/index.ts`; `tests/camera.test.ts`

- [ ] Test: the camera never goes under the sand, and settles behind the aircraft; no roll or
  shaking with reduced motion.
- [ ] Camera that falls back with speed, leans into turns, drops in dives. Dust from the wings close
  to the sand, grains that rush past, dust in rising columns. Live wind, wingbeats, creaking, sand.

### 7. Page, marks, tuning sheet

Files: `index.html`, `src/main.ts`, `src/app.ts`, `src/ui/` (`marks.ts`, `title.ts`, `tune.ts`, `texts.ts`, `style.css`)

- [ ] Test: every text exists in both languages, no "ß".
- [ ] Title over a flying Heron, one tap to fly; hints fade once done; marks for speed, height,
  strain; tuning sheet with copy; crash and back in the air within 2 s; pause when hidden; commit.

### 8. Check and hand over

- [ ] Play it with real touches in Playwright at every size of the constraints; no errors in the
  console; time per frame of the flight and height work measured; review focus 1 to 5 tried.
- [ ] Push, draft pull request, private preview on Vercel, open it and check that it runs there.
