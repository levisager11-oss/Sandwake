# Makes what lies under the desert beside Varrak, and writes it to public/inside/sea-0..3.webp: python3 tools/stone/sea.py [layer to look at, and where to]
# Four kinds, laid out as those of stone.py are, whose means it borrows:
#   0 blocks   the squared stone of the shaft, older than any haven: edges gone round, lime that has run down over them and set   (4.8 x 2.4 m)
#   1 rock     the rock of the cave: water has licked it into shallow cups, one beside the other, with sharp rims between them       (4.8 x 2.4 m)
#   2 timber   the boats: strakes with their pegs and seams, as those of the coast (coast.py)                                      (4.8 x 2.4 m)
#   3 sand     black sand: fine ripples, pebbles, crumbs of shell                                                                  (2.4 x 1.2 m)
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); exec(open(os.path.join(here, "stone.py")).read().split("def small")[0]); from scipy.spatial import cKDTree
def near(cells, seed, wild, grain, stretch=1.0, two=False):
    """How far it is to the nearest of so many places (mm of the texture, not of the world), and which one that is; the way there is bent."""
    p = np.random.default_rng(seed).random((cells, 2)) * [W, H]; q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); wx, wy = many(grain, seed + 1, 4), many(grain, seed + 2, 4)
    at = np.stack([((xx + wx * wild * SS) / stretch).ravel(), (yy + wy * wild * SS).ravel()], -1); d, i = cKDTree(q / [stretch, 1]).query(at, 2, workers=2); return d[:, 0].reshape(H, W) / SS, d[:, 1].reshape(H, W) / SS, (i[:, 0] % cells).reshape(H, W)
def blocks_():
    h, t, wide = ashlar(); run = smooth(0.35, 1.7, many(46, 811, 4, 0.55, 0.30)); fold = np.abs(many(15, 812, 3, 0.5, 0.22)); worn_ = many(30, 813, 4, 0.55)
    set_ = run * (0.6 + 0.4 * smooth(-0.6, 0.6, many(9, 814, 3, 0.6, 0.4))); h = gaussian_filter(h, 1.6 * SS, mode="wrap") * 0.55 + h * 0.35 + 2.4 * worn_ - 4.5 * pits(815, 1.2, 5.0); h = h * (1 - 0.72 * set_) + set_ * (7 + 3.4 * fold); t = t * (1 - 0.6 * set_) + 0.6 * set_ * (0.70 + 0.07 * fold) + 0.035 * worn_; return h, t, wide
def rock():
    a, a2, i = near(190, 821, 13, 46, 1.35); b, b2, j = near(1500, 824, 5, 18, 1.25); big = many(130, 827, 4, 0.55, 1.8); fine = many(1.7, 828, 3, 0.68); lumps = many(20, 829, 4, 0.55); deep = np.random.default_rng(830).random(190).astype(np.float32)[i]
    # (A cup is deepest a little below its middle; where two meet there is an edge.)
    cup = np.clip(a / (a2 + 1e-3), 0, 1) ** 2.0; small_ = np.clip(b / (b2 + 1e-3), 0, 1) ** 2.0; damp = smooth(-0.5, 1.3, many(80, 831, 4, 0.55, 0.5)); crack = cracks(13, 832, 1.5); lime = smooth(0.7, 1.9, many(40, 833, 4, 0.55, 0.35))
    h = 26 * cup * (0.45 + 0.75 * deep) + 7 * small_ * (0.35 + 0.65 * damp) + 9 * big + 2.0 * lumps + 0.42 * fine - 9 * crack; h = h * (1 - 0.35 * lime) + lime * 6; t = 0.53 + 0.030 * cup + 0.015 * small_ + 0.040 * lumps + 0.035 * fine + 0.040 * big - 0.045 * damp - 0.16 * crack + 0.07 * lime + (deep - 0.5) * 0.03; return h, t, 4800
def timber():
    # (All of coast.py down to where it begins to write, in a room of its own: its means have the same names.)
    own = {"__name__": "timber", "__file__": os.path.join(here, "coast.py")}; exec(open(os.path.join(here, "coast.py")).read().split("def small")[0], own); return own["strakes"]()
def sand():
    wave = 0.55 * many(60, 851, 3) + 0.12 * many(12, 852, 2); s = (Y * 13 + 0.35 * wave) % 1; ripple = np.where(s < 0.68, s / 0.68, (1 - s) / 0.32); ripple = ripple * ripple * (3 - 2 * ripple); keep = smooth(-0.9, 0.7, many(70, 853, 3)); grain = many(1.0, 854, 2, 0.7); lumps = many(26, 855, 4, 0.5)
    r = np.random.default_rng(856); h = 5.0 * ripple * keep + 2.6 * lumps + 0.55 * grain; t = 0.42 + 0.055 * grain + 0.05 * lumps - 0.05 * ripple * keep
    # (Pebbles, a few hundred, half sunk; and crumbs of shell, pale.)
    for many_, least, most, pale in ((420, 5, 17, 0.0), (900, 1.5, 4.5, 0.0), (330, 1.5, 4.0, 1.0)):
        p = r.random((many_, 2)) * [W, H]; size = (least + (most - least) * r.random(many_) ** 2.2) * SS * 0.43; dice = r.random((many_, 3)); q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d, n = cKDTree(q).query(np.stack([xx.ravel(), yy.ravel()], -1), 1, workers=2); n = n % many_; d = d.reshape(H, W); n = n.reshape(H, W); a = dice[n, 0] * 6.28; pn = p[n]
        dx = (xx - pn[..., 0] + W / 2) % W - W / 2; dy = (yy - pn[..., 1] + H / 2) % H - H / 2; u = (np.cos(a) * dx + np.sin(a) * dy) * (0.75 + 0.5 * dice[n, 1]); v = (-np.sin(a) * dx + np.cos(a) * dy) * 1.25; k = np.sqrt(u * u + v * v) / size[n]; dome = np.sqrt(np.clip(1 - k * k, 0, 1)); on = smooth(0.0, 0.25, dome)
        h = np.maximum(h, h * (1 - on) + on * (h * 0.4 + dome * size[n] / SS * 2.34 * 0.55)); t = t * (1 - on) + on * ((0.90 if pale else 0.34 + 0.36 * dice[n, 2]) + 0.03 * grain)
    return h, t, 2400
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((blocks_, rock, timber, sand)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    h, t, wide = make(); n = h.shape[1]; mm = wide / n; sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    rows.append((k, np.concatenate([np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)], 1))); print(k, make.__name__, "relief %.0f mm, steepest %.2f" % (hi - lo, np.quantile(np.abs(sx), 0.99)), "tone %.2f" % t.mean(), flush=True)
if len(sys.argv) > 1: Image.fromarray((rows[0][1] * 255).round().astype(np.uint8)).save(sys.argv[2]); sys.exit()
for k, r in rows: to = os.path.join(here, "../../public/inside/sea-%d.webp" % k); Image.fromarray(np.stack([(r * 255).round().astype(np.uint8)] * 3, -1)).save(to, quality=76, method=6); print(k, os.path.getsize(to) // 1024, "KB")
