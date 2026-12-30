# Paints the long wall in an abandoned haven, and writes public/inside/left-paint-0..3.webp (1024 x 512 each): python3 tools/paint/left.py [where to, for a look]
#   0-3    one picture in four parts from left to right   (18.6 x 2.3 m): people come out of the rock and climb into boats, with all they have. More and more boats; towards the end they are only drawn, not painted any more, and in the very last one a place is empty.
# The same hand has painted the great wave in the dunes (paint.py): two lights in the sky, sea like the scales of a fish, a red rock with a door. (Row 0 of the files is the lowest: v runs up.)
import os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paint as P
from paint import C, Sheet, aged, bend, curve, fish, many, scales, smooth
W, H, SX, SY = 8192, 1024, 18.6, 2.3
C.update(plaster=(0.80, 0.72, 0.57), chalk=(0.45, 0.20, 0.13), night=(0.10, 0.14, 0.235), skin=(0.42, 0.25, 0.15), bark=(0.36, 0.21, 0.11), leaf=(0.30, 0.38, 0.22))
#: The middle of the empty place, from the left (m): hidden.ts lets the footprints end there.
EMPTY = (46.4 + 48) / 106 * SX
pts = lambda p, n=26: list(map(tuple, curve(p, n)))

class Wall(Sheet):
    """Once painted (`bare` False), once only drawn, with a brush of red earth."""
    bare = False
    def poly(s, p, c, line=None, thick=0.012): super().poly(p, None if s.bare else c, ("chalk" if line or c else None) if s.bare else line, min(thick, 0.010) if s.bare else thick)
    def line(s, p, c, thick=0.012): super().line(p, "chalk" if s.bare else c, min(thick, 0.008) if s.bare else thick)
    def only(s, p, c, thick=0.006):
        """What belongs to the colours alone."""
        if not s.bare: super().line(p, c, thick)

