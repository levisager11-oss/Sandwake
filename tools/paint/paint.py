# Paints what hangs on the walls and lies on the floors of the havens, and writes public/inside/paint-0..5.webp (1024 x 512 each): python3 tools/paint/paint.py [which] [where to, for a look]
#   0      frieze of curling waves with boats and fish, repeats sideways            (2.64 x 0.66 m)
#   1, 2   two carpets                                                              (3.5 x 2.6 m, 1.5 x 1.7 m)
#   3-5    the great wave, one picture in three parts from left to right            (17.3 x 2.4 m): the sea as it was; the wave; how the sea went away
# (Row 0 of the files is the lowest: v runs up.)
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
C = dict(ground=(0.80, 0.70, 0.53), lime=(0.90, 0.86, 0.76), indigo=(0.075, 0.125, 0.27), deep=(0.045, 0.075, 0.165), blue=(0.15, 0.28, 0.42), teal=(0.19, 0.38, 0.39), verdi=(0.38, 0.53, 0.46), ochre=(0.66, 0.40, 0.12), gold=(0.78, 0.57, 0.22), madder=(0.46, 0.12, 0.075), umber=(0.20, 0.12, 0.075), sand=(0.74, 0.56, 0.33), rose=(0.68, 0.42, 0.30))
rgb = lambda c: tuple(int(255 * v) for v in (C[c] if isinstance(c, str) else c))
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def noise(h, w, cell, seed, wrap=False, wide=1.0):
    r = np.random.default_rng(seed).standard_normal((h, w)).astype(np.float32); n = gaussian_filter(r, (cell, cell * wide), mode="wrap" if wrap else "reflect"); return n / n.std()
def many(h, w, cell, seed, octaves=5, fall=0.55, wrap=False, wide=1.0):
    s = 0; a = 1
    for k in range(octaves):
        if cell / 2 ** k < 0.6: break
        s = s + a * noise(h, w, cell / 2 ** k, seed + 31 * k, wrap, wide); a *= fall
    return s / s.std()
def bend(img, much, cell, seed, wrap=False):
    """A steady hand is no ruler."""
    h, w = img.shape[:2]; dx, dy = many(h, w, cell, seed, 3, 0.5, wrap) * much, many(h, w, cell, seed + 7, 3, 0.5, wrap) * much; y, x = np.mgrid[0:h, 0:w].astype(np.float32); xs = (x + dx) % w if wrap else x + dx
    return np.stack([map_coordinates(img[..., k], [y + dy, xs], order=1, mode="nearest") for k in range(3)], -1)
def cracks(h, w, cells, seed, wide):
    from scipy.spatial import cKDTree
    p = np.random.default_rng(seed).random((cells, 2)) * [w, h]; wx, wy = many(h, w, 60, seed + 1, 4) * 16, many(h, w, 60, seed + 2, 4) * 16; y, x = np.mgrid[0:h, 0:w]; d, _ = cKDTree(p).query(np.stack([(x + wx).ravel(), (y + wy).ravel()], -1), 2, workers=-1); e = (d[:, 1] - d[:, 0]).reshape(h, w)
    return np.exp(-(e / wide) ** 2) * smooth(0.0, 0.9, many(h, w, 90, seed + 3, 3))
def aged(a, seed, worn=1.2, wrap=False):
    """Pigment laid on by hand in thin coats, rubbed, flaked off in places, cracked, and yellowed."""
    h, w = a.shape[:2]; G = np.array(C["ground"]); brush = many(h, w, 5, seed, 3, 0.6, wrap, 5); wash = many(h, w, 70, seed + 1, 5, 0.6, wrap); lum = a.mean(-1, keepdims=True)
    a = a * (1 + 0.055 * brush[..., None] + 0.07 * wash[..., None]); a = a + (lum - a) * 0.10; thin = smooth(0.2, 2.2, many(h, w, 26, seed + 2, 5, 0.65, wrap)); a = a + (G * 0.98 - a) * (0.42 * thin)[..., None]
    off = smooth(worn, worn + 0.05, many(h, w, 48, seed + 3, 6, 0.6, wrap)); under = np.array([0.72, 0.62, 0.47]) * (1 + 0.07 * many(h, w, 4, seed + 4, 3, 0.6, wrap)[..., None]); rim = np.clip(np.gradient(gaussian_filter(off, 1.2))[0] * 5, -0.25, 0.25)
    a = a + (under - a) * off[..., None]; a = a * (1 + rim[..., None])
    if not wrap: c = cracks(h, w, max(10, int(h * w / 26000)), seed + 5, 1.5); a = a * (1 - 0.55 * c[..., None])
    return np.clip(a * np.array([1.0, 0.985, 0.95]), 0, 1)
