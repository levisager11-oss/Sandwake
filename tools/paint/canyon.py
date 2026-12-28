# Paints what is woven in the hanging village, and writes public/inside/canyon-paint-0..6.webp (1024 x 512 each): python3 tools/paint/canyon.py [cloth, carpet, hanging or banner, and where to, for a look]
#   0-3    the great cloth on the loom, one picture in four parts from below upwards (6.4 x 12.8 m): deep water with fish; the swell; the great waves with boats on them; the walls of the canyon with birds between them, and a sun that is not finished yet
#   4      the carpet in the room to rest                                             (3.4 x 2.5 m)
#   5      the old hanging high up before the hidden cave: lines of water, one above the other   (1.7 x 2.7 m, lying on its side)
#   6      the long cloth that falls open beside the winch: fish that swim up out of the deep and are birds before they get to the cave   (1.44 x 6.6 m, lying on its side)
# (Row 0 of the files is the lowest: v runs up.)
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import C, Sheet, bend, boat, curve, fish, many, smooth
C.update(cream=(0.76, 0.66, 0.50), lime=(0.76, 0.66, 0.50), terra=(0.48, 0.185, 0.10), rust=(0.33, 0.095, 0.055), saffron=(0.64, 0.375, 0.115), ochre=(0.52, 0.30, 0.10), rose=(0.58, 0.33, 0.255), woad=(0.13, 0.235, 0.37), indigo=(0.065, 0.105, 0.225), night=(0.032, 0.050, 0.115), deep=(0.032, 0.050, 0.115), teal=(0.12, 0.285, 0.29), moss=(0.27, 0.28, 0.13), umber=(0.125, 0.070, 0.045), madder=(0.40, 0.12, 0.065), gold=(0.64, 0.375, 0.115), blue=(0.13, 0.235, 0.37), verdi=(0.30, 0.44, 0.39), sand=(0.66, 0.50, 0.32))
def wool(a, seed, much=1.0):
    """Every bath of dye is a little different, and one weaves with one after the other: so the colours run in rows; and where the sun has lain on it for years they are paler."""
    h, w = a.shape[:2]; r = np.random.default_rng(seed); rows = gaussian_filter(r.standard_normal((h, 1, 1)), (1.6, 0, 0)); rows /= rows.std(); bath = gaussian_filter(r.standard_normal((h, 1, 1)), (14, 0, 0)); bath /= bath.std(); patch = many(h, w, 60, seed + 1, 5, 0.6, False, 2.2); fine = many(h, w, 1.2, seed + 2, 2, 0.6, False, 4)
    a = a * (1 + much * (0.045 * rows + 0.055 * bath + 0.05 * patch[..., None] + 0.05 * fine[..., None])); lum = a.mean(-1, keepdims=True); pale = smooth(0.2, 2.0, many(h, w, 110, seed + 5, 4))[..., None]; return np.clip(a + (lum * 0.7 + 0.12 - a) * 0.13 * pale * much, 0, 1)
def step(s, x0, x1, y, c, n, high, flip=1, line=None):
    """A row of stepped teeth, as they come from threads that only go across and up."""
    w = (x1 - x0) / n
    for i in range(n): x = x0 + i * w; p = [(x, y), (x + w, y), (x + w, y + flip * high * 0.34), (x + w * 0.83, y + flip * high * 0.34), (x + w * 0.83, y + flip * high * 0.67), (x + w * 0.67, y + flip * high * 0.67), (x + w * 0.67, y + flip * high), (x + w * 0.33, y + flip * high), (x + w * 0.33, y + flip * high * 0.67), (x + w * 0.17, y + flip * high * 0.67), (x + w * 0.17, y + flip * high * 0.34), (x, y + flip * high * 0.34)]; s.poly(p, c, line, 0.008)
def zig(s, x0, x1, y, c, wide, high, thick):
    n = max(1, round((x1 - x0) / wide)); w = (x1 - x0) / n; s.line([(x0 + (i + (j * 0.5)) * w, y + high * j) for i in range(n) for j in (0, 1)] + [(x1, y)], c, thick)
