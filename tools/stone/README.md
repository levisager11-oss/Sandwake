# The stone of the rooms

`stone.py` makes the four kinds of stone that the rooms inside havens are built of, and writes them to `public/inside/stone-0..3.webp`:

    python3 tools/stone/stone.py

It takes one and a half minutes and needs Python with `numpy`, `scipy` and `Pillow`. `stone.py 2 look.png` makes only one of them, to look at.

Every kind is a relief of its own, worked out as one would build it: courses with stones of different lengths whose joints never meet, chipped edges and broken corners, the strokes of a flat chisel, beds and pits of the sandstone, cracks. A file holds four grey tiles side by side: slope across, slope up, height, tone. All repeat on all sides.

How they lie on a wall is told by each surface (`lay` in `src/inside/form.ts`); what is broken off the plaster, the joints of floor slabs and of carved pieces, and how deep one looks into a joint is up to the shader (`src/render/inside/room.glsl.ts`).

`coast.py` does the same for the houses in the sea (`coast-0..3.webp`): not stone but the timber of old ships, strakes, deck, limewash on strakes, and big beams. It takes one minute. Where a plank ends in the first and the third kind is known to the shader, too (`render/inside/coast.glsl.ts`): it gives every plank the paint of another ship.

`salt.py` does the same for the haven on the salt lake (`salt-0..3.webp`). Where the joints of its blocks and courses are is known to the shader, too (`COURSED` in `render/inside/salt.glsl.ts`): it gives every block a salt of its own. If a seed, a width or the number of courses is changed here, the edges and cuts there have to be written anew.

`canyon.py` does the same for the hanging village in the canyon (`canyon-0..4.webp`): the rock in its beds, old boards, mud with straw, worn clay, and the wall opposite, 256 m of it, which the shader of the canyon follows ray by ray. Which colour a bed has, and how far it stands out, both form and shader ask `src/inside/canyon/rock.ts`.

`iron.py` does the same for the ironworks of the black land and writes `iron-0..3.webp`: blocks of black lava, sooty brick, riveted plates, trodden slag. (`python3 tools/stone/iron.py 1 look.png` makes only the brick, to look at.)

`whale.py` does the same for the belly of the whale (`whale-0..3.webp`): hide, bone, salt; the second picture is no relief but tells what is in the skin when the sun stands behind it: large veins, small ones, how thick it is, old scars (`render/inside/whale.glsl.ts`). They are unpacked while somebody flies, a few rows at a time.
