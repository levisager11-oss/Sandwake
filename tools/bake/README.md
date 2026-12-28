# The light of the rooms

What light does in a room inside a haven (`src/inside`) is worked out beforehand and stands in `public/inside`. After any change to the shape or the colours of a room it has to be worked out again:

    node tools/bake/bake.mjs dunes 192 4

(the room, how many rays from every place, on how many threads; with 16 rays it takes half a minute and is good enough for a look, with 192 some ten minutes). It needs `gcc`, and Python with `numpy`, `scipy` and `Pillow`. `pack` instead of the number packs once more what the rays have found the last time.

- `bake.mjs` asks the form for its surfaces, flames and openings and hands them over.
- `bake.c` follows the light: four reflections, flames and openings looked for directly on the way. What glows by itself (`gives`: a river of iron) is looked for directly as well, from 80 cm on; nearer than that a ray meets it often enough by itself. Everything is light that falls on a surface; a white wall in the light 1 looks 1.
- `pack.py` smooths what is left of the noise, fills the borders, and writes four pictures: `light` (how bright: left all daylight but the sun, right the lamps), `hue` (the colour of both), `ways` (where both mostly come from), `sun` (what the walls throw back of the sun, for every point of the mesh and 24 places of the sun).

The game compares a sum over the surfaces with the one in the `.json`: light that belongs to another form is refused, and so does `tests/inside.test.ts`.

Beside the pictures there is `<room>.bin`: the light at places on a grid (`probes` of the room), for people and all else that moves.