class Sheet:
    """A sheet in metres: x to the right, y up."""
    def __init__(s, w, h, wide, high, ground): s.w, s.h, s.wide, s.high = w, h, wide, high; s.im = Image.new("RGB", (w, h), rgb(ground)); s.d = ImageDraw.Draw(s.im)
    def P(s, p): return [(x / s.wide * s.w, s.h - y / s.high * s.h) for x, y in p]
    def poly(s, p, c, line=None, thick=0.012):
        q = s.P(p); s.d.polygon(q, fill=rgb(c) if c else None)
        if line: s.d.line(q + [q[0], q[1]], fill=rgb(line), width=max(2, int(thick / s.high * s.h)), joint="curve")
    def line(s, p, c, thick=0.012): s.d.line(s.P(p), fill=rgb(c), width=max(2, int(thick / s.high * s.h)), joint="curve")
    def disc(s, x, y, r, c, line=None, thick=0.01, n=40): s.poly([(x + r * np.cos(t), y + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, n, endpoint=False)], c, line, thick)
    def array(s): return np.asarray(s.im).astype(np.float32) / 255
def curve(pts, n):
    """Smoothly through all points."""
    p = np.array(pts, float); t = np.linspace(0, len(p) - 1, n); i = np.clip(t.astype(int), 0, len(p) - 2); f = (t - i)[:, None]; a, b, c, d = p[np.maximum(i - 1, 0)], p[i], p[i + 1], p[np.minimum(i + 2, len(p) - 1)]; m0, m1 = (c - a) / 2, (d - b) / 2
    return (2 * f ** 3 - 3 * f ** 2 + 1) * b + (f ** 3 - 2 * f ** 2 + f) * m0 + (-2 * f ** 3 + 3 * f ** 2) * c + (f ** 3 - f ** 2) * m1
def person(s, x, y, h, dye, way=1, bundle=False, arm=None):
    """Somebody wound in cloth: no face."""
    s.poly([(x - 0.17 * h, y), (x + 0.19 * h, y), (x + 0.14 * h, y + 0.52 * h), (x + 0.08 * h, y + 0.76 * h), (x - 0.08 * h, y + 0.76 * h), (x - 0.13 * h, y + 0.5 * h)], dye, "umber", 0.007); s.poly([(x - 0.10 * h, y + 0.72 * h), (x + 0.11 * h, y + 0.72 * h), (x + 0.10 * h, y + 0.93 * h), (x + 0.02 * h, y + 1.0 * h), (x - 0.09 * h, y + 0.92 * h)], "lime", "umber", 0.007); s.line([(x + way * 0.02 * h, y + 0.85 * h), (x + way * 0.10 * h, y + 0.85 * h)], "umber", 0.012 * h / 0.3)
    for k in (0.2, 0.38): s.line([(x - 0.15 * h, y + k * h), (x + 0.16 * h, y + (k + 0.04) * h)], "lime", 0.006)
    if bundle: s.disc(x - way * 0.15 * h, y + 0.72 * h, 0.13 * h, "gold", "umber", 0.007)
    if arm: s.line([(x + way * 0.05 * h, y + 0.62 * h), (x + arm[0] * h, y + arm[1] * h)], dye, 0.07 * h)
def boat(s, x, y, L, tilt=0.0, way=1, people=3, sail=True, dyes=("madder", "ochre", "teal", "indigo"), dry=False):
    c, q = np.cos(tilt), np.sin(tilt); R = lambda p: [(x + way * (c * a * L - q * b * L), y + q * a * L + c * b * L) for a, b in p]
    if sail: s.line(R([(0.02, 0.06), (0.05, 0.66)]), "umber", 0.016); s.poly(R([(0.055, 0.64), (0.30, 0.50), (0.33, 0.20), (0.06, 0.24)]), "lime", "umber", 0.009); [s.line(R([(0.058, k), (0.31, k - 0.09)]), "madder", 0.012) for k in (0.55, 0.45, 0.35)]
    for k in range(people):
        a = -0.27 + 0.17 * k; p = R([(a, 0.02)])[0]; person(s, p[0], p[1], 0.20 * L if L > 0.5 else 0.24 * L, dyes[k % len(dyes)], way)
    hull = list(map(tuple, curve([(-0.56, 0.24), (-0.47, 0.05), (-0.28, -0.08), (0.02, -0.12), (0.30, -0.07), (0.49, 0.08), (0.60, 0.33)], 40))) + list(map(tuple, curve([(0.545, 0.30), (0.44, 0.10), (0.25, 0.025), (0.0, 0.0), (-0.26, 0.02), (-0.43, 0.09), (-0.52, 0.22)], 40)))
    s.poly(R(hull), "ochre" if not dry else "rose", "umber", 0.011); s.line(R(list(map(tuple, curve([(-0.50, 0.13), (-0.28, -0.02), (0.0, -0.05), (0.27, -0.015), (0.52, 0.17)], 40)))), "madder", 0.014); s.disc(*R([(0.44, 0.07)])[0], 0.022 * L + 0.006, "lime", "umber", 0.006)
    if not dry:
        for a in (-0.20, 0.0, 0.18): s.line(R([(a, 0.0), (a - 0.13, -0.24)]), "umber", 0.010)
