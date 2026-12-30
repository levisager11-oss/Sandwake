# Makes the timber the houses in the sea are built of, and writes it to public/inside/coast-0..3.webp: python3 tools/stone/coast.py [layer to look at] [where to]
# Four kinds, as in stone.py: each 1024 texels wide and 512 high, repeating on all sides, each as four grey tiles side by side: slope across, slope up, height, tone.
#   0 strakes  the skin of old hulls: planks of 24 cm, caulked seams, trenails, knots, long cracks       (4.8 x 2.4 m)
#   1 deck     planks of 16 cm that many feet have worn, pitch in their seams, bungs over the bolts      (3.2 x 1.6 m)
#   2 lime     limewash on the same strakes, brushed on year after year, drips, salt that comes through  (4.8 x 2.4 m)
#   3 beams    big timber without joints: adze marks, deep shakes                                        (2.4 x 1.2 m)
# (Where a plank ends in kinds 0 and 2 the shader knows, too: it gives every plank the paint of another ship. See BUTT.)
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
SS = 2; W, H = 1024 * SS, 512 * SS
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W, yy / H
FY, FX = np.fft.fftfreq(H)[:, None], np.fft.rfftfreq(W)[None]
def blur(a, sy, sx):  # (by way of its waves: with grain that runs for a metre anything else takes minutes)
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * np.pi ** 2 * ((sy * FY) ** 2 + (sx * FX) ** 2)), (H, W)).astype(np.float32)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def noise(cell, seed, stretch=1.0):
    r = np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32); n = blur(r, cell * SS, cell * SS * stretch); return n / n.std()
def many(cell, seed, octaves=5, fall=0.55, stretch=1.0):
    s = np.zeros((H, W), np.float32); a = 1.0
    for k in range(octaves):
        c = cell / 2 ** k
        if c * SS < 0.35: break
        s += a * noise(c, seed + k * 17, stretch); a *= fall
    return s / s.std()
BUTT = lambda row: (row * 0.618 + 0.13) % 1  # where on the way across a plank of that row ends
def planks(rows, wide, seed, wander):
    """Rows of planks: how far a place is from the long edge of its plank and from its end (mm), how far up in it (mm), its row, and a number or three for each plank."""
    high = wide * H / W / rows; mm = wide / W; wy = many(60, seed, 3, 0.5, 5) * wander; y = (yy * mm + wy) % (high * rows); row = np.clip((y / high).astype(int), 0, rows - 1); up = y - row * high
    ends = np.array([BUTT(r) for r in range(rows)]); d = (X - ends[row] + 0.5) % 1 - 0.5; num = np.random.default_rng(seed + 9).random((rows, 4)).astype(np.float32); return np.minimum(up, high - up), np.abs(d) * wide, up, row, num[row], d * wide, high
def grain(up, row, num, seed, wide, fine=1.0, knots=None):
    """The rings of a tree cut lengthwise: contour lines that run along and close in long tongues; fibres; and knots, round which all of it flows."""
    mm = wide / W; bend = np.zeros((H, W), np.float32); eyes = np.zeros((H, W), np.float32); core = np.zeros((H, W), np.float32)
    for kx, ky, r in knots if knots is not None else []:
        dx = ((xx * mm - kx + wide / 2) % wide - wide / 2); dy = ((yy * mm - ky + H * mm / 2) % (H * mm) - H * mm / 2); q = np.exp(-(dx / (r * 4.2)) ** 2 - (dy / (r * 1.9)) ** 2); bend += np.sign(dy) * q * r * 1.5; d = np.hypot(dx / 1.25, dy); eyes = np.maximum(eyes, smooth(r * 1.25, r * 0.8, d)); core += np.sin(d / r * 9) * smooth(r * 1.1, r * 0.8, d)
    f = (up + bend) / (15.0 * fine) + num[..., 0] * 9 + 2.6 * many(30, seed, 2, 0.4, 16) + 0.25 * many(7, seed + 3, 3, 0.6, 12); t = f % 1; late = smooth(0.35, 0.93, t) * smooth(1.0, 0.95, t)
    fibre = many(1.0, seed + 5, 2, 0.7, 26); long = many(3.2, seed + 7, 3, 0.6, 30); late = late * (1 - eyes) + eyes * (0.5 + 0.35 * core); return late, fibre, long, eyes
def checks(seed, much, stretch=34):
    """Long cracks along the grain: narrow, deep, broken off."""
    a = many(1.6, seed, 2, 0.6, stretch); return smooth(much, much + 0.7, a) * smooth(0.0, 0.9, many(34, seed + 4, 3, 0.5, 3))