def stone(s, x, y, w, h, c, heart, line="umber"):
    """A lozenge with steps."""
    for k, q in ((1.0, c), (0.62, heart), (0.28, c)): s.poly([(x - w * k, y), (x - w * k * 0.66, y + h * k * 0.34), (x - w * k * 0.33, y + h * k * 0.67), (x, y + h * k), (x + w * k * 0.33, y + h * k * 0.67), (x + w * k * 0.66, y + h * k * 0.34), (x + w * k, y), (x + w * k * 0.66, y - h * k * 0.34), (x + w * k * 0.33, y - h * k * 0.67), (x, y - h * k), (x - w * k * 0.33, y - h * k * 0.67), (x - w * k * 0.66, y - h * k * 0.34)], q, line if k == 1 else None, 0.009)
def bird(s, x, y, L, c, way=1, tilt=0.0, line="umber"):
    q, t = np.cos(tilt), np.sin(tilt); R = lambda p: [(x + way * L * (a * q - b * t), y + L * (a * t + b * q)) for a, b in p]
    s.poly(R([(-0.10, 0.03), (-0.34, 0.34), (-0.62, 0.50), (-0.40, 0.44), (-0.44, 0.52), (-0.22, 0.40), (-0.20, 0.47), (0.02, 0.20), (0.10, 0.06)]), c, line, 0.010); s.poly(R([(-0.02, 0.05), (0.16, 0.36), (0.44, 0.56), (0.28, 0.45), (0.36, 0.50), (0.18, 0.30), (0.20, 0.10), (0.14, 0.04)]), c, line, 0.010)
    s.poly(R([(-0.62, -0.10), (-0.30, -0.03), (0.0, -0.07), (0.24, -0.02), (0.40, 0.055), (0.52, 0.05), (0.38, 0.115), (0.24, 0.09), (0.0, 0.10), (-0.28, 0.05), (-0.60, 0.03), (-0.52, -0.03)]), c, line, 0.010); s.disc(*R([(0.34, 0.075)])[0], 0.018 * L + 0.004, line)
def swell(s, y0, amp, L, phase, bands, W, crest="cream", foam=True):
    """One row of the great waves: each runs up and curls over; inside, bands that all go the same way."""
    n = int(np.ceil(W / L)) + 2
    out = curve([(0, 0.0), (0.24, 0.10), (0.44, 0.42), (0.55, 0.72), (0.70, 0.90), (0.87, 0.84), (0.95, 0.62), (0.88, 0.45), (0.76, 0.46), (0.73, 0.57), (0.79, 0.64)], 110); inn = curve([(1.02, -0.02), (0.84, 0.05), (0.68, 0.20), (0.615, 0.42), (0.66, 0.62), (0.765, 0.73), (0.86, 0.68), (0.885, 0.57), (0.84, 0.515), (0.79, 0.53), (0.80, 0.60)], 110)
    for k in range(-1, n):
        x = (k + phase) * L; P = lambda q: [(x + a * L, y0 + b * amp) for a, b in q]
        for i, c in enumerate(bands): a = out + (inn - out) * (i / len(bands)); s.poly(P(a) + P(inn[::-1]), c, "night" if i == 0 else None, 0.012)
        for f in (0.0, 0.30, 0.62): s.line(P((out + (inn - out) * f)[4:92]), crest, 0.020 if f == 0 else 0.010)
        if foam:
            for t in range(46, 100, 6): p = out[t]; d = out[t + 1] - out[t - 1]; d /= np.hypot(*d); s.disc(x + (p[0] - d[1] * 0.012) * L, y0 + (p[1] + 0.03) * amp, 0.026, crest, "night", 0.007)
