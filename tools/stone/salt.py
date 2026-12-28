# Makes the salt that the houses on the salt lake are built of, and writes it to public/inside/salt-0..3.webp: python3 tools/stone/salt.py [layer to look at, and where to]
# Four kinds, as large and in the same order as those of stone.py, whose means it borrows:
#   0 blocks   sawn from the crust of the lake: every winter a white layer, every summer a thin dark one; hollows where damp hands and wind have licked at it; white salt has grown in the joints  (4.8 x 2.4 m)
#   1 courses  the same, small, as the vault is built of   (3.2 x 1.6 m)
#   2 sinter   salt that has run down and set: soft folds, clouds in it; what the panes are sawn from has the same clouds    (4.8 x 2.4 m)
#   3 crust    the floor: grains and small cubes, trodden smooth in places, fine cracks    (2.4 x 1.2 m)
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); exec(open(os.path.join(here, "stone.py")).read().split("def ashlar")[0]); from scipy.spatial import cKDTree
def layers(ids, v, wide, seed):
    """The years in a block: how bright, and how far they stand out. Each block has been cut from another place of the crust, and lies as it lay in the lake."""
    wave = many(70, seed, 3, 0.5, 5) * 0.055 + many(14, seed + 1, 3, 0.5, 6) * 0.012; at = (v + wave) * (3.2 + 2.6 * ids[..., 1]) + ids[..., 0] * 40; k = np.floor(at); f = at - k; dice = np.random.default_rng(seed + 2).random(4096).astype(np.float32); a, b = dice[(k * 7).astype(int) % 4096], dice[(k * 7 + 3).astype(int) % 4096]
    line = np.exp(-((f - 0.5) / (0.05 + 0.10 * a)) ** 2) * (0.25 + 0.75 * b); fine = np.random.default_rng(seed + 3).random(4096).astype(np.float32); at2 = at * 5.3; j = np.floor(at2); g = at2 - j; thin = np.exp(-((g - 0.5) / 0.22) ** 2) * fine[(j * 5).astype(int) % 4096] ** 2; return line, thin
def cubes(cell, seed, much):
    """Small crystals: flat faces that lean this way and that."""
    p = np.random.default_rng(seed).random((int(W * H / (cell * SS) ** 2), 2)) * [W, H]; q = np.concatenate([p + [i * W, j * H] for i in (-1, 0, 1) for j in (-1, 0, 1)]); t = np.random.default_rng(seed + 1).normal(size=(len(p), 3)); t = np.tile(t, (9, 1)); d, i = cKDTree(q).query(np.stack([xx.ravel(), yy.ravel()], -1), 1, p=1, workers=-1)
    i = i.reshape(H, W); dx, dy = xx - q[i, 0], yy - q[i, 1]; return ((t[i, 0] * dx + t[i, 1] * dy) / SS * 0.30 + 0.5 * t[i, 2]).astype(np.float32) * much
def hollows(seed, size, most):
    """Where damp has eaten into it: shallow round dips that run into each other."""
    n = many(size, seed, 2, 0.45, 1.5); return smooth(most, most + 1.3, n) + 0.35 * smooth(most - 0.8, most + 0.6, n)
