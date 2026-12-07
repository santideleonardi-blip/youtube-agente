"""StickRider — Efectos de sonido (03/12): solo para cosas que PASAN en la imagen (caídas, pasos, golpes, multitud,
campanas, monedas...). Todo sintetizado acá (numpy), sin archivos ni licencias. El director pone la lista en
spec["sfx"] = [{"f": cuadro, "k": tipo, "d": duración en cuadros (opcional)}]."""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "audio"))
from dsp import SR, ns, tt, bp, lp, hp, colored, fades, modal, pan, place  # noqa: E402

TAU = 2 * np.pi


def _env(n, att=0.002, tau=0.08):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(att, 1e-4)) * np.exp(-t / tau)


def thud(r):
    """Caída al piso: golpe grave + polvo."""
    t = tt(0.45)
    body = np.sin(TAU * (75 * t + 60 * (1 - np.exp(-t / 0.03)) * 0.03)) * np.exp(-t / 0.09)
    dust = lp(colored(len(t), r, -1.0), 900) * _env(len(t), 0.003, 0.06) * 0.5
    return fades(body + dust)


def step(r, animal=False):
    n = ns(0.09)
    x = bp(colored(n, r, -0.5), 180 if not animal else 300, 1400 if not animal else 2600) * _env(n, 0.002, 0.022)
    return fades(x)


def steps(r, dur, animal=False):
    """Pasos durante la caminata (trote más rápido si es un animal)."""
    out = np.zeros(ns(dur + 0.2))
    gap = 0.19 if animal else 0.32
    k, t = 0, 0.02
    while t < dur:
        s = step(r, animal) * (0.8 + 0.4 * r.random()) * (1 if k % 2 else 0.8)
        i = ns(t)
        out[i:i + len(s)] += s[: len(out) - i]
        t += gap * (0.9 + 0.2 * r.random()); k += 1
    return out


def bonk(r):
    """Golpe de dibujito (fx burst): tono que cae + click."""
    t = tt(0.35)
    f = 520 * np.exp(-t / 0.06) + 160
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.1)
    click = hp(colored(len(t), r, 0.0), 2000) * _env(len(t), 0.0005, 0.006) * 0.6
    return fades(x + click)


def twinkle(r):
    """Estrellitas (fx stars): arpegio agudo de campanitas."""
    out = np.zeros(ns(0.9))
    for k, f in enumerate([1568, 2093, 2637, 3136]):
        b = modal(0.5, [(f, 0.5, 0.18), (f * 2.76, 0.12, 0.06)], r)
        i = ns(0.07 * k)
        out[i:i + len(b)] += b[: len(out) - i]
    return fades(out)


def poof(r):
    """Desaparecer / fracaso (fx puff): soplido que sube y se apaga."""
    n = ns(0.5)
    t = np.arange(n) / SR
    x = bp(colored(n, r, -0.5), 300, 3000) * np.sin(np.pi * np.minimum(1, t / 0.5)) ** 1.5
    return fades(x)


def splash(r):
    n = ns(0.8)
    x = bp(colored(n, r, 0.0), 500, 7000) * _env(n, 0.004, 0.18)
    drops = np.zeros(n)
    for _ in range(14):
        i = int(r.integers(ns(0.05), n - ns(0.06)))
        d = modal(0.05, [(r.uniform(900, 2400), 0.3, 0.012)], r)
        drops[i:i + len(d)] += d
    return fades(x + drops)


def cheer(r, dur):
    """Multitud que festeja: muchas "voces" de ruido filtrado que suben y bajan."""
    n = ns(dur)
    out = np.zeros(n)
    t = np.arange(n) / SR
    for _ in range(16):
        f0 = r.uniform(350, 1100)
        v = bp(colored(n, r, -0.3), f0, f0 * 1.8)
        am = 0.5 + 0.5 * np.sin(TAU * r.uniform(1.5, 4.0) * t + r.uniform(0, TAU))
        out += v * am
    edge = np.minimum(1, np.minimum(t / 0.25, (dur - t) / 0.5))
    return fades(out / 4 * np.clip(edge, 0, 1))