def cloth():
    PX = 320; W, H, SX, SY = 2048, 4096, 6.4, 12.8; s = Sheet(W, H, SX, SY, "indigo"); rnd = np.random.default_rng(3); B = 0.42
    # (The lowest part has hung in the wind over the drop for years.) Deep water: rows of dark blue, and in it fish as long as a man.
    for y, c in ((0, "night"), (1.1, "indigo"), (1.9, "night"), (2.75, "indigo"), (3.6, "woad"), (4.35, "indigo")): s.poly([(0, y), (SX, y), (SX, y + 1.3), (0, y + 1.3)], c)
    for y, c, w, h in ((1.1, "woad", 0.32, 0.12), (1.9, "teal", 0.40, 0.16), (2.75, "woad", 0.32, 0.12), (3.6, "teal", 0.40, 0.18), (4.35, "cream", 0.32, 0.08)): zig(s, 0, SX, y, c, w, h, 0.030)
    for x, y, L, w, c in ((1.7, 0.55, 1.5, 1, "teal"), (4.6, 0.62, 1.2, 1, "rose"), (3.2, 1.55, 1.0, -1, "saffron"), (5.1, 2.32, 1.5, 1, "cream"), (1.8, 2.36, 1.25, 1, "terra"), (3.7, 3.20, 1.15, -1, "teal"), (1.4, 3.18, 0.9, -1, "saffron"), (5.2, 4.0, 1.1, 1, "rose"), (2.4, 4.0, 1.4, 1, "cream")): fish(s, x, y, L, w, c)
    # The swell, row behind row.
    for j, (y, bands) in enumerate(((5.35, ("woad", "teal", "verdi")), (4.95, ("indigo", "woad", "teal")), (4.55, ("night", "indigo", "woad")))): swell(s, y, 0.62, 0.92, 0.33 * j, bands, SX, foam=False)
    # The ground of the picture above it: a band of evening, from ochre up to cream.
    for y0, y1, c in ((6.0, 7.35, "saffron"), (7.35, 7.95, "sand"), (7.95, 12.8, "cream")): s.poly([(0, y0), (SX, y0), (SX, y1), (0, y1)], c)
    for y, c in ((7.35, "ochre"), (7.95, "saffron")): step(s, 0, SX, y, "sand" if c == "ochre" else "cream", 16, 0.16, -1)
    # The canyon: beds of rock on both sides, that step back as they go up; every bed has a pattern of its own.
    beds = (("rust", 0.34), ("terra", 0.42), ("saffron", 0.20), ("rose", 0.46), ("cream", 0.16), ("terra", 0.50), ("ochre", 0.30), ("rust", 0.22), ("rose", 0.40), ("sand", 0.24), ("terra", 0.46), ("saffron", 0.3), ("rust", 0.4), ("rose", 0.5)); steps = (0.0, 0.10, 0.04, 0.16, 0.10, 0.05, 0.20, 0.06, 0.14, 0.05, 0.1, 0.1, 0.1, 0.1)
    for side in (0, 1):
        y, w = 7.30 if side else 7.52, (2.62, 2.38)[side]
        for i, ((c, h), d) in enumerate(zip(beds + beds[2:6], steps + steps[:4])):
            w -= d * (1 + 0.6 * ((i * 7 + side * 3) % 3) / 2); a, b = (0, w) if side == 0 else (SX - w, SX); s.poly([(a, y), (b, y), (b, y + h), (a, y + h)], c, "umber", 0.012); k = (i + side) % 5; ink = {"rust": "saffron", "terra": "cream", "saffron": "rust", "rose": "rust", "cream": "terra", "ochre": "cream", "sand": "terra"}[c]
            if h > 0.28:
                if k == 0: zig(s, a, b, y + h * 0.30, ink, 0.22, h * 0.40, 0.022)
                elif k == 1: [stone(s, x, y + h / 2, 0.12, h * 0.36, ink, c) for x in np.arange(a + 0.2, b - 0.1, 0.36)]
                elif k == 2: step(s, a, b, y, ink, max(2, round((b - a) / 0.26)), h * 0.55)
                elif k == 3: [s.line([(a, y + h * q), (b, y + h * q)], ink, 0.018) for q in (0.3, 0.5, 0.7)]
                else: [s.poly([(x, y + h * 0.22), (x + 0.09, y + h * 0.22), (x + 0.16, y + h * 0.78), (x + 0.07, y + h * 0.78)], ink) for x in np.arange(a + 0.05, b - 0.16, 0.22)]
            # (Here and there a door, a ladder, a lit window: that is where they live.)
            if h > 0.38 and i in (3, 5, 8):
                for q in (0.32, 0.62): x = a + (b - a) * (q if side else 1 - q); s.poly([(x - 0.07, y), (x + 0.07, y), (x + 0.07, y + 0.17), (x, y + 0.25), (x - 0.07, y + 0.17)], "night", "cream", 0.012)
            y += h
    # The great waves, and boats that go over them.
    swell(s, 6.55, 1.95, 2.75, 0.12, ("indigo", "woad", "teal", "verdi", "cream"), SX)
    boat(s, 1.28, 7.55, 1.15, 0.20, 1, 3, True, ("terra", "saffron", "rust")); boat(s, 4.05, 7.58, 1.05, 0.22, 1, 3, True, ("rust", "terra", "saffron")); swell(s, 5.75, 1.30, 1.85, 0.62, ("night", "indigo", "woad", "teal"), SX); boat(s, 2.72, 6.92, 0.80, -0.10, 1, 2, False, ("saffron", "terra")); fish(s, 5.35, 6.35, 0.55, 1, "saffron"); fish(s, 0.95, 6.22, 0.5, 1, "rose")
    # Between them the sun, as large as a gate. Nobody has got to its upper edge yet.
    cx, cy = 3.32, 10.75
    for r, c in ((1.10, "saffron"), (0.96, "cream"), (0.90, "terra"), (0.70, "saffron"), (0.52, "rust"), (0.34, "saffron")): s.poly([(cx + r * (1 + (0.10 * (i % 4 == 0) if r > 1 else 0)) * np.cos(t), cy + r * (1 + (0.10 * (i % 4 == 0) if r > 1 else 0)) * np.sin(t)) for i, t in enumerate(np.linspace(0, 2 * np.pi, 160, endpoint=False))], c, "umber", 0.012)
    for t in np.linspace(0, 2 * np.pi, 12, endpoint=False): stone(s, cx + 0.61 * np.cos(t), cy + 0.61 * np.sin(t), 0.055, 0.075, "cream", "rust")
    for x, y, L, w, t, c in ((2.62, 9.42, 0.62, 1, 0.12, "indigo"), (3.30, 9.22, 0.78, 1, 0.05, "rust"), (4.05, 9.55, 0.58, 1, 0.16, "indigo"), (2.35, 10.15, 0.42, 1, 0.2, "terra"), (4.42, 10.35, 0.46, 1, 0.1, "woad"), (2.30, 11.35, 0.40, 1, 0.1, "indigo"), (4.45, 11.5, 0.42, 1, 0.1, "terra"), (3.3, 12.35, 0.5, 1, 0.1, "indigo")): bird(s, x, y, L, c, w, t)
    # Its two borders run all the way up.
    for x0, x1, m in ((0, B, 1), (SX - B, SX, -1)):
        s.poly([(x0, 0), (x1, 0), (x1, SY), (x0, SY)], "rust"); q0, q1 = (x0, x1) if m > 0 else (x1, x0)
        for a, c in ((0.045, "saffron"), (0.075, "night"), (0.34, "saffron"), (0.375, "night")): s.line([(q0 + m * a, 0), (q0 + m * a, SY)], c, 0.022)
        for j, y in enumerate(np.arange(0.21, SY, 0.42)): stone(s, q0 + m * 0.21, y, 0.105, 0.17, ("cream", "teal", "saffron", "rose")[j % 4], ("terra", "cream", "night", "indigo")[j % 4], "night")
        s.line([(q1, 0), (q1, SY)], "cream", 0.030)
    return wool(bend(s.array(), 2.2, 120, 21), 31)
