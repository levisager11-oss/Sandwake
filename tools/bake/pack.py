# Smooths what the rays have found, fills the borders, and writes it as pictures: pack.py <folder> <where to, without its end>
# All of it as grey values: a colour picture that is packed keeps its colours only by blocks, and one would see these blocks on a wall at night.
import json, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
D, to = sys.argv[1], sys.argv[2]; c = json.load(open(D + "/charts.json")); n, S, Vn = c["side"], c["spots"], c["verts"]
raw = np.fromfile(D + "/light.bin", np.float32); spots = raw[: S * 14].reshape(-1, 14); suns = raw[S * 14 :].reshape(Vn, c["suns"], 3).copy()
F = np.fromfile(D + "/spots.bin", np.float32); P = F[: S * 6].reshape(-1, 6); V = F[S * 6 :].reshape(-1, 6)
at = spots[:, 0].astype(int); A = spots[:, 1:13].copy()
# (A texel that sees many surfaces from behind lies inside of something: it takes the light of its neighbours.)
good = spots[:, 13] < 0.25
def round_about(P, k, far):
    """The nearest places of each place, and how much each of them counts: near, facing the same way, and in the same plane (the wall behind a cloth is another one)."""
    d, i = cKDTree(P[:, :3]).query(P[:, :3], k, distance_upper_bound=far * 2.5, workers=-1); none = i >= len(P); i[none] = 0
    w = np.exp(-(d / far) ** 2) * np.clip(np.einsum("ij,ikj->ik", P[:, 3:], P[i, 3:]), 0, 1) ** 10 * np.exp(-(np.einsum("ikj,ij->ik", P[i, :3] - P[:, None, :3], P[:, 3:]) / (0.012 + 0.10 * np.where(none, 0, d))) ** 2); w[none] = 0; return i, w.astype(np.float32)
lum = lambda a: a @ np.array([0.3, 0.6, 0.1], np.float32)
# Smoothed over the walls as they stand in the room, across the joints of their pieces; less where the light really changes.
i, w = round_about(P, 36, 0.17); w *= good[i]
for part, floor in ((slice(0, 3), 0.004), (slice(3, 6), 0.03)):
    way = slice(part.start + 6, part.stop + 6); l = lum(A[:, part])
    # A texel far brighter than those round it was hit by a lucky ray: it takes the middle of its neighbours.
    mid = np.median(np.where(w[:, :16] > 0.05, l[i[:, :16]], l[:, None]), 1); A[:, part] *= np.minimum(1, (1.3 * mid + floor * 0.3) / np.maximum(l, 1e-6))[:, None]
    for turn in range(3):
        # (What is an edge and what is noise is asked of a picture that has been smoothed before: noise looks like edges everywhere.)
        l = lum(A[:, part]); l = (w * l[i]).sum(1) / np.maximum(w.sum(1), 1e-6) if turn < 2 else l; g = w * np.exp(-((l[i] - l[:, None]) / (0.13 * l[:, None] + floor)) ** 2); g[:, 0] += 1e-6; g /= g.sum(1, keepdims=True)
        for q in (part, way): A[:, q] = np.einsum("ik,ikj->ij", g, A[i][:, :, q])
# (What lies inside of something knows nothing of its own: it takes what the nearest places have that face the same way.)
bad = np.flatnonzero(~good); fine = np.flatnonzero(good)
if len(bad): d, j = cKDTree(P[fine, :3]).query(P[bad, :3], 24, workers=-1); j = fine[j]; g = (np.clip(np.einsum("ij,ikj->ik", P[bad, 3:], P[j, 3:]), 0, 1) ** 4 + 1e-4) / (d + 0.02) ** 2; g /= g.sum(1, keepdims=True); A[bad] = np.einsum("ik,ikj->ij", g, A[j])
print("%d of %d places lie inside of something" % (len(bad), S))
# (The same for the points of the mesh and what the sun throws back.)
lost = suns[:, 0, 0] < 0
if lost.any() and (~lost).any():
    fine = np.flatnonzero(~lost); suns[lost] = 0; d, j = cKDTree(V[fine, :3]).query(V[lost, :3], 12, workers=-1); j = fine[j]; g = (np.clip(np.einsum("ij,ikj->ik", V[lost, 3:], V[j, 3:]), 0, 1) ** 4 + 1e-4) / (d + 0.05) ** 2; g /= g.sum(1, keepdims=True); suns[lost] = np.einsum("ik,ikqc->iqc", g, suns[j])
print("%d of %d points as well" % (lost.sum(), Vn))
# (Points of the mesh lie closer or wider apart: each asks as far round as its neighbours are.)
d, i = cKDTree(V[:, :3]).query(V[:, :3], 16, workers=-1); far = np.clip(1.25 * d[:, 5], 0.3, 1.6)[:, None]; w = np.exp(-(d / far) ** 2) * np.clip(np.einsum("ij,ikj->ik", V[:, 3:], V[i, 3:]), 0, 1) ** 10 * np.exp(-(np.einsum("ikj,ij->ik", V[i, :3] - V[:, None, :3], V[:, 3:]) / (0.012 + 0.10 * d)) ** 2); w[:, 0] += 1e-6; w /= w.sum(1, keepdims=True)
for _ in range(2):
    for k in range(c["suns"]): suns[:, k] = np.einsum("ik,ikj->ij", w, suns[i, k])