def figure(s, x, y, h, dye, way=1, pose="walks", carries=None, scarf="lime", hem="gold", seed=0):
    """Somebody wound in cloth, `h` tall, with their feet at (x, y); `way`: to which side they go. No face, only the slit between the cloths."""
    q = lambda a, b: (x + way * a * h, y + b * h); w = 0.011 if h > 0.34 else 0.0075; lean = dict(walks=0.05, climbs=0.16, stands=0.0, sits=0.02, reaches=0.22, pulls=-0.10, waves=0.0)[pose]; g = 0.03 * np.sin(seed * 2.3)
    if pose == "sits":  # (In the boat one sees them from the waist up.)
        body = pts([q(-0.15, -0.04), q(-0.17, 0.12), q(-0.125 + lean, 0.33), q(-0.045 + lean, 0.405), q(0.055 + lean, 0.40), q(0.12 + lean, 0.31), q(0.155, 0.12), q(0.15, -0.04)], 34); neck = 0.40
    else:
        a = 0.10 if pose in ("walks", "climbs") else 0.045
        for e, b in ((1, 0.0), (-1, 0.0 if pose != "climbs" else 0.0)):  # feet
            lift = 0.20 if pose == "climbs" and e > 0 else 0.0; fx = e * a + (0.13 if lift else 0); s.poly([q(fx - 0.03, lift), q(fx + 0.085, lift), q(fx + 0.07, lift + 0.03), q(fx + 0.01, lift + 0.055), q(fx - 0.03, lift + 0.05)], "bark", "umber", w * 0.6); s.line([q(fx, lift + 0.05), q(fx * 0.6, 0.24 + lift * 0.5)], "skin", 0.045 * h)
        up = 0.16 if pose == "climbs" else 0.0
        body = pts([q(-0.145 - 0.5 * a - g, 0.115), q(-0.13, 0.32), q(-0.125 + 0.6 * lean, 0.56), q(-0.095 + lean, 0.74), q(-0.03 + lean, 0.80), q(0.05 + lean, 0.80), q(0.105 + lean, 0.73), q(0.115 + 0.6 * lean, 0.55), q(0.13 + up * 0.4, 0.34), q(0.15 + 0.6 * a + up, 0.10 + up * 0.8), q(0.05, 0.085 + 0.25 * up), q(-0.145 - 0.5 * a - g, 0.115)], 60); neck = 0.78
    s.poly(body, dye, "umber", w)
    top = lambda t: neck + t  # heights over the shoulders
    # Folds, and a border at the hem.
    if pose != "sits":
        for k in (-0.55, 0.0, 0.5): s.only(pts([q(0.10 * k + lean * 0.9, 0.70), q(0.13 * k + lean * 0.4 + 0.02, 0.42), q(0.20 * k + 0.02, 0.14 + 0.3 * up * (k > 0))], 12), "lime" if dye not in ("lime", "gold", "sand") else "umber", 0.004)
        s.only(pts([q(-0.18 - g, 0.155), q(0.0, 0.135), q(0.18 + up, 0.15 + up * 0.8)], 12), hem, 0.020 * h / 0.42); s.only(pts([q(-0.12 + 0.6 * lean, 0.52), q(0.0 + 0.6 * lean, 0.49), q(0.115 + 0.6 * lean, 0.53)], 12), hem, 0.016 * h / 0.42)
    else: s.only(pts([q(-0.15, 0.10), q(0, 0.07), q(0.15, 0.10)], 12), hem, 0.014 * h / 0.42)
    arm = lambda *p: (s.line(pts([q(*r) for r in p], 14), "umber", 0.070 * h + w), s.line(pts([q(*r) for r in p], 14), dye if not s.bare else "chalk", 0.070 * h - 0.0)) if not s.bare else s.line(pts([q(*r) for r in p], 14), "chalk", 0.008)
    hand = lambda a, b: s.disc(*q(a, b), 0.026 * h, "skin", "umber", w * 0.5)
    L = lean
    if carries == "bundle":  # on the head, one hand up to it
        arm((0.06 + L, neck - 0.05), (0.17 + L, neck + 0.05), (0.13 + L, neck + 0.25)); hand(0.12 + L, neck + 0.26)
    elif carries == "jar":  # on the shoulder
        arm((0.05 + L, neck - 0.06), (0.16 + L, neck - 0.10), (0.15 + L, neck + 0.08)); hand(0.145 + L, neck + 0.09)
    elif carries == "child":  # by the hand: whoever is small walks beside
        arm((0.05 + L, neck - 0.06), (0.16 + L, neck - 0.22), (0.25 + L, neck - 0.36)); hand(0.255 + L, neck - 0.37)
    elif carries == "baby":
        s.poly([q(0.10 + L + 0.10 * np.cos(t), neck - 0.17 + 0.065 * np.sin(t) + 0.03 * np.cos(t)) for t in np.linspace(0, 6.28, 20)], "lime", "umber", w * 0.7); s.disc(*q(0.185 + L, neck - 0.12), 0.040 * h, "skin", "umber", w * 0.6); arm((0.04 + L, neck - 0.06), (0.10 + L, neck - 0.27), (0.22 + L, neck - 0.20)); hand(0.225 + L, neck - 0.195)
    elif carries == "bird":
        arm((0.05 + L, neck - 0.05), (0.18 + L, neck - 0.10), (0.27 + L, neck + 0.02)); hand(0.27 + L, neck + 0.025); bx, by = q(0.29 + L, neck + 0.10); r = 0.085 * h; s.poly(pts([(bx - way * 1.5 * r, by - 0.15 * r), (bx - way * 0.5 * r, by - 0.45 * r), (bx + way * 0.55 * r, by - 0.2 * r), (bx + way * 0.85 * r, by + 0.65 * r), (bx + way * 1.35 * r, by + 0.72 * r), (bx + way * 0.75 * r, by + 1.05 * r), (bx + way * 0.25 * r, by + 0.55 * r), (bx - way * 1.5 * r, by - 0.15 * r)], 30), "teal", "umber", w * 0.6)
    elif carries == "lamp":
        arm((0.05 + L, neck - 0.06), (0.17 + L, neck - 0.16), (0.28 + L, neck - 0.12)); hand(0.285 + L, neck - 0.12); lx, ly = q(0.29 + L, neck - 0.26); s.line([q(0.29 + L, neck - 0.13), (lx, ly + 0.05 * h)], "umber", 0.006); s.disc(lx, ly, 0.055 * h, "gold", "umber", w * 0.7); s.disc(lx, ly, 0.025 * h, "lime")
    elif pose == "reaches": arm((0.06 + L, neck - 0.05), (0.24 + L, neck - 0.16), (0.40 + L, neck - 0.34)); hand(0.405 + L, neck - 0.345)
    elif pose == "climbs": arm((0.06 + L, neck - 0.05), (0.22 + L, neck - 0.04), (0.36 + L, neck + 0.05)); hand(0.365 + L, neck + 0.055)
    elif pose == "waves": arm((-0.04, neck - 0.05), (-0.17, neck + 0.05), (-0.22, neck + 0.24)); hand(-0.222, neck + 0.25)
    elif pose == "sits": arm((0.03, neck - 0.06), (0.13, neck - 0.17), (0.20, neck - 0.24)); hand(0.205, neck - 0.245)
    else: arm((0.02 + L, neck - 0.06), (0.09 + L, neck - 0.24), (0.14 + L, neck - 0.40)); hand(0.142 + L, neck - 0.41)
    # The head: wound round with cloth, whose end hangs down behind.
    hx = L + 0.012; s.poly(pts([q(hx - 0.085, neck + 0.02), q(hx - 0.155, neck - 0.10), q(hx - 0.20 - g, neck - 0.27), q(hx - 0.135, neck - 0.25), q(hx - 0.06, neck - 0.04)], 20), scarf, "umber", w * 0.7)
    s.poly(pts([q(hx - 0.085, neck - 0.015), q(hx - 0.105, neck + 0.10), q(hx - 0.050, neck + 0.20), q(hx + 0.035, neck + 0.212), q(hx + 0.100, neck + 0.135), q(hx + 0.090, neck + 0.02), q(hx + 0.01, neck - 0.035), q(hx - 0.085, neck - 0.015)], 40), scarf, "umber", w); s.line([q(hx + 0.012, neck + 0.108), q(hx + 0.098, neck + 0.105)], "umber", 0.030 * h); s.only(pts([q(hx - 0.095, neck + 0.075), q(hx - 0.01, neck + 0.155), q(hx + 0.07, neck + 0.175)], 10), "ochre", 0.0045); s.only(pts([q(hx - 0.09, neck + 0.03), q(hx + 0.0, neck + 0.055), q(hx + 0.09, neck + 0.045)], 10), "ochre", 0.0045)
    if carries == "bundle":
        bx, by = q(hx, neck + 0.285); s.poly([(bx + 0.20 * h * np.cos(t) * (1 + 0.10 * np.sin(3 * t + seed)), by + 0.105 * h * np.sin(t) * (1 + 0.12 * np.cos(2 * t))) for t in np.linspace(0, 6.28, 34)], ("gold", "rose", "teal", "sand")[seed % 4], "umber", w); s.line(pts([(bx - 0.19 * h, by), (bx, by + 0.03 * h), (bx + 0.19 * h, by)], 10), "umber", 0.006); s.line(pts([(bx - 0.03 * h, by - 0.10 * h), (bx + 0.01 * h, by), (bx, by + 0.11 * h)], 10), "umber", 0.006)
    if carries == "jar":
        bx, by = q(hx + 0.17, neck + 0.02); s.poly(pts([(bx - 0.035 * h, by), (bx - 0.105 * h, by + 0.10 * h), (bx - 0.085 * h, by + 0.20 * h), (bx - 0.035 * h, by + 0.255 * h), (bx - 0.05 * h, by + 0.29 * h), (bx + 0.05 * h, by + 0.29 * h), (bx + 0.035 * h, by + 0.255 * h), (bx + 0.085 * h, by + 0.20 * h), (bx + 0.105 * h, by + 0.10 * h), (bx + 0.035 * h, by), (bx - 0.035 * h, by)], 60), "madder" if dye != "madder" else "ochre", "umber", w); [s.only([(bx - k * h, by + b * h), (bx + k * h, by + b * h)], "lime", 0.006) for k, b in ((0.095, 0.13), (0.09, 0.165))]
    if carries == "child": figure(s, x + way * 0.36 * h, y, 0.56 * h, ("gold", "teal", "madder", "lime")[seed % 4], way, "walks", None, ("madder", "lime")[seed % 2], "umber", seed + 5)

