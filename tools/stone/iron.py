# Makes what the ironworks of the black land is built of, and writes it to public/inside/iron-0..3.webp: python3 tools/stone/iron.py [layer to look at, where to]
# Four kinds as in stone.py (each 1024 texels wide and 512 high, repeating on all sides, four grey tiles side by side: slope across, slope up, height, tone), in the places of its four:
#   0 lava     large blocks of black lava, full of the holes its gas has left, their edges broken          (4.8 x 2.4 m)
#   1 brick    courses of brick, burnt unevenly, some of them glazed by the heat, some flaked, all sooty     (3.2 x 1.6 m)
#   2 plates   iron plates, lapped one over the other and riveted, with scale and rust                      (2.4 x 1.2 m)
#   3 slag     what the floor is trodden of: ash, sand, crumbs of slag; and whatever else has no joints     (4.8 x 2.4 m)
# (The shader lays the third kind twice as large and the fourth half as large: src/inside/iron/kit.ts makes up for it.)
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
SS = 2; W, H = 1024 * SS, 512 * SS; rnd = np.random.default_rng(7)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W, yy / H
blur = lambda a, s: gaussian_filter(a, s, mode="wrap")
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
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
def cracks(cells, seed, wide):
    """Fine lines, as between the plates of dried mud, and mostly broken off: 1 on the line."""
    p = np.random.default_rng(seed).random((cells, 2)) * [W, H]; from scipy.spatial import cKDTree
    q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); wx, wy = many(40, seed + 1, 4), many(40, seed + 2, 4)
    d, _ = cKDTree(q).query(np.stack([(xx + wx * 14 * SS).ravel(), (yy + wy * 14 * SS).ravel()], -1), 2, workers=-1); e = (d[:, 1] - d[:, 0]).reshape(H, W) / SS
    return np.exp(-(e / wide) ** 2) * smooth(0.1, 0.9, many(60, seed + 3, 3))
def blocks(courses, least, most, seed, wander, joint, short=0):
    """Courses of stones: how far each texel is from the edge of its stone (texels), a number for each stone (0 to 1, three of them), and where in the stone it lies. `short`: so many of them show only their head, half as wide; and no two neighbours are alike."""
    r = np.random.default_rng(seed); hs = r.uniform(0.78, 1.25, courses); edge = np.concatenate([[0], np.cumsum(hs / hs.sum())]); wx, wy = many(26, seed + 5, 3) * wander * SS, many(26, seed + 6, 3) * wander * SS
    x, y = (xx + wx) % W, (yy + wy) % H; row = np.clip(np.searchsorted(edge * H, y.ravel(), "right") - 1, 0, courses - 1).reshape(H, W); y0, y1 = edge[row] * H, edge[row + 1] * H
    d = np.zeros((H, W), np.float32); ids = np.zeros((H, W, 3), np.float32); u = np.zeros((H, W), np.float32); last = None
    for k in range(courses):
        for t in range(200):
            w = []; 
            while sum(w) < 1: w.append(r.uniform(least, most) * (0.5 if short and r.random() < short else 1))
            w = np.array(w) / sum(w); cut = (np.cumsum(w) + r.random()) % 1
            if last is None or min(abs((a - b + 0.5) % 1 - 0.5) for a in cut for b in last) > least * 0.20: break
        last = cut; cut = np.sort(cut); m = row == k; xs = x[m] / W; i = np.searchsorted(cut, xs, "right"); lo = np.concatenate([[cut[-1] - 1], cut])[i]; hi = np.concatenate([cut, [cut[0] + 1]])[i]
        d[m] = np.minimum(xs - lo, hi - xs) * W; u[m] = (xs - lo) / (hi - lo); num = r.random((len(cut), 3)).astype(np.float32)
        # (Bricks of one shade side by side would be one long bar from afar: every other one is of the darker half.)
        if short: num[:, 0] = num[:, 0] * 0.55 + 0.45 * ((np.arange(len(cut)) + (r.random(len(cut)) < 0.22)) % 2)
        ids[m] = num[i % len(cut)]
    dy = np.minimum(y - y0, y1 - y); # corners are rounded, not sharp
    R = joint * 2.2 * SS; a, b = np.maximum(R - d, 0), np.maximum(R - dy, 0); e = np.where((d < R) & (dy < R), R - np.hypot(a, b), np.minimum(d, dy)); return e / SS, ids, u, (y - y0) / (y1 - y0)
def pits(seed, much, size):
    n = many(size, seed, 2, 0.5); return smooth(much, much + 0.9, n)


