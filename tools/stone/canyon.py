# Makes what the hanging village in the canyon is built of, and writes it to public/inside/canyon-0..4.webp: python3 tools/stone/canyon.py [layer to look at, where to]
# Five kinds, laid out as those of the dunes are (stone.py): each 1024 texels wide and 512 high, repeating on all sides, each as four grey tiles side by side: slope across, slope up, height, tone.
#   0 layers   the rock of the wall as it lies: beds of all thicknesses, hard ones that stand out and soft ones eaten away between them, cross-bedding, joints, hollows   (4.8 x 2.4 m)
#   1 planks   old boards side by side, eight of them, with their grain, knots, splits and nails                                                                       (3.2 x 1.6 m)
#   2 mud      plaster of mud and chopped straw, spread by hand, cracked while it dried (what is behind it where it has fallen the shader knows)                        (4.8 x 2.4 m)
#   3 worn     rock and burnt clay that hands and feet have worn                                                                                                       (2.4 x 1.2 m)
#   4 opposite the other wall of the canyon, from the river up to its rim: no slopes in it but the way it faces, as it is too steep for them, and its height without what it leans back   (256 x 128 m)
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
SS = 2; W, H = 1024 * SS, 512 * SS
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W, yy / H
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
def noise(cell, seed, stretch=1.0):
    """Noise that repeats, mean 0, spread 1: its grain is `cell` texels high and `stretch` times as wide."""
    r = np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32); n = gaussian_filter(r, (cell * SS, cell * SS * stretch), mode="wrap"); return n / n.std()
def many(cell, seed, octaves=5, fall=0.55, stretch=1.0):
    s = np.zeros((H, W), np.float32); a = 1.0
    for k in range(octaves):
        c = cell / 2 ** k
        if c * SS < 0.35: break
        s += a * noise(c, seed + k * 17, stretch); a *= fall
    return s / s.std()
def bent(a, dx, dy): return map_coordinates(a, [(yy + dy * SS) % H, (xx + dx * SS) % W], order=1, mode="grid-wrap")
def cracks(cells, seed, wide, whole=0.9, wild=14):
    """Fine lines, as between the plates of dried mud, and mostly broken off: 1 on the line."""
    p = np.random.default_rng(seed).random((cells, 2)) * [W, H]; from scipy.spatial import cKDTree
    q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); wx, wy = many(40, seed + 1, 4), many(40, seed + 2, 4)
    d, _ = cKDTree(q).query(np.stack([(xx + wx * wild * SS).ravel(), (yy + wy * wild * SS).ravel()], -1), 2, workers=2); e = (d[:, 1] - d[:, 0]).reshape(H, W) / SS
    return np.exp(-(e / wide) ** 2) * smooth(0.1, whole, many(60, seed + 3, 3))