DYES = ("madder", "indigo", "teal", "ochre", "umber", "blue", "rose", "leaf")
def boat(s, x, y, L, sail=True, crew=(), way=1, hull="ochre", tilt=0.0, stripe="madder", seed=0, plank=None):
    """A boat with a high stem and a high stern; `crew`: who sits in it (-1 to 1 along it), or None for an empty place."""
    c, z = np.cos(tilt), np.sin(tilt); R = lambda p: [(x + way * (c * a * L - z * b * L), y + z * a * L + c * b * L) for a, b in p]; w = 0.012 if L > 1.2 else 0.009
    if sail:
        m = 0.70 if L < 1.5 else 0.62; s.line(R([(0.02, 0.0), (0.045, m)]), "umber", 0.024 * min(1, L)); full = pts([(0.052, m - 0.015), (0.22, m - 0.045), (0.33, m - 0.16), (0.355, m * 0.52), (0.30, 0.17), (0.17, 0.195), (0.040, 0.215)], 50); s.poly(R(full), "lime", "umber", w)
        for k in range(6): t0 = 0.10 + 0.155 * k; b = m - 0.03 - t0 * (m - 0.22); reach = 0.335 * np.sin(np.pi * (0.28 + 0.52 * t0)) ** 0.8; s.only(R(pts([(0.052, b), (0.18, b - 0.018), (reach, b - 0.040)], 14)), ("madder", "indigo", "teal")[seed % 3], 0.020 * L if k % 2 else 0.010 * L)
        sx, sy = R([(0.185, m * 0.62)])[0]; s.disc(sx, sy, 0.070 * L, "gold", "umber", w * 0.7); s.disc(sx, sy, 0.044 * L, "lime", "umber", w * 0.5)
        for a, b in (((0.045, m), (0.50, 0.24)), ((0.045, m), (-0.44, 0.20)), ((0.30, 0.17), (0.10, 0.03))): s.line(R([a, b]), "umber", 0.0055)
        s.poly(R(pts([(0.045, m), (-0.03, m + 0.030), (-0.10, m + 0.012), (-0.15, m + 0.040), (-0.10, m - 0.012), (-0.03, m - 0.004), (0.045, m - 0.02)], 24)), "madder", "umber", w * 0.6)
    small = 0.46 / L if L > 1.5 else 0.40 if L > 0.9 else 0.42
    for k, who in enumerate(crew):
        if who is None: continue
        a = who if np.isscalar(who) else who[0]; kind = None if np.isscalar(who) else who[1]; px, py = R([(a, 0.035 + 0.10 * abs(a) ** 2)])[0]
        if kind in ("reaches", "stands", "waves"): figure(s, px, py - 0.10 * small * L, small * L, DYES[(k + seed) % len(DYES)], way if a < 0.2 else way, kind, None, ("lime", "gold", "rose")[(k + seed) % 3], "lime", k + seed)
        else: figure(s, px, py, small * L * (0.62 if kind == "child" else 1.0), DYES[(k * 3 + seed) % len(DYES)], way, "sits", kind if kind in ("baby", "bird", "jar") else None, ("lime", "gold", "lime", "rose")[(k + seed) % 4], ("gold", "lime")[k % 2], k + seed)
    out = pts([(-0.60, 0.33), (-0.545, 0.16), (-0.44, 0.03), (-0.25, -0.070), (0.02, -0.105), (0.28, -0.065), (0.46, 0.05), (0.555, 0.21), (0.62, 0.42)], 60); inn = pts([(0.585, 0.40), (0.515, 0.21), (0.41, 0.095), (0.24, 0.035), (0.0, 0.015), (-0.23, 0.030), (-0.40, 0.095), (-0.50, 0.19), (-0.565, 0.32)], 60); s.poly(R(out + inn), hull, "umber", w * 1.2)
    # Planks, a painted band with waves, the eye at the bow, both ends curled over.
    f = lambda t: [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) for p, q in zip(out, inn[::-1])]
    s.line(R(f(0.36)), "umber", 0.0055); band = f(0.52) + f(0.86)[::-1]; s.poly(R(band), stripe, "umber", 0.0045)
    if L > 0.9 and not s.bare: mid = f(0.69); [s.disc(*R([mid[k]])[0], 0.0095 * L + 0.001, "gold" if k % 2 else "lime") for k in range(5, 56, 2 if L > 1.5 else 3)]
    e = R([(0.475, 0.155)])[0]; s.disc(e[0], e[1], 0.026 * L, "lime", "umber", 0.0055); s.disc(e[0] + way * 0.006 * L, e[1], 0.0105 * L, "umber")
    for a, b, k in ((0.62, 0.42, 1), (-0.60, 0.33, -1)): cx, cy = R([(a - k * 0.045, b + 0.008)])[0]; s.line([(cx + way * k * (0.045 - 0.0055 * t) * L * np.cos(t), cy + (0.045 - 0.0055 * t) * L * np.sin(t)) for t in np.linspace(0, 5.6, 22)], "umber", 0.020 * L if not s.bare else 0.007); s.only([(cx + way * k * (0.045 - 0.0055 * t) * L * np.cos(t), cy + (0.045 - 0.0055 * t) * L * np.sin(t)) for t in np.linspace(0, 5.6, 22)], hull, 0.011 * L)
    for a in (-0.30, -0.10, 0.12): s.line(R([(a, 0.02), (a - 0.12, -0.21)]), "umber", 0.0085); s.poly(R([(a - 0.110, -0.165), (a - 0.095, -0.175), (a - 0.135, -0.27), (a - 0.160, -0.255)]), "bark", "umber", 0.005)
    if plank: s.poly([plank, (plank[0] + 0.02, plank[1] - 0.035), (R([(-0.40, 0.055)])[0][0], R([(-0.40, 0.055)])[0][1]), (R([(-0.40, 0.095)])[0][0], R([(-0.40, 0.095)])[0][1])], "bark", "umber", 0.009)