def fish(s, x, y, L, way=1, c="lime"):
    q = lambda p: [(x + way * a * L, y + b * L) for a, b in p]; body = list(map(tuple, curve([(-0.5, 0), (-0.15, 0.15), (0.2, 0.17), (0.5, 0)], 20))) + list(map(tuple, curve([(0.5, 0), (0.2, -0.15), (-0.15, -0.13), (-0.5, 0)], 20)))
    s.poly(q([(-0.42, 0), (-0.68, 0.19), (-0.60, 0), (-0.68, -0.17)]), c, "deep", 0.008); s.poly(q(body), c, "deep", 0.009); s.disc(x + way * 0.31 * L, y + 0.03 * L, 0.028 * L + 0.004, "deep")
    for a in (-0.18, -0.02, 0.13): s.line(q([(a, 0.11), (a + 0.05, 0), (a, -0.10)]), "blue", 0.008)
def scales(X, Y, top, a, rows, step, r, ink, rim):
    """Rows of water like the scales of a fish, each in front of the one behind it: `top(x)` is how high the sea stands."""
    for j in range(rows):
        base = top(X) - 0.02 - j * step; i = np.floor(X / (2 * r) + 0.5 * (j % 2)); cx = (i + 0.5 - 0.5 * (j % 2)) * 2 * r; d = np.hypot(X - cx, (Y - (top(cx) - 0.02 - j * step) + r) * 1.0) / r; on = (d < 1) | (Y < base - r); ring = np.clip((d * 5).astype(int), 0, 4); lay = np.array([C[k] for k in (ink if j % 2 else ink[::-1])], np.float32)[ring]; edge = smooth(0.90, 0.94, d) * (d < 1); thin = smooth(0.03, 0.0, np.abs((d * 5) % 1 - 0.02) / 5) * 0.6
        lay = lay * (1 - thin[..., None]) + np.array(C[rim]) * thin[..., None]; lay = lay * (1 - edge[..., None]) + np.array(C[rim]) * edge[..., None]; a[:] = np.where(on[..., None], lay, a)
    return a

def frieze():
    W, H, SX, SY = 2048, 1024, 2.64, 0.66; s = Sheet(W, H, SX, SY, "ground"); n = 4; L = SX / n
    for e in (-1, 0, 1):
        for k in range(n):  # a wave runs, curls over and runs on into the next
            x = (k + e * n) * L; out = curve([(0, 0.10), (0.22, 0.15), (0.40, 0.33), (0.50, 0.47), (0.66, 0.53), (0.82, 0.46), (0.86, 0.33), (0.76, 0.25), (0.66, 0.29), (0.67, 0.36), (0.73, 0.37)], 90); inn = curve([(1.0, 0.10), (0.80, 0.13), (0.62, 0.19), (0.555, 0.30), (0.60, 0.405), (0.70, 0.445), (0.785, 0.41), (0.80, 0.34), (0.755, 0.30), (0.71, 0.315), (0.73, 0.355)], 90)
            for i, c in enumerate(("indigo", "blue", "teal", "lime")):
                f0, f1 = i / 4, 1; a = out + (inn - out) * f0; s.poly([(x + p[0] * L, p[1]) for p in a] + [(x + p[0] * L, p[1]) for p in inn[::-1]], c, "deep" if i == 0 else None, 0.008)
            for f in (0.12, 0.62): s.line([(x + p[0] * L, p[1]) for p in (out + (inn - out) * f)[:74]], "lime", 0.005)
            for q in range(5): t = 40 + q * 7; p = out[t]; s.disc(x + p[0] * L, p[1] + 0.022, 0.011, "lime", "deep", 0.004)
            if k % 2 == 0: boat(s, x + 0.14 * L, 0.235, 0.24, 0.06, 1, 2, False)
            else: fish(s, x + 0.17 * L, 0.27, 0.15, 1, "gold")
    for y, c, t in ((0.045, "madder", 0.022), (0.615, "madder", 0.022), (0.078, "umber", 0.006), (0.582, "umber", 0.006)): s.line([(-0.1, y), (SX + 0.1, y)], c, t)
    for k in range(44): x = (k + 0.5) * SX / 44; s.disc(x, 0.598, 0.0055, "umber"); s.disc(x, 0.062, 0.0055, "umber")
    return aged(bend(s.array(), 2.2, 60, 11, True), 20, 1.05, True)