def carpet():
    W, H, SX, SY = 2048, 1024, 3.4, 2.5; s = Sheet(W, H, SX, SY, "umber"); fr = lambda d, c: s.poly([(d, d), (SX - d, d), (SX - d, SY - d), (d, SY - d)], c)
    fr(0.012, "cream"); fr(0.03, "rust"); [step(s, 0.03, SX - 0.03, y, "cream", 34, 0.055, f) for y, f in ((0.03, 1), (SY - 0.03, -1))]; fr(0.10, "umber"); fr(0.112, "saffron"); fr(0.125, "indigo")
    for x in np.arange(0.24, SX - 0.2, 0.2433): [stone(s, x, y, 0.085, 0.075, "cream" if round(x / 0.2433) % 2 else "rose", "terra", "night") for y in (0.24, SY - 0.24)]
    for y in np.arange(0.24, SY - 0.2, 0.2525): [stone(s, x, y, 0.075, 0.085, "cream" if round(y / 0.2525) % 2 else "rose", "terra", "night") for x in (0.24, SX - 0.24)]
    fr(0.355, "saffron"); fr(0.372, "umber"); fr(0.385, "terra"); a, b = 0.385, SX - 0.385
    for j, (y, c, d) in enumerate(((0.385, "rust", 1), (SY - 0.385, "rust", -1))): step(s, a, b, y, c, 11, 0.20, d, "umber")
    cy = SY / 2
    for i, x in enumerate((0.92, 1.70, 2.48)):
        stone(s, x, cy, 0.42, 0.62, ("indigo", "cream", "indigo")[i], ("saffron", "teal", "saffron")[i], "umber"); stone(s, x, cy, 0.15, 0.22, ("cream", "rust", "cream")[i], ("rust", "saffron", "rust")[i])
        for w in (1, -1): stone(s, x, cy + w * 0.70, 0.10, 0.09, "saffron", "indigo")
    for x in (0.53, 1.31, 2.09, 2.87):
        for w in (1, -1): bird(s, x, cy + w * 0.47 - 0.06, 0.24, "cream" if w > 0 else "saffron", 1 if x < 1.7 else -1); stone(s, x, cy, 0.055, 0.13, "teal", "cream")
    return wool(bend(s.array(), 2.4, 90, 71), 72, 1.3) * 0.94