def rounds(up, high, wide, every, seed, r, two=True):
    """Trenails: at every rib one low and one high in the plank, in turns. How far a place is from the middle of the nearest (mm), and a number for each."""
    n = round(wide / every); i = np.floor(X * n); jx = np.random.default_rng(seed).uniform(-9, 9, (64, 64, 2)); rowi = np.floor(yy * (wide / W) / high).astype(int) % 64; ii = i.astype(int) % 64; low = ((ii + rowi) % 2) * 0.44 + 0.28
    dx = (X * n - i - 0.5) * every + jx[rowi, ii, 0]; dy = up - high * low + jx[rowi, ii, 1] * 0.8; return np.hypot(dx, dy) / r, np.random.default_rng(seed + 1).random((64, 64))[rowi, ii], dx / r, dy / r
def knotted(many_, wide, seed, least, most): r = np.random.default_rng(seed); return [(r.uniform(0, wide), r.uniform(0, wide / 2), r.uniform(least, most)) for _ in range(many_)]

def strakes():
    e, end, up, row, num, _, high = planks(10, 4800, 11, 3.2); late, fibre, long, eyes = grain(up, row, num, 100, 4800, 1.0, knotted(17, 4800, 5, 11, 24)); crack = checks(120, 1.75); edge = np.minimum(e, end)
    ragged = many(5, 131, 4, 0.6) * 1.6; seam = 1 - smooth(2.4, 6.0, edge + ragged); rounded = smooth(4, 21, edge + 1.5 * ragged); pitch = smooth(-0.9, 0.5, many(26, 140, 3, 0.5, 3)); pin, pn, px, py = rounds(up, high, 4800, 600, 7, 15.5); peg = smooth(1.04, 0.94, pin); ring = np.exp(-((pin - 1) / 0.10) ** 2); wedge = np.exp(-((px * np.cos(pn * 6) + py * np.sin(pn * 6)) / 0.11) ** 2) * peg
    stain = np.exp(-np.maximum(0, pin - 0.9) * 0.9) * np.exp(-np.abs(px) * 0.4)
    h = 8.0 * rounded - 10 * seam * (1 - 0.55 * pitch) + (num[..., 1] - 0.5) * 7 + (num[..., 2] - 0.5) * (up / high - 0.5) * 9 + 0.9 * late + 0.55 * fibre + 1.0 * long - 6.5 * crack * (1 - seam) + 2.0 * eyes + peg * (1.8 + 2.4 * (pn - 0.5)) - 2.6 * ring - 1.2 * wedge + 1.8 * many(60, 150, 3, 0.5, 4)
    t = 0.56 + (num[..., 3] - 0.5) * 0.34 - 0.17 * late + 0.045 * fibre + 0.075 * long + 0.05 * many(90, 180, 4, 0.55, 5) - 0.30 * crack - 0.34 * seam - 0.18 * eyes + peg * (0.05 - 0.10 * pn) - 0.16 * ring - 0.10 * wedge - 0.12 * stain * (pn > 0.35) - 0.10 * (1 - rounded); return h, t, 4800
def deck():
    e, end, up, row, num, _, high = planks(10, 3200, 31, 1.4); late, fibre, long, eyes = grain(up, row, num, 300, 3200, 0.72, knotted(9, 3200, 9, 7, 13)); crack = checks(320, 2.0); edge = np.minimum(e, end); ragged = many(4, 331, 3, 0.6) * 0.9
    seam = 1 - smooth(2.6, 4.4, edge + ragged); round_ = smooth(2, 12, edge); pin, pn, px, py = rounds(up, high, 3200, 800, 17, 11.5); peg = smooth(1.03, 0.95, pin); ring = np.exp(-((pin - 1) / 0.09) ** 2); foot = smooth(-0.8, 1.6, many(70, 340, 4, 0.55, 1.6)); scratch = np.maximum(0, many(0.9, 350, 2, 0.6, 22) - 2.0); scratch = scratch + np.roll(np.maximum(0, map_coordinates(noise(0.9, 351, 26), [(yy + 0.35 * xx) % H, xx], order=1, mode="grid-wrap") - 2.4), 77, 1)
    # (Soft wood between the rings is gone where people walk: they stand up like the ribs of a leaf.)
    h = 2.6 * round_ + (num[..., 1] - 0.5) * 2.6 + (1.0 + 0.7 * foot) * late + 0.35 * fibre + 0.6 * long - 2.6 * crack + 0.8 * eyes + 0.9 * peg * (pn - 0.4) - 1.0 * ring + seam * (1.6 * many(5, 360, 2) - 0.6) - 0.5 * scratch + 1.3 * many(70, 370, 3, 0.5, 2.5)
    t = 0.60 + (num[..., 3] - 0.5) * 0.20 - 0.11 * late + 0.04 * fibre + 0.055 * long + 0.07 * foot + 0.045 * many(50, 380, 5, 0.6, 2) - 0.22 * crack - 0.10 * eyes + peg * (0.10 * (pn - 0.5)) - 0.14 * ring - 0.05 * scratch - 0.07 * smooth(9, 3, edge); t = t * (1 - seam) + seam * (0.045 + 0.02 * many(4, 390, 2)); return h, t, 3200