def bell(r):
    return fades(modal(2.2, [(523, 0.6, 0.9), (523 * 2.0, 0.3, 0.5), (523 * 2.4, 0.25, 0.4), (523 * 3.0, 0.15, 0.3),
                             (523 * 4.2, 0.08, 0.15)], r))


def knock(r, times=(0.0, 0.16, 0.32)):
    """Golpes en la puerta / martillo del juez: madera."""
    out = np.zeros(ns(0.6))
    for tk in times:
        b = modal(0.12, [(190, 0.7, 0.03), (410, 0.3, 0.02), (830, 0.15, 0.01)], r)
        b += hp(colored(len(b), r, 0.0), 1500) * _env(len(b), 0.0005, 0.004) * 0.3
        i = ns(tk)
        out[i:i + len(b)] += b[: len(out) - i]
    return fades(out)


def coins(r):
    out = np.zeros(ns(0.9))
    for k in range(7):
        f = r.uniform(3000, 5200)
        b = modal(0.3, [(f, 0.3, 0.08), (f * 1.47, 0.15, 0.05), (f * 2.1, 0.08, 0.03)], r)
        i = ns(0.06 * k + r.uniform(0, 0.03))
        out[i:i + len(b)] += b[: len(out) - i]
    return fades(out)


def crash(r):
    n = ns(1.0)
    x = bp(colored(n, r, -0.2), 300, 9000) * _env(n, 0.002, 0.2)
    shards = modal(1.0, [(r.uniform(1800, 4000), 0.2, r.uniform(0.05, 0.2)) for _ in range(10)], r)
    th = np.zeros(n)
    tb = thud(r)
    th[:len(tb)] = tb
    return fades(x * 0.8 + shards + 0.6 * th)


def boing(r):
    t = tt(0.6)
    f = 180 + 120 * (1 - np.exp(-t / 0.08)) + 30 * np.sin(TAU * 11 * t) * np.exp(-t / 0.25)
    return fades(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.2))


def pop(r):
    """07/12: "pop" corto y agudo para los signos (!, ?, gotas, enojo)."""
    t = tt(0.16)
    f = 520 + 900 * (1 - np.exp(-t / 0.03))
    return fades(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.045))


GAIN = {"thud": 1.0, "steps": 0.45, "burst": 0.8, "stars": 0.55, "puff": 0.6, "splash": 0.8, "cheer": 0.5,
        "bell": 0.6, "knock": 0.9, "coins": 0.6, "crash": 0.9, "boing": 0.7, "pop": 0.45}


def render(events, fps, N, r):
    """Mezcla todos los efectos en un buffer estéreo (2, N)."""
    buf = np.zeros((2, N))
    for e in events:
        k, t0 = e["k"], e["f"] / fps
        d = e.get("d", 30) / fps
        if k == "thud":
            x = thud(r)
        elif k == "steps":
            x = steps(r, d, e.get("animal", False))
        elif k == "burst":
            x = bonk(r)
        elif k == "stars":
            x = twinkle(r)
        elif k == "puff":
            x = poof(r)
        elif k == "splash":
            x = splash(r)
        elif k == "cheer":
            x = cheer(r, min(d, 4.0))
        elif k == "bell":
            x = bell(r)
        elif k == "knock":
            x = knock(r)
        elif k == "coins":
            x = coins(r)
        elif k == "crash":
            x = crash(r)
        elif k == "boing":
            x = boing(r)
        elif k == "pop":
            x = pop(r)
        else:
            continue
        x = x / max(np.abs(x).max(), 1e-9)
        place(buf, pan(x, float(r.uniform(-0.15, 0.15))), max(0.0, t0), GAIN.get(k, 0.6))
    return buf