def wave():
    W, H, SX, SY = 6144, 1024, 17.28, 2.4; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W * SX, (H - 1 - yy) / H * SY
    # The sky: lime and ochre, darker towards the wave.
    k = smooth(0.4, 2.4, Y)[..., None]; a = np.array([0.86, 0.76, 0.58]) * (1 - k) + np.array([0.83, 0.62, 0.37]) * k; dark = np.exp(-((X - 8.3) / 3.1) ** 2)[..., None] * k; a = a * (1 - 0.42 * dark) + np.array([0.34, 0.27, 0.27]) * 0.42 * dark
    s = Sheet(W, H, SX, SY, "ground"); s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im)
    s.disc(3.0, 1.93, 0.21, "lime", "umber", 0.012); s.disc(3.62, 2.07, 0.115, "gold", "umber", 0.010); s.disc(13.7, 1.92, 0.21, "lime", "umber", 0.012); s.disc(13.05, 1.80, 0.115, "gold", "umber", 0.010)
    for r in (0.27, 0.32): [s.line([(cx + r * np.cos(t), 1.925 + r * np.sin(t)) for t in np.linspace(b, b + 0.22, 6)], "ochre", 0.010) for cx in (3.0, 13.7) for b in np.arange(0, 6.2, 0.42)]
    rnd = np.random.default_rng(5)
    for _ in range(46): x, y = rnd.uniform(0.2, 17.1), rnd.uniform(1.5, 2.25); (abs(x - 8.4) < 2.4) or s.disc(x, y, rnd.uniform(0.008, 0.017), "madder")
    for x, y, z in ((5.1, 1.80, 0.17), (5.42, 1.93, 0.13), (5.75, 1.76, 0.12), (4.72, 2.02, 0.12), (11.9, 2.0, 0.15), (12.3, 1.86, 0.12), (15.3, 2.05, 0.13)): s.line([(x - z, y + 0.045), (x - z * 0.45, y + 0.075), (x, y), (x + z * 0.45, y + 0.075), (x + z, y + 0.045)], "umber", 0.013)
    # Dry land on the right: dunes, one behind the other, and rock with a door.
    for b, c in ((0.92, "rose"), (0.70, "sand"), (0.48, "gold")): p = [(x, 0.10 + b * (0.55 + 0.30 * np.sin(x * 1.25 + b * 9) + 0.15 * np.sin(x * 2.6 + b * 5)) * float(smooth(11.6, 13.4, np.float64(x)))) for x in np.linspace(11, 17.3, 160)]; s.poly(p + [(17.3, 0), (11, 0)], c, "umber", 0.010); [s.line([(q[0], q[1] - 0.045 * j - 0.02) for q in p[60 + j * 4:150 - j * 5]], "ochre", 0.007) for j in range(1, 4)]
    rock = [(15.55, 0.05), (15.62, 0.62), (15.80, 1.12), (15.98, 1.34), (16.25, 1.62), (16.62, 1.70), (16.95, 1.62), (17.32, 1.70), (17.32, 0.05)]; s.poly(rock, "madder", "umber", 0.014); s.poly([(15.66, 0.05), (15.76, 0.66), (15.95, 1.06), (16.3, 1.40), (16.62, 1.50), (17.32, 1.46), (17.32, 0.05)], (0.55, 0.23, 0.14), None); [s.line([(15.72 + 0.09 * j, 0.32 + 0.23 * j), (16.3, 0.36 + 0.24 * j), (17.3, 0.34 + 0.24 * j)], "madder", 0.011) for j in range(5)]
    door = [(16.42, 0.10), (16.42, 0.42)] + [(16.60 + 0.18 * np.cos(t), 0.42 + 0.20 * np.sin(t)) for t in np.linspace(np.pi, 0, 20)] + [(16.78, 0.10)]; s.poly([(16.60 + (x - 16.60) * 1.25, 0.10 + (y - 0.10) * 1.13) for x, y in door], "lime", "umber", 0.010); s.poly(door, "deep"); s.disc(16.60, 0.36, 0.028, "gold", "madder", 0.008); [s.poly([(16.0 + 0.42 * i, 0.98 + 0.1 * (i % 2)), (16.08 + 0.42 * i, 0.98 + 0.1 * (i % 2)), (16.08 + 0.42 * i, 1.09 + 0.1 * (i % 2)), (16.0 + 0.42 * i, 1.09 + 0.1 * (i % 2))], "deep", "gold", 0.007) for i in range(3)]
    a = s.array()
    # The sea, high on the left, sinking to the right until nothing is left of it.
    def top(x): x = np.asarray(x, np.float32); return 0.98 + 0.075 * np.sin(x * 1.9) - 0.42 * np.exp(-((x - 6.55) / 0.75) ** 2) + 0.10 * np.exp(-((x - 10.9) / 0.8) ** 2) - 1.05 * smooth(10.9, 14.6, x)
    sea = scales(X, Y, top, a.copy(), 9, 0.125, 0.165, ("deep", "indigo", "blue", "teal", "verdi"), "lime"); a = np.where((Y < top(X) + 0.18)[..., None], sea, a)
    s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im)
    boat(s, 1.35, 0.99, 1.05, 0.05, 1, 3); boat(s, 2.95, 0.93, 0.72, -0.07, 1, 3, False); boat(s, 4.45, 0.98, 1.0, 0.08, 1, 3); [fish(s, *f) for f in ((0.75, 0.42, 0.42, 1, "lime"), (2.15, 0.30, 0.52, 1, "gold"), (3.55, 0.45, 0.36, -1, "lime"), (4.85, 0.32, 0.48, 1, "rose"), (5.75, 0.22, 0.32, 1, "lime"), (1.45, 0.17, 0.30, -1, "rose"), (3.05, 0.14, 0.30, 1, "lime"))]
    # The wave: from its back to its hollow face in bands that all run up and over.
    back = curve([(12.1, 0.62), (11.2, 1.02), (10.3, 1.52), (9.45, 1.96), (8.55, 2.21), (7.70, 2.20), (7.02, 1.99), (6.62, 1.66), (6.60, 1.40)], 220); face = curve([(8.05, 0.30), (8.42, 0.55), (8.62, 0.92), (8.60, 1.30), (8.36, 1.58), (7.95, 1.72), (7.50, 1.72), (7.05, 1.60), (6.72, 1.42)], 220); bands = ("deep", "indigo", "blue", "indigo", "teal", "indigo", "blue", "deep", "blue", "verdi", "teal", "lime")
    foot = curve([(12.1, 0.0), (8.05, 0.0)], 30); s.poly(list(map(tuple, back)) + list(map(tuple, face[::-1])) + [(8.0, 0.0), (12.3, 0.0)], "indigo", "deep", 0.02); f = np.linspace(0, 1, len(bands) + 1)
    for i, c in enumerate(bands): p, q = back + (face - back) * f[i], back + (face - back) * f[i + 1]; s.poly(list(map(tuple, p)) + list(map(tuple, q[::-1])), c); s.line(list(map(tuple, p)), "lime" if i % 3 == 0 else "deep", 0.012 if i % 3 == 0 else 0.007)
    for i in (1, 4, 7):  # between them dots, and the teeth of a comb
        m = back + (face - back) * (f[i] + f[i + 1]) / 2
        for t in range(6, 205, 7): (s.disc(m[t][0], m[t][1], 0.018, "lime") if i != 4 else s.poly([(m[t][0] - 0.03, m[t][1] - 0.025), (m[t][0] + 0.03, m[t][1] - 0.02), (m[t][0], m[t][1] + 0.035)], "gold"))
    a = s.array(); front = scales(X, Y, lambda x: 0.36 + 0.05 * np.sin(np.asarray(x) * 2.3) + 0.0 * np.asarray(x), a.copy(), 4, 0.115, 0.165, ("deep", "indigo", "blue", "teal", "verdi"), "lime"); m = (Y < 0.36 + 0.05 * np.sin(X * 2.3) + 0.16) & (X > 7.4) & (X < 12.4) & (Y < top(X) + 0.1); a = np.where(m[..., None], front, a)
    s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im)
    # Foam: along the crest it breaks into claws, and from them drops fly.
    for t in list(range(96, 220, 9)) + list(range(100, 220, 9)):
        p, q = back[t], back[min(219, t + 1)] - back[max(0, t - 1)]; l = np.hypot(*q); n = np.array([q[1], -q[0]]) / l; g = (t - 92) / 128; R = (0.040 + 0.055 * g) * rnd.uniform(0.75, 1.35)
        # (A tuft that rolls over: a round back, and out of it two or three fingers that bend forwards.)
        w = p - n * R * 0.35; s.poly([(w[0] + R * k * np.cos(b), w[1] + R * k * np.sin(b)) for b in np.linspace(0, 6.1, 16) for k in (1 + 0.16 * np.sin(b * 3 + t),)], "lime", "indigo", 0.007)
        for j in range(3): u = p - n * R * (0.9 + 0.35 * j) + q / l * R * (0.5 * j - 0.3); s.line([tuple(u), tuple(u - n * R * 0.55 + q / l * R * 0.45), tuple(u - n * R * 0.60 + q / l * R * 1.05), tuple(u - n * R * 0.15 + q / l * R * 1.30)], "indigo", 0.022); s.line([tuple(u), tuple(u - n * R * 0.55 + q / l * R * 0.45), tuple(u - n * R * 0.60 + q / l * R * 1.05), tuple(u - n * R * 0.15 + q / l * R * 1.30)], "lime", 0.013)
    for _ in range(95): t = rnd.integers(130, 219); p = back[t] + rnd.normal(0, 0.12, 2) + np.array([-0.20 - 0.32 * rnd.random(), 0.05 - 0.40 * rnd.random()]); s.disc(p[0], p[1], rnd.uniform(0.007, 0.021), "lime", "blue", 0.005)
    boat(s, 6.95, 0.72, 0.92, -0.30, -1, 3, False); boat(s, 10.15, 1.72, 0.62, -0.42, 1, 2, False)  # (one goes under it, one has come over)
    # The sea goes: a last boat afloat, others lie on the sand, and everybody walks to the door in the rock, but for one who looks back.
    boat(s, 12.15, 0.72, 0.72, -0.06, 1, 2, False); boat(s, 13.55, 0.40, 0.86, 0.16, 1, 0, False, dry=True); boat(s, 14.75, 0.22, 0.70, -0.20, -1, 0, False, dry=True); [s.line([(13.0 + 0.32 * k, 0.16 + 0.02 * (k % 3)), (13.16 + 0.32 * k, 0.17 + 0.02 * (k % 3))], "umber", 0.008) for k in range(8)]
    for x, h, d, b in ((14.12, 0.36, "indigo", True), (14.42, 0.34, "madder", False), (15.18, 0.36, "teal", True), (15.42, 0.27, "ochre", False), (15.72, 0.37, "indigo", True), (16.08, 0.35, "madder", True)): person(s, x, 0.10 + (0.10 if x < 14.6 else 0.02), h, d, 1, b)
    person(s, 12.95, 0.30, 0.38, "umber", -1, False, (-0.36, 0.80))
    # Borders: above a row of teeth, below waves that have become a pattern.
    s.poly([(0, 0), (SX, 0), (SX, 0.085), (0, 0.085)], "madder"); s.poly([(0, SY), (SX, SY), (SX, SY - 0.07), (0, SY - 0.07)], "madder"); [s.line([(0, y), (SX, y)], "lime", 0.010) for y in (0.090, SY - 0.075)]
    for k in range(180): x = (k + 0.5) * SX / 180; s.poly([(x - 0.036, 0.015), (x + 0.036, 0.015), (x, 0.068)], "gold"); s.poly([(x - 0.036, SY - 0.012), (x + 0.036, SY - 0.012), (x, SY - 0.056)], "lime")
    return aged(bend(s.array(), 2.6, 80, 41), 60, 1.32)

