# Makes what the belly of the whale of the sand is lined with, and writes it to public/inside/whale-0..3.webp: python3 tools/stone/whale.py [layer to look at, and where to]
# Four pictures, laid out as those of stone.py, whose means it borrows:
#   0 hide    its skin from inside, like old wet leather: long soft folds, finer ones across them, creases, pores  (4.8 x 2.4 m)
#   1 veins   what one sees in it when the sun stands behind it: not a relief but four pictures: the large veins, with a soft rim; all of them, down to the finest; where it is thick and where it is thin; and old scars, healed thin  (9.6 x 4.8 m; they run and branch to the right)
#   2 bone    its ribs: fibres along them, fine cracks, pits where vessels went in, worn smooth here and there  (4.8 x 2.4 m, its length to the right)
#   3 salt    what the sea left in it: a crust of small cubes, broken open in places, sand between them  (2.4 x 1.2 m)
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); exec(open(os.path.join(here, "stone.py")).read().split("def ashlar")[0]); from scipy.spatial import cKDTree; from scipy.ndimage import distance_transform_edt; from PIL import ImageDraw
def creases(cells, seed, wide, bend, stretch=1.0):
    """The net of fine furrows skin has everywhere: cells whose edges are soft, longer than they are wide. 1 in a furrow."""
    p = np.random.default_rng(seed).random((cells, 2)) * [W, H]; q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); k = np.array([1 / stretch, 1.0]); wx, wy = many(30, seed + 1, 4) * bend * SS, many(30, seed + 2, 4) * bend * SS
    d, _ = cKDTree(q * k).query(np.stack([(xx + wx).ravel(), (yy + wy).ravel()], -1) * k, 2, workers=-1); e = (d[:, 1] - d[:, 0]).reshape(H, W) / SS; return np.exp(-(e / wide) ** 1.3)
def hide():
    # Long folds that run together and part again, soft on their backs and narrow where they meet; the finer ones lie across.
    wave = Y * 5 * 2 * np.pi + 1.15 * many(80, 1010, 3, 0.5, 2.4) + 0.35 * many(26, 1012, 3, 0.5, 2.0); fold = np.abs(np.sin(wave / 1.0)) ** 0.62; much = smooth(-1.4, 1.0, many(120, 1014, 3, 0.5, 1.6)); fold = fold * (0.35 + 0.65 * much)
    across = np.abs(np.sin(X * 17 * 2 * np.pi + 1.7 * many(44, 1020, 3, 0.55, 0.5))) ** 0.7; pleat = smooth(-0.3, 1.2, many(60, 1022, 3)); net = creases(2600, 1030, 1.9, 7.5, 1.7); fine = creases(17000, 1040, 1.0, 3.0, 1.4); pore = pits(1050, 1.7, 1.5); lumps = many(26, 1060, 4, 0.55, 1.4); grain = many(1.4, 1070, 3, 0.7)
    h = 34 * fold + 5.0 * across * pleat + 4.5 * lumps - 5.0 * net * (0.4 + 0.6 * smooth(-0.8, 0.9, many(50, 1080, 3))) - 1.5 * fine - 1.6 * pore + 0.35 * grain; t = 0.52 + 0.16 * (fold - 0.6) + 0.045 * lumps - 0.15 * net - 0.07 * fine - 0.10 * pore + 0.07 * many(90, 1090, 5, 0.62) + 0.02 * grain; return h, t, 4800
