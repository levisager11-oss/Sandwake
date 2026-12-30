# Makes the stone the rooms inside havens are built of, and writes it to public/inside/stone-0..3.webp: python3 tools/stone/stone.py [layer to look at]
# Four kinds, each 1024 texels wide and 512 high, repeating on all sides, each as four grey tiles side by side: slope across, slope up, height, tone.
#   0 ashlar   large squared blocks of sandstone in courses, chiselled, their edges chipped     (4.8 x 2.4 m)
#   1 courses  small rough stones in even courses, as vaults are built of                       (3.2 x 1.6 m)
#   2 plaster  old lime plaster, trowelled, cracked (where it has fallen from the blocks the shader knows: it would be the same hole in every wall)  (4.8 x 2.4 m)
#   3 worn     stone without joints that many feet have worn                                     (2.4 x 1.2 m)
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
def blocks(courses, least, most, seed, wander, joint):
    """Courses of stones: how far each texel is from the edge of its stone (texels), a number for each stone (0 to 1, three of them), and where in the stone it lies."""
    r = np.random.default_rng(seed); hs = r.uniform(0.78, 1.25, courses); edge = np.concatenate([[0], np.cumsum(hs / hs.sum())]); wx, wy = many(26, seed + 5, 3) * wander * SS, many(26, seed + 6, 3) * wander * SS
    x, y = (xx + wx) % W, (yy + wy) % H; row = np.clip(np.searchsorted(edge * H, y.ravel(), "right") - 1, 0, courses - 1).reshape(H, W); y0, y1 = edge[row] * H, edge[row + 1] * H
    d = np.zeros((H, W), np.float32); ids = np.zeros((H, W, 3), np.float32); u = np.zeros((H, W), np.float32); last = None
    for k in range(courses):
        for t in range(200):
            w = []; 
            while sum(w) < 1: w.append(r.uniform(least, most))
            w = np.array(w) / sum(w); cut = (np.cumsum(w) + r.random()) % 1
            if last is None or min(abs((a - b + 0.5) % 1 - 0.5) for a in cut for b in last) > least * 0.20: break
        last = cut; cut = np.sort(cut); m = row == k; xs = x[m] / W; i = np.searchsorted(cut, xs, "right"); lo = np.concatenate([[cut[-1] - 1], cut])[i]; hi = np.concatenate([cut, [cut[0] + 1]])[i]
        d[m] = np.minimum(xs - lo, hi - xs) * W; u[m] = (xs - lo) / (hi - lo); num = r.random((len(cut), 3)).astype(np.float32); ids[m] = num[i % len(cut)]
    dy = np.minimum(y - y0, y1 - y); # corners are rounded, not sharp
    R = joint * 2.2 * SS; a, b = np.maximum(R - d, 0), np.maximum(R - dy, 0); e = np.where((d < R) & (dy < R), R - np.hypot(a, b), np.minimum(d, dy)); return e / SS, ids, u, (y - y0) / (y1 - y0)
def pits(seed, much, size):
    n = many(size, seed, 2, 0.5); return smooth(much, much + 0.9, n)

def stone(seed, laid=14):
    """Sandstone close up: grains, thin beds, little pits. Height in millimetres, and its tone."""
    beds = many(9, seed, 4, 0.6, laid); grain = many(1.6, seed + 40, 3, 0.7); lumps = many(34, seed + 50, 4, 0.5); p = pits(seed + 60, 1.35, 3.2) * smooth(-0.3, 1.1, many(46, seed + 61, 3))
    return 1.3 * lumps + 0.5 * beds + 0.42 * grain - 4.2 * p, 0.10 * beds + 0.055 * grain + 0.10 * lumps - 0.22 * p