def scene(bare):
    s = Wall(W, H, SX, SY, "plaster"); s.bare = bare; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W * SX, (H - 1 - yy) / H * SY
    sea = lambda x: 0.50 + 0.03 * np.sin(np.asarray(x, np.float32) * 1.7) + 0.02 * np.sin(np.asarray(x, np.float32) * 0.6 + 1)
    if not bare:
        k = smooth(0.4, 2.3, Y)[..., None]; a = np.array([0.88, 0.78, 0.60]) * (1 - k) + np.array([0.85, 0.63, 0.38]) * k; dawn = np.exp(-((X - 10.2) / 5.0) ** 2 - ((Y - 0.7) / 0.8) ** 2)[..., None]; a = a + (np.array([0.90, 0.66, 0.50]) - a) * 0.55 * dawn
        # Farther out the sea is told in lines: one row of waves behind the other, up to where the sky begins.
        far = lambda x, j: 0.98 + 0.20 * j + 0.025 * np.sin(x * 1.1 + j)
        water = smooth(1.60, 1.57, Y + 0.03 * np.sin(X * 0.9)) * smooth(2.9, 4.0, X); a = a * (1 - water[..., None]) + (np.array(C["verdi"]) * 0.72 + np.array(C["lime"]) * 0.28) * water[..., None]
        for j in range(9): y0 = 0.62 + 0.115 * j; line = smooth(0.0095, 0.004, np.abs(Y - y0 - 0.020 * np.abs(np.sin(X * 5.2 + j * 1.3)))) * water; a = a + (np.array(C["teal"]) - a) * (0.75 * line)[..., None]
        s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im)
    # The two lights: they rise over the first boats, and hang low over the last ones.
    for cx, cy, r, c in ((3.62, 1.86, 0.185, "lime"), (4.18, 2.01, 0.095, "gold"), (13.25, 1.90, 0.165, "lime"), (12.75, 1.78, 0.085, "gold")):
        if bare: break
        s.disc(cx, cy, r, c, "umber", 0.011); [s.line([(cx + (r + 0.05) * np.cos(t), cy + (r + 0.05) * np.sin(t)) for t in np.linspace(b, b + 0.24, 6)], "ochre", 0.010) for b in np.arange(0, 6.2, 0.42)]
    for x, y, z in ((5.3, 1.98, 0.15), (5.62, 2.07, 0.11), (5.05, 2.08, 0.10), (9.3, 2.05, 0.13), (9.62, 1.95, 0.11), (14.6, 2.02, 0.12)): s.line([(x - z, y + 0.045), (x - z * 0.45, y + 0.075), (x, y), (x + z * 0.45, y + 0.075), (x + z, y + 0.045)], "umber", 0.011)
    # Boats far out, in two rows: the farther to the right the more there are.
    for k, (x, y, L) in enumerate(((5.0, 1.50, 0.50), (6.9, 1.55, 0.44), (8.1, 1.49, 0.52), (9.4, 1.55, 0.42), (10.35, 1.50, 0.50), (11.3, 1.56, 0.42), (12.05, 1.50, 0.50), (12.9, 1.56, 0.42), (13.7, 1.50, 0.50), (14.5, 1.56, 0.42), (15.25, 1.50, 0.48))): boat(s, x, y, L, True, (-0.24, -0.06, 0.12), 1, ("ochre", "rose", "sand")[k % 3], 0.03 * np.sin(k * 2), ("madder", "indigo", "teal")[k % 3], k)
    for k, (x, y, L) in enumerate(((6.15, 1.10, 0.92), (8.75, 1.12, 0.86), (10.05, 1.08, 0.94), (11.45, 1.13, 0.86), (12.70, 1.09, 0.94), (14.05, 1.13, 0.88), (15.35, 1.09, 0.92))): boat(s, x, y, L, True, (-0.32, (-0.16, "child"), -0.02, (0.16, "baby"), 0.31), 1, ("rose", "ochre", "sand")[k % 3], 0.035 * np.sin(k * 1.7 + 1), ("teal", "madder", "indigo")[k % 3], k + 2)
    if not bare:
        a = s.array(); near = scales(X, Y, sea, a.copy(), 5, 0.108, 0.140, ("deep", "indigo", "blue", "teal", "verdi"), "lime"); a = np.where((Y < sea(X) + 0.15)[..., None] & (X > 2.75)[..., None], near, a); s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im)
        [fish(s, *f) for f in ((5.0, 0.22, 0.30, 1, "lime"), (7.35, 0.24, 0.34, 1, "gold"), (9.0, 0.20, 0.28, -1, "lime"), (10.7, 0.22, 0.34, 1, "rose"), (12.5, 0.21, 0.30, 1, "lime"))]
    else: [s.line([(x, sea(x) + 0.02 * np.abs(np.sin(x * 11))) for x in np.linspace(13.2, 17.9, 300)], "chalk", 0.008)]
    # The rock at the left, with its door open, and everybody coming out of it: down to the shore they go one behind the other.
    if not bare:
        rock = [(-0.1, 0.05), (-0.1, 1.92), (0.30, 1.98), (0.72, 1.88), (1.05, 1.66), (1.30, 1.40), (1.46, 1.02), (1.52, 0.60), (1.60, 0.05)]; s.poly(pts(rock, 70), "madder", "umber", 0.016); s.poly(pts([(-0.1, 0.05), (-0.1, 1.74), (0.32, 1.80), (0.66, 1.70), (0.95, 1.48), (1.16, 1.22), (1.28, 0.86), (1.32, 0.05)], 60), (0.55, 0.23, 0.14)); [s.line(pts([(-0.05, 0.62 + 0.24 * j), (0.5, 0.66 + 0.24 * j), (1.36 - 0.075 * j * j, 0.60 + 0.23 * j)], 20), "madder", 0.011) for j in range(5)]
        door = [(0.36, 0.33), (0.36, 0.86)] + [(0.62 + 0.26 * np.cos(t), 0.86 + 0.30 * np.sin(t)) for t in np.linspace(np.pi, 0, 24)] + [(0.88, 0.33)]; s.poly([(0.62 + (x - 0.62) * 1.26, 0.33 + (y - 0.33) * 1.13) for x, y in door], "lime", "umber", 0.012); s.poly(door, "deep"); [s.poly([(0.18 + 0.36 * i, 1.36 + 0.07 * (i % 2)), (0.27 + 0.36 * i, 1.36 + 0.07 * (i % 2)), (0.27 + 0.36 * i, 1.50 + 0.07 * (i % 2)), (0.18 + 0.36 * i, 1.50 + 0.07 * (i % 2))], "deep", "gold", 0.008) for i in range(3)]
        s.poly(pts([(-0.1, 0.33), (0.9, 0.34), (1.7, 0.36), (2.45, 0.40), (3.00, 0.37), (3.30, 0.20), (3.42, 0.05)], 60) + [(-0.1, 0.05)], "sand", "umber", 0.012); [s.only(pts([(0.2 + j * 0.3, 0.28 - 0.06 * j), (1.4, 0.29 - 0.06 * j), (2.9, 0.27 - 0.06 * j)], 20), "ochre", 0.007) for j in range(3)]
    if not bare:
        boat(s, 4.45, 0.60, 2.05, True, ((0.34, "stands"), 0.17, (0.02, "child"), -0.10, (-0.29, "reaches")), 1, "ochre", 0.02, "madder", 1, (3.05, 0.44))
        line = ((0.66, "stands", "lamp", 0.46), (1.18, "walks", "bundle", 0.50), (1.62, "walks", "child", 0.48), (2.12, "walks", "jar", 0.50), (2.52, "walks", None, 0.42), (2.88, "climbs", "bird", 0.49)); [figure(s, x, 0.385 + 0.012 * np.sin(x * 3), h, DYES[(k * 3 + 1) % 8], 1, p, c, ("lime", "gold", "rose")[k % 3], ("gold", "lime")[k % 2], k) for k, (x, p, c, h) in enumerate(line)]
    boat(s, 7.45, 0.60, 1.85, True, ((0.35, "stands"), 0.18, (0.04, "child"), (-0.09, "baby"), -0.24, (-0.38, "waves")), 1, "rose", -0.02, "indigo", 4); boat(s, 9.75, 0.59, 1.70, True, ((0.33, "bird"), 0.18, 0.03, (-0.11, "child"), -0.23, -0.36), 1, "sand", 0.03, "teal", 6)
    boat(s, 11.95, 0.60, 1.85, True, (0.34, 0.20, (0.07, "baby"), -0.07, (-0.20, "child"), -0.33), 1, "ochre", -0.02, "madder", 3); boat(s, 14.15, 0.59, 1.75, True, (0.34, (0.20, "child"), 0.06, -0.08, (-0.22, "jar"), -0.36), 1, "rose", 0.02, "indigo", 5)
    # The last: they sit close together, somebody holds out a hand, and beside them there is room for one more.
    x0 = EMPTY - 0.075 * 2.1; boat(s, x0, 0.60, 2.1, True, (0.345, 0.225, None, (-0.075, "reaches"), (-0.19, "child"), -0.31), 1, "ochre", 0.0, "madder", 2)
    if not bare: # a border like that in the dunes
        for y0, y1, t in ((0, 0.075, 1), (SY - 0.065, SY, -1)): s.poly([(0, y0), (SX, y0), (SX, y1), (0, y1)], "madder")
        for y in (0.082, SY - 0.071): s.line([(0, y), (SX, y)], "lime", 0.010)
        for k in range(190): x = (k + 0.5) * SX / 190; s.poly([(x - 0.036, 0.012), (x + 0.036, 0.012), (x, 0.062)], "gold"); s.poly([(x - 0.036, SY - 0.010), (x + 0.036, SY - 0.010), (x, SY - 0.052)], "lime")
    else:  # lines snapped with a cord, by which whoever painted here has measured the wall
        for y in (0.082, SY - 0.071, 0.50, 1.09, 1.50): s.line([(13.0, y), (SX, y + 0.004)], "chalk", 0.005)
        for x in (15.35, 16.98, 18.10): s.line([(x, 0.05), (x + 0.006, SY - 0.05)], "chalk", 0.005)
    return s.array()

