# Genera las texturas de las palmeras datileras del look "real" (StickRider 17/12).
# Antes las palmeras eran un cilindro marrón liso con 6 conos verdes de 4 caras ("tiras de papel").
#  - palmfrond.png / palmfrond_dry.png (RGBA): una hoja de palmera vista de arriba, del pecíolo (izquierda) a la
#    punta (derecha): raquis central y foliolos rígidos, finos y en punta que salen hacia adelante a los dos lados,
#    gris-verdosos como los de la palmera datilera (cortos y espinosos cerca de la base). La "dry" es una hoja seca.
#  - palmbark.png + palmbark_nor.png: tronco de palmera con las bases de las hojas viejas (escamas en rombo,
#    escalonadas) y fibras entre ellas; se repite sin costuras en los dos sentidos.
# Uso (desde stickrider/public/pbr/veg): python ../../../tools/make_palm.py
import random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def frond(path, seed, dry=False, W=1024, H=256):
    R = random.Random(seed)
    S = 2
    C = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(C)
    cy = H * S / 2
    if dry:
        pal = [(92, 70, 44), (128, 98, 62), (158, 126, 84), (176, 148, 104)]
        rach = (110, 86, 58)
    else:
        pal = [(62, 82, 52), (88, 108, 66), (118, 134, 84), (150, 160, 106)]
        rach = (150, 146, 96)

    def col(t):
        t = max(0.0, min(0.999, t)) * (len(pal) - 1)
        i = int(t); f = t - i
        c = [pal[i][k] * (1 - f) + pal[i + 1][k] * f for k in range(3)]
        m = R.uniform(0.88, 1.1)
        return tuple(int(max(0, min(255, v * m))) for v in c) + (255,)

    x0, x1 = 0.02 * W * S, 0.995 * W * S
    # foliolos: de atrás (más oscuros) a adelante
    for layer in (0, 1):
        n = 70
        for k in range(n):
            t = 0.10 + 0.88 * k / n + R.uniform(-0.004, 0.004)
            sx = x0 + (x1 - x0) * t
            for side in (-1, 1):
                if R.random() < 0.08: continue                     # alguno que falta
                if (k + layer) % 2 and side > 0: continue
                if (k + layer + 1) % 2 and side < 0: continue
                spine = t < 0.2
                prof = math.sin(min(1.0, (t - 0.08) / 0.92) * math.pi * 0.92 + 0.12)
                ln = (0.46 * H * S) * (0.25 if spine else max(0.18, prof)) * R.uniform(0.85, 1.1)
                a = side * (math.radians(R.uniform(32, 48)) if not spine else math.radians(R.uniform(50, 70)))
                ex, ey = sx + math.cos(a) * ln, cy + math.sin(a) * ln
                w0 = (2.2 if spine else R.uniform(4.0, 6.0)) * S
                nx, ny = -math.sin(a), math.cos(a)
                tone = (0.2 if layer == 0 else 0.45) + 0.35 * R.random() + (0.15 if side < 0 else 0)
                base = col(tone if not spine else 0.15)
                # foliolo en punta (con el pliegue: mitad clara, mitad oscura)
                mx, my = sx + (ex - sx) * 0.25, cy + (ey - cy) * 0.25
                d.polygon([(sx, cy), (mx + nx * w0, my + ny * w0), (ex, ey)], fill=base)
                darker = tuple(int(v * 0.78) for v in base[:3]) + (255,)
                d.polygon([(sx, cy), (mx - nx * w0 * 0.8, my - ny * w0 * 0.8), (ex, ey)], fill=darker)
                if dry and R.random() < 0.3:                      # puntas rotas/torcidas en la seca
                    d.line([(ex, ey), (ex + R.uniform(-8, 8) * S, ey + side * R.uniform(2, 10) * S)], fill=darker, width=2 * S)
    # raquis (más grueso en la base)
    for i in range(60):
        t0, t1 = i / 60, (i + 1) / 60
        w = (7.5 - 6.0 * t0) * S
        d.line([(x0 + (x1 - x0) * t0, cy), (x0 + (x1 - x0) * t1, cy)], fill=rach, width=max(2, int(w)))
    C = C.resize((W, H), Image.LANCZOS)
    a = C.split()[3].filter(ImageFilter.GaussianBlur(0.35))
    C.putalpha(a)
    C.save(path, optimize=True)

def bark(path, nor_path, seed, W=512, H=512):
    """bases de hojas en rombo escalonadas (8 por vuelta, 8 filas por textura), con fibras en las juntas"""
    R = random.Random(seed)
    hgt = np.zeros((H, W), np.float32)
    colr = np.zeros((H, W, 3), np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cols, rows = 8, 8
    cw, rh = W / cols, H / rows
    best = np.full((H, W), 1e9, np.float32)
    tone = np.zeros((H, W), np.float32)
    for r in range(rows):
        for c in range(cols):
            cx = (c + (0.5 if r % 2 else 0.0)) * cw + R.uniform(-3, 3)
            cyy = r * rh + R.uniform(-3, 3)
            # distancia "rombo" (escama ancha, la punta hacia abajo)
            dx = (xx - cx) % W; dx = np.where(dx > W / 2, dx - W, dx)
            dy = (yy - cyy) % H; dy = np.where(dy > H / 2, dy - H, dy)
            dist = np.abs(dx) / (cw * 0.62) + np.abs(dy - 0.15 * rh) / (rh * 0.95)
            take = dist < best
            best = np.where(take, dist, best)
            tone = np.where(take, R.uniform(0.75, 1.15), tone)
    edge = np.clip(1.0 - best, 0, 1)
    fib = np.sin(xx * 0.9 + np.sin(yy * 0.07) * 3) * 0.5 + 0.5
    noise = np.random.default_rng(seed).random((H, W)).astype(np.float32)
    noise = np.asarray(Image.fromarray((noise * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
    hgt = np.clip(edge * 2.2, 0, 1) ** 0.6 * 0.85 + noise * 0.15
    dark = np.array([52, 40, 30], np.float32); mid = np.array([118, 96, 72], np.float32); lit = np.array([150, 128, 98], np.float32)
    k = np.clip(edge * 2.0, 0, 1)[..., None]
    colr = dark * (1 - k) + (mid * (1 - k * 0.5) + lit * k * 0.5) * k
    colr *= (tone[..., None] * 0.9 + 0.1) * (0.85 + 0.3 * noise[..., None])
    gap = (k[..., 0] < 0.25)
    colr[gap] = colr[gap] * (0.7 + 0.5 * fib[gap, None]) + np.array([30, 22, 14]) * fib[gap, None] * 0.6
    Image.fromarray(np.clip(colr, 0, 255).astype(np.uint8)).save(path, quality=92)
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 3.0
    gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 3.0
    n = np.stack([-gx, gy, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(nor_path, quality=92)

frond("palmfrond.png", 21)
frond("palmfrond_dry.png", 22, dry=True)
bark("palmbark.jpg", "palmbark_nor.jpg", 23)