def stone(seed, laid=14):
    """Sandstone close up: grains, thin beds, little pits. Height in millimetres, and its tone."""
    beds = many(9, seed, 4, 0.6, laid); grain = many(1.6, seed + 40, 3, 0.7); lumps = many(34, seed + 50, 4, 0.5); p = pits(seed + 60, 1.35, 3.2) * smooth(-0.3, 1.1, many(46, seed + 61, 3))
    return 1.3 * lumps + 0.5 * beds + 0.42 * grain - 4.2 * p, 0.10 * beds + 0.055 * grain + 0.10 * lumps - 0.22 * p
def rock(seed, laid=1.4):
    """Lava close up: rough, with round holes of all sizes. Height in millimetres, and its tone."""
    lumps = many(30, seed, 5, 0.6, laid); grain = many(1.7, seed + 40, 3, 0.75); big = pits(seed + 60, 1.25, 4.2); mid = pits(seed + 61, 1.15, 2.1); fine = pits(seed + 62, 1.0, 1.1); bed = smooth(-0.7, 0.9, many(60, seed + 63, 3))
    return 2.0 * lumps + 0.7 * grain - (5.5 * big + 3.4 * mid + 1.6 * fine) * (0.35 + 0.65 * bed), 0.05 * grain + 0.09 * lumps - (0.20 * big + 0.13 * mid + 0.07 * fine) * (0.4 + 0.6 * bed)
def lava():
    e, ids, u, v = blocks(4, 0.15, 0.30, 47, 1.3, 3.0); h, t = rock(1100); chip = many(9, 1131, 4, 0.62); bite = np.clip(smooth(0.1, 2.0, many(20, 1140, 3)) * 17, 0, 17); e2 = e - np.maximum(0, chip * 2.2 + 1.4) - bite * smooth(22, 2, e)
    face = smooth(-0.5, 13, e2); joint = 1 - smooth(-1.6, 1.4, e2)
    # Dressed with a point: rows of small dents, on some blocks more than on others.
    dents = np.maximum(0, many(3.6, 1150, 2, 0.5, 1.8) - 0.6) * (0.2 + 0.8 * ids[..., 1]) * smooth(6, 16, e); lean = (ids[..., 0] - 0.5) * (u - 0.5) * 16 + (ids[..., 2] - 0.5) * (v - 0.5) * 14
    h = h * (0.7 + 0.7 * ids[..., 1]) + 19 * face + (ids[..., 1] - 0.5) * 11 + lean - 3.2 * dents - 9 * joint; crack = cracks(20, 1170, 1.2) * smooth(0.5, 0.85, ids[..., 0]); h -= 8 * crack
    ash = smooth(0.7, 1.9, many(70, 1180, 5, 0.6, 1.6)); t = 0.47 + t + (ids[..., 0] - 0.5) * 0.34 + 0.06 * many(120, 1181, 3) - 0.045 * dents - 0.22 * crack - 0.10 * joint + 0.17 * smooth(8, 1, e2) * (1 - joint) + 0.13 * ash; return h, t, 4800
def brick():
    e, ids, u, v = blocks(16, 0.074, 0.092, 61, 0.55, 2.1, 0.34); h, t = stone(1300, 1.3); chip = many(4.5, 1331, 4, 0.62); e2 = e - np.maximum(0, chip * 1.1 + 0.5); face = smooth(-0.3, 4.2, e2); joint = 1 - smooth(-1.0, 1.0, e2)
    # Some have lost their face to the frost of many winters and the fire of as many days; some have run like glass.
    flaked = smooth(0.80, 0.90, ids[..., 2]) * smooth(-0.6, 0.5, many(13, 1340, 4)); glass = smooth(0.88, 0.94, ids[..., 1]); lean = (ids[..., 0] - 0.5) * (u - 0.5) * 7 + (ids[..., 2] - 0.5) * (v - 0.5) * 5
    h = h * 0.8 * (1 - 0.75 * glass) + 9.5 * face + (ids[..., 1] - 0.5) * 6 + lean - 7.5 * flaked - 4 * joint; run = smooth(0.8, 1.8, many(34, 1345, 4, 0.55, 0.5)); h = h * (1 - 0.7 * run) + (9 + 1.1 * many(10, 1346, 3)) * 0.7 * run
    soot = many(90, 1380, 5, 0.6, 0.35); t = 0.55 + 0.7 * t + (ids[..., 0] - 0.5) * 0.34 - 0.13 * glass + 0.13 * flaked - 0.36 * smooth(1.2, -0.6, e2) + 0.10 * run + 0.07 * soot; return h, t, 3200
