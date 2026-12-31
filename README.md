# Sandwake

Fly flapping-wing aircraft over an endless desert. A game for the browser, on phone and desktop,
made for [Toki](https://playtoki.app).

**Now:** fly from haven to haven, always ahead of a storm that never stops. Land by hand, pick one
improvement and the next way on a map, carry what the next haven lacks. Beyond the dunes lie four other lands, each with
its own way of flying, its own havens and something large to explore: the salt, the black land, the canyon and the coast. Five aircraft, each to be learned
anew: the Heron (balanced), the Swift (light, quick, fragile), the Lammer (huge, slow, lives on rising air), the
Shrike (nervous, strong, armed) and the Fulmar (glides farther than all others, made for the sea). On some legs raiders hunt the courier.
One flies them from behind, or from a cabin with working instruments, each aircraft its own.
Set down on the sand one can climb out: mend what is broken, search crashed couriers, tie the aircraft down and let the storm
roll over it, or walk with a lamp into caves and into a stranded giant.
Where a haven has a gate one can walk in: halls, people, a room to rest, a game with stones, and somewhere a tile of blue
glaze. Six tiles make one picture, and it leads down to a sea under the desert. All of it can be flown and walked with friends.
What the finished game will be is in the [design](docs/superpowers/specs/2026-12-23-sandwake-design.md);
what was decided along the way is in [decisions](docs/decisions.md).

## Steering

| | Steer | Beat | Fold and dive | Glide |
|---|---|---|---|---|
| Phone | left thumb, anywhere on the left half | hold the right thumb | pull it down | let go |
| Mouse | point: the aircraft flies there | hold left | hold right | let go |
| Keyboard | arrows or WASD | Space | Shift | let go |
| Gamepad | left stick | right trigger or A | left trigger or B | let go |

Into the cabin and out again: the button at the upper right, V, or Y on a gamepad. The Shrike lets go of a dart with the
button on the right, F, Enter, the middle button of the mouse, or X on a gamepad.

**On foot.** Pull back slowly close to the sand and the aircraft sets down. Then the button at the lower edge, E, or down on a
gamepad's cross leads out, and back in. The left thumb walks (pushed far out it runs), the right one looks round; or WASD, Shift and the mouse. Where a
ring shows in the middle, hold: the right thumb, the mouse button or E. That mends, takes, stows and ties ropes.

Beating lifts and tires the wings. A dive turns height into speed, opening the wings turns speed
back into height. Thin dust and circling birds show where warm air rises. Daring counts: low over the
sand, close past rock, along the edge of the storm.

## Working on it

```sh
npm install
npm run dev      # http://127.0.0.1:5250
npm test
npm run build    # the released game, into dist/, every path relative
```

`npm run build:test` keeps the tuning sheet and the hooks for checks. In test builds
`?quality=0` to `?quality=4` fixes the level of detail (4 on computers only); without it the game measures the device while
it loads and picks one itself, and there is a button for it. `?deeds` makes one earn the aircraft and the sails, which are all
there in test builds, and the wrecks of the daily run are invented. `?hour=20.8` begins at that hour, at its own place.

| Folder | What is in it |
|---|---|
| `src/flight` | how it flies, without any graphics: a state, the pilot's hands, a step of 1/120 s |
| `src/run` | a leg with the storm behind, its score, the journey (cargo, improvements, ways), and what one does on foot |
| `src/walk` | somebody on foot: legs, eyes, footprints, without any graphics |
| `src/world` | dunes, the four other lands, rocks, havens, crashed couriers, caves and the giant, storm, air and the hours, as plain functions of the place |
| `src/render` | the picture: ground, sky, light, storm, rocks, havens, the aircraft and their cabins, dust, camera |
| `src/inside` | the insides of the havens: rooms described once for drawing, walking and light; who lives there and what they do; the game with stones; the tiles. Drawn by `src/render/inside`, joined together in `src/stay.ts` |
| `tools/bake`, `tools/stone`, `tools/paint` | what is worked out beforehand for them: the light of every room, its stone, the paintings and the six tiles. Each has a README or says at its head how it is run |
| `tools/plates` | opens every plate in a real browser on every size of screen and says what cannot be read there |
| `src/input` | thumbs, mouse, keys and gamepad |
| `src/audio` | sound made live, with recordings from `public/audio` laid over it, and the music |
| `src/ui` | title, marks, plates, map, tuning sheet, English and German texts |

`src/course.ts` leads from leg to leg; `src/cockpit.ts` is the pilot's head; `src/app.ts` puts everything together. The pages in `dev/` show one
part at a time (storm, rocks, havens, landscape, the Heron, plates and tags).

The flight model and the ground you see read the same `height()`, so what looks like sand is sand.

Recordings and music in `public/audio` were made with ElevenLabs.

Lettering: Federo and B612, both under the SIL Open Font License. Drawing: Three.js, MIT.