def hanging():
    """On its side: what is above in it lies to the right."""
    W, H, SX, SY = 2048, 1024, 2.7, 1.7; s = Sheet(W, H, SX, SY, "sand"); lines = np.cumsum([0.20, 0.15, 0.13, 0.17, 0.12, 0.15, 0.13, 0.16, 0.14, 0.18, 0.16, 0.2])
    for i, x in enumerate(lines): c = ("night", "indigo", "indigo", "woad", "woad", "woad", "teal", "teal", "verdi", "verdi", "sand", "sand")[i]; q = [(x + 0.020 * np.sin(y * 7.4 + i * 1.9) + 0.012 * np.sin(y * 17 + i), y) for y in np.linspace(-0.05, SY + 0.05, 90)]; p = q if i else q; s.poly([(0 if i == 0 else x - 0.030, y) if i == 0 else (a - 0.032, y) for (a, y) in q][::-1] + p, c); s.line([(a + 0.012, y) for a, y in q], "cream" if i < 9 else "rose", 0.010)
    boat(s, 0, 0, 0.01, 0, 1, 0, False); s.line([(2.30, -0.1), (2.30, SY + 0.1)], "rust", 0.03); s.line([(2.36, -0.1), (2.36, SY + 0.1)], "terra", 0.05)
    # (High over the last line, small: a boat that lies on the rock.)
    t = Sheet(1024, 2048, SY, SX, "sand"); boat(t, 0.85, 2.02, 0.62, 0.10, 1, 0, False, dry=True); m = np.asarray(t.im.rotate(-90, expand=True)); base = np.asarray(s.im).copy(); on = np.abs(m.astype(int) - np.array(np.asarray(Sheet(8, 8, 1, 1, "sand").im)[0, 0]).astype(int)).sum(-1) > 12; base[on] = m[on]; a = base.astype(np.float32) / 255
    a = wool(np.swapaxes(bend(a, 3.0, 70, 91), 0, 1), 92, 1.7); a = np.swapaxes(a, 0, 1); worn = smooth(0.7, 2.0, many(H, W, 80, 95, 5))[..., None]; return np.clip(a * (1 - 0.35 * worn) + np.array([0.42, 0.33, 0.22]) * 0.35 * worn, 0, 1) * 0.88