def hook(s, x, y, L, turn, c, line="umber", flip=1):
    """A wave that curls over, as in every border of this coast: L long, turned by `turn`."""
    out = curve([(-0.55, -0.20), (-0.30, -0.14), (-0.08, 0.06), (0.06, 0.27), (0.24, 0.34), (0.40, 0.24), (0.43, 0.07), (0.33, -0.04), (0.20, -0.01), (0.19, 0.09), (0.26, 0.12)], 60); inn = curve([(0.55, -0.20), (0.28, -0.19), (0.12, -0.08), (0.09, 0.06), (0.16, 0.18), (0.26, 0.20), (0.33, 0.13), (0.32, 0.05), (0.27, 0.03), (0.25, 0.06), (0.26, 0.12)], 60)
    q = [(a * flip, b) for a, b in list(map(tuple, out)) + list(map(tuple, inn[::-1]))]; C_, S_ = np.cos(turn), np.sin(turn); s.poly([(x + L * (a * C_ - b * S_), y + L * (a * S_ + b * C_)) for a, b in q], c, line, 0.006)
def flower(s, x, y, r, c, heart, n=8, line="umber"):
    s.poly([(x + r * (0.74 + 0.26 * np.cos(n * t)) * np.cos(t), y + r * (0.74 + 0.26 * np.cos(n * t)) * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 96, endpoint=False)], c, line, 0.006); s.disc(x, y, r * 0.40, heart, line, 0.005)