def slag():
    trod = many(50, 1500, 4, 0.55, 1.3); flat = smooth(-0.5, 0.9, trod); grit = many(2.2, 1510, 3, 0.75); crumbs = smooth(1.15, 1.9, many(4.6, 1520, 3, 0.6)); lumps = smooth(1.55, 2.3, many(11, 1530, 4, 0.55)); wide = many(110, 1535, 3)
    # Feet have pressed it flat along their ways, and drawn what they carried through it.
    drag = np.maximum(0, many(1.6, 1540, 2, 0.6, 20) - 1.4) * flat; h = 4 * wide + 2.6 * trod + (1.1 - 0.75 * flat) * grit + (5 * crumbs + 13 * lumps) * (1 - 0.85 * flat) - 1.3 * drag; line = cracks(30, 1550, 0.9) * flat; h -= 2.4 * line
    glint = smooth(2.1, 2.7, many(2.0, 1560, 2, 0.6)) * (1 - 0.6 * flat); t = 0.44 + 0.055 * trod + 0.075 * grit * (1 - 0.5 * flat) - 0.13 * crumbs * (1 - flat) - 0.10 * lumps + 0.20 * glint + 0.055 * wide - 0.14 * line - 0.05 * drag; return h, t, 4800
def plates():
    mm = 2400 / W; PW, PH = 1200 / mm, 600 / mm; row = np.floor(yy / PH); x = (xx + 0.5 * PW * (row % 2)) % PW; y = yy % PH; col = np.floor(((xx + 0.5 * PW * (row % 2)) % W) / PW); r = np.random.default_rng(5).random((2, 2, 4)); ids = r[row.astype(int) % 2, col.astype(int) % 2]
    # Every plate lies over the next with its lower and its left edge: a step, and two rows of rivets along it.
    wob = many(26, 1700, 3) * 1.1; ex, ey = (x * mm + wob), (y * mm + wob); lip = 6.0 * (1 - smooth(0, 5, np.minimum(ex, ey))); rise = 6.0 * (np.minimum(ex / 90, 1) * 0.3 + np.minimum(ey / 90, 1) * 0.3)
    def row_of(a, off, b, every, shift=0.0):
        q = (b * mm + shift) % every - every / 2; return np.hypot(a * mm - off, q)
    up = np.where(y * mm > 100, 0, 99.0); d = np.minimum.reduce([row_of(x, 28, y, 75) + up, row_of(y, 28, x, 75), row_of(y, 72, x, 75, 37.5)]); head = np.sqrt(np.clip(1 - (d / 15.0) ** 2, 0, 1)); ring = np.exp(-((d - 18) / 4.5) ** 2)
    buckle = many(80, 1710, 3); dent = many(16, 1720, 3, 0.55); scale = smooth(0.2, 1.5, many(22, 1730, 5, 0.65)); grain = many(1.4, 1740, 3, 0.7); flake = smooth(0.9, 1.3, many(9, 1745, 4, 0.6)) * scale; scratch = np.maximum(0, many(1.0, 1750, 2, 0.6, 30) - 1.8)
    h = lip + rise + 9.5 * head + 2.6 * buckle + 0.8 * dent + 0.28 * grain * (0.4 + scale) - 1.0 * flake - 0.35 * scratch; runs = many(26, 1760, 4, 0.6, 0.22)
    t = 0.42 + (ids[..., 0] - 0.5) * 0.18 + 0.10 * scale + 0.05 * runs + 0.045 * grain * (0.4 + scale) - 0.13 * flake + 0.10 * head - 0.16 * ring - 0.17 * np.exp(-(np.minimum(ex, ey) / 5.0) ** 2) + 0.05 * scratch + 0.05 * many(70, 1770, 4); return h, t, 2400
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((lava, brick, plates, slag)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    h, t, wide = make(); mm = wide / W  # millimetres to a texel
    # (Row 0 is the lowest: v runs up.)
    sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    q = [np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)]; rows.append(np.concatenate(q, 1)); print(k, make.__name__, "relief %.0f mm, steepest %.2f" % (hi - lo, np.quantile(np.abs(sx), 0.999)))
all_ = [(r * 255).round().astype(np.uint8) for r in rows]
if len(sys.argv) > 1: Image.fromarray(all_[0]).save(sys.argv[2]); sys.exit()
# (One file for each kind: a phone takes them in one after the other, without holding up a picture.)
for k, r in enumerate(all_): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/iron-%d.webp" % k); Image.fromarray(np.stack([r] * 3, -1)).save(to, quality=66, method=6); print(k, r.shape, os.path.getsize(to) // 1024, "KB")
