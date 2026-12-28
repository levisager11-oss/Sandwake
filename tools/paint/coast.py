# Paints the chart in the houses in the sea, and the carpet in their forecastle, and writes public/inside/coast-paint-0..4.webp (1024 x 512 each): python3 tools/paint/coast.py [which] [where to, for a look]
#   0-3    one great chart in four parts, 0 and 1 the upper ones from left to right, 2 and 3 the lower ones   (3.2 x 2.4 m): a coast that is nowhere. Where dunes lie today it has depths and currents, anchorages and whales.
#   4      a carpet knotted of old wool and rope                                                               (3.2 x 2.5 m)
# There is nothing to read on it, only signs. (Row 0 of the files is the lowest: v runs up.) What draws, bends and ages is that of paint.py.
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paint as P
from paint import Sheet, bend, cracks, curve, many, smooth, C
C.update(vellum=(0.80, 0.70, 0.52), ink=(0.16, 0.10, 0.07), faint=(0.45, 0.34, 0.23), land=(0.73, 0.58, 0.37), shoal=(0.52, 0.62, 0.55), water=(0.33, 0.47, 0.49), abyss=(0.135, 0.245, 0.315), red=(0.52, 0.15, 0.09), gilt=(0.74, 0.53, 0.20), foam=(0.88, 0.84, 0.72))