def lime():
    e, end, up, row, num, _, high = planks(10, 4800, 11, 3.2); late, fibre, long, eyes = grain(up, row, num, 100, 4800, 1.0, knotted(17, 4800, 5, 11, 24)); edge = np.minimum(e, end); seam = 1 - smooth(1.5, 8.5, edge + many(6, 531, 3) * 1.5); brush = many(1.7, 540, 3, 0.7, 14); lay = many(18, 545, 3, 0.55, 7); lumps = many(3.0, 550, 3, 0.7); thick = smooth(-0.6, 1.4, many(44, 560, 4, 0.55, 2)); hair = checks(565, 1.9, 9)
    drip = smooth(1.4, 2.6, many(20, 570, 1, 0.6, 0.06)) * smooth(0.2, 1.2, many(30, 571, 3)); bloom = smooth(0.9, 2.0, many(40, 575, 5, 0.62)) * (0.6 + 0.4 * smooth(-0.5, 1.2, lumps))
    h = 5.5 * smooth(1, 17, edge) - 3.6 * seam + (num[..., 1] - 0.5) * 6 + 0.35 * late + 0.40 * brush + 0.9 * lay + 0.45 * lumps * thick + 1.0 * drip - 1.3 * hair + 1.4 * bloom * np.maximum(0, lumps) + 1.6 * many(80, 580, 3)
    t = 0.60 + 0.028 * brush + 0.035 * lay + (num[..., 3] - 0.5) * 0.09 - 0.045 * late * (1 - 0.6 * thick) - 0.17 * seam * (1 - 0.4 * thick) + 0.070 * many(60, 590, 5, 0.6, 0.8) - 0.06 * (1 - thick) + 0.06 * bloom + 0.04 * drip - 0.13 * hair; return h, t, 4800
def beams():
    up = yy * 2400 / W; num = np.zeros((H, W, 4), np.float32); k = knotted(7, 2400, 21, 13, 26); late, fibre, long, eyes = grain(up + 26 * noise(110, 699, 3) + 40 * np.sin(Y * 2 * np.pi), 0 * up, num, 700, 2400, 0.9, k); crack = checks(720, 1.55, 40); deep = checks(730, 1.9, 60)
    # Hewn with the adze: shallow dishes in rows, and here and there a splinter that has torn out.
    s = (X * 26 + 0.8 * many(50, 740, 2, 0.5) * 0.25) % 1; row = np.sin(Y * 2 * np.pi * 7 + many(50, 741, 2) * 0.5); dish = (np.abs(s - 0.5) * 2) ** 2 * smooth(-0.9, 0.9, many(40, 745, 3)); torn = smooth(1.5, 2.1, many(8, 750, 3, 0.5, 7)); worn = smooth(-0.3, 1.5, many(60, 755, 4))
    h = 2.6 * dish + 0.9 * row + 1.1 * late + 0.6 * fibre + 1.2 * long - 6 * crack - 13 * deep + 2.4 * eyes - 3.5 * torn + 2.4 * many(70, 760, 3, 0.5, 3)
    t = 0.54 - 0.13 * late + 0.045 * fibre + 0.085 * long + 0.06 * many(80, 780, 5, 0.6, 3) + 0.045 * dish - 0.20 * crack - 0.40 * deep - 0.14 * eyes + 0.10 * torn + 0.06 * worn; return h, t, 2400
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((strakes, deck, lime, beams)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    h, t, wide = make(); mm = wide / W; sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    q = [np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)]; rows.append(np.concatenate(q, 1)); print(k, make.__name__, "relief %.0f mm, steepest %.2f, tone %.2f to %.2f, mean %.2f" % (hi - lo, np.quantile(np.abs(sy), 0.999), np.quantile(t, 0.01), np.quantile(t, 0.99), t.mean()))
all_ = [(r * 255).round().astype(np.uint8) for r in rows]
if len(sys.argv) > 1: Image.fromarray(np.concatenate([all_[0][::-1, 2048:3072], all_[0][::-1, 3072:]], 0)).save(sys.argv[2]); sys.exit()
for k, r in enumerate(all_): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/coast-%d.webp" % k); Image.fromarray(np.stack([r] * 3, -1)).save(to, quality=76, method=6); print(k, r.shape, os.path.getsize(to) // 1024, "KB")