def ashlar():
    e, ids, u, v = blocks(5, 0.13, 0.24, 11, 0.9, 2.4); h, t = stone(100)
    # Their edges are chipped, here more, there less, and some corners are gone.
    chip = many(7, 131, 4, 0.6); bite = np.clip(smooth(0.2, 2.2, many(16, 140, 3)) * 13, 0, 13); e2 = e - np.maximum(0, chip * 1.5 + 0.8) - bite * smooth(16, 2, e)
    face = smooth(0.4, 7.5, e2); joint = 1 - smooth(-1.0, 1.6, e2)
    # The marks of a flat chisel: slanting strokes, each stone in a way of its own, and a smoother rim round it.
    way = np.where(ids[..., 1] > 0.5, 1, -1) * (0.55 + 0.7 * ids[..., 2]); s = (xx * way + yy) / SS / 8.5 + 1.3 * many(30, 150, 2) * 0.35 + ids[..., 0] * 9; strokes = np.abs((s % 1) - 0.5) * 2; keep = smooth(-0.6, 0.9, many(24, 160, 3)) * (ids[..., 1] * 0.9 + 0.1) * smooth(7, 15, e)
    # Each block stands out a little differently, and is not quite even.
    lean = (ids[..., 0] - 0.5) * (u - 0.5) * 9 + (ids[..., 2] - 0.5) * (v - 0.5) * 9; h = h * (0.6 + 0.8 * ids[..., 1]) + 11 * face + (ids[..., 1] - 0.5) * 8 + lean + 2.6 * keep * (strokes - 0.5) - 9 * joint
    crack = cracks(26, 170, 1.1) * smooth(0.45, 0.8, ids[..., 0]); h -= 7 * crack
    t = 0.5 + t + (ids[..., 0] - 0.5) * 0.42 + 0.10 * (many(120, 180, 3)) * 0.6 + 0.05 * keep * (strokes - 0.5) - 0.30 * crack - 0.16 * joint + 0.12 * smooth(9, 2, e2) * (1 - joint); return h, t, 4800
def courses():
    e, ids, u, v = blocks(8, 0.055, 0.12, 23, 1.6, 2.6); h, t = stone(300); chip = many(6, 331, 4, 0.6); e2 = e - np.maximum(0, chip * 1.7 + 1.0); face = smooth(0.0, 11, e2); joint = 1 - smooth(-1.5, 1.8, e2); lean = (ids[..., 0] - 0.5) * (u - 0.5) * 12 + (ids[..., 2] - 0.5) * (v - 0.5) * 12
    # (Mortar has been smeared over some of them.)
    lime = smooth(0.75, 1.7, many(40, 340, 4)); h = h * 1.1 + 13 * face + (ids[..., 1] - 0.5) * 9 + lean - 6 * joint; h = h * (1 - 0.65 * lime) + (13 + 1.2 * many(14, 350, 3)) * 0.65 * lime
    t = 0.5 + t + (ids[..., 0] - 0.5) * 0.5 - 0.12 * joint + 0.22 * lime + 0.05 * many(120, 380, 3); return h, t, 3200
def plaster():
    sweep = many(22, 550, 3, 0.5, 2.6); fine = many(1.8, 560, 3, 0.65); wide = many(90, 565, 3); hair = cracks(34, 570, 0.8); rough_ = smooth(0.4, 1.6, many(38, 575, 4)); grit = many(3.4, 576, 3, 0.7)
    h = 1.9 * sweep + 0.30 * fine + 3.2 * wide + 0.9 * rough_ * grit - 3.0 * hair - 1.9 * pits(580, 1.6, 2.2); stain = many(70, 590, 5, 0.6, 0.45)
    return h, 0.60 + 0.035 * sweep + 0.03 * fine + 0.085 * stain - 0.22 * hair - 0.05 * rough_ * np.maximum(0, grit), 4800
def worn():
    h, t = stone(700, 1.6); dents = many(16, 720, 5, 0.6); scratch = np.maximum(0, many(1.1, 730, 2, 0.6, 26) - 1.7) * smooth(0, 1.2, many(40, 735, 3)); scratch2 = np.roll(np.maximum(0, many(1.1, 731, 2, 0.6, 26) - 1.8)[:, ::-1], 99, 0); line = cracks(12, 740, 0.9)
    dust = smooth(-0.2, 1.4, -dents + 0.5 * many(5, 745, 3)); h = h * 0.6 + 1.6 * dents - 0.8 * scratch - 0.7 * scratch2 - 5 * line; t = 0.5 + 0.9 * t + 0.04 * dents + 0.06 * many(60, 750, 5) + 0.09 * dust - 0.04 * (scratch + scratch2) - 0.24 * line; return h, t, 2400
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((ashlar, courses, plaster, worn)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    h, t, wide = make(); mm = wide / W  # millimetres to a texel
    # (Row 0 is the lowest: v runs up.)
    sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    q = [np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)]; rows.append(np.concatenate(q, 1)); print(k, make.__name__, "relief %.0f mm, steepest %.2f" % (hi - lo, np.quantile(np.abs(sx), 0.999)))
all_ = [(r * 255).round().astype(np.uint8) for r in rows]
if len(sys.argv) > 1: Image.fromarray(all_[0]).save(sys.argv[2]); sys.exit()
# (One file for each kind: a phone takes them in one after the other, without holding up a picture.)
for k, r in enumerate(all_): to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/stone-%d.webp" % k); Image.fromarray(np.stack([r] * 3, -1)).save(to, quality=78, method=6); print(k, r.shape, os.path.getsize(to) // 1024, "KB")