def wall():
    a, b = scene(False), scene(True); xx = np.linspace(0, SX, W)[None, :]; yy = np.linspace(SY, 0, H)[:, None]; n = many(H, W, 90, 5, 6, 0.62)
    # Where the paint ends: not all at once, the sea first, the boats later; and between the two a first thin coat.
    edge = 14.75 + 0.55 * n + 0.75 * np.sin(yy * 2.4 + 0.4); thin = smooth(1.5, 0.0, xx - edge + 1.1); full = smooth(0.12, -0.12, xx - edge + 0.55); ground = np.array(C["plaster"]) * (1 + 0.035 * many(H, W, 14, 8, 4, 0.6))[..., None]; lines = np.where(np.abs(b - np.array(C["plaster"], np.float32)).sum(-1, keepdims=True) > 0.10, b, ground)
    wash = ground + (a - ground) * 0.45; o = np.where(full[..., None] > 0.5, a, wash * thin[..., None] + ground * (1 - thin[..., None])); k = (1 - full)[..., None]; ink = np.clip(np.abs(b - np.array(C["plaster"], np.float32)).sum(-1, keepdims=True) * 1.6, 0, 1); o = o + (np.array(C["chalk"]) * (0.92 + 0.10 * n[..., None] * 0.2) - o) * ink * k * (0.95 - 0.20 * smooth(17.1, 18.4, xx)[..., None])
    # (Bare plaster shows no strokes of the brush: what `aged` will lay on there is taken off beforehand.)
    o = o / (1 + (0.050 * many(H, W, 5, 84, 3, 0.6, False, 5) * (1 - full))[..., None]); return aged(bend(o, 2.0, 80, 43), 84, 1.42)
def save(a):
    for k in range(4): Image.fromarray((np.clip(a[:, k * 2048 : (k + 1) * 2048], 0, 1) * 255).astype(np.uint8)).resize((1024, 512), Image.LANCZOS).transpose(Image.FLIP_TOP_BOTTOM).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/left-paint-%d.webp" % k), quality=84, method=6)
if __name__ == "__main__":
    a = wall(); save(a)
    if len(sys.argv) > 1: Image.fromarray((a * 255).astype(np.uint8)).save(sys.argv[1])