def built(courses_, least, wide_, seed, wander, joint, mm, scale):
    e, ids, u, v = blocks(courses_, least, wide_, seed, wander, joint); grain = many(1.5, seed + 40, 3, 0.7); lumps = many(30, seed + 50, 4, 0.5); line, thin = layers(ids, v, mm, seed + 60); eat = hollows(seed + 70, 20 * scale, 1.05) * smooth(-0.8, 0.9, many(70, seed + 71, 3))
    e2 = e - np.maximum(0, many(8, seed + 80, 3, 0.6) * 1.4 + 0.6); round_ = smooth(-0.5, 9.5 * scale, e2) ** 0.7; joint_ = 1 - smooth(-1.2, 1.8, e2); grown = joint_ * (0.55 + 0.45 * smooth(-0.8, 0.8, many(9, seed + 90, 3))); lean = (ids[..., 0] - 0.5) * (u - 0.5) * 8 + (ids[..., 2] - 0.5) * (v - 0.5) * 7
    saw = np.abs(((xx * np.where(ids[..., 1] > 0.5, 0.16, -0.10) + yy * 0.03) / SS / 3.1 + ids[..., 2] * 7) % 1 - 0.5) * smooth(0.2, 1.0, many(34, seed + 95, 3)); crust = smooth(1.0, 1.9, many(44, seed + 97, 4, 0.6)); corn = cubes(5.0, seed + 98, 1.0)
    h = 0.35 * grain + 1.3 * lumps + 9 * round_ + (ids[..., 1] - 0.5) * 7 + lean - 1.6 * line - 0.5 * thin - 9.0 * eat + 0.7 * saw - 5.5 * joint_ + 4.4 * grown * joint_ + crust * (2.2 + 1.7 * corn); t = 0.66 + (ids[..., 0] - 0.5) * 0.20 + 0.030 * grain + 0.045 * lumps - 0.30 * line - 0.12 * thin - 0.15 * eat + 0.025 * (saw - 0.25) + 0.05 * many(110, seed + 99, 3); t = t * (1 - 0.75 * joint_) + 0.75 * joint_ * (0.62 + 0.10 * grown); t = t * (1 - 0.7 * crust) + 0.7 * crust * 0.80
    return h, t, mm
def blocks_(): return built(5, 0.13, 0.25, 911, 1.1, 2.6, 4800, 1.0)
def courses_(): return built(8, 0.07, 0.15, 923, 1.3, 2.4, 3200, 0.8)
def sinter():
    run = many(20, 930, 4, 0.5, 0.35); fold = np.abs(many(46, 931, 3, 0.5, 0.30)); fine = many(1.7, 932, 3, 0.65); veil = many(60, 933, 5, 0.62, 0.8); crack = cracks(30, 934, 0.9); cloud = many(24, 935, 5, 0.68); return 2.4 * run + 3.0 * fold + 0.35 * fine - 1.6 * crack, 0.62 + 0.060 * veil + 0.055 * cloud + 0.02 * fine - 0.14 * crack, 4800
def crust():
    trodden = smooth(-0.7, 0.9, many(38, 940, 4)); c = 0.55 * cubes(4.2, 941, 1.0) + 0.35 * cubes(8.0, 942, 1.0); lumps = many(26, 943, 4, 0.55); grain = many(1.3, 944, 3, 0.7); line = cracks(15, 945, 1.3); pit = pits(946, 1.5, 3.0); h = (1 - 0.82 * trodden) * 2.2 * c + 1.5 * lumps + 0.35 * grain - 4.0 * line - 2.4 * pit
    t = 0.60 + 0.045 * lumps + (1 - trodden) * (0.045 * c + 0.05) + 0.035 * grain - 0.20 * line - 0.12 * pit - 0.055 * trodden * (1 + 0.5 * many(10, 947, 3)) + 0.05 * many(80, 948, 4); return h, t, 2400
def small(a): return a.reshape(H // SS, SS, W // SS, SS).mean((1, 3))
rows = []
for k, make in enumerate((blocks_, courses_, sinter, crust)):
    if len(sys.argv) > 1 and int(sys.argv[1]) != k: continue
    h, t, wide = make(); mm = wide / W; sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm); sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm); lo, hi = np.quantile(h, 0.004), np.quantile(h, 0.998)
    rows.append((k, np.concatenate([np.clip(0.5 + small(s) / 3.0, 0, 1) for s in (sx, sy)] + [np.clip((small(h) - lo) / (hi - lo), 0, 1), np.clip(small(t), 0, 1)], 1))); print(k, make.__name__, "relief %.0f mm, steepest %.2f" % (hi - lo, np.quantile(np.abs(sx), 0.99)), "tone %.2f" % t.mean())
if len(sys.argv) > 1: Image.fromarray((rows[0][1] * 255).round().astype(np.uint8)).save(sys.argv[2]); sys.exit()
for k, r in rows: to = os.path.join(here, "../../public/inside/salt-%d.webp" % k); Image.fromarray(np.stack([(r * 255).round().astype(np.uint8)] * 3, -1)).save(to, quality=78, method=6); print(k, os.path.getsize(to) // 1024, "KB")
