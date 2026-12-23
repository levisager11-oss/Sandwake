# Sandwake

Fly flapping-wing aircraft over an endless desert. A game for the browser, on phone and desktop,
made for [Toki](https://playtoki.app).

**Now:** the flying, tuned by its owner, over a dune sea with a moving day. No storm, no havens yet.
What the finished game will be is in the
[design](docs/superpowers/specs/2026-12-23-sandwake-design.md).

## Steering

| | Steer | Beat | Fold and dive | Glide |
|---|---|---|---|---|
| Phone | left thumb, anywhere on the left half | hold the right thumb | pull it down | let go |
| Mouse | move | hold left | hold right | let go |
| Keyboard | arrows or WASD | Space | Shift | let go |
| Gamepad | left stick | right trigger or A | left trigger or B | let go |

Beating lifts and tires the wings. A dive turns height into speed, opening the wings turns speed
back into height. Thin dust and circling birds show where warm air rises.

## Working on it

```sh
npm install
npm run dev      # http://127.0.0.1:5250
npm test
npm run build    # into dist/, every path relative
```

`npx vite build --mode release` leaves out the tuning sheet and the hooks for checks. In test builds
`?quality=0` to `?quality=3` fixes the level of detail; without it the game measures the device while
it loads and picks one itself.

| Folder | What is in it |
|---|---|
| `src/flight` | how it flies, without any graphics: a state, the pilot's hands, a step of 1/120 s |
| `src/world` | the dunes and the moving air, as plain functions of the place |
| `src/render` | the picture: ground, sky, light, the Heron, dust, camera |
| `src/input` | thumbs, mouse, keys and gamepad |
| `src/audio` | sound made live, with recordings from `public/audio` laid over it, and the music |
| `src/ui` | title, marks, tuning sheet, English and German texts |

The flight model and the ground you see read the same `height()`, so what looks like sand is sand.

Recordings and music in `public/audio` were made with ElevenLabs.

Lettering: Federo and B612, both under the SIL Open Font License. Drawing: Three.js, MIT.
