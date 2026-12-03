# Genera racimos de hojas (PNG con transparencia) a partir de las hojas reales escaneadas de Poly Haven (CC0).
# Uso (desde stickrider/public/pbr/veg): python ../../../tools/make_leaves.py tree__island_tree_01_leaves_diff_1k.jpg leafcluster
import sys, random, math
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
mask = im.max(axis=2) > 28
mask = ndimage.binary_opening(mask, iterations=2)
lab, n = ndimage.label(mask)
leaves = []
for i, sl in enumerate(ndimage.find_objects(lab)):
    h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
    if h * w < 2000: continue
    rgb = im[sl].astype(np.uint8)
    a = (lab[sl] == i + 1).astype(np.uint8) * 255
    L = Image.fromarray(np.dstack([rgb, a]), "RGBA")
    L.putalpha(Image.fromarray(a).filter(ImageFilter.GaussianBlur(0.8)))
    leaves.append(L)
print("hojas:", len(leaves))

def cluster(path, seed, N, size, leaf_px, hue=1.0, twig=True, shape="round"):
    R = random.Random(seed)
    C = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(C)
    cx = cy = size / 2
    if twig:  # ramitas
        for k in range(7):
            a = R.uniform(0, 6.28); r = size * R.uniform(0.25, 0.45)
            d.line([(cx, cy + size * 0.1), (cx + math.cos(a) * r, cy + math.sin(a) * r * 0.8)], fill=(70, 52, 38, 255), width=max(2, size // 160))
    pts = []
    for k in range(N):
        while True:
            x, y = R.uniform(-1, 1), R.uniform(-1, 1)
            rr = x * x + y * y if shape == "round" else x * x * 0.7 + y * y * 1.4
            if rr < 1: break
        pts.append((x, y, R.random()))
    # primero las de adentro/abajo (más oscuras), arriba las de afuera
    pts.sort(key=lambda p: p[2])
    for x, y, depth in pts:
        L = R.choice(leaves)
        s = leaf_px * R.uniform(0.7, 1.15) / max(L.size)
        L = L.resize((max(2, int(L.size[0] * s)), max(2, int(L.size[1] * s))), Image.LANCZOS)
        ang = math.degrees(math.atan2(y, x)) - 90 + R.uniform(-40, 40)
        L = L.rotate(ang, expand=True, resample=Image.BICUBIC)
        b = 0.55 + 0.55 * depth  # sombra interna
        rgb = ImageEnhance.Brightness(L.convert("RGB")).enhance(b)
        rgb = ImageEnhance.Color(rgb).enhance(hue)
        L = Image.merge("RGBA", (*rgb.split(), L.split()[3]))
        px = int(cx + x * size * 0.42 - L.size[0] / 2); py = int(cy + y * size * 0.42 - L.size[1] / 2)
        C.alpha_composite(L, (max(0, px), max(0, py)) if px >= 0 and py >= 0 else (0, 0)) if px >= 0 and py >= 0 else None
    C.save(path, optimize=True)
cluster(out + "_a.png", 1, 420, 512, 46)
cluster(out + "_b.png", 2, 420, 512, 46, hue=0.85)
cluster(out + "_bush.png", 3, 460, 512, 40, hue=1.05, twig=False)
