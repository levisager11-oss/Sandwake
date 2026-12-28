# Paintings and carpets

`paint.py` paints what hangs on the walls and lies on the floors of the havens and writes `public/inside/paint-0..5.webp`:

    python3 tools/paint/paint.py

It takes some two minutes and needs Python with `numpy`, `scipy` and `Pillow`. `paint.py wave look.png` paints one of them, to look at (`0`, `1`, `2` or `wave`).

Everything is drawn in metres, stroke by stroke, bent a little (no hand is a ruler), and then aged: thin coats, rubbed places, plaster that has fallen off, cracks. The great wave tells from left to right what nobody in the game ever says: there was a sea; there was a wave; the sea went away, and people walked to a door in the rock.

`tiles.py` paints the six tiles of blue glaze, one picture of three by two, and writes `public/inside/tile-0..5.webp` (with a name behind it: the whole picture, for a look). Which kind of haven has which tile stands in `src/inside/tiles.ts`.

`coast.py` paints what the houses in the sea need (`coast-paint-0..4.webp`): the great chart in four parts, and a carpet. `coast.py chart look.png` paints the chart in one piece, to look at. It uses the strokes and the ageing of `paint.py`.

`canyon.py` paints what is woven in the hanging village (`canyon-paint-0..6.webp`): the great cloth on the loom in four parts, a carpet, and, both on their side, the old hanging before the cave and the long cloth that falls open beside the winch.
