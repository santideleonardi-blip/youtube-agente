"""Cartel de "Suscribite" encima del video, SIN frenar la historia (pedido de Santi 12/12).

Un botón rojo chiquito con campanita aparece arriba (cae suave), se queda ~2 s y se desvanece mientras la voz y la
animación siguen. Lo usan los dos canales:
- StickRider (Shorts en español): a mitad del video + durante la frase final de "síguenos".
- WhatWouldHappenIf? (Max, en inglés): en los largos, cuando Max dice "subscribe" (a mitad y al final); en los
  Shorts, uno a mitad del video (el final sigue en loop).

Se apaga con la variable CTA_STICKER=0.
"""
import os
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, "stickrider", "public", "fonts", "LuckiestGuy.ttf")
ENABLED = os.getenv("CTA_STICKER", "1") != "0"
RED = (230, 0, 38, 255)


def _font(size):
    for p in (FONT, "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _bell(d, cx, cy, s, fill):
    """Campanita simple (s = alto aprox.)."""
    w = s * 0.78
    top, bot = cy - s * 0.42, cy + s * 0.26
    d.ellipse([cx - w * 0.30, top, cx + w * 0.30, top + w * 0.55], fill=fill)          # cúpula
    d.polygon([(cx - w * 0.30, top + w * 0.27), (cx + w * 0.30, top + w * 0.27),
               (cx + w * 0.50, bot), (cx - w * 0.50, bot)], fill=fill)                   # cuerpo
    d.rounded_rectangle([cx - w * 0.56, bot - s * 0.04, cx + w * 0.56, bot + s * 0.08], radius=s * 0.05, fill=fill)
    d.ellipse([cx - s * 0.09, bot + s * 0.06, cx + s * 0.09, bot + s * 0.22], fill=fill)  # badajo
    d.ellipse([cx - s * 0.07, top - s * 0.13, cx + s * 0.07, top + s * 0.01], fill=fill)  # cabito


def sticker(text, video_w):
    """PNG RGBA del botón (ancho ~46 % del video en vertical, ~26 % en horizontal)."""
    size = int(video_w * (0.058 if video_w <= 1100 else 0.03))
    f = _font(size)
    tw = f.getlength(text)
    bell = int(size * 1.25)
    pad_x, pad_y, gap = int(size * 0.7), int(size * 0.45), int(size * 0.45)
    W = int(pad_x * 2 + bell + gap + tw)
    H = int(max(bell, size * 1.1) + pad_y * 2)
    sh = int(size * 0.14)  # sombra
    img = Image.new("RGBA", (W + sh, H + sh), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([sh, sh, W + sh - 1, H + sh - 1], radius=H // 2, fill=(0, 0, 0, 110))
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=H // 2, fill=RED, outline=(255, 255, 255, 255),
                        width=max(3, size // 14))
    _bell(d, pad_x + bell / 2, H / 2, bell, (255, 255, 255, 255))
    asc, desc = f.getmetrics()
    d.text((pad_x + bell + gap, (H - asc - desc) / 2 + size * 0.08), text, font=f, fill="white")
    return img


def _probe(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                          "-of", "csv=p=0", video], capture_output=True, text=True, check=True).stdout
    w, h = out.strip().split(",")[:2]
    return int(w), int(h)


def windows(times, total, secs=2.2):
    """Ventanas (inicio, fin) sin pisarse y dentro del video."""
    res = []
    for t in sorted(times):
        t = max(0.0, min(t, total - 0.8))
        if res and t < res[-1][1] + 0.5:
            continue
        res.append((round(t, 2), round(min(t + secs, total - 0.1), 2)))
    return res


def burn(video, out, times, text, secs=2.2, y_frac=None, crf="18"):
    """Pone el botón en cada instante de `times` (segundos). Mantiene el audio tal cual. Devuelve True si lo puso."""
    if not ENABLED or not times:
        return False
    w, h = _probe(video)
    total = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video],
                                 capture_output=True, text=True, check=True).stdout.strip())
    wins = windows(times, total, secs)
    if not wins:
        return False
    png = out + ".cta.png"
    st = sticker(text, w)
    st.save(png)
    sw, shh = st.size
    if y_frac is None:
        y_frac = 0.15 if h > w else 0.06   # vertical: debajo de la barra de YouTube; horizontal: arriba
    x = (w - sw) // 2
    y0 = int(h * y_frac)
    # una entrada por aparición: aparece en 0,25 s cayendo un poco, se queda y se desvanece en 0,35 s
    inputs, parts, last = [], [], "0:v"
    for k, (a, b) in enumerate(wins):
        d = b - a
        inputs += ["-loop", "1", "-framerate", "30", "-t", f"{d:.2f}", "-i", png]
        parts.append(f"[{k + 1}:v]format=rgba,fade=t=in:st=0:d=0.25:alpha=1,"
                     f"fade=t=out:st={max(0.3, d - 0.35):.2f}:d=0.35:alpha=1,setpts=PTS+{a}/TB[c{k}]")
        nxt = f"v{k}"
        parts.append(f"[{last}][c{k}]overlay=x={x}:y='{y0}-{int(shh * 0.6)}*max(0,1-(t-{a})/0.3)':"
                     f"eof_action=pass:format=auto:eval=frame[{nxt}]")
        last = nxt
    flt = ";".join(parts) + f";[{last}]format=yuv420p[v]"
    try:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, *inputs, "-filter_complex", flt, "-map", "[v]",
                        "-map", "0:a?", "-c:v", "libx264", "-crf", crf, "-preset", "veryfast", "-pix_fmt", "yuv420p",
                        "-c:a", "copy", "-movflags", "+faststart", out], check=True)
    finally:
        if os.path.exists(png):
            os.remove(png)
    print(f"[cta] botón de suscripción en {wins}")
    return True


def burn_inplace(video, times, text, **kw):
    """Igual que burn, pero reemplaza el archivo. Si algo falla, deja el video como estaba."""
    tmp = video.replace(".mp4", ".cta.mp4")
    try:
        if burn(video, tmp, times, text, **kw):
            os.replace(tmp, video)
            return True
    except Exception as e:  # noqa: BLE001
        print(f"[cta] no pude poner el botón, sigo sin él: {str(e)[:200]}")
    if os.path.exists(tmp):
        os.remove(tmp)
    return False


def word_times(words, *keys):
    """Inicio de cada palabra que contenga alguna de las claves (p. ej. 'subscrib')."""
    return [w["start"] for w in words if any(k in w["text"].lower() for k in keys)]