M = np.zeros((n * n, 12), np.float32); used = np.zeros(n * n, bool); M[at] = A; used[at] = True; M = M.reshape(n, n, 12); used = used.reshape(n, n); own = np.zeros((n, n), np.int32)
for k, q in enumerate(c["charts"]): own[q["y"] - 1 : q["y"] + q["h"] + 1, q["x"] - 1 : q["x"] + q["w"] + 1] = k + 1
shift = lambda a, dy, dx: np.roll(np.roll(a, dy, 0), dx, 1); round8 = [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)]
def grow(times, inside):
    global used
    for _ in range(times):
        s = np.zeros_like(M); g = np.zeros((n, n, 1), np.float32)
        for dy, dx in round8: q = (shift(used, dy, dx) & ((shift(own, dy, dx) == own) & (own > 0) if inside else True)).astype(np.float32)[..., None]; s += shift(M, dy, dx) * q; g += q
        new = ~used & (g[..., 0] > 0); M[new] = (s / np.maximum(g, 1))[new]; used |= new
grow(3, True); grow(6, False)
sky, lamps = lum(M[..., 0:3]), lum(M[..., 3:6]); some = sky + lamps > 0
# (Right beside a flame it is brighter than any film can show: that may be cut off, and leaves finer steps for the dark.)
# (A room may have no daylight at all, or no lamps, or no sun.)
most = [max(1e-6, float(np.quantile(sky[some], 0.9995))), max(1e-6, min(2.4, float(np.quantile(lamps[some], 0.999))))]; rnd = np.random.default_rng(1)
def grey(v, name, q): v = np.clip(v * 255 + rnd.random(v.shape) - 0.5, 0, 255).round().astype(np.uint8); Image.fromarray(np.stack([v] * 3, -1), "RGB").save(to + "." + name + ".webp", quality=q, method=6)
grey(np.concatenate([np.sqrt(np.clip(a / m, 0, 1)) for a, m in zip((sky, lamps), most)], 1), "light", 94)
def small(a): return a.reshape(n // 2, 2, n // 2, 2, -1).mean((1, 3))
# The colour of both: red and blue as shares of green, r / (r + g) and b / (b + g).
hue = [small(M[..., q]) + 1e-6 for q in (slice(0, 3), slice(3, 6))]; grey(np.concatenate([np.concatenate([h[..., 0] / (h[..., 0] + h[..., 1]), h[..., 2] / (h[..., 2] + h[..., 1])], 1) for h in hue], 0), "hue", 92)
# Where both mostly come from: x, y, z of the daylight, below them those of the lamps.
grey(np.concatenate([np.concatenate([small(M[..., o + k : o + k + 1])[..., 0] * 0.5 + 0.5 for k in range(3)], 1) for o in (6, 9)], 0), "ways", 90)
# (Small things that hang free take none of it. And in steps of three: nobody sees that, and it is a third less to fetch.)
for a, b in c.get("loose", []): suns[a:b] = 0
top = max(1e-6, float(np.quantile(suns.max(-1), 0.9995))); v = np.round(np.sqrt(np.clip(suns / top, 0, 1)) * 85) * 3; wide = 512; rows = -(-Vn // wide); T = np.zeros((c["suns"] * rows, wide, 3), np.uint8)
for k in range(c["suns"]): r = np.zeros((rows * wide, 3)); r[:Vn] = v[:, k]; T[k * rows : (k + 1) * rows] = r.reshape(rows, wide, 3).round()
Image.fromarray(T, "RGB").save(to + ".sun.webp", lossless=True, method=6)
# The places for whatever moves: their light and where it comes from, and what the sun throws back there, one byte each (roots, and halves for directions).
G = c["grid"]; pr = np.fromfile(D + "/probes.bin", np.float32).reshape(-1, 14 + c["suns"]).copy(); gy, gz, gx = np.mgrid[0 : G[1], 0 : G[2], 0 : G[0]]; at3 = np.stack([gx.ravel(), gy.ravel(), gz.ravel()], -1).astype(np.float32); inside = pr[:, 12] > 0.25
if inside.any() and (~inside).any(): d, j = cKDTree(at3[~inside]).query(at3[inside], 6); j = np.flatnonzero(~inside)[np.minimum(j, (~inside).sum() - 1)]; g = 1 / np.where(np.isfinite(d), d, 1e9) ** 3; g /= g.sum(1, keepdims=True); pr[inside] = np.einsum("ij,ijk->ik", g, pr[j])
tops = [float(max(1e-4, np.quantile(pr[:, q].max(-1), 0.999))) for q in (slice(0, 3), slice(6, 9), slice(14, None))]; root = lambda a, t: np.sqrt(np.clip(a / t, 0, 1)) * 255
np.concatenate([root(pr[:, 0:3], tops[0]), pr[:, 3:6] * 127.5 + 127.5, root(pr[:, 6:9], tops[1]), pr[:, 9:12] * 127.5 + 127.5, root(pr[:, 14:], tops[2])], 1).round().clip(0, 255).astype(np.uint8).tofile(to + ".bin")
json.dump({"grid": G, "tops": tops, "side": n, "sum": c["sum"], "points": Vn, "wide": wide, "rows": rows, "sky": most[0], "lamps": most[1], "sun": top, "usual": [[float(np.median(A[:, k + q])) for q in range(3)] for k in (0, 3)]}, open(to + ".json", "w"))
print("brightest: sky %.3f lamps %.2f sun %.3f; usual: sky %.4f lamps %.3f sun %.4f" % (*most, top, np.median(A[:, 1]), np.median(A[:, 4]), np.median(suns[..., 0])))