def layers():
    """Height in millimetres. The bed at the very foot of the picture begins with a deep joint: there one repeat stands on the next, shifted to the side."""
    r = np.random.default_rng(5); wander = many(60, 401, 4, 0.5, 3.0) * 0.0065 * np.sin(np.pi * Y) ** 0.5 * 1.0; y = np.clip(Y + wander, 0, 0.99999); cut = [0.0]
    while cut[-1] < 1: cut.append(cut[-1] + r.choice([0.022, 0.05, 0.09, 0.14, 0.17]) * r.uniform(0.75, 1.3))
    cut = np.array(cut) / cut[-1]; n = len(cut) - 1; b = np.clip(np.searchsorted(cut, y.ravel(), "right") - 1, 0, n - 1).reshape(H, W); y0, y1 = cut[b] * 512, cut[b + 1] * 512; f = (y * 512 - y0) / (y1 - y0); low, high = y * 512 - y0, y1 - y * 512
    hard = r.random(n); hard[1::3] *= 0.35; hard_ = hard[b]; tone = r.standard_normal(n) * 0.10; thick = (y1 - y0)
    # Each bed is broken by joints of its own; what lies between two of them stands out a little differently.
    h = np.zeros((H, W), np.float32); t = np.zeros((H, W), np.float32); joint = np.zeros((H, W), np.float32); block = np.zeros((H, W), np.float32); lean = many(12, 431, 3) * 3.0
    for k in range(n):
        m = b == k; many_ = max(2, int(r.integers(3, 9) * (1.4 if cut[k + 1] - cut[k] < 0.05 else 1))); at = np.sort(r.random(many_) * W); xs = (xx[m] + lean[m] * SS + (f[m] - 0.5) * r.uniform(-30, 30)) % W; i = np.searchsorted(at, xs, "right"); lo, hi = np.concatenate([[at[-1] - W], at])[i], np.concatenate([at, [at[0] + W]])[i]; d = np.minimum(xs - lo, hi - xs) / SS
        joint[m] = np.exp(-(d / 1.5) ** 2) * (r.random(many_ + 1)[i] > 0.5) * smooth(-0.6, 0.7, lean[m] * 0.5 + 0.6); num = r.random(many_ + 1); num[-1] = num[0]; block[m] = num[i] * smooth(0, 12, d)
    # Hard beds stand out and are round at their edges, soft ones have been eaten away and lie in their shade.
    # (Some of the joints between them have been washed deep, others one hardly sees, and none is the same all the way along.)
    deep = r.random(n + 1) ** 1.6; deep[0] = deep[n] = 1; fades = smooth(-0.5, 1.3, many(38, 436, 3, 0.5, 2.2)); low_, high_ = low + 26 * (1 - deep[b]) * fades + 10 * (1 - deep[b]), high + 26 * (1 - deep[b + 1]) * fades + 10 * (1 - deep[b + 1]); edge = np.minimum(low_, high_); rough_ = many(7, 440, 4, 0.6, 1.8); round_ = smooth(-1.0, 7.5, edge + rough_ * 1.3); under = np.exp(-np.maximum(0, high_) / 3.5) * (hard_ < 0.5)
    h = 26 * hard_ * round_ + 9 * (block - 0.5) * round_ - 13 * (1 - round_) - 12 * joint - 8 * under
    # Fine beds inside of the thick ones; some lie aslant, as the wind once laid them.
    slant = np.where(r.random(n) > 0.45, r.uniform(-0.55, 0.55, n), 0)[b] * smooth(16, 40, thick); s = (y * 512 + slant * (xx / SS) * np.round(1)) ; per = 512 / np.maximum(1, np.round(512 / 7.0)); fine = np.sin(2 * np.pi * (y * 512 / per + slant * xx / W * 24 * np.sign(slant + 1e-6)) + many(18, 451, 3, 0.5, 4) * 1.1)
    fine2 = many(3.2, 455, 4, 0.62, 4.5); some = smooth(-0.2, 1.3, many(46, 457, 3, 0.5, 2.0)); h += 1.3 * fine * (0.2 + hard_) * some + 1.7 * fine2 * (0.4 + 0.8 * hard_)
    # Hollows that wind and salt have eaten, where the bed is soft enough; crumbs and grains.
    hole = smooth(0.95, 2.1, many(8, 460, 3, 0.5, 1.5)) * smooth(-0.1, 1.2, many(50, 465, 3)) * smooth(3, 12, edge); h -= 17 * hole; face = many(24, 470, 6, 0.62, 1.15); grain = many(1.5, 480, 3, 0.7); h += 6.4 * face * (0.6 + 0.5 * (1 - hard_)) + 0.55 * grain
    chip = smooth(0.9, 1.5, many(13, 485, 4, 0.6)) * smooth(16, 3, edge); h -= 9 * chip * round_
    # Dark skin that rain has drawn down over it, and paler rock where a piece has fallen off lately.
    run = smooth(0.3, 2.0, many(10, 490, 4, 0.6, 0.5) + 0.9 * many(26, 495, 3)[H // 2][None, :] ) * 0.5; t = 0.58 + tone[b] * 0.95 + 0.030 * fine * (0.4 + hard_) * some + 0.034 * fine2 + 0.05 * grain + 0.085 * face - 0.17 * run - 0.10 * joint - 0.13 * hole + 0.13 * chip - 0.07 * (1 - round_) + 0.10 * (block - 0.5); return h, t, 4800
def planks():
    r = np.random.default_rng(31); n = 8; k = np.clip((Y * n).astype(int), 0, n - 1); f = Y * n - k; h = np.zeros((H, W), np.float32); t = np.zeros((H, W), np.float32); high = 512 / n
    for i in range(n):
        m = k == i; seed = 600 + i * 40; q = f[m] * 200.0; x = xx[m] / SS * 3.125; at = r.uniform(300, 2900)  # (millimetres across and along; where one board ends and the next begins)
        # Rings: the board is a slice of a trunk, so its grain runs in long narrow flames, and bends round its knots.
        g = np.random.default_rng(seed).standard_normal((64 * SS * 2, W)).astype(np.float32); wav = gaussian_filter(g, (30, 330), mode="wrap"); wav /= wav.std(); rows = (f[m] * 64 * SS).astype(int); cols = xx[m].astype(int); v = q + wav[rows, cols] * 7.0; dark = np.zeros(len(q)); lift = np.zeros(len(q))
        for _ in range(r.integers(1, 4)):
            kx, ky, R = r.uniform(0, 3200), r.uniform(35, 165), r.uniform(7, 15); dx = (x - kx + 1600) % 3200 - 1600; dy = q - ky; e = np.hypot(dx / 1.7, dy); v += np.sign(dy) * -26 * np.exp(-(dx / 95) ** 2) * np.exp(-np.abs(dy) / 32); dark += 0.40 * smooth(R * 1.25, R * 0.6, e) + 0.13 * np.sin(e * 1.5) * smooth(R * 1.2, R * 0.8, e); lift += 1.6 * smooth(R * 1.5, R * 0.7, e)
        c = r.uniform(40, 160); ring = np.abs(v - c) ** 1.18 / r.uniform(7.5, 11); late = 0.5 + 0.5 * np.sin(2 * np.pi * ring); late = late ** 2.2; fib = gaussian_filter(np.random.default_rng(seed + 1).standard_normal((64 * SS * 2, W)).astype(np.float32), (1.1, 60), mode="wrap"); fib /= fib.std(); fib = fib[rows, cols]
        # Its splits begin at its ends, its edges are worn round, and it has bent a little across.
        ends = np.minimum((x - at) % 3200, (at - x) % 3200); split = np.zeros(len(q))
        for _ in range(3): sy = r.uniform(30, 170); long = r.uniform(200, 800); split += np.exp(-((q - sy - 5 * np.sin(x / 90 + sy)) / 1.7) ** 2) * smooth(long, long * 0.4, ends) * (r.random() < 0.75)
        edge = np.minimum(np.minimum(q, 200 - q) - 5.5 - 1.6 * wav[rows, cols] , ends - 1.5); face = smooth(-1.5, 9, edge); gap = 1 - smooth(-3.2, 0.2, edge); cup = r.uniform(-1.8, 1.0) * (((q - 100) / 100) ** 2)
        hh = 12 * face + cup + 0.9 * (late - 0.4) + 0.33 * fib + lift - 5 * split - 30 * gap + r.uniform(-1.5, 1.5); own = r.uniform(-0.085, 0.085)
        tt = 0.58 + own - 0.17 * (late - 0.35) + 0.038 * fib - dark * 0.8 - 0.30 * split - 0.42 * gap + 0.05 * smooth(9, 2, edge) * (1 - gap)
        # Nails, two and two, where the joists run beneath; iron has bled into the wood round them.
        for jx in np.arange(200, 3200, 400):
            for ny in (42 + r.uniform(-8, 8), 158 + r.uniform(-8, 8)):
                if r.random() < 0.12: continue
                d = np.hypot(x - jx - r.uniform(-14, 14), q - ny); head = smooth(6.2, 4.6, d); hh += -1.4 * smooth(9.5, 6, d) + 1.7 * head; tt += -0.30 * head - 0.10 * smooth(24, 5, d + 4 * fib)
        h[m] = hh; t[m] = tt
    worn = smooth(-0.4, 1.6, many(60, 990, 4, 0.55, 2.0)); t += 0.055 * worn + 0.03 * many(24, 995, 4, 0.6, 3) - 0.06 * smooth(1.2, 2.1, many(20, 997, 4)); return h, t, 3200
def mud():
    r = np.random.default_rng(77); lumps = many(56, 1100, 4, 0.5); grit = many(1.7, 1110, 3, 0.7); h = 3.6 * lumps + 0.45 * grit + 0.8 * many(12, 1105, 3)
    # Spread with the open hand: sweeps of four fingers, each along a bow of its own.
    sweep = np.zeros((H, W), np.float32); much = np.zeros((H, W), np.float32)
    for _ in range(70):
        cx, cy, R, a0, wide = r.uniform(0, W), r.uniform(0, H), r.uniform(110, 320) * SS, r.uniform(0, 6.28), r.uniform(9, 16) * SS; ox, oy = cx + R * np.cos(a0), cy + R * np.sin(a0); dx, dy = (xx - ox + W / 2) % W - W / 2, (yy - oy + H / 2) % H - H / 2; rad = np.hypot(dx, dy) - R; ang = np.angle(np.exp(1j * (np.arctan2(dy, dx) - a0 - np.pi))); on = np.exp(-(rad / wide) ** 4) * np.exp(-(ang * R / SS / r.uniform(26, 60)) ** 2)
        sweep = sweep * (1 - on) + on * (1.5 * np.cos(rad / wide * np.pi * 3.0) + 1.3 * rad / wide); much = np.maximum(much, on)
    h += 0.62 * sweep; hair = cracks(60, 1200, 1.0, 0.7, 10); wide_ = cracks(16, 1230, 1.5, 1.2, 18); h -= 3.4 * hair + 5.0 * wide_; pit = smooth(1.45, 2.2, many(2.6, 1240, 2)); h -= 2.4 * pit
    # Chopped straw, thumb-long, lying every way in it: some of it stands out, of some only the groove is left.
    im = np.zeros((H, W), np.float32); from PIL import ImageDraw
    a = Image.new("L", (W, H), 0); g = Image.new("L", (W, H), 0); da, dg = ImageDraw.Draw(a), ImageDraw.Draw(g)
    for _ in range(3600):
        x, y, L, w = r.uniform(0, W), r.uniform(0, H), r.uniform(4, 17) * SS, r.uniform(0, np.pi); c, s = np.cos(w) * L / 2, np.sin(w) * L / 2; d, v = (da, int(r.uniform(90, 255))) if r.random() < 0.72 else (dg, 255)
        for ox in (-W, 0, W):
            for oy in (-H, 0, H):
                if -40 < x + ox < W + 40 and -40 < y + oy < H + 40: d.line([(x + ox - c, y + oy - s), (x + ox + c, y + oy + s)], fill=v, width=1 if r.random() < 0.6 else 2)
    straw, groove = (gaussian_filter(np.asarray(q).astype(np.float32) / 255, 0.55, mode="wrap") for q in (a, g)); h += 1.5 * straw - 1.4 * groove; damp = many(80, 1290, 5, 0.6, 0.6)
    return h, 0.56 + 0.030 * lumps + 0.030 * grit + 0.075 * damp + 0.25 * straw - 0.12 * groove - 0.20 * hair - 0.26 * wide_ - 0.10 * pit + 0.02 * sweep, 4800
def worn():
    lumps = many(30, 1300, 4, 0.5, 1.3); fine = many(1.6, 1340, 3, 0.7, 1.4); dents = many(15, 1320, 5, 0.6); beds = many(5, 1360, 3, 0.6, 9); pit = smooth(1.35, 2.2, many(3.0, 1365, 2)) * smooth(-0.3, 1.1, many(44, 1361, 3)); scratch = np.maximum(0, many(1.1, 1330, 2, 0.6, 26) - 1.7) * smooth(0, 1.2, many(40, 1335, 3)); line = cracks(11, 1345, 0.9)
    h = 0.9 * lumps + 0.45 * beds + 0.3 * fine + 1.5 * dents - 3.0 * pit - 0.8 * scratch - 4.5 * line; dust = smooth(-0.2, 1.4, -dents + 0.5 * many(5, 1347, 3)); return h, 0.53 + 0.05 * beds + 0.05 * fine + 0.05 * lumps + 0.05 * many(60, 1350, 5) + 0.08 * dust - 0.14 * pit - 0.04 * scratch - 0.22 * line, 2400
def opposite():
    """The wall opposite, 256 m of it and 128 m high (0.25 m to a texel): how far it stands out (m), and its tone. Cliffs of hard beds that draw back in steps, buttresses and gullies through all of them; and on every step lies what has come down, highest under the gullies."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(91); M = 128.0 / H; y = Y * 128; z = X * 256; tz = 2 * np.pi * X; v = y + 1.1 * np.sin(tz + 0.7) + 0.5 * np.sin(3 * tz + 2) + 0.30 * many(24, 1500, 3, 0.5, 2.5)
    row = lambda cell, seed, n=3: many(cell, seed, n, 0.5, 1.0)[H // 3][None, :]  # (what is the same all the way up)
    wob = 2.6 * many(60, 1510, 3, 0.5, 0.5) + 0.8 * many(10, 1512, 3); zz = z + wob; g = np.zeros((H, W), np.float32)
    for a in (np.arange(11) + r.uniform(-0.36, 0.36, 11)) / 11 * 256: wide = r.uniform(3.0, 8.0); d = np.abs((zz - a + 128) % 256 - 128); g = np.maximum(g, r.uniform(0.35, 1.0) * np.clip(1 - d / wide, 0, 1) ** 1.3)
    ridge = lambda c, s: 1 - 2 * np.abs(many(c, s, 2, 0.5, 0.42)) / 1.6
    big = 6.5 * row(150, 1520) + 3.4 * ridge(64, 1525) + 1.3 * ridge(22, 1527) + 0.5 * many(9, 1528, 3, 0.55, 0.4)
    def cells(n, seed, tall, wild):
        q = np.random.default_rng(seed); p = q.random((n, 2)) * [256, 128 / tall]; P = np.concatenate([p + [i * 256, j * 128 / tall] for i in (-1, 0, 1) for j in (-1, 0, 1)]); wx, wy = wild * many(12, seed + 1, 3), wild * many(12, seed + 2, 3); d, i = cKDTree(P).query(np.stack([(z + wx).ravel(), ((y + wy) / tall).ravel()], -1).astype(np.float32), 2, workers=2); return q.random(n)[i[:, 0] % n].reshape(H, W), (d[:, 1] - d[:, 0]).reshape(H, W)
    n1, e1 = cells(420, 1530, 4.5, 0.9); n2, e2 = cells(3000, 1540, 1.3, 0.4)
    cut = np.cumsum(r.choice([0.4, 0.8, 1.5, 2.6, 4.2], 170) * r.uniform(0.7, 1.4, 170)); b = np.clip(np.searchsorted(cut, (v + 6).ravel()), 1, 168).reshape(H, W); low, high = v + 6 - cut[b - 1], cut[b] - v - 6; hard = r.random(170); soft = smooth(-0.5, 1.2, many(30, 1545, 3, 0.5, 1.6)); seam = np.exp(-(np.minimum(low, high) / 0.20) ** 2) * (0.3 + 0.7 * r.random(170)[b]) * soft
    face = 1.9 * (n1 - 0.5) * smooth(0, 0.9, e1) + 0.6 * (n2 - 0.5) * smooth(0, 0.35, e2) + 1.0 * (hard[b] - 0.5) * smooth(0, 0.35, np.minimum(low, high)) - 0.55 * np.exp(-(e1 / 0.25) ** 2) * smooth(-0.6, 0.8, many(20, 1546, 3)) - 0.45 * seam + 0.30 * many(6, 1550, 4, 0.6)
    # The steps: at which height, how far each draws back; here more, there less, and in places two cliffs are one.
    steps = ((13, 6.0), (34, 8.0), (71, 3.5), (80, 7.0), (114, 5.0)); back = np.zeros((H, W), np.float32); base = 0.030 * v; rock = big - 7.0 * g ** 0.9 * smooth(6, 40, v) - 4.0 * g + face; feet = []
    for i, (at, far) in enumerate(steps): much = far * np.clip(0.80 + 0.70 * row(40, 1555 + i * 9), 0.0, 2.0); at_ = at + 2.0 * many(34, 1556 + i * 9, 4, 0.5, 1.4); back = back + much * smooth(at_ - 0.5, at_ + 0.9, v); feet.append((at, back.copy(), much))
    rock = rock - back - base
    # Hollows in the great cliffs, where whole pieces have come out from under a hard bed.
    hollow = np.zeros((H, W), np.float32)
    for a, c, w, h_ in ((38, 40, 12, 13), (121, 40, 8, 8), (171, 40, 15, 18), (84, 90, 9, 10), (205, 90, 11, 13), (150, 17, 8, 9)): d = ((zz - a + 128) % 256 - 128) / w; q = (v - c) / h_; e = np.sqrt(d ** 2 + np.clip(q, 0, 9) ** 2) + 0.16 * many(16, int(1560 + a), 4) ; hollow = np.maximum(hollow, smooth(1.0, 0.72, e) * smooth(-0.3, 0.0, q) * (1 - 0.7 * np.clip(q, 0, 1)))
    rock -= 5.0 * hollow; h = rock; what = np.zeros((H, W), np.float32)
    # What has come down lies on every step and leans against the cliff above it: as high as it gets there, it goes down from there at the angle at which rubble rests.
    fan = gaussian_filter(g, (30 * SS, 3.0 * SS), mode="wrap"); fan /= fan.max(); lumps = many(3.0, 1580, 3, 0.7); furrow = many(9, 1575, 4, 0.6, 0.45)
    for i, (at, bk, much) in enumerate([(-2.0, 0, 0)] + feet):
        k = max(0, min(int((at + 3) / M), H - 1)); shape = gaussian_filter((big - 7.0 * g ** 0.9 * smooth(6, 40, v) - 4.0 * g)[k][None, :], (0, 1.6 * SS), mode="wrap") - 0.03 * at; foot = shape - (bk[min(k + 8, H - 1)][None, :] if i else 0); high_ = 13 if i == 0 else 0.62 * much; top = at + high_ * np.clip(0.80 + 0.5 * row(30, 1590 + i * 7), 0.1, 2) + (17 if i == 0 else 8) * fan[min(k + 20, H - 1)][None, :]
        heap = foot + (top - v + 0.8 * furrow) * 1.25 + 0.34 * smooth(0.8, 2.2, lumps) + 0.08 * lumps
        if i: heap = np.minimum(heap, foot + much + 0.5 + 0.5 * furrow - 0.35 * np.maximum(0, at - v)); heap = np.where(v > at - 7.0, heap, -99)
        on = heap > h; h = np.where(on, heap, h); what = np.where(on, 1, what)
    what = gaussian_filter(what, 0.8 * SS, mode=("nearest", "wrap"))
    ao = np.ones((H, W), np.float32)
    for s, k in ((0.6, 0.50), (2.0, 0.22), (6.5, 0.075)): ao *= np.clip(1 - k * np.maximum(0, gaussian_filter(h, s / M, mode=("nearest", "wrap")) - h), 0.25, 1)
    run = smooth(0.3, 2.0, many(7, 1590, 4, 0.6, 0.22) + 0.7 * many(24, 1595, 3, 0.5, 0.4)); wallish = 1 - what
    tone = 0.62 + wallish * (0.24 * (r.random(170)[b] - 0.5) * soft + 0.10 * (n1 - 0.5) + 0.06 * (n2 - 0.5) - 0.20 * run - 0.10 * seam) + 0.045 * many(5, 1600, 4, 0.65) + what * (0.03 + 0.10 * smooth(0.6, 2.2, lumps) - 0.05 * furrow)
    return h, np.clip(tone, 0.05, 1) * ao, 256000
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((layers, planks, mud, worn, opposite)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    h, t, wide = make(); mm = wide / W  # millimetres to a texel
    # (Row 0 is the lowest: v runs up.)
    sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    q = [np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)]
    if make is opposite: sx, sy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / (256 / W), np.gradient(h, 128 / H, axis=0); n = 1 / np.sqrt(1 + sx * sx + sy * sy); q[:3] = [0.5 - 0.5 * small(sx * n), 0.5 - 0.5 * small(sy * n), np.clip((small(h - 12 + 0.36 * 128 * Y) + 24) / 50, 0, 1)]; q = [gaussian_filter(a, b, mode=("nearest", "wrap")) for a, b in zip(q, (0.8, 0.8, 1.6, 0.6))]  # (Nobody comes nearer to it than sixty metres.)
    rows.append(np.concatenate(q, 1)); print(k, make.__name__, "relief %.0f, steepest %.2f, middle height %.2f, tone %.2f" % (hi - lo, np.quantile(np.abs(sx), 0.999), q[2].mean(), q[3].mean()))
all_ = [(r * 255).round().astype(np.uint8) for r in rows]
if len(sys.argv) > 1: Image.fromarray(all_[0][::-1]).save(sys.argv[2]); sys.exit()
for k, r in enumerate(all_): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/canyon-%d.webp" % k); Image.fromarray(np.stack([r] * 3, -1)).save(to, quality=(54, 70, 50, 46, 38)[k], method=6); print(k, r.shape, os.path.getsize(to) // 1024, "KB")
