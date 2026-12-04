# Genera matas de pasto (PNG con transparencia) para el pasto 3D en primer plano del look "real" (StickRider 04/12).
# La textura de Poly Haven (grass_medium_01) trae matas reales pero sobre fondo negro y a baja resolución, así que
# se dibujan hoja por hoja con los colores sacados de esas matas escaneadas (base oscura, puntas claras, alguna
# hoja seca). Uso (desde stickrider/public/pbr/veg): python ../../../tools/make_grass.py
import random, math
import numpy as np
from PIL import Image, ImageDraw

# paleta real: los píxeles de las matas (abajo del atlas), solo los verdes / pajizos, sin el fondo negro
at = np.asarray(Image.open("grass__grass_medium_01_diff_1k.jpg").convert("RGB"))[760:1024].reshape(-1, 3).astype(np.float32)
g = at[(at.sum(1) > 120) & (at[:, 1] > at[:, 2] * 1.3)]
g = g[np.argsort(g.sum(1))]
DARK, MID, LIGHT = g[len(g) // 12], g[len(g) // 2], g[len(g) * 11 // 12]
dry = g[(g[:, 0] > g[:, 1] * 0.92)]
DRY = dry[len(dry) // 2] if len(dry) else np.array([170, 150, 90.0])
print("paleta", DARK, MID, LIGHT, DRY)


def col(t, R, base=None, a=255):
    c = (DARK * (1 - t) + LIGHT * t) if base is None else base * (0.7 + 0.45 * t)
    c = c * R.uniform(0.85, 1.12)
    return tuple(int(max(0, min(255, v))) for v in c) + (a,)


def tuft(path, seed, n=110, dry_p=0.06, flowers=0, W=512, H=320):
    """una mata vista de costado: hojas que salen de la base (abajo al centro), se abren y se curvan; las de atrás
    más oscuras, las de adelante más claras. Algunas secas (pajizas) y, si flowers > 0, florcitas silvestres."""
    R = random.Random(seed)
    S = 2
    C = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(C)
    blades = []
    for i in range(n):
        x0 = W * S * (0.5 + R.uniform(-0.42, 0.42))   # bases repartidas: sin un bloque macizo abajo
        x0 = min(W * S * 0.95, max(W * S * 0.05, x0))
        lean = (x0 / (W * S) - 0.5) * 1.4 + R.uniform(-0.35, 0.35)     # las de los costados se abren
        h = H * S * R.uniform(0.45, 0.97)
        bend = R.uniform(0.2, 0.9) * (1 if lean >= 0 else -1)
        layer = R.random()
        blades.append((layer, x0, lean, h, bend))
    blades.sort()
    for layer, x0, lean, h, bend in blades:
        isdry = R.random() < dry_p
        w0 = S * R.uniform(2.2, 4.4)
        pts_l, pts_r, steps = [], [], 14
        for k in range(steps + 1):
            t = k / steps
            x = x0 + lean * h * 0.35 * t + bend * h * 0.35 * t * t
            y = H * S - h * (t - 0.18 * bend * bend * t * t)
            w = w0 * (1 - t) ** 0.8 + 0.6
            pts_l.append((x - w / 2, y)); pts_r.append((x + w / 2, y))
        # degradé: varios tramos con el color de su altura
        for k in range(steps):
            t = k / steps
            tone = 0.15 + 0.55 * layer + 0.35 * t + R.uniform(-0.05, 0.05)
            c = col(min(1, tone), R, DRY if isdry else None)
            ao = 0.62 + 0.38 * min(1, t / 0.4)          # abajo, entre las hojas, hay sombra
            c = tuple(int(v * ao) for v in c[:3]) + (255,)
            d.polygon([pts_l[k], pts_r[k], pts_r[k + 1], pts_l[k + 1]], fill=c)
    for _ in range(flowers):
        fx, fy = W * S * R.uniform(0.2, 0.8), H * S * R.uniform(0.12, 0.45)
        d.line([(fx, fy), (fx + R.uniform(-8, 8), H * S)], fill=col(0.3, R), width=3)
        pc = R.choice([(250, 250, 245), (245, 215, 70), (200, 170, 235)])
        for a in range(6):
            ang = a / 6 * 6.28
            d.ellipse([fx + math.cos(ang) * 7 - 6, fy + math.sin(ang) * 5 - 4, fx + math.cos(ang) * 7 + 6, fy + math.sin(ang) * 5 + 4], fill=pc + (255,))
        d.ellipse([fx - 4, fy - 4, fx + 4, fy + 4], fill=(230, 180, 40, 255))
    C = C.resize((W, H), Image.LANCZOS)
    # los píxeles transparentes llevan el color de las hojas vecinas (si no, el filtrado mete bordes negros)
    from PIL import ImageFilter
    rgb = C.convert("RGB"); a = C.getchannel("A")
    bleed = Image.new("RGB", (W, H), tuple(int(v) for v in MID))
    for r in (24, 8, 2):
        blur = C.filter(ImageFilter.GaussianBlur(r)); ba = blur.getchannel("A").point(lambda v: 255 if v > 3 else 0)
        un = Image.composite(blur.convert("RGB"), bleed, ba)
        # des-premultiplicar a ojo: el blur de RGBA en PIL ya promedia solo color, alcanza para el borde
        bleed = un
    out = Image.composite(rgb, bleed, a.point(lambda v: 255 if v > 0 else 0))
    out.putalpha(a)
    out.save(path)


tuft("grasstuft_a.png", 11)
tuft("grasstuft_b.png", 23, n=90, dry_p=0.14)
tuft("grasstuft_c.png", 37, n=80, flowers=4)
