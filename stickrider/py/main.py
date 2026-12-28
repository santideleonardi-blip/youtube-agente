"""StickRider — un Short por corrida: investigar → guion → voz → director → sonido → render → subir.

Uso:  python stickrider/py/main.py                (corrida normal)
      DRY_RUN=1 python stickrider/py/main.py      (genera el video pero no lo sube)
      SR_SCRIPT=archivo.json ...                  (usa un guion ya escrito, sin Gemini)
      SR_REPLACE=<id de YouTube> ...              (rehace ese video: sube el nuevo al mismo horario y borra el viejo)
"""
import datetime as dt
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
SR = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import director  # noqa: E402
import publish  # noqa: E402
import render  # noqa: E402
import sound  # noqa: E402
import voice  # noqa: E402

STATE = os.path.join(SR, "data", "state.json")
OUT = os.getenv("SR_OUT", os.path.join(os.path.dirname(SR), "output", "stickrider"))


def load_state():
    if os.path.exists(STATE):
        with open(STATE) as f:
            return json.load(f)
    return {"videos": []}


def save_state(st):
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    with open(STATE, "w") as f:
        json.dump(st, f, indent=1, ensure_ascii=False)


# 28/12 (Santi aprobó el cambio): una sola frase de cierre, sin la pregunta hablada (queda en el primer comentario).
# Conserva su frase de siempre ("historia real que parece inventada", 01/12) y da un motivo para seguir el canal.
OUTRO = "Dale like y síguenos: mañana, otra historia real que parece inventada."


def add_outro(script):
    """Cierre de una frase sobre la MISMA imagen del comienzo (lugar, luz, personajes y encuadre del gancho): el último
    cuadro empalma con el primero y el video se repite sin que se note el corte."""
    if any("síguenos" in l["text"].lower() for l in script["lines"]):
        return
    h = script["lines"][0]
    script["lines"].append({
        "text": OUTRO, "set": h["set"], "light": h["light"], "shot": h["shot"], "focus": h["focus"],
        "on_screen": [{**o, "enter": False} for o in h["on_screen"]], "crowd": dict(h["crowd"]),
        "props": list(h["props"]), "fx": "none", "caption": "", "loop": True})


def cta_times(spec, secs=2.2):
    """Cuándo mostrar el botón de suscribirse: solo cuando arranca la frase final ("Dale like y síguenos"). 28/12: se
    sacó el de la mitad (15 videos con él: 0,9 suscriptores cada mil vistas; los 8 anteriores: 1,3)."""
    fps, total = spec["fps"], spec["total"] / spec["fps"]
    times = []
    for g in spec.get("subs", []):
        if g["a"] / fps > total * 0.6 and any(w.lower().strip(".,!") in ("like", "síguenos") for w in g["t"]):
            times.append(round(g["a"] / fps, 2))
            break
    return times


def _gh_out(**kw):
    """Valores para los siguientes jobs del workflow (render en paralelo)."""
    path = os.getenv("GITHUB_OUTPUT")
    if path:
        with open(path, "a") as f:
            for k, v in kw.items():
                f.write(f"{k}={v}\n")
    print("[stickrider]", " ".join(f"{k}={v}" for k, v in kw.items()))


def render_part():
    """SR_STAGE=render: esta máquina renderiza solo su parte de los tramos (SR_PART de SR_PARTS)."""
    wd = os.path.join(OUT, os.environ["SR_JOB"])
    with open(os.path.join(wd, "spec.json")) as f:
        spec = json.load(f)
    k, n = int(os.environ["SR_PART"]), int(os.environ["SR_PARTS"])
    mine = render.parts(spec, n, int(os.getenv("SR_CHUNK", render.CHUNK)))[k]
    t0 = time.time()
    print(f"[render] parte {k + 1}/{n}: tramos {mine}")
    if mine and os.getenv("SR_RENDERER") == "blender":   # 22/12: prueba con el fondo hecho en Blender (render_bl.py)
        import render_bl
        render_bl.render_spec(spec, os.path.join(wd, "render"), float(os.getenv("SR_SCALE", "1")), only=set(mine))
    elif mine:
        render.render(spec, os.path.join(wd, "render"), float(os.getenv("SR_SCALE", "1")), only=set(mine))
    print(f"[render] parte {k + 1}/{n} lista en {(time.time() - t0) / 60:.1f} min")