def veins():
    r = np.random.default_rng(1101); big, all_ = [Image.new("L", (W, H), 0) for _ in range(2)]; db, da = ImageDraw.Draw(big), ImageDraw.Draw(all_)
    def stroke(d, pts, rad, dark):
        for (x0, y0, r0), (x1, y1, r1) in zip(pts[:-1], pts[1:]):
            q = max(0.5, (r0 + r1) / 2 * rad); 
            for ox in (-W, 0, W):
                for oy in (-H, 0, H): a, b = (x0 % W + ox, y0 % H + oy), (x0 % W + ox + x1 - x0, y0 % H + oy + y1 - y0); (max(a[0], b[0]) > -40 and min(a[0], b[0]) < W + 40 and max(a[1], b[1]) > -40 and min(a[1], b[1]) < H + 40) and (d.line([a, b], fill=dark, width=max(1, int(round(2 * q)))), q > 1.5 and d.ellipse([b[0] - q, b[1] - q, b[0] + q, b[1] + q], fill=dark))
    def grow(x, y, a, rad, long, deep, home):
        pts = [(x, y, rad)]; step = 7.0 * SS; n = int(long / step); turn = 0.0; since = 0
        for i in range(n):
            k = i / max(1, n); turn = 0.86 * turn + r.normal(0, 0.040 + 0.02 * deep); a += 0.8 * turn + (home - a) * 0.030; x += np.cos(a) * step; y += np.sin(a) * step; q = rad * (1 - 0.72 * k ** 1.2); pts.append((x, y, q)); since += 1
            if deep < 5 and since * step > (30 if deep else 46) * SS * (0.75 ** deep) * r.uniform(0.7, 1.7) and k < 0.93: since = 0; s = 1 if r.random() < 0.5 else -1; grow(x, y, a + s * r.uniform(0.45, 0.95), q * r.uniform(0.42, 0.66), long * (1 - k) * r.uniform(0.36, 0.72), deep + 1, a + s * 0.35)
        if deep < 3: stroke(db, pts, 1.0, 255)
        stroke(da, pts, 1.0, 255 if deep < 3 else 215 if deep < 4 else 165)
    # (Three stems that go right across the picture and come in again on the other side, where they have left it.)
    for j, y0 in enumerate((0.13, 0.47, 0.80)):
        ph = r.uniform(0, 6.28, 4); y = lambda x: (y0 + 0.050 * np.sin(2 * np.pi * x + ph[0]) + 0.022 * np.sin(4 * np.pi * x + ph[1]) + 0.010 * np.sin(10 * np.pi * x + ph[2])) * H; xs = np.linspace(0, 1, 150); rad = [5.6, 4.4, 5.0][j] * SS / 2; pts = [(x * W, y(x), rad * (1 + 0.10 * np.sin(8 * np.pi * x + ph[3]))) for x in xs]; stroke(db, pts, 1.0, 255); stroke(da, pts, 1.0, 255)
        for k in range(17): x = (k + r.uniform(0.1, 0.9)) / 17; s = 1 if (k + j) % 2 else -1; a = np.arctan2(y(x + 0.01) - y(x), 0.01 * W); grow(x * W, y(x), a + s * r.uniform(0.55, 1.0), rad * r.uniform(0.40, 0.68), r.uniform(150, 330) * SS, 1, a + s * 0.55)
    b, a = np.asarray(big, np.float32) / 255, np.asarray(all_, np.float32) / 255; rim = np.clip(0.62 * blur(b, 1.3 * SS) + 0.75 * blur(b, 5.0 * SS), 0, 1); net = creases(3800, 1130, 1.1, 9.0); fine = np.clip(blur(a, 0.55 * SS) * 1.1 + 0.30 * net * smooth(-0.6, 0.9, many(60, 1131, 3)), 0, 1)
    thick = 0.5 + 0.17 * many(70, 1140, 5, 0.60, 1.3) + 0.05 * many(9, 1141, 3); scar = Image.new("L", (W, H), 0); ds = ImageDraw.Draw(scar)
    for _ in range(9):
        x, y0, a0 = r.uniform(0, W), r.uniform(0, H), r.uniform(-0.5, 0.5) + (0 if r.random() < 0.6 else 1.2); n = r.integers(14, 40); pts = []
        for i in range(n): pts.append((x, y0, 0.6 + 1.5 * np.sin(np.pi * i / n))); a0 += r.normal(0, 0.06); x += np.cos(a0) * 9 * SS; y0 += np.sin(a0) * 9 * SS
        stroke(ds, pts, 1.0, 255)
    s = np.asarray(scar, np.float32) / 255; s = np.clip(0.7 * blur(s, 1.0 * SS) + 0.6 * blur(s, 4 * SS), 0, 1); return [rim, fine, np.clip(thick, 0, 1), s]
