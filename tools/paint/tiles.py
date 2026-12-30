# Paints the six tiles of blue glaze that lie in the hidden rooms, one picture 3 x 2 tiles large, and writes public/inside/tile-0..5.webp (512 x 512 each): python3 tools/paint/tiles.py [where to, for a look at the whole]
# A coast as on an old map: below it the sea, above it the land. Where four tiles meet lies the one place it is about.
# (Order: upper row from left to right, then the lower one. Row 0 of the files is the lowest: v runs up.)
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import C, Sheet, boat, curve, fish, many, bend, cracks, smooth
C.update(white=(0.84, 0.86, 0.80), cobalt=(0.035, 0.095, 0.36), night=(0.018, 0.038, 0.13), turq=(0.07, 0.40, 0.47), sky=(0.30, 0.55, 0.68), mist=(0.60, 0.74, 0.76), amber=(0.74, 0.47, 0.11), lime=(0.84, 0.86, 0.80), umber=(0.018, 0.038, 0.13), madder=(0.05, 0.16, 0.45), ochre=(0.10, 0.44, 0.50), teal=(0.07, 0.30, 0.45), indigo=(0.035, 0.095, 0.36), deep=(0.018, 0.038, 0.13), gold=(0.74, 0.47, 0.11), rose=(0.30, 0.55, 0.68), blue=(0.05, 0.16, 0.45))
W, H, SX, SY = 3072, 2048, 3.0, 2.0; PLACE = (2.0, 1.0)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx / W * SX, (H - 1 - yy) / H * SY
shore = curve([(-0.3, 1.70), (0.05, 1.62), (0.30, 1.40), (0.52, 1.43), (0.72, 1.25), (0.98, 1.22), (1.16, 1.02), (1.42, 1.10), (1.62, 0.94), (1.82, 0.90), (2.0, 1.0), (2.16, 0.86), (2.30, 0.62), (2.52, 0.60), (2.66, 0.42), (2.86, 0.38), (3.3, 0.18)], 700)
def tiles():
    m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).polygon([(x / SX * W, H - y / SY * H) for x, y in list(shore) + [(3.4, 2.2), (-0.4, 2.2)]], fill=255); land = np.asarray(m) > 128; unit = SX / W
    far = gaussian_filter(distance_transform_edt(~land), 9) * unit; near = gaussian_filter(distance_transform_edt(land), 5) * unit; col = lambda c: np.array(C[c], np.float32)
    # The sea: deeper with every line that repeats the shore, and farther out rows of waves.
    k = np.clip((far / 0.075).astype(int), 0, 5); a = np.array([C[c] for c in ("white", "mist", "sky", "turq", "blue", "cobalt")], np.float32)[k]; e = np.abs(far / 0.075 - np.round(far / 0.075)) * 0.075; a = np.where(((e < 0.0045) & (far < 0.40) & (far > 0.03))[..., None], col("night"), a)
    r, step = 0.105, 0.082; j0 = np.floor((SY - Y) / step).astype(int); out = far > 0.40; sea = np.broadcast_to(col("cobalt"), a.shape).copy()
    for j in range(int(SY / step) + 3):
        cy = SY - j * step; i = np.floor(X / (2 * r) + 0.5 * (j % 2)); cx = (i + 0.5 - 0.5 * (j % 2)) * 2 * r; d = np.hypot(X - cx, Y - (cy - r)) / r; on = d < 1; ring = np.clip((d * 4).astype(int), 0, 3); lay = np.array([C[c] for c in (("sky", "turq", "blue", "cobalt") if j % 2 else ("mist", "blue", "turq", "cobalt"))], np.float32)[ring]
        lay = np.where((np.abs(d * 4 - np.round(d * 4)) < 0.11)[..., None], col("night"), lay); lay = np.where(((d > 0.93))[..., None], col("white"), lay); sea[:] = np.where(on[..., None], lay, sea)
    a = np.where(out[..., None], sea, a); a = np.where(((far > 0.396) & (far < 0.410))[..., None], col("night"), a)
    # The land: white glaze, and dunes on it like the waves of another sea.
    ground = np.broadcast_to(col("white"), a.shape).copy()
    for j in range(26):
        cy = 2.12 - j * 0.085; q = cy + 0.030 * np.sin(X * 9.3 + j * 2.4) + 0.016 * np.sin(X * 21 + j * 1.3); d = np.abs(Y - q); gap = np.sin(X * 6.1 + j * 1.9) > -0.35; ground = np.where((d < 0.0036)[..., None] & gap[..., None], col("turq"), ground); under = (Y < q) & (Y > q - 0.026) & gap; ground = np.where(under[..., None], ground * 0.55 + col("mist") * 0.45, ground)
    a = np.where(land[..., None], ground, a); a = np.where((np.abs(np.where(land, near, far)) < 0.011)[..., None], col("night"), a); a = np.where(((near > 0.020) & (near < 0.030) & land)[..., None], col("amber"), a)
    s = Sheet(W, H, SX, SY, "white"); s.im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); s.d = ImageDraw.Draw(s.im)
    # What stands on the land: rocks with flat heads, a village, palms, the road that all of them take.
    def rock(x, y, w, h, c="turq"):
        left = [(-0.62, 0), (-0.44, 0.16), (-0.37, 0.42), (-0.40, 0.60), (-0.50, 0.70), (-0.47, 0.80), (-0.52, 0.90), (-0.44, 1.0)]; right = [(-u, v * (1.0 if i % 2 else 0.98)) for i, (u, v) in enumerate(left)][::-1]; q = lambda P: [(x + w * u, y + h * v) for u, v in P]
        edge = [(0.02, 1.0), (0.06, 0.88), (-0.02, 0.72), (0.08, 0.55), (0.0, 0.30), (0.10, 0.12), (0.04, 0)]; s.poly(q(left + right), c, "night", 0.012); s.poly(q(edge[::-1] + right[:0] + [(0.44, 0.98)] + right[1:]), "cobalt", "night", 0.007)
        for v in (0.24, 0.50, 0.70, 0.86): s.line(q([(-0.40 - 0.06 * (v > 0.6), v), (-0.22, v + 0.025), (-0.02, v - 0.01)]), "white", 0.006); s.line(q([(0.06, v - 0.02), (0.22, v + 0.02), (0.38 + 0.06 * (v > 0.6), v)]), "turq", 0.006)
    def house(x, y, w, c="white"): s.poly([(x - w / 2, y), (x + w / 2, y), (x + w / 2, y + w * 0.8), (x - w / 2, y + w * 0.8)], c, "night", 0.009); s.poly([(x + w / 2 * np.cos(t), y + w * 0.8 + w * 0.42 * np.sin(t)) for t in np.linspace(0, np.pi, 18)], "cobalt", "night", 0.009); s.poly([(x - w * 0.13, y), (x + w * 0.13, y), (x + w * 0.13, y + w * 0.36), (x, y + w * 0.52), (x - w * 0.13, y + w * 0.36)], "night")
    def palm(x, y, h):
        s.line([(x, y), (x + h * 0.06, y + h * 0.5), (x + h * 0.02, y + h)], "night", 0.013); [s.line([(x + h * 0.02, y + h), (x + h * (0.02 + 0.30 * np.cos(t)), y + h * (1.0 + 0.22 * np.sin(t) + 0.06)), (x + h * (0.02 + 0.52 * np.cos(t)), y + h * (0.94 + 0.16 * np.sin(t)))], "turq", 0.017) for t in np.linspace(-0.3, np.pi + 0.3, 7)]
    road = curve([(0.10, 1.86), (0.55, 1.72), (0.95, 1.56), (1.35, 1.52), (1.70, 1.34), (2.0, 1.02), (2.36, 1.30), (2.70, 1.20), (3.05, 1.02)], 130)
    for t in range(0, 129, 3): s.line([tuple(road[t]), tuple(road[t + 1])], "amber", 0.013)
    rock(0.30, 1.62, 0.26, 0.26); rock(0.80, 1.72, 0.20, 0.20, "sky"); rock(1.56, 1.58, 0.34, 0.33); rock(2.46, 1.52, 0.30, 0.36); rock(2.80, 1.66, 0.20, 0.22, "sky"); rock(2.78, 0.72, 0.24, 0.24); rock(1.12, 1.30, 0.17, 0.16, "sky")
    for x, y, w in ((1.13, 1.64, 0.085), (1.23, 1.62, 0.065), (1.05, 1.61, 0.06), (2.62, 1.30, 0.08), (2.72, 1.28, 0.06), (0.56, 1.52, 0.07)): house(x, y, w)
    for x, y, h in ((1.30, 1.61, 0.13), (0.98, 1.62, 0.11), (2.54, 1.02, 0.13), (2.62, 0.98, 0.10), (0.64, 1.51, 0.10), (2.84, 1.27, 0.11)): palm(x, y, h)
    # Sun and moons over the land, a rose of the winds in the sea.
    s.disc(2.18, 1.80, 0.075, "amber", "night", 0.011); [s.line([(2.18 + q * np.cos(t), 1.80 + q * np.sin(t)) for q in (0.095, 0.135 + 0.025 * (i % 2))], "amber", 0.014) for i, t in enumerate(np.linspace(0, 2 * np.pi, 16, endpoint=False))]; s.disc(0.54, 1.88, 0.040, "white", "night", 0.010); s.disc(0.66, 1.90, 0.022, "sky", "night", 0.009)
    cx, cy = 0.50, 0.46; s.disc(cx, cy, 0.27, "white", "night", 0.012, 80); s.disc(cx, cy, 0.235, "cobalt", "night", 0.008, 80)
    for i in range(16):
        t = np.pi / 8 * i; long = 0.255 if i % 4 == 0 else 0.20 if i % 2 == 0 else 0.13; p = lambda a, q: (cx + q * np.cos(a), cy + q * np.sin(a)); w = 0.055 if i % 2 == 0 else 0.035; s.poly([p(t, long), p(t + 1.2, w), (cx, cy)], "white" if i % 4 == 0 else "sky", "night", 0.005); s.poly([p(t, long), p(t - 1.2, w), (cx, cy)], "amber" if i % 4 == 0 else "turq", "night", 0.005)
    s.disc(cx, cy, 0.035, "amber", "night", 0.008)
    # Boats, all bound for one place, and what swims below them.
    boat(s, 1.20, 0.62, 0.46, 0.06, 1, 3); boat(s, 0.94, 0.86, 0.26, -0.05, 1, 2); boat(s, 1.72, 0.55, 0.30, 0.05, 1, 2); boat(s, 2.10, 0.36, 0.36, -0.06, -1, 3); boat(s, 0.24, 1.10, 0.28, 0.05, 1, 2)
    for f in ((1.06, 0.28, 0.24, 1, "sky"), (1.55, 0.20, 0.30, 1, "amber"), (2.45, 0.16, 0.24, -1, "sky"), (0.16, 0.12, 0.20, 1, "amber"), (1.86, 0.10, 0.16, 1, "white")): fish(s, *f)
    # The place: rings that go down like a stair, and at their bottom water.
    px, py = PLACE; [s.line([(px + q * np.cos(t), py + q * np.sin(t)) for q in (0.215, 0.262 + 0.03 * (i % 2))], "night", 0.022) for i, t in enumerate(np.linspace(0, 2 * np.pi, 24, endpoint=False))]; [s.line([(px + q * np.cos(t), py + q * np.sin(t)) for q in (0.215, 0.258 + 0.03 * (i % 2))], "amber", 0.012) for i, t in enumerate(np.linspace(0, 2 * np.pi, 24, endpoint=False))]
    for q, c in ((0.20, "white"), (0.165, "sky"), (0.13, "turq"), (0.095, "cobalt"), (0.06, "night")): s.disc(px, py, q, c, "night", 0.010, 90)
    [s.line([(px + q * np.cos(t), py + q * np.sin(t)) for q in (0.06, 0.20)], "night", 0.006) for t in np.linspace(0, 2 * np.pi, 20, endpoint=False)]; s.poly([(px - 0.032, py + 0.006), (px - 0.018, py - 0.014), (px + 0.018, py - 0.014), (px + 0.034, py + 0.010), (px, py)], "amber"); s.line([(px, py), (px, py + 0.036)], "amber", 0.006)
    a = bend(s.array(), 2.4, 70, 211)
    # Glaze: it gathers in the middle of every field and is thin at its rim, every firing has its own colour, and there are fine cracks in it.
    dark = smooth(0.30, 0.10, a.mean(-1)); pool = gaussian_filter(dark, 7); a = a * (1 + 0.16 * pool[..., None] * (1 - dark[..., None])) * (1 + 0.045 * many(H, W, 60, 212, 4)[..., None]); G = 512 * 2
    for i in range(3):
        for j in range(2): q = np.random.default_rng(300 + i * 2 + j).normal(0, 1, 3); a[j * G : (j + 1) * G, i * G : (i + 1) * G] *= 1 + 0.035 * q[0] + np.array([0.02, 0.0, -0.02]) * q[1]
    c = cracks(H, W, 2600, 213, 0.9); return np.clip(a * (1 - 0.30 * c[..., None]), 0, 1)
if __name__ == "__main__":
    a = tiles()
    if len(sys.argv) > 1: Image.fromarray((a * 255).astype(np.uint8)).resize((1536, 1024), 1).save(sys.argv[1]); sys.exit()
    for k in range(6):
        i, j = k % 3, k // 3; p = a[j * 1024 : (j + 1) * 1024, i * 1024 : (i + 1) * 1024].reshape(512, 2, 512, 2, 3).mean((1, 3)); to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/inside/tile-%d.webp" % k); Image.fromarray((p[::-1] * 255).round().astype(np.uint8)).save(to, quality=84, method=6); print(k, os.path.getsize(to) // 1024, "KB")
