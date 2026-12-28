"""StickRider — Render: cada toma en su propio proceso de Remotion (memoria gráfica limpia), con 4 cuadros de
arranque que se descartan (el post necesita "calentar"), y fundidos armados con ffmpeg. Si la máquina se reinicia,
las tomas ya hechas no se vuelven a renderizar."""
import json
import os
import subprocess

ENGINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEAD = 8        # el motor corre la línea de tiempo 8 cuadros (props.lead) para poder arrancar antes del cuadro 0
WARM = 4        # cuadros de calentamiento que se tiran
CHUNK = 240     # tomas largas se parten en tramos de este largo
GL = os.getenv("REMOTION_GL", "swangle")
CHROME = os.getenv("CHROME_BIN") or "/usr/bin/google-chrome"
CONC = os.getenv("REMOTION_CONCURRENCY", "")


def _run(cmd, **kw):
    print("[render] $", " ".join(cmd[:6]), "...", flush=True)
    subprocess.run(cmd, check=True, **kw)


def bundle(wd):
    out = os.path.join(wd, "bundle")
    if not os.path.exists(os.path.join(out, "index.html")):
        _run(["npx", "remotion", "bundle", "src/index.ts", "--out-dir", out], cwd=ENGINE)
    return out


def _frames(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                        "stream=nb_read_frames", "-of", "csv=p=0", path], capture_output=True, text=True)
    return int(r.stdout.strip().strip(",") or 0)


def plan(spec, chunk=CHUNK):
    """Los tramos a renderizar: [(toma, inicio, fin, fundido de entrada)]."""
    shots, out = spec["shots"], []
    for i, sh in enumerate(shots):
        xin = sh.get("xfade", 0) if i > 0 else 0
        xout = shots[i + 1].get("xfade", 0) if i + 1 < len(shots) else 0
        s0, s1 = sh["a"] - xin // 2, sh["b"] + (xout - xout // 2)
        n = max(1, round((s1 - s0) / chunk))          # tramos parejos (ninguno queda muy corto)
        cuts = [s0 + (s1 - s0) * j // n for j in range(n + 1)]
        for j in range(n):
            out.append((i, cuts[j], cuts[j + 1], xin if j == 0 else 0))
    return out


# 22/12: lugares cuyo fondo se hace en Blender cuando SR_RENDERER=blender (render_bl.py); ahí cada cuadro cuesta ~10
# veces más que con el motor de siempre, y el reparto entre máquinas lo tiene en cuenta
BL_SETS = {"field", "road", "castle", "street", "square"}   # 27/12: + camino; 28/12: + castillo (setmesh.py)


def _cost(spec, t):
    i, a, b, _ = t
    if os.getenv("SR_RENDERER") == "blender" and spec["shots"][i]["set"] in BL_SETS:
        return (b - a) * 10 + 120
    return b - a + 40   # +40: arranque de Chrome y calentamiento


def parts(spec, n, chunk):
    """Reparte los tramos entre n máquinas (03/12: render en paralelo en GitHub). Devuelve lista de listas de índices."""
    pl = plan(spec, chunk)
    order = sorted(range(len(pl)), key=lambda k: -_cost(spec, pl[k]))
    load, out = [0] * n, [[] for _ in range(n)]
    for k in order:
        j = load.index(min(load))
        out[j].append(k); load[j] += _cost(spec, pl[k])
    return out


def render(spec, wd, scale=1.0, only=None, chunk=None):
    """Renderiza los tramos (todos, o solo los índices de `only`). Los que ya existen completos no se repiten."""
    os.makedirs(wd, exist_ok=True)
    chunk = chunk or int(os.getenv("SR_CHUNK", CHUNK))
    pl = plan(spec, chunk)
    todo = [k for k in range(len(pl)) if only is None or k in only]
    srv = None
    segs = []  # (path, frames, xfade_in)
    for k, (i, start, end, xin) in enumerate(pl):
        out = os.path.join(wd, f"shot_{i:02d}_{start:05d}.mp4")
        if k in todo:
            props = os.path.join(wd, f"props_{i:02d}.json")
            if not os.path.exists(props):
                with open(props, "w") as f:
                    json.dump({"spec": spec, "onlyShot": i, "lead": LEAD}, f)
            if not (os.path.exists(out) and _frames(out) == end - start + WARM):
                srv = srv or bundle(wd)
                tmp = out + ".tmp.mp4"
                cmd = ["npx", "remotion", "render", srv, "Short", tmp, f"--props={props}",
                       f"--frames={start - WARM + LEAD}-{end - 1 + LEAD}", f"--scale={scale}", "--codec=h264", "--crf=16",
                       f"--gl={GL}", "--log=error"]
                if CHROME and os.path.exists(CHROME):  # si no está, Remotion baja su propio Chrome headless
                    cmd.append(f"--browser-executable={CHROME}")
                if CONC:
                    cmd.append(f"--concurrency={CONC}")
                cmd.append("--timeout=180000")  # con GPU por software el primer cuadro puede tardar más de 30 s
                for intento in range(3):
                    try:
                        _run(cmd, cwd=ENGINE)
                        break
                    except subprocess.CalledProcessError:
                        if intento == 2:
                            raise
                        print(f"[render] falló el tramo, reintento ({intento + 2}/3)", flush=True)
                os.replace(tmp, out)
        segs.append((out, end - start, xin))
    return segs


def assemble(segs, audio, out, fps=30):
    """Pega los tramos (descarta los 4 de calentamiento), hace los fundidos y agrega el sonido a -14 LUFS."""
    ins, fl = [], []
    for k, (p, n, _) in enumerate(segs):
        ins += ["-i", p]
        fl.append(f"[{k}:v]trim=start_frame={WARM}:end_frame={WARM + n},setpts=PTS-STARTPTS,fps={fps},format=yuv420p,settb=AVTB[s{k}]")
    cur, cur_len = "s0", segs[0][1]
    for k in range(1, len(segs)):
        x = segs[k][2]
        nxt = f"j{k}"
        if x > 0:
            fl.append(f"[{cur}][s{k}]xfade=transition=fade:duration={x / fps:.4f}:offset={(cur_len - x) / fps:.4f}[{nxt}]")
            cur_len += segs[k][1] - x
        else:
            fl.append(f"[{cur}][s{k}]concat=n=2:v=1:a=0[{nxt}]")
            cur_len += segs[k][1]
        cur = nxt
    na = len(segs)
    fl.append(f"[{na}:a]loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    cmd = ["ffmpeg", "-loglevel", "error", "-y", *ins, "-i", audio, "-filter_complex", ";".join(fl), "-map", f"[{cur}]",
           "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-r", str(fps),
           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", out]
    _run(cmd)
    n = _frames(out)
    print(f"[render] video final: {out} ({n} cuadros = {n / fps:.1f}s)")
    return n


def blank_frames(path):
    """Cuadros planos (sin imagen) = algo falló en el render."""
    p = subprocess.run(f'ffmpeg -loglevel error -i "{path}" -vf scale=9:16 -f rawvideo -pix_fmt gray -', shell=True, capture_output=True)
    d, sz = p.stdout, 144
    out = []
    for i in range(len(d) // sz):
        px = d[i * sz:(i + 1) * sz]
        if max(px) - min(px) < 6 and min(px) < 235:  # plano y no blanco (el destello blanco es a propósito)
            out.append(i)
    return out