def bone():
    fibre = many(1.5, 1210, 3, 0.65, 30); strand = many(6, 1212, 4, 0.55, 16); lumps = many(34, 1214, 4, 0.5, 2.2); worn = smooth(-0.3, 1.0, many(46, 1216, 4, 0.55, 2)); hole = pits(1220, 1.95, 3.2) * smooth(0.2, 1.2, many(40, 1221, 2, 0.5, 2)); fine = pits(1225, 1.55, 1.2)
    p = np.random.default_rng(1230).random((60, 2)) * [W, H]; line = np.zeros((H, W), np.float32); im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im); rr = np.random.default_rng(1231)
    for x, y in p:
        a = rr.normal(0, 0.05); n = rr.integers(8, 44)
        for i in range(n):
            x1, y1 = x + 10 * SS, y + np.sin(a) * 10 * SS + rr.normal(0, 1.1 * SS); a = a * 0.9 + rr.normal(0, 0.05)
            for ox in (-W, 0, W):
                for oy in (-H, 0, H): d.line([(x + ox, y + oy), (x1 + ox, y1 + oy)], fill=255, width=2 if 2 < i < n - 4 else 1)
            x, y = x1, y1
    line = np.clip(blur(np.asarray(im, np.float32) / 255, 0.5 * SS) * 1.4, 0, 1); h = 2.6 * lumps + 0.55 * strand * (1 - 0.6 * worn) + 0.28 * fibre * (1 - 0.7 * worn) - 4.2 * line - 5.5 * hole - 1.0 * fine * (1 - worn); t = 0.60 + 0.055 * lumps + 0.035 * strand + 0.028 * fibre * (1 - 0.5 * worn) - 0.30 * line - 0.26 * hole - 0.10 * fine * (1 - worn) + 0.05 * worn + 0.05 * many(100, 1240, 4, 0.6, 1.6); return h, t, 4800
def cubes(cell, seed):
    p = np.random.default_rng(seed).random((int(W * H / (cell * SS) ** 2), 2)) * [W, H]; q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); t = np.random.default_rng(seed + 1).normal(size=(len(p), 3)); t = np.tile(t, (9, 1)); d, i = cKDTree(q).query(np.stack([xx.ravel(), yy.ravel()], -1), 1, p=1, workers=-1)
    i = i.reshape(H, W); dx, dy = xx - q[i, 0], yy - q[i, 1]; return ((t[i, 0] * dx + t[i, 1] * dy) / SS * 0.30 + 0.5 * t[i, 2]).astype(np.float32), t[i, 2].astype(np.float32)
def salt():
    (a, ta), (b, tb), (c, tc) = cubes(4.0, 1310), cubes(9.0, 1312), cubes(18.0, 1314); mound = many(40, 1320, 4, 0.55); open_ = smooth(0.5, 1.4, many(34, 1322, 4, 0.6)); large = smooth(-0.2, 0.9, many(30, 1324, 3)); grain = many(1.3, 1326, 3, 0.7)
    h = (1 - open_) * (4.5 * mound + 1.6 * a + (1 - large) * 1.8 * b + large * 3.0 * c + 8) + open_ * (0.9 * grain + 1.2 * many(9, 1330, 3)); t = (1 - open_) * (0.74 + 0.030 * ta + 0.05 * (large * tc + (1 - large) * tb) + 0.03 * mound) + open_ * (0.40 + 0.03 * grain); return h, t, 2400
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((hide, veins, bone, salt)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    if make is veins: rows.append((k, np.concatenate([np.clip(small(q), 0, 1) for q in veins()], 1))); print(k, "veins"); continue
    h, t, wide = make(); mm = wide / W; sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    rows.append((k, np.concatenate([np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)], 1))); print(k, make.__name__, "relief %.0f mm, steepest %.2f" % (hi - lo, np.quantile(np.abs(sy), 0.99)), "tone %.2f" % t.mean())
if len(sys.argv) > 2: Image.fromarray((rows[0][1] * 255).round().astype(np.uint8)).save(sys.argv[2]); sys.exit()
# (Salt is all small edges, and lies on a few square metres: half as fine will do, or it would weigh as much as the three others.)
for k, r in rows: to = os.path.join(here, "../../public/inside/whale-%d.webp" % k); Image.fromarray(np.stack([(r * 255).round().astype(np.uint8)] * 3, -1)).save(to, quality=42 if k == 3 else 76, method=6); print(k, os.path.getsize(to) // 1024, "KB")
