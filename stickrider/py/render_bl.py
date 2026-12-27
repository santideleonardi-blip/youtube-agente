"""StickRider 22/12 — render con fondo de Blender (prueba; lo activa SR_RENDERER=blender).

Por cada tramo de una toma en un lugar que ya existe en Blender (BL_SETS):
  1. el motor de siempre (Remotion) renderiza la capa "fg": personajes, sombras de contacto, objetos, efectos, carteles y
     subtítulos, con fondo transparente (PNG con alfa);
  2. Blender (stickrider/blender/bg.py) renderiza el fondo con la misma cámara;
  3. ffmpeg agranda el fondo a 1080x1920, pega la capa de arriba y deja el tramo como shot_XX_YYYYY.mp4, igual que
     render.py (con los 4 cuadros de calentamiento), así "produce" arma el video sin enterarse.
Los tramos de lugares que todavía no están en Blender se renderizan como siempre (render.render)."""
import glob
import json
import os
import shutil
import subprocess
import time

import render

BL_SETS = render.BL_SETS
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG_PY = os.path.join(HERE, "blender", "bg.py")


def _bl_python():
    for p in (os.getenv("SR_BLENDER_PY"), "python3.13", "python3"):
        if p and shutil.which(p):
            return p
    return "python3"


def _fg(spec, wd, srv, i, start, end, d):
    """capa de personajes con alfa: d/element-<cuadro de Remotion>.png"""
    props = os.path.join(wd, f"props_fg_{i:02d}.json")
    if not os.path.exists(props):
        with open(props, "w") as f:
            json.dump({"spec": spec, "onlyShot": i, "lead": render.LEAD, "layer": "fg"}, f)
    a, b = start - render.WARM + render.LEAD, end - 1 + render.LEAD
    if len(glob.glob(os.path.join(d, "element-*.png"))) >= b - a + 1:
        return
    cmd = ["npx", "remotion", "render", srv, "Short", d, "--sequence", "--image-format=png", f"--props={props}",
           f"--frames={a}-{b}", f"--gl={render.GL}", "--log=error", "--timeout=180000"]
    if render.CHROME and os.path.exists(render.CHROME):
        cmd.append(f"--browser-executable={render.CHROME}")
    if render.CONC:
        cmd.append(f"--concurrency={render.CONC}")
    for intento in range(3):
        try:
            render._run(cmd, cwd=render.ENGINE)
            return
        except subprocess.CalledProcessError:
            if intento == 2:
                raise
            print(f"[render-bl] falló la capa de personajes, reintento ({intento + 2}/3)", flush=True)


def _compose(i, start, end, fgd, bgd, out):
    """fondo agrandado + capa de personajes -> tramo mp4 con los cuadros de calentamiento"""
    tmp = out + ".seq"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(os.path.join(tmp, "bg")); os.makedirs(os.path.join(tmp, "fg"))
    fgs = {int(os.path.basename(p)[8:-4]): p for p in glob.glob(os.path.join(fgd, "element-*.png"))}   # Remotion rellena con ceros
    for n, f in enumerate(range(start - render.WARM, end)):
        os.symlink(os.path.join(bgd, f"bg_{max(f, start):05d}.png"), os.path.join(tmp, "bg", f"{n:05d}.png"))
        os.symlink(fgs[f + render.LEAD], os.path.join(tmp, "fg", f"{n:05d}.png"))
    cmd = ["ffmpeg", "-loglevel", "error", "-y", "-framerate", "30", "-i", os.path.join(tmp, "bg", "%05d.png"),
           "-framerate", "30", "-i", os.path.join(tmp, "fg", "%05d.png"),
           "-filter_complex", "[0:v]scale=1080:1920:flags=lanczos,format=rgb24[b];[b][1:v]overlay=format=auto,format=yuv420p[v]",
           "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-r", "30", out + ".tmp.mp4"]
    render._run(cmd)
    os.replace(out + ".tmp.mp4", out)
    shutil.rmtree(tmp, ignore_errors=True)