def main():
    t0 = time.time()
    stage = os.getenv("SR_STAGE", "all")   # all | prepare | render | finish (03/12: render en paralelo)
    if stage == "render":
        return render_part()
    dry = os.getenv("DRY_RUN") == "1"
    state = load_state()
    if os.getenv("GITHUB_EVENT_NAME") == "schedule" and not dry:
        now = dt.datetime.now(dt.timezone.utc)
        pend = [v for v in state.get("videos", []) if v.get("publish_at")
                and dt.datetime.fromisoformat(v["publish_at"].replace("Z", "+00:00")) > now]
        if pend and stage != "finish":  # hay varias corridas programadas por día (por si GitHub atrasa una): si ya hay un video esperando, no hago otro
            print(f"[stickrider] ya hay un video programado ({pend[-1]['publish_at']}): no hago otro")
            _gh_out(skip=1)
            return
    try:
        publish.refresh_stats(state)
    except Exception as e:  # noqa: BLE001
        print(f"[estadísticas] no pude actualizar: {str(e)[:200]}")
    if stage in ("all", "finish") and not dry:   # solo el job que guarda la memoria (si no, comentaría dos veces)
        try:
            publish.post_pending_comments(state)
            save_state(state)
        except Exception as e:  # noqa: BLE001
            print(f"[publicador] comentarios: {str(e)[:200]}")
    job = os.getenv("SR_JOB") or dt.datetime.now(dt.timezone.utc).strftime("%Y%m%d-%H%M")
    wd = os.path.join(OUT, job)
    os.makedirs(wd, exist_ok=True)
    # ---- guion ----
    sp = os.path.join(wd, "script.json")
    if os.getenv("SR_SCRIPT"):
        with open(os.environ["SR_SCRIPT"]) as f:
            import writer
            script = writer.validate(json.load(f))
    elif os.path.exists(sp):
        with open(sp) as f:
            script = json.load(f)
    else:
        import writer
        ins = publish.insights(state)
        try:
            notes, sources = writer.research(state, ins)
            script = writer.write(notes, sources, ins)
        except Exception as e:  # noqa: BLE001
            # la clave de StickRider sin cupo: probar con la clave de respaldo (la del canal de Max)
            fb = os.getenv("GEMINI_API_KEY_FALLBACK")
            if not fb or fb == os.getenv("GEMINI_API_KEY") or not any(x in str(e) for x in ("429", "RESOURCE_EXHAUSTED", "quota", "Gemini no respondió")):
                raise
            print(f"[guionista] la clave de StickRider no tiene cupo ({str(e)[:120]}): uso la clave de respaldo")
            from common import llm
            os.environ["GEMINI_API_KEY"] = fb
            llm._client, llm._models = None, None
            llm._exhausted.clear()
            notes, sources = writer.research(state, ins)
            script = writer.write(notes, sources, ins)
        with open(os.path.join(wd, "research.txt"), "w") as f:
            f.write(notes + "\n\n" + json.dumps(sources, indent=1))
    add_outro(script)
    with open(sp, "w") as f:
        json.dump(script, f, indent=1, ensure_ascii=False)
    # ---- voz, director, sonido ----
    wav = os.path.join(wd, "voice.wav")
    mix = os.path.join(wd, "mix.wav")
    if stage == "finish" and os.path.exists(os.path.join(wd, "spec.json")) and os.path.exists(mix):
        with open(os.path.join(wd, "spec.json")) as f:   # ya lo hizo el job "prepare"
            spec = json.load(f)
        total_s = spec["total"] / spec["fps"]
    else:
        timings, total_s = voice.speak([l["text"] for l in script["lines"]], wav)
        spec = director.build(script, timings, total_s)
        with open(os.path.join(wd, "spec.json"), "w") as f:
            json.dump(spec, f, indent=1)
        sound.mix(wav, spec, script["mood"], abs(hash(script["story_key"])) % 10_000, mix)
    if stage == "prepare":
        n = int(os.getenv("SR_PARTS", "1"))
        busy = [p for p in render.parts(spec, n, int(os.getenv("SR_CHUNK", render.CHUNK))) if p]
        _gh_out(skip=0, job=job, parts=json.dumps(list(range(len(busy)))), nparts=len(busy))
        return
    # ---- render ----
    segs = render.render(spec, os.path.join(wd, "render"), float(os.getenv("SR_SCALE", "1")))
    video = os.path.join(OUT, f"stickrider_{job}.mp4")
    render.assemble(segs, mix, video)
    bad = render.blank_frames(video)
    if bad:
        print(f"[render] ⚠️ {len(bad)} cuadros vacíos: {bad[:20]}")
        if len(bad) > 3:
            raise RuntimeError("el video tiene cuadros vacíos: no se sube")
    print(f"[stickrider] video listo en {(time.time() - t0) / 60:.1f} min")
    thumb = None
    try:
        import cover
        thumb = cover.make(video, script.get("cover") or script["title"], os.path.join(OUT, f"stickrider_{job}.jpg"),
                           cover.pick_time(script, spec))
        print(f"[portada] lista: {thumb}")
        withc = video.replace(".mp4", ".c.mp4")
        cover.burn_intro(video, script.get("cover") or script["title"], withc)
        os.replace(withc, video)
        print("[portada] puesta también al comienzo del video")
    except Exception as e:  # noqa: BLE001
        print(f"[portada] no pude hacerla: {str(e)[:200]}")
    try:   # botón "Suscríbete" sin frenar la historia (pedido de Santi 12/12): a mitad + en la frase final
        from common import cta
        cta.burn_inplace(video, cta_times(spec), "SUSCRÍBETE")
    except Exception as e:  # noqa: BLE001
        print(f"[cta] {str(e)[:200]}")
    # ---- subir ----
    rec = {"date": dt.date.today().isoformat(), "story_key": script["story_key"], "title": script["title"],
           "hook": script["lines"][0]["text"], "mood": script["mood"], "seconds": round(total_s, 1),
           "era": script.get("era", ""), "series": script.get("series", ""), "question": script.get("question", ""),
           "first_comment": script.get("first_comment") or script.get("question", ""),
           "version": "arranque-28-12"}   # para comparar contra los videos anteriores
    if dry or not os.getenv("YT_REFRESH_TOKEN"):
        print("[publicador] DRY_RUN o sin credenciales de StickRider: no subo")
        return
    # SR_REPLACE=<id de YouTube>: rehacer un video ya programado (mismo horario; el viejo se borra)
    old = next((v for v in state["videos"] if os.getenv("SR_REPLACE") and v.get("youtube_id") == os.environ["SR_REPLACE"]), None)
    slot = None
    if old and old.get("publish_at"):
        t_old = dt.datetime.fromisoformat(old["publish_at"].replace("Z", "+00:00"))
        if t_old - dt.datetime.now(dt.timezone.utc) > dt.timedelta(minutes=20):
            slot = t_old
    vid, at = publish.upload(video, script, state if not old else {"videos": [v for v in state["videos"] if v is not old]}, thumb, slot)
    rec.update(youtube_id=vid, publish_at=at)
    if old:
        rec["replaces"] = old["youtube_id"]
        try:
            publish.remove(old["youtube_id"])
        except Exception as e:  # noqa: BLE001
            print(f"[publicador] ⚠️ no pude sacar el video viejo: {str(e)[:200]}")
        state["videos"][state["videos"].index(old)] = rec
    else:
        state["videos"].append(rec)
    save_state(state)
    # ---- Facebook (03/12): el mismo video como reel, a la misma hora, invitando a seguir el canal de YouTube ----
    import facebook
    if facebook.enabled() and not old:
        try:
            when = dt.datetime.fromisoformat(at.replace("Z", "+00:00"))
            rec["facebook_id"] = facebook.publish_reel(video, script, when, facebook.yt_channel_url())
            save_state(state)
        except Exception as e:  # noqa: BLE001
            print(f"[facebook] ⚠️ no pude subir el reel: {str(e)[:300]}")


if __name__ == "__main__":
    main()