def banner():
    """On its side, too: whatever swims and flies to the right in it is on its way up, and up there lies the cave."""
    W, H, SX, SY = 4096, 1024, 6.6, 1.44; s = Sheet(W, H, SX, SY, "night"); mid = SY / 2; B = 0.15
    wave = lambda x, a, k, f: [(x + a * np.sin(y * k + f) + 0.4 * a * np.sin(y * k * 2.3 + 2 * f), y) for y in np.linspace(-0.05, SY + 0.05, 120)]
    for i, (x, c) in enumerate(((0.55, "indigo"), (1.15, "woad"), (1.75, "teal"), (2.35, "verdi"), (2.95, "sand"), (3.55, "cream"))): e = wave(x, 0.055, 6.5, i * 1.7); s.poly(e + [(SX, SY + 0.1), (SX, -0.1)], c); s.line(e, "cream" if i < 4 else "saffron", 0.022); s.line([(a + 0.06, y) for a, y in wave(x, 0.055, 6.5, i * 1.7)], "cream" if i < 3 else "ochre", 0.008); s.line([(a + 0.10, y) for a, y in wave(x, 0.055, 6.5, i * 1.7)], ("woad", "teal", "verdi", "sand", "saffron", "saffron")[i], 0.008)
    # The field at its upper end, with teeth towards the light below it.
    top = 5.05; s.poly([(top, 0), (SX, 0), (SX, SY), (top, SY)], "saffron"); n = 6; w = (SY - 2 * B) / n
    for i in range(n): y = B + i * w; s.poly([(top + 0.004, y), (top - 0.07, y), (top - 0.07, y + w * 0.17), (top - 0.14, y + w * 0.17), (top - 0.14, y + w * 0.33), (top - 0.21, y + w * 0.33), (top - 0.21, y + w * 0.67), (top - 0.14, y + w * 0.67), (top - 0.14, y + w * 0.83), (top - 0.07, y + w * 0.83), (top - 0.07, y + w), (top + 0.004, y + w)], "saffron")
    for x, c, t in ((top + 0.10, "rust", 0.030), (top + 0.16, "terra", 0.014)): s.line([(x, B), (x, SY - B)], c, t)
    # Fish: many and large below, fewer farther up; then they have wings.
    for x, y, L, c in ((0.50, 0.40, 0.46, "teal"), (0.46, 1.04, 0.42, "rose"), (0.98, 0.72, 0.58, "cream"), (1.02, 0.32, 0.40, "saffron"), (1.06, 1.14, 0.42, "teal"), (1.55, 0.50, 0.54, "rose"), (1.60, 1.00, 0.50, "cream"), (2.12, 0.76, 0.52, "saffron"), (2.16, 0.33, 0.36, "cream"), (2.20, 1.14, 0.36, "rose"), (2.66, 0.52, 0.42, "indigo"), (2.70, 0.98, 0.42, "rust")): fish(s, x, y, L, 1, c)
    for x, y, L, c, t in ((3.18, 0.72, 0.52, "indigo", 0.0), (3.40, 0.36, 0.42, "rust", 0.08), (3.44, 1.02, 0.42, "woad", -0.06), (3.90, 0.58, 0.46, "terra", 0.04), (4.00, 0.98, 0.38, "indigo", -0.10), (4.32, 0.36, 0.34, "woad", 0.12), (4.40, 0.76, 0.38, "rust", 0.0), (4.74, 0.98, 0.28, "indigo", -0.14), (4.78, 0.52, 0.28, "terra", 0.14)): bird(s, x, y - 0.03, L, c, 1, t)
    # The cave, dark, with a rim of light; in it the last of the water, and a shell.
    arch = lambda r, a, b: [(a, mid - r)] + [(b + r * np.sin(t), mid - r * np.cos(t)) for t in np.linspace(0, np.pi, 40)] + [(a, mid + r)]
    for r, c in ((0.46, "rust"), (0.41, "cream"), (0.34, "terra"), (0.30, "night")): s.poly(arch(r, 5.34, 5.82), c, "umber" if c == "rust" else None, 0.010)
    s.poly([(5.34, mid - 0.30)] + [(5.52 + 0.035 * np.sin(t * 14), mid + t) for t in np.linspace(-0.30, 0.30, 50)] + [(5.34, mid + 0.30)], "teal"); s.line([(5.52 + 0.035 * np.sin(t * 14), mid + t) for t in np.linspace(-0.30, 0.30, 50)], "cream", 0.018); s.line([(5.44 + 0.025 * np.sin(t * 14 + 1), mid + t) for t in np.linspace(-0.30, 0.30, 50)], "verdi", 0.010)
    s.poly([(5.68, mid)] + [(5.68 + 0.19 * np.cos(t) * (1 + 0.05 * np.cos(9 * t)), mid + 0.17 * np.sin(t) * (1 + 0.05 * np.cos(9 * t))) for t in np.linspace(-1.25, 1.25, 40)], "cream", "rose", 0.010); [s.line([(5.69, mid), (5.68 + 0.17 * np.cos(t), mid + 0.155 * np.sin(t))], "rose", 0.008) for t in np.linspace(-1.05, 1.05, 7)]
    for y in (B + 0.12, SY - B - 0.12): [stone(s, x, y, 0.07, 0.075, "cream", "rust") for x in (5.42, 5.66, 5.90)]
    for x, c, t in ((6.36, "terra", 0.014), (6.42, "rust", 0.040), (6.52, "cream", 0.020)): s.line([(x, 0), (x, SY)], c, t)
    # Its borders.
    for y0, y1, m in ((0, B, 1), (SY - B, SY, -1)):
        s.poly([(0, y0), (SX, y0), (SX, y1), (0, y1)], "rust"); q = y0 if m > 0 else y1; [s.line([(0, q + m * a), (SX, q + m * a)], c, t) for a, c, t in ((0.018, "saffron", 0.010), (B - 0.012, "cream", 0.016))]
        for j, x in enumerate(np.arange(0.11, SX, 0.22)): stone(s, x, q + m * 0.076, 0.085, 0.040, ("cream", "teal", "saffron", "rose")[j % 4], "night", "umber")
    s.poly([(0, 0), (0.07, 0), (0.07, SY), (0, SY)], "rust"); s.line([(0.085, 0), (0.085, SY)], "cream", 0.018)
    return np.swapaxes(wool(np.swapaxes(bend(s.array(), 2.2, 80, 101), 0, 1), 102, 1.1), 0, 1)
small = lambda a, h=512, w=1024: a.reshape(h, a.shape[0] // h, w, a.shape[1] // w, 3).mean((1, 3))
def save(k, a): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/canyon-paint-%d.webp" % k); Image.fromarray((np.clip(a, 0, 1)[::-1] * 255).round().astype(np.uint8)).save(to, quality=76, method=6); print(k, os.path.getsize(to) // 1024, "KB")
if __name__ == "__main__":
    if len(sys.argv) > 2: a = {"cloth": cloth, "carpet": carpet, "hanging": hanging, "banner": banner}[sys.argv[1]](); Image.fromarray((a * 255).astype(np.uint8)).resize((a.shape[1] // 2, a.shape[0] // 2), 1).save(sys.argv[2]); sys.exit()
    c = small(cloth(), 2048)
    for k in range(4): save(k, c[(3 - k) * 512 : (4 - k) * 512])
    save(4, small(carpet())); save(5, small(hanging())); save(6, small(banner()))
