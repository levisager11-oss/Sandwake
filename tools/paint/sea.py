# The whole picture of the six tiles (tiles.py), for the wall over the last beach: public/inside/sea-paint-0.webp. python3 tools/paint/sea.py
# (Tiles and paintings lie in their files with their lowest row first. 0 to 2 are the upper row of the picture, 3 to 5 the lower one.) Between them runs a joint of dark mortar, and every tile has aged in its own way.
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
here = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(here, "../../public/inside/"); W, H = 3 * 512, 2 * 512; a = np.zeros((H, W, 3), np.float32); r = np.random.default_rng(71)
for k in range(6):
    t = np.asarray(Image.open(P + "tile-%d.webp" % k).convert("RGB")).astype(np.float32) / 255; j = 1 - k // 3; i = k % 3; t = t * (0.93 + 0.10 * r.random()) * (1 + 0.03 * (r.random(3) - 0.5)); e = np.minimum(np.minimum(*np.mgrid[0:512, 0:512]), np.minimum(*(511 - np.mgrid[0:512, 0:512]))).astype(np.float32); rough = gaussian_filter(r.standard_normal((512, 512)), 5) * 9
    # (Four by four small tiles make one of them: so large a picture was never fired in one piece.)
    q = np.minimum(np.minimum(np.mgrid[0:512, 0:512][0] % 128, 127 - np.mgrid[0:512, 0:512][0] % 128), np.minimum(np.mgrid[0:512, 0:512][1] % 128, 127 - np.mgrid[0:512, 0:512][1] % 128)); joint = np.clip((np.minimum(e * 0.6, q) + rough * 0.6 - 1.2) / 1.6, 0, 1)[..., None]
    tone = r.random((4, 4)); tone = np.kron(tone, np.ones((128, 128))); t = t * (0.90 + 0.18 * tone[..., None]); gone = np.kron((r.random((4, 4)) < 0.045).astype(np.float32), np.ones((128, 128)))[..., None]; t = t * (1 - gone) + gone * np.array([0.42, 0.38, 0.33]) * (0.8 + 0.2 * gaussian_filter(r.standard_normal((512, 512)), 3)[..., None] * 5)
    a[j * 512:(j + 1) * 512, i * 512:(i + 1) * 512] = t * joint + (1 - joint) * np.array([0.17, 0.155, 0.14])
Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8)).resize((1024, 512), Image.LANCZOS).save(P + "sea-paint-0.webp", quality=84, method=6); print(os.path.getsize(P + "sea-paint-0.webp") // 1024, "KB")
