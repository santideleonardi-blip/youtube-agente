# Genera ramas de abeto (PNG con transparencia) para los pinos del look "real" (StickRider 04/12).
# La textura de Poly Haven (fir_tree_01_twig) no trae canal alfa, así que la rama se dibuja aguja por aguja
# con los colores sacados de esa textura escaneada (verde oscuro adentro, verde claro en las puntas).
# Uso (desde stickrider/public/pbr/veg): python ../../../tools/make_pine.py
import random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# paleta real: los píxeles de agujas de la textura escaneada (verdes, ni corteza ni fondo liso)
tw = np.asarray(Image.open("pine__fir_tree_01_twig_diff_1k.jpg").convert("RGB")).reshape(-1, 3).astype(np.float32)
g = tw[(tw[:, 1] > tw[:, 0] * 1.08) & (tw[:, 1] > tw[:, 2] * 1.25) & (tw.sum(1) > 90)]
g = g[np.argsort(g.sum(1))]
DARK, MID, LIGHT = g[len(g) // 10], g[len(g) // 2], g[len(g) * 9 // 10]
print("paleta", DARK, MID, LIGHT)

def col(t, R, a=255):
    c = DARK * (1 - t) + LIGHT * t if t < 1 else LIGHT
    c = c * R.uniform(0.85, 1.12)
    return tuple(int(max(0, min(255, v))) for v in c) + (a,)

def spray(path, seed, snow=False, W=512, H=512):
    """una rama de abeto vista de arriba: tallo que sale del borde izquierdo (donde se une al tronco) hacia la
    derecha, con ramitas a los costados y agujas cortas. Las ramitas de abajo/adentro van más oscuras."""
    R = random.Random(seed)
    S = 2  # dibujo al doble y achico: bordes suaves
    C = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(C)
    cy = H * S / 2
    x0, x1 = 0.04 * W * S, 0.97 * W * S
    stem = lambda t: (x0 + (x1 - x0) * t, cy + math.sin(t * 3.1) * 0.03 * H * S)

    def needles(ax, ay, bx, by, length, density, shade, upper):
        L = math.hypot(bx - ax, by - ay); n = int(L / (density * S))
        ang = math.atan2(by - ay, bx - ax)
        for i in range(n):
            t = i / max(1, n - 1)
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            for side in (-1, 1):
                a = ang + side * R.uniform(0.6, 1.1) + R.uniform(-0.15, 0.15)
                ln = length * S * (1 - 0.45 * t) * R.uniform(0.75, 1.15)
                qx, qy = px + math.cos(a) * ln, py + math.sin(a) * ln
                tone = shade * 0.75 + 0.35 * t + R.uniform(-0.12, 0.12)
                if snow and upper and side == -1 and R.random() < 0.55:
                    w = int(R.uniform(232, 250)); c = (w, w, min(255, w + 6), 255)
                else:
                    c = col(max(0, min(1, tone)), R)
                d.line([(px, py), (qx, qy)], fill=c, width=max(2, int(1.6 * S)))

    # pasada 1: ramitas de atrás (oscuras); pasada 2: las de adelante (claras)
    clumps = []
    for layer in (0, 1):
        nb = 18
        for k in range(nb):
            t = 0.06 + 0.9 * k / nb + R.uniform(-0.02, 0.02)
            sx, sy = stem(t)
            for side in (-1, 1):
                if (k + (side > 0) + layer) % 2: continue
                a = side * R.uniform(0.55, 0.95)
                ln = (0.36 - 0.26 * t) * H * S * R.uniform(0.8, 1.15) * (1.0 if layer else 1.12)
                ex, ey = sx + math.cos(a) * ln * 0.9, sy + math.sin(a) * ln
                d.line([(sx, sy), (ex, ey)], fill=(78, 58, 40, 255), width=max(2, int(1.4 * S)))
                needles(sx, sy, ex, ey, 11, 2.4, 0.25 + 0.45 * layer, side < 0)
                if snow and layer and side < 0: clumps.append((sx, sy, ex, ey))
    # tallo y agujas sobre el tallo
    pts = [stem(i / 40) for i in range(41)]
    d.line(pts, fill=(84, 62, 42, 255), width=int(3.2 * S))
    needles(*pts[0], *pts[-1], 14, 2.2, 0.55, True)
    # nieve acumulada: bollos blancos (con un borde celeste de sombra) sobre las ramitas de arriba y el tallo
    for ax, ay, bx, by in clumps + [(*pts[0], *pts[-1])]:
        L = math.hypot(bx - ax, by - ay)
        for i in range(int(L / (7 * S))):
            t = R.uniform(0.05, 0.85); px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            r = R.uniform(4, 9) * S * (1 - 0.5 * t)
            d.ellipse([px - r, py - r * 0.9 + 1.5 * S, px + r, py + r * 0.5 + 1.5 * S], fill=(176, 192, 220, 255))
            w = int(R.uniform(236, 252)); d.ellipse([px - r, py - r, px + r, py + r * 0.45], fill=(w, w, min(255, w + 5), 255))
    C = C.resize((W, H), Image.LANCZOS)
    a = C.split()[3].filter(ImageFilter.GaussianBlur(0.4))
    C.putalpha(a)
    C.save(path, optimize=True)

spray("pinespray_a.png", 11)
spray("pinespray_b.png", 12)
spray("pinespray_snow.png", 13, snow=True)