def chart():
    W, H, SX, SY = 4096, 3072, 3.2, 2.4; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W * SX, (H - 1 - yy) / H * SY
    # The land: out of slow noise and the hand that has drawn it, a coast on the right, a great bay, islands off it.
    n = many(H // 4, W // 4, 70, 3, 6, 0.52); n = np.asarray(Image.fromarray(n.astype(np.float32)).resize((W, H), Image.BICUBIC)); fine = many(H // 2, W // 2, 14, 9, 4, 0.6); fine = np.asarray(Image.fromarray(fine.astype(np.float32)).resize((W, H), Image.BICUBIC))
    blob = lambda x, y, a, b, t=0.0: np.exp(-(((X - x) * np.cos(t) + (Y - y) * np.sin(t)) / a) ** 2 - ((-(X - x) * np.sin(t) + (Y - y) * np.cos(t)) / b) ** 2)
    f = 1.55 * smooth(2.30, 3.15, X + 0.32 * np.sin(Y * 2.6 + 0.5)) + 1.25 * blob(2.95, 2.25, 0.75, 0.32, -0.3) - 1.30 * blob(2.62, 1.18, 0.62, 0.24, 0.25) + 0.95 * blob(0.02, 0.10, 0.60, 0.42) + 0.80 * blob(1.18, 1.62, 0.20, 0.11, 0.6) + 0.70 * blob(0.62, 1.98, 0.12, 0.19, 0.3) + 0.74 * blob(1.72, 0.62, 0.17, 0.09, -0.5) + 0.62 * blob(1.95, 1.95, 0.075, 0.06) + 0.62 * blob(1.46, 1.32, 0.06, 0.05) + 0.60 * blob(0.92, 0.82, 0.07, 0.05) + 0.60 * blob(2.12, 0.98, 0.055, 0.045) + 0.20 * n + 0.055 * fine
    land = f > 0.62; off = distance_transform_edt(~land) / W * SX; inn = distance_transform_edt(land) / W * SX; wob = many(H // 8, W // 8, 26, 21, 4); wob = np.asarray(Image.fromarray(wob.astype(np.float32)).resize((W, H), Image.BICUBIC)); o2 = off * (1 + 0.20 * wob)
    mixc = lambda a, b, k: a + (np.array(b) - a) * k[..., None]
    a = np.ones((H, W, 3), np.float32) * np.array(C["shoal"], np.float32); a = mixc(a, C["water"], smooth(0.035, 0.20, o2)); a = mixc(a, C["abyss"], smooth(0.24, 0.85, o2)); a = mixc(a, C["foam"], 0.75 * smooth(0.020, 0.004, off))
    # Depths: lines at the same depth, drawn thin; near the coast water is hatched, as engravers do.
    for d, k in ((0.055, 0.55), (0.125, 0.45), (0.235, 0.40), (0.40, 0.34), (0.62, 0.30)): a = mixc(a, C["foam"], k * smooth(0.0032, 0.0012, np.abs(o2 - d)))
    hatch = (np.abs(((Y + 0.004 * wob) * 58) % 1 - 0.5) < 0.12) & (off < 0.075); a = mixc(a, C["ink"], hatch * 0.34 * smooth(0.075, 0.02, off))
    l = np.ones((H, W, 3), np.float32) * np.array(C["land"], np.float32); l = mixc(l, C["vellum"], smooth(0.02, 0.30, inn)); a = np.where(land[..., None], l, a); a = mixc(a, C["ink"], 0.92 * smooth(0.0052, 0.0022, np.where(land, inn, off)))
    s = Sheet(W, H, SX, SY, "vellum"); s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im); rnd = np.random.default_rng(12); at = lambda x, y: (int(np.clip((1 - y / SY) * H, 0, H - 1)), int(np.clip(x / SX * W, 0, W - 1))); wet = lambda x, y, d=0.0: 0.09 < x < SX - 0.09 and 0.09 < y < SY - 0.09 and not land[at(x, y)] and off[at(x, y)] > d; dry = lambda x, y, d=0.0: 0.09 < x < SX - 0.09 and 0.09 < y < SY - 0.09 and land[at(x, y)] and inn[at(x, y)] > d
    # Lines of bearing, from two roses over all of it.
    for cx, cy in ((0.98, 1.17), (2.36, 0.52)):
        for k in range(32):
            t = k * np.pi / 16; pts = [(cx + r * np.cos(t), cy + r * np.sin(t)) for r in np.linspace(0.16, 3.4, 240)]; run = []
            for p in pts + [(-9, -9)]:
                if wet(*p, 0.01): run.append(p)
                else: len(run) > 1 and s.line(run, "red" if k % 4 == 0 else "foam", 0.0024 if k % 4 else 0.0032); run = []
    # Hills and springs on the land, a tower with a light on every cape, and the ways between the towns.
    for _ in range(900):
        x, y = rnd.uniform(0.1, SX - 0.1), rnd.uniform(0.1, SY - 0.1)
        if dry(x, y, 0.075) and rnd.random() < 0.22:
            r = rnd.uniform(0.020, 0.040); s.poly([(x - r, y), (x - r * 0.35, y + r * 0.95), (x + r * 0.1, y + r * 1.15), (x + r, y)], "vellum", None); s.line([(x - r, y), (x - r * 0.35, y + r * 0.95), (x + r * 0.1, y + r * 1.15), (x + r, y)], "ink", 0.0034); [s.line([(x + r * (0.18 + 0.2 * j), y + r * (0.95 - 0.22 * j)), (x + r * (0.10 + 0.22 * j), y + r * 0.08)], "faint", 0.0026) for j in range(3)]
    def tower(x, y, z=1.0): [s.poly([(x, y + 0.068 * z), (x + 0.060 * z * np.cos(t - 0.10), y + 0.068 * z + 0.060 * z * np.sin(t - 0.10)), (x + 0.060 * z * np.cos(t + 0.10), y + 0.068 * z + 0.060 * z * np.sin(t + 0.10))], "gilt") for t in np.arange(0.2, 6.3, 0.785)]; s.poly([(x - 0.012 * z, y), (x + 0.012 * z, y), (x + 0.008 * z, y + 0.055 * z), (x - 0.008 * z, y + 0.055 * z)], "foam", "ink", 0.003); s.disc(x, y + 0.068 * z, 0.011 * z, "red", "ink", 0.003)
    lights = []; near = lambda x, y, d: all(np.hypot(x - q[0], y - q[1]) > d for q in lights)
    for _ in range(5000):
        x, y = rnd.uniform(0.12, SX - 0.12), rnd.uniform(0.12, SY - 0.16)
        if land[at(x, y)] and inn[at(x, y)] < 0.014 and near(x, y, 0.42): lights.append((x, y)); tower(x, y)
    # Currents: arrows that swim round the islands; soundings, small groups of dots, more of them the deeper it is.
    ang = lambda x, y: 1.1 * np.sin(x * 1.7 + 0.6) + 0.9 * np.cos(y * 2.3 - x) + 0.5
    for _ in range(420):
        x, y = rnd.uniform(0.12, SX - 0.12), rnd.uniform(0.12, SY - 0.12); q = [(x, y)]
        for _k in range(16): t = ang(*q[-1]); q.append((q[-1][0] + 0.013 * np.cos(t), q[-1][1] + 0.013 * np.sin(t)))
        if all(wet(*p, 0.05) for p in q) and rnd.random() < 0.40: c = "foam"; s.line(q, c, 0.0034); t = ang(*q[-1]); e = q[-1]; s.poly([(e[0] + 0.018 * np.cos(t), e[1] + 0.018 * np.sin(t)), (e[0] + 0.009 * np.cos(t + 2.2), e[1] + 0.009 * np.sin(t + 2.2)), (e[0] + 0.009 * np.cos(t - 2.2), e[1] + 0.009 * np.sin(t - 2.2))], c)
    for _ in range(1500):
        x, y = rnd.uniform(0.1, SX - 0.1), rnd.uniform(0.1, SY - 0.1)
        if wet(x, y, 0.03) and rnd.random() < 0.20: many_ = 1 + int(min(4, off[at(x, y)] * 9)); [s.disc(x + 0.0085 * (j - many_ / 2), y, 0.0027, "foam", None, n=10) for j in range(many_)]
    def anchor(x, y, z): s.disc(x, y + 0.046 * z, 0.010 * z, None, "foam", 0.0042); s.line([(x, y + 0.036 * z), (x, y - 0.040 * z)], "foam", 0.0056); s.line([(x - 0.020 * z, y + 0.024 * z), (x + 0.020 * z, y + 0.024 * z)], "foam", 0.0052); s.line([(x + 0.034 * z * np.cos(t), y - 0.006 * z + 0.034 * z * np.sin(t)) for t in np.linspace(np.pi * 1.06, np.pi * 1.94, 16)], "foam", 0.0056); [s.poly([(x + e * 0.040 * z, y - 0.002 * z), (x + e * 0.024 * z, y - 0.012 * z), (x + e * 0.036 * z, y - 0.024 * z)], "foam") for e in (-1, 1)]
    put = []; far = lambda x, y, d: all(np.hypot(x - q[0], y - q[1]) > d for q in put)
    for _ in range(9000):
        x, y = rnd.uniform(0.15, SX - 0.15), rnd.uniform(0.15, SY - 0.15)
        if len(put) < 11 and wet(x, y, 0.06) and off[at(x, y)] < 0.10 and far(x, y, 0.36): put.append((x, y)); anchor(x, y, 0.92)
    def whale(x, y, L, way=1, blow=True):
        q = lambda p: [(x + way * a * L, y + b * L) for a, b in p]; top = [(-0.50, 0.04), (-0.38, 0.05), (-0.15, 0.13), (0.15, 0.19), (0.38, 0.16), (0.50, 0.04)]; low = [(0.50, 0.04), (0.44, -0.07), (0.20, -0.12), (-0.10, -0.08), (-0.35, -0.01), (-0.50, 0.04)]; s.poly(q(list(map(tuple, curve(top, 30))) + list(map(tuple, curve(low, 30)))), "ink", "foam", 0.0045); s.poly(q([(-0.48, 0.04), (-0.62, 0.17), (-0.66, 0.10), (-0.58, 0.04), (-0.68, -0.02), (-0.62, -0.07)]), "ink", "foam", 0.004); s.poly(q([(0.16, -0.10), (0.06, -0.24), (0.00, -0.22), (0.05, -0.09)]), "ink", "foam", 0.004); s.disc(*q([(0.36, 0.055)])[0], 0.014 * L, "foam", None); s.line(q(list(map(tuple, curve([(0.49, 0.01), (0.38, -0.01), (0.28, 0.02)], 12)))), "foam", 0.0035); [s.line(q([(0.42 - 0.07 * j, -0.055 - 0.012 * j), (0.22 - 0.08 * j, -0.085 + 0.004 * j)]), "faint", 0.003) for j in range(3)]
        if blow: [s.line(q(list(map(tuple, curve([(0.30, 0.19), (0.30 + e * 0.03, 0.34), (0.30 + e * 0.13, 0.38), (0.30 + e * 0.17, 0.30)], 14)))), "foam", 0.0045) for e in (-1, 1, 0.3)]
    whale(0.50, 1.36, 0.30, 1); whale(1.50, 0.98, 0.24, -1); whale(0.62, 0.52, 0.36, 1); whale(1.62, 2.20, 0.22, 1); whale(2.05, 1.46, 0.17, -1, False); whale(0.98, 0.42, 0.14, 1, False)
    # Two ships on the way, and the line behind them that shows where they have been.
    for way in (curve([(2.42, 1.08), (2.05, 1.12), (1.75, 1.20), (1.30, 1.10), (1.05, 0.66), (0.78, 0.68)], 90), curve([(0.36, 2.24), (0.95, 2.16), (1.40, 1.92), (1.78, 1.66), (2.30, 1.58)], 90)): [s.line([tuple(way[i]), tuple(way[i + 1])], "red", 0.0046) for i in range(0, 88, 2) if wet(*way[i], 0.004)]
    P.boat(s, 0.78, 0.70, 0.17, 0.04, -1, 0, True); P.boat(s, 2.24, 1.60, 0.14, -0.03, 1, 0, True)
    # The roses.
    def rose(x, y, R): s.disc(x, y, R * 1.12, "vellum", "ink", 0.004, 80); s.disc(x, y, R * 1.02, None, "red", 0.004, 80); [s.poly([(x, y), (x + r * np.cos(t + e * 0.38) * 0.30, y + r * np.sin(t + e * 0.38) * 0.30), (x + r * np.cos(t), y + r * np.sin(t))], c, "ink", 0.0024) for r, o, col in ((R * 0.72, np.pi / 8, ("faint", "foam")), (R * 0.86, np.pi / 4, ("abyss", "foam")), (R, 0, ("red", "gilt"))) for t in np.arange(o, 6.28, np.pi / 2 if r >= R * 0.8 else np.pi / 4) for e, c in ((1, col[0]), (-1, col[1]))]; s.disc(x, y, R * 0.13, "gilt", "ink", 0.003); P.hook(s, x, y + R * 1.24, R * 0.34, 0.0, "red", "ink")
    rose(0.98, 1.17, 0.165); rose(2.36, 0.52, 0.115)
    # A border of waves that all run the same way, and corners with a shell.
    for d, c in ((0.0, "ink"), (0.010, "gilt"), (0.020, "vellum"), (0.074, "ink"), (0.079, None)):
        if c: [s.poly(q, c) for q in ([(0, 0), (SX, 0), (SX, 0.082 - 0.0 * d), (0, 0.082)], [(0, SY), (SX, SY), (SX, SY - 0.082), (0, SY - 0.082)], [(0, 0), (0.082, 0), (0.082, SY), (0, SY)], [(SX, 0), (SX - 0.082, 0), (SX - 0.082, SY), (SX, SY)])] if d == 0 else [s.poly(q, c) for q in ([(d, d), (SX - d, d), (SX - d, 0.082 - d * 0.1), (d, 0.082 - d * 0.1)], [(d, SY - d), (SX - d, SY - d), (SX - d, SY - 0.082 + d * 0.1), (d, SY - 0.082 + d * 0.1)], [(d, d), (0.082 - d * 0.1, d), (0.082 - d * 0.1, SY - d), (d, SY - d)], [(SX - d, d), (SX - 0.082 + d * 0.1, d), (SX - 0.082 + d * 0.1, SY - d), (SX - d, SY - d)])] if d <= 0.02 else None
    for side in range(4):
        long = SX - 0.17 if side % 2 == 0 else SY - 0.17; n = round(long / 0.072); d = long / n
        for i in range(n): t = 0.085 + (i + 0.5) * d; x, y, turn = ((t, 0.044, 0.0), (SX - 0.044, t, np.pi / 2), (SX - t, SY - 0.044, np.pi), (0.044, SY - t, -np.pi / 2))[side]; P.hook(s, x, y, d * 0.95, turn, "abyss" if i % 2 else "water", "ink")
    for x in (0.044, SX - 0.044):
        for y in (0.044, SY - 0.044): s.disc(x, y, 0.036, "gilt", "ink", 0.004); [s.line([(x, y - 0.026), (x + 0.032 * np.sin(t), y + 0.027 * np.cos(t))], "red", 0.004) for t in np.linspace(-1, 1, 5)]
    a = bend(s.array(), 3.0, 120, 44)
    # Vellum: yellowed, stained by cups and by the sea, folded and unfolded a thousand times, rubbed where hands have lain.
    big = lambda c, seed, o=5, z=8: np.asarray(Image.fromarray(many(H // z, W // z, c, seed, o, 0.6).astype(np.float32)).resize((W, H), Image.BICUBIC)); st = big(30, 50); wash = big(9, 60); grain = np.asarray(Image.fromarray(many(H // 2, W // 2, 2, 70, 2).astype(np.float32)).resize((W, H), Image.BICUBIC)); G = np.array(C["vellum"]); thin = smooth(0.4, 2.4, big(14, 80, 6)); a = a + (G - a) * (0.40 * thin)[..., None]; a = a * (1 + 0.045 * st + 0.035 * wash + 0.030 * grain)[..., None]
    tide = big(40, 90, 4); a = a * (1 - 0.20 * np.exp(-((tide - 0.9) / 0.035) ** 2) - 0.05 * (tide > 0.9))[..., None]; [a.__setitem__(slice(None), a * (1 - 0.22 * np.exp(-((np.hypot(X - x, Y - y) - r) / 0.0035) ** 2) * (0.5 + 0.5 * smooth(-0.6, 0.8, wash)))[..., None]) for x, y, r in ((2.05, 0.34, 0.045), (1.32, 0.24, 0.042), (2.72, 0.80, 0.046))]
    for q, v in ((X, 0.8), (X, 1.6), (X, 2.4), (Y, 0.8), (Y, 1.6)): e = np.abs(q - v + 0.002 * wob); a = a * (1 - 0.18 * np.exp(-(e / 0.0035) ** 2))[..., None] + (0.10 * np.exp(-((e - 0.006) / 0.005) ** 2) * (0.4 + 0.6 * smooth(-0.5, 1.0, grain)))[..., None] * np.array([1.0, 0.95, 0.82])
    lum = a.mean(-1, keepdims=True); a = a + (lum - a) * 0.10; return np.clip(a * np.array([1.0, 0.975, 0.90]), 0, 1)

def carpet():
    W, H, SX, SY = 2048, 1024, 3.2, 2.5; s = Sheet(W, H, SX, SY, "umber"); frame = lambda d, c: s.poly([(d, d), (SX - d, d), (SX - d, SY - d), (d, SY - d)], c); sea, dim = (0.215, 0.330, 0.400), (0.150, 0.235, 0.300); frame(0.02, (0.44, 0.35, 0.22)); frame(0.10, sea); frame(0.13, (0.50, 0.44, 0.33)); frame(0.36, "umber"); frame(0.375, sea)
    # A border like a rope laid in bends, twice crossed; scales in the field; in the middle a star, and round it fish that follow one another.
    for ph, c in ((0.0, "madder"), (np.pi, dim)):
        for side in range(4):
            long = SX - 0.49 if side % 2 == 0 else SY - 0.49; n = round(long / 0.36); t = np.linspace(0, long, 260); w = 0.068 * np.sin(t / long * n * np.pi + ph); q = [((0.245 + a, 0.245 + b), (SX - 0.245 - b, 0.245 + a), (SX - 0.245 - a, SY - 0.245 - b), (0.245 + b, SY - 0.245 - a))[side] for a, b in zip(t, w)]; s.line(q, "umber", 0.056); s.line(q, c, 0.046); [s.line([q[i], q[min(259, i + 5)]], "lime", 0.007) for i in range(3, 255, 9)]
    d = 0.17
    for j in range(20):
        for i in range(-1, 22):
            x, y = 0.40 + (i + 0.5 * (j % 2)) * d, SY - 0.40 - j * d * 0.52
            if 0.38 < x < SX - 0.38 and 0.44 < y < SY - 0.38: [s.line([(x + r * np.cos(t), y - 0.02 + r * np.sin(t)) for t in np.linspace(np.pi, 2 * np.pi, 14)], (0.42, 0.52, 0.53) if k else dim, 0.008) for k, r in enumerate((d * 0.30, d * 0.48))]
    cx, cy = SX / 2, SY / 2; s.disc(cx, cy, 0.60, "umber", None, n=90); s.disc(cx, cy, 0.585, (0.50, 0.44, 0.33), None, n=90); s.disc(cx, cy, 0.55, "madder", "umber", 0.012, 90)
    for r, o, c in ((0.30, np.pi / 8, ((0.150, 0.235, 0.300), "lime")), (0.42, np.pi / 4, ("ochre", "umber")), (0.53, 0, ("lime", dim))): [s.poly([(cx, cy), (cx + r * 0.27 * np.cos(t + e * 0.42), cy + r * 0.27 * np.sin(t + e * 0.42)), (cx + r * np.cos(t), cy + r * np.sin(t))], c[0] if e > 0 else c[1], "umber", 0.005) for t in np.arange(o, 6.28, np.pi / 2 if r > 0.35 else np.pi / 4) for e in (1, -1)]
    s.disc(cx, cy, 0.055, "gold", "umber", 0.006)
    for k in range(10): t = k * np.pi / 5 + 0.3; P.fish(s, cx + 1.02 * np.cos(t), cy + 0.73 * np.sin(t), 0.17, 1 if np.sin(t) > 0 else -1, "lime" if k % 2 else "gold")
    a = bend(s.array(), 3.4, 90, 170); rnd = np.random.default_rng(180); rows = gaussian_filter(rnd.standard_normal((H, 1, 1)), (2.5, 0, 0)) * 3.6; a = a * (1 + 0.065 * rows + 0.06 * many(H, W, 70, 182, 4)[..., None]); worn = smooth(0.2, 2.2, many(H, W, 110, 195, 5)); return np.clip((a * (1 - 0.22 * worn[..., None]) + np.array([0.46, 0.39, 0.29]) * (0.22 * worn)[..., None]) * 0.84, 0, 1)

small = lambda a, w=1024: a.reshape(512, a.shape[0] // 512, w, a.shape[1] // w, 3).mean((1, 3))
def save(k, a): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/coast-paint-%d.webp" % k); Image.fromarray((np.clip(a, 0, 1)[::-1] * 255).round().astype(np.uint8)).save(to, quality=82, method=6); print(k, os.path.getsize(to) // 1024, "KB")
if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    if len(sys.argv) > 2: a = chart() if which == "chart" else carpet(); Image.fromarray((a * 255).astype(np.uint8)).resize((1600, 1200) if which == "chart" else (1024, 800), Image.LANCZOS).save(sys.argv[2]); sys.exit()
    if which in ("all", "4"): save(4, small(carpet()))
    if which in ("all", "chart"): c = chart(); [save(k, small(c[(k // 2) * 1536 : (k // 2 + 1) * 1536, (k % 2) * 2048 : (k % 2 + 1) * 2048])) for k in range(4)]
