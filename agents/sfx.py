"""Efectos de sonido sintetizados para los cortes de escena (04/12).

Un "whoosh" suave en cada cambio de escena ayuda a la retención: marca el corte y le da ritmo al video sin
tapar la voz. Se sintetiza con ruido filtrado (sin archivos ni licencias) y se mezcla bajo la narración antes
de la normalización a -14 LUFS.
"""
import os
import subprocess
import wave

import numpy as np

SR = 44100


def _whoosh(dur=0.55, seed=0):
    """ruido que barre de grave a agudo y vuelve, con envolvente que sube y cae (como algo que pasa rápido)."""
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    t = np.linspace(0, 1, n)
    noise = rng.standard_normal(n)
    # filtro pasa-banda que se mueve: suma de filtros de un polo con frecuencia variable
    fc = 300 + 2600 * np.sin(np.pi * t) ** 1.5
    out = np.zeros(n)
    lp = hp = 0.0
    for i in range(n):
        a = 1 - np.exp(-2 * np.pi * fc[i] / SR)
        lp += a * (noise[i] - lp)                 # pasa-bajos
        b = 1 - np.exp(-2 * np.pi * (fc[i] * 0.35) / SR)
        hp += b * (lp - hp)
        out[i] = lp - hp                          # banda
    env = np.sin(np.pi * np.clip(t * 1.15, 0, 1)) ** 2 * (1 - t) ** 0.6
    out *= env
    return out / (np.abs(out).max() + 1e-9)


def track(cuts, total, path, gain_db=-15.0):
    """WAV estéreo de largo `total` con un whoosh centrado un poco antes de cada tiempo de `cuts`."""
    n = int(SR * (total + 0.5))
    L = np.zeros(n)
    R = np.zeros(n)
    g = 10 ** (gain_db / 20)
    for k, c in enumerate(cuts):
        w = _whoosh(0.5 + 0.1 * (k % 3), seed=k) * g
        start = int(SR * max(0.0, c - 0.28))
        end = min(n, start + len(w))
        pan = 0.35 * (1 if k % 2 else -1)         # alterna un poco izquierda/derecha
        L[start:end] += w[: end - start] * (1 - pan)
        R[start:end] += w[: end - start] * (1 + pan)
    st = np.clip(np.stack([L, R], 1), -1, 1)
    with wave.open(path, "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes((st * 32767).astype("<i2").tobytes())
    return path


def add_to_video(video, cuts, total, wd):
    """Mezcla los whooshes bajo el audio de `video` y devuelve el video nuevo (si algo falla, el original)."""
    if not cuts:
        return video
    try:
        wav = track(cuts, total, os.path.join(wd, "sfx.wav"))
        out = video[:-4] + "_sfx.mp4"
        subprocess.run([
            "ffmpeg", "-y", "-loglevel", "error", "-i", video, "-i", wav,
            "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=first:normalize=0[a]",
            "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", out,
        ], check=True)
        print(f"[sfx] {len(cuts)} whooshes en los cortes de escena")
        return out
    except Exception as e:  # noqa: BLE001
        print(f"[sfx] no pude agregar los efectos, sigo sin ellos: {e}")
        return video