def render_spec(spec, wd, scale=1.0, only=None, chunk=None):
    os.makedirs(wd, exist_ok=True)
    chunk = chunk or int(os.getenv("SR_CHUNK", render.CHUNK))
    pl = render.plan(spec, chunk)
    todo = [k for k in range(len(pl)) if only is None or k in only]
    bl = [k for k in todo if spec["shots"][pl[k][0]]["set"] in BL_SETS]
    rest = [k for k in todo if k not in bl]
    if rest:
        print(f"[render-bl] tramos con el motor de siempre (lugar sin Blender): {rest}", flush=True)
        render.render(spec, wd, scale, only=set(rest), chunk=chunk)
    if not bl:
        return
    t0 = time.time()
    pend = []
    for k in bl:
        i, start, end, _ = pl[k]
        out = os.path.join(wd, f"shot_{i:02d}_{start:05d}.mp4")
        if os.path.exists(out) and render._frames(out) == end - start + render.WARM:
            continue
        pend.append((k, i, start, end, out))
    if not pend:
        return
    # Nunca dejar el video sin hacer: si Blender falla o no llega a tiempo (SR_BL_BUDGET minutos, por defecto 185;
    # la máquina tiene 240), los tramos que falten se hacen con el motor de siempre.
    deadline = t0 + float(os.getenv("SR_BL_BUDGET", "185")) * 60
    done = []
    try:
        srv = render.bundle(wd)
        for k, i, start, end, out in pend:   # 1) capa de personajes (rápida: si algo falla, falla antes de Blender)
            _fg(spec, wd, srv, i, start, end, os.path.join(wd, f"fg_{k:03d}"))
        print(f"[render-bl] capa de personajes lista en {(time.time() - t0) / 60:.1f} min", flush=True)
        t1 = time.time()
        # 27/12: una corrida de Blender por lugar (cada lugar arma su propia escena: campo, camino...)
        for st in sorted({spec["shots"][i]["set"] for _, i, *_ in pend}):
            jobs = [{"shot": i, "frames": list(range(start, end)), "out": os.path.join(wd, f"bg_{k:03d}")}
                    for k, i, start, end, _ in pend if spec["shots"][i]["set"] == st]
            cfg = os.path.join(wd, f"bl_jobs_{st}_{pend[0][0]:03d}.json")
            with open(cfg, "w") as f:
                json.dump({"spec": spec, "jobs": jobs}, f)
            try:   # 2) fondo en Blender (bg.py deja de renderizar al llegar a la hora límite)
                render._run([_bl_python(), BG_PY, cfg], cwd=os.path.dirname(BG_PY), env={**os.environ, "SR_BL_DEADLINE": str(deadline)})
            except subprocess.CalledProcessError as e:
                print(f"[render-bl] ⚠️ Blender falló en {st} ({e}): lo que falte va con el motor de siempre", flush=True)
        nf = sum(len(glob.glob(os.path.join(wd, f"bg_{k:03d}", "bg_*.png"))) for k, *_ in pend)
        print(f"[render-bl] fondo de Blender: {nf} cuadros en {(time.time() - t1) / 60:.1f} min "
              f"({(time.time() - t1) / max(1, nf):.1f} s por cuadro)", flush=True)
        for k, i, start, end, out in pend:   # 3) armar cada tramo que tenga el fondo completo
            bgd = os.path.join(wd, f"bg_{k:03d}")
            if all(os.path.exists(os.path.join(bgd, f"bg_{f:05d}.png")) for f in range(start, end)):
                _compose(i, start, end, os.path.join(wd, f"fg_{k:03d}"), bgd, out)
                done.append(k)
            shutil.rmtree(os.path.join(wd, f"fg_{k:03d}"), ignore_errors=True)
            shutil.rmtree(bgd, ignore_errors=True)
    except Exception as e:  # noqa: BLE001
        print(f"[render-bl] ⚠️ {str(e)[:300]}", flush=True)
    miss = [k for k, *_ in pend if k not in done]
    if miss:
        print(f"[render-bl] ⚠️ tramos sin fondo de Blender, van con el motor de siempre: {miss}", flush=True)
        render.render(spec, wd, scale, only=set(miss), chunk=chunk)
    print(f"[render-bl] {len(done)} tramos con Blender listos en {(time.time() - t0) / 60:.1f} min", flush=True)