def carpet(which):
    """Drawn by whoever knotted it, with the round lines of the coast; the single knots come from the graphics card (room.glsl.ts), which knows how near one is."""
    W, H = 2048, 1024; SX, SY = ((3.5, 2.6), (1.5, 1.7))[which]; field, edge, band = (("madder", "indigo", "teal"), ("indigo", "madder", "ochre"))[which]; s = Sheet(W, H, SX, SY, "umber")
    def frame(d, c): s.poly([(d, d), (SX - d, d), (SX - d, SY - d), (d, SY - d)], c)
    # Borders from outside in: a dark edge, teeth, a broad band of waves that all run the same way round, dots, a line.
    k = 1.0 if which == 0 else 0.72; frame(0.012, "lime"); frame(0.028 * k, edge); a = 0.028 * k; b = 0.095 * k; step = 0.075 * k
    for x in np.arange(a + step / 2, SX - a, step):
        for y, w in ((a, 1), (SY - a, -1)): s.poly([(x - step * 0.46, y), (x + step * 0.46, y), (x, y + w * step * 0.78)], "lime")
    for y in np.arange(a + step / 2, SY - a, step):
        for x, w in ((a, 1), (SX - a, -1)): s.poly([(x, y - step * 0.46), (x, y + step * 0.46), (x + w * step * 0.78, y)], "lime")
    frame(b, "umber"); frame(b + 0.010, "gold"); frame(b + 0.020, band); c0 = b + 0.020; wide = 0.235 * k; mid = c0 + wide / 2; L = 0.27 * k
    for side in range(4):
        long = SX - 2 * mid if side % 2 == 0 else SY - 2 * mid; n = max(3, round(long / (L * 1.02))); d = long / n
        for i in range(n):
            t = (i + 0.5) * d; x, y, turn = ((mid + t, mid - 0.018 * k, 0.0), (SX - mid + 0.018 * k, mid + t, np.pi / 2), (SX - mid - t, SY - mid + 0.018 * k, np.pi), (mid - 0.018 * k, SY - mid - t, -np.pi / 2))[side]
            hook(s, x, y, d * 0.94, turn, "lime" if i % 2 else "verdi"); u = (np.cos(turn), np.sin(turn)); s.disc(x - 0.36 * d * u[0] - 0.045 * k * -u[1], y - 0.36 * d * u[1] - 0.045 * k * -u[0] * -1, 0.016 * k, "madder" if band != "madder" else "gold", "umber", 0.004)
    for x, y in ((mid, mid), (SX - mid, mid), (mid, SY - mid), (SX - mid, SY - mid)): s.poly([(x - wide / 2, y - wide / 2), (x + wide / 2, y - wide / 2), (x + wide / 2, y + wide / 2), (x - wide / 2, y + wide / 2)], edge); flower(s, x, y, wide * 0.40, "gold", "madder")
    e = c0 + wide; frame(e, "umber"); frame(e + 0.010, "lime"); frame(e + 0.032 * k, "umber"); g = e + 0.021 * k
    for x in np.arange(g, SX - g, 0.036 * k): [s.disc(x, y, 0.0075 * k, "madder") for y in (g, SY - g)]
    for y in np.arange(g, SY - g, 0.036 * k): [s.disc(x, y, 0.0075 * k, "madder") for x in (g, SX - g)]
    f = e + 0.042 * k; frame(f, field); cx, cy = SX / 2, SY / 2
    # The field: a net of vines with blossoms, over it corner pieces and a great star with a boat in it, round which fish swim.
    d = 0.30 * k; ink = "deep" if field == "indigo" else (0.30, 0.07, 0.05)
    for i in range(-14, 15):
        for w in (1, -1): p = [(cx + i * d + w * t + 0.030 * np.sin(t * 2 * np.pi / d), cy + t) for t in np.linspace(-SY, SY, 260)]; s.line([q for q in p if f < q[0] < SX - f and f < q[1] < SY - f] or [(cx, cy), (cx, cy)], ink, 0.010 * k)
    for i in range(-14, 15):
        for j in range(-14, 15):
            x, y = cx + i * d / 2 * 2 + (j % 2) * d / 2, cy + j * d / 2
            if f + 0.06 * k < x < SX - f - 0.06 * k and f + 0.06 * k < y < SY - f - 0.06 * k: flower(s, x, y, 0.040 * k, ("gold", "lime", "rose")[(i + j) % 3], "deep", 6)
    def star(r0, r1, n, c, line, thick=0.012): s.poly([(cx + R * q[0], cy + R * q[1]) for R, q in ((r0 + (r1 - r0) * (0.5 + 0.5 * np.cos(n * t)) ** 0.7, (np.cos(t) * (1.22 if which == 0 else 0.92), np.sin(t))) for t in np.linspace(0, 2 * np.pi, 400, endpoint=False))], c, line, thick)
    R = (0.62, 0.52)[which]; star(R * 0.80, R, 16, edge if which == 0 else "madder", "lime", 0.014); star(R * 0.66, R * 0.80, 16, "gold", "umber"); star(R * 0.52, R * 0.64, 8, "teal" if which == 0 else "indigo", "lime", 0.010)
    for t in np.linspace(0, 2 * np.pi, 8 if which == 0 else 6, endpoint=False): fish(s, cx + R * (1.10 if which == 0 else 0.83) * 0.86 * np.cos(t), cy + R * 0.86 * np.sin(t), 0.105 * k * 1.15, 1 if np.sin(t) > 0 else -1, "lime")
    boat(s, cx, cy - 0.03, (0.52, 0.38)[which], 0.0, 1, 0, True, dyes=("madder",)); [s.line([(cx + x - 0.045, cy - 0.115 * k - 0.028 * (i % 2)), (cx + x, cy - 0.095 * k - 0.028 * (i % 2)), (cx + x + 0.045, cy - 0.115 * k - 0.028 * (i % 2))], "lime", 0.007) for i, x in enumerate(np.linspace(-0.20, 0.20, 7) * (1 if which == 0 else 0.75))]
    for x, w in ((f, 1), (SX - f, -1)):
        for y, h in ((f, 1), (SY - f, -1)):
            q = [(x, y)] + [(x + w * 0.62 * k * r * np.cos(t), y + h * 0.50 * k * r * np.sin(t)) for t in np.linspace(0, np.pi / 2, 60) for r in (0.86 + 0.14 * np.cos(12 * t),)]; s.poly(q, edge, "lime", 0.012); [hook(s, x + w * 0.24 * k * a, y + h * 0.17 * k * b, 0.17 * k, 0.0 if h > 0 else np.pi, "gold" if i else "verdi", "umber", w * h) for i, (a, b) in enumerate(((0.62, 0.62), (1.55, 0.55), (0.55, 1.75)))]
    a = bend(s.array(), 3.0, 90, 70 + which); rnd = np.random.default_rng(80 + which)
    # Wool of many baths: whole rows differ a little; and where people walk it is worn down to its ground.
    rows = gaussian_filter(rnd.standard_normal((H, 1, 1)), (2.5, 0, 0)) * 3.6; a = a * (1 + 0.060 * rows + 0.05 * many(H, W, 70, 82 + which, 4)[..., None]); worn = smooth(0.5, 2.4, many(H, W, 110, 95 + which, 5)); return np.clip((a * (1 - 0.16 * worn[..., None]) + np.array([0.50, 0.38, 0.25]) * (0.16 * worn)[..., None]) * 0.86, 0, 1)

small = lambda a, w=1024: a.reshape(512, a.shape[0] // 512, w, a.shape[1] // w, 3).mean((1, 3))
def save(k, a): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/paint-%d.webp" % k); Image.fromarray((np.clip(a, 0, 1)[::-1] * 255).round().astype(np.uint8)).save(to, quality=84, method=6); print(k, os.path.getsize(to) // 1024, "KB")
if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    if len(sys.argv) > 2:
        a = frieze() if which == "0" else wave() if which == "wave" else carpet(int(which) - 1); Image.fromarray((a * 255).astype(np.uint8)).resize((a.shape[1] // 2, a.shape[0] // 2), 1).save(sys.argv[2]); sys.exit()
    save(0, small(frieze())); save(1, small(carpet(0))); save(2, small(carpet(1))); w = wave()
    for k in range(3): save(3 + k, small(w[:, k * 2048 : (k + 1) * 2048]))
