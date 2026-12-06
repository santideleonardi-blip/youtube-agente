"""StickRider — Director: convierte el guion (líneas + beats) y los tiempos de la voz en el spec.json del motor.

Gramática de cámara medida en la referencia: casi sin cortes. Las líneas seguidas en el mismo lugar son UNA toma
continua y la cámara se mueve en ráfagas cortas (ease-out) al comienzo de cada línea; cambiar de lugar = fundido.
"""
import math
import os
import re

FPS = 30
LANE = {"street": 2.5, "city": 4.2, "sea": 3.4, "room": 5.0, "western": 5.2}     # media anchura útil de sets angostos
Y0 = {"sea": 1.2}                                                 # altura del piso (cubierta del barco)
CROWD_N = {"few": 8, "many": 40, "huge": 150}
CROWD_LOOKS = {"city": ["suit", "woman", "worker"], "sea": ["sailor"], "snow": ["soldier", "townsman"],
               "western": ["cowboy", "townsman", "townswoman"], "castle": ["noble", "soldier", "townswoman"]}
ENTER = 40  # cuadros que tarda un personaje en entrar caminando
# StickRider 02/12: animales (se dibujan de perfil, más bajos que una persona): altura de la cabeza en metros
ANIMAL_HEAD = {"pig": 0.6, "dog": 0.75, "chicken": 0.5, "sheep": 0.7, "cow": 1.3, "horse": 1.75}
HUMAN_HEAD = 1.5
DOF = {"close": 14, "medium": 8, "low": 6, "wide": 0, "crowd": 4, "aerial": 0}
# 03/12 — cámara a la palabra ("punch"): cuando el narrador dice la palabra, la cámara va rápido a la cara o al objeto
SCARED = {"shock", "nervous", "pained", "dazed"}
PROP_WORDS = {"barrel": r"barril(es)?|tonel(es)?", "wagon": r"carretas?|carros?|carruajes?|vagon(es)?|vagón",
              "table": r"mesas?|escritorios?", "statue": r"estatuas?", "chest": r"cofres?|baul(es)?|baúl|tesoros?",
              "car": r"autos?|coches?|carros?|automóvil(es)?", "tent": r"carpas?|tiendas?", "rock": r"rocas?|piedras?",
              "crate": r"cajas?|cajones?|cajón", "stage": r"escenarios?|tarimas?"}
PUNCH_DUR = 9          # cuadros que tarda la cámara en llegar (rápido: es un golpe)
MIN_BEFORE, MIN_AFTER = 10, 16   # no pegar el golpe al movimiento de comienzo de línea ni al de la siguiente


def _norm(w):
    import unicodedata
    w = unicodedata.normalize("NFD", str(w).lower())
    return re.sub(r"[^a-z0-9ñ]", "", "".join(c for c in w if unicodedata.category(c) != "Mn"))


def _prop_cam(p, y0):
    x, z = p["x"], p["z"]
    if p.get("kind") == "car":   # 06/12: el auto es largo (4,7 m): verlo entero, de tres cuartos de frente, desde el centro de la calle
        return {"pos": [round(x + (-3.0 if x > 0 else 3.0), 3), round(y0 + 1.9, 3), round(z + 8.6, 3)], "look": [x, round(y0 + 0.75, 3), round(z + 0.2, 3)], "fov": 34, "cInf": 10}
    return {"pos": [round(x + 0.35, 3), round(y0 + 1.25, 3), round(z + 2.5, 3)], "look": [x, round(y0 + 0.55, 3), z], "fov": 34, "cInf": 14}


def _word_frame(tm, word):
    for w in tm.get("words", []):
        if word and _norm(w["w"]) == word:
            return round(w["a"] * FPS)
    return None


def _punch(ln, tm, props, pos, cast, y0, st):
    """¿A qué palabra de la línea va la cámara, y a dónde? Devuelve (pose, cuadro de la palabra, palabra) o None.
    Lo pide el guion ("punch"); si no, automático: el objeto que se nombra, o la cara del que se asusta."""
    if not tm.get("words"):
        return None
    p = ln.get("punch") or {}
    word, tgt = p.get("word") or "", p.get("target") or ""
    toks = [_norm(w["w"]) for w in tm["words"]]
    if not word:
        for pr in props:      # se nombra un objeto que está en el lugar
            rx = PROP_WORDS.get(pr["kind"])
            hit = next((t for t in toks if rx and re.fullmatch(rx, t)), None)
            if hit:
                word, tgt = hit, pr["kind"]
                break
    if not word:              # el personaje se asusta / se sorprende: a su cara
        me = next((o for o in ln["on_screen"] if o["id"] == ln["focus"]), None)
        if me and me["expr"] in SCARED and ln["shot"] != "close" and ln["focus"] in pos:
            raw = [w["w"] for w in tm["words"]]
            bang = next((k for k, w in enumerate(raw) if w.endswith(("!", "?"))), None)
            if bang is None:
                half = list(range(len(raw) // 2, len(raw)))
                bang = max(half, key=lambda k: len(toks[k])) if half else None
            if bang is not None:
                word, tgt = toks[bang], ln["focus"]
    if not word:
        return None
    wf = _word_frame(tm, word)
    if wf is None:
        return None
    tgt = tgt or (ln["focus"] if ln["focus"] in pos else "")
    pr = next((x for x in props if x["kind"] == tgt), None)
    if pr:
        pose = _prop_cam(pr, y0)
    elif tgt in pos:
        look = cast[tgt]["look"]
        dy, far = (ANIMAL_HEAD[look] - HUMAN_HEAD, 1.9) if look in ANIMAL_HEAD else (0.0, 1.0)
        pose = _camera("close", pos[tgt], y0, 1, st, 0.0, dy, far)
        if ln["shot"] == "close":     # ya estaba cerca: más cerca todavía
            pose["pos"] = [round(pose["look"][q] + (pose["pos"][q] - pose["look"][q]) * 0.7, 3) for q in range(3)]
            pose["fov"] = 30
    else:
        return None
    return pose, wf, word


def subtitle_groups(words):
    """Palabras → grupos de 1-2 para los subtítulos (una palabra corta va con la siguiente; nunca se cruza un punto
    o una coma). words: [{a, b, t, em}] en cuadros."""
    out, cur = [], []
    for w in words:
        cur.append(w)
        txt = " ".join(x["t"] for x in cur)
        stop = w["t"][-1] in ".,;:?!…" or w["em"]
        if stop or len(cur) == 2 or (len(cur) == 1 and len(_norm(w["t"])) > 3) or len(txt) > 11:
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    groups = []
    for k, g in enumerate(out):
        a = g[0]["a"]
        b = out[k + 1][0]["a"] if k + 1 < len(out) else g[-1]["b"] + 9
        b = min(b, g[-1]["b"] + 12)  # en una pausa larga el subtítulo se va
        groups.append({"a": a, "b": max(b, a + 4), "t": [x["t"] for x in g], "em": [x["em"] for x in g]})
    return groups


def _camera(shot, F, y0, side, set_name, span=0.0, dy=0.0, far=1.0):
    """Encuadre de cada tipo de toma alrededor del punto F (x, z) del sujeto.
    span: ancho (m) entre los personajes que hablan en la línea; en tomas medium/low/wide la cámara se aleja lo justo
    para que entren TODOS (en 9:16 el cuadro es angosto: a 4,4 m solo entra 1,6 m de ancho)."""
    x, z = F
    s = 0.55 * side
    presets = {
        "wide": ((x + s, y0 + 2.3, z + 9.5), (x, y0 + 1.3, z - 1.5), 40),
        "medium": ((x + s, y0 + 1.75, z + 4.4), (x, y0 + 1.45, z), 36),
        "close": ((x + 0.3 * s, y0 + 1.68, z + 2.6), (x, y0 + 1.5, z), 34),
        "low": ((x + s, y0 + 0.55, z + 4.0), (x, y0 + 1.8, z), 38),
        "crowd": ((x + s, y0 + 4.0, z + 13.0), (x, y0 + 1.0, z - 5.0), 42),
        "aerial": ((x + s, y0 + 15.0, z + 19.0), (x, y0 + 0.5, z - 6.0), 40),
    }
    pos, look, fov = presets.get(shot, presets["medium"])
    pos, look = list(pos), list(look)
    if dy and shot in ("close", "medium", "low"):   # sujeto animal: bajar la cámara a la altura de su cabeza
        pos[1] = max(y0 + 0.25, pos[1] + dy)
        look[1] = max(y0 + 0.2, look[1] + dy)
    if far != 1.0 and shot in ("close", "medium"):  # un animal es largo: alejarse para que entre entero
        pos = [look[i] + (pos[i] - look[i]) * far for i in range(3)]
    if span > 0 and shot in ("medium", "low", "wide"):
        half = math.tan(math.radians(fov / 2)) * 9 / 16           # media anchura visible por metro de distancia
        d0 = math.dist(pos, look)
        need = (span / 2 + 0.55 + abs(s)) / half
        if need > d0:
            k = need / d0
            pos = [look[i] + (pos[i] - look[i]) * k for i in range(3)]
            pos[1] = max(y0 + 0.3, pos[1])   # 06/12: la toma "low" al alejarse se metía bajo el piso (se veía el auto flotando)
    if set_name in LANE:  # que la cámara no atraviese las casas / paredes
        lim = LANE[set_name] + (0.3 if set_name != "room" else 0.5)
        pos[0] = max(-lim, min(lim, pos[0]))
    if set_name == "room":
        pos[2] = min(pos[2], 5.5)
        pos[1] = min(pos[1], 3.9)
    return {"pos": [round(v, 3) for v in pos], "look": [round(v, 3) for v in look], "fov": fov, "cInf": DOF.get(shot, 0)}


def build(script, timings, total_s):
    lines = script["lines"]
    cast = {c["id"]: c for c in script["cast"]}
    starts = [round(t["start"] * FPS) for t in timings]
    total = math.ceil((total_s + 0.35) * FPS)
    # ---- escenas: líneas seguidas con el mismo set y la misma luz ----
    scenes = []
    for i, ln in enumerate(lines):
        if scenes and scenes[-1]["set"] == ln["set"] and scenes[-1]["light"] == ln["light"]:
            scenes[-1]["lines"].append(i)
        else:
            scenes.append({"set": ln["set"], "light": ln["light"], "lines": [i]})
    shots, captions, punches, sfx = [], [], set(), []
    for si, sc in enumerate(scenes):
        a = 0 if si == 0 else starts[sc["lines"][0]]
        b = total if si == len(scenes) - 1 else starts[scenes[si + 1]["lines"][0]]
        st, y0 = sc["set"], Y0.get(sc["set"], 0.0)
        rel = lambda i: max(0, starts[i] - a)  # noqa: E731
        # ---- elenco de la escena, en fila, en el orden en que aparece ----
        order = []
        for i in sc["lines"]:
            for o in lines[i]["on_screen"]:
                if o["id"] not in order:
                    order.append(o["id"])
        n = len(order)
        gap = 1.25 if st in LANE else 1.45
        pos = {cid: (round((k - (n - 1) / 2) * gap, 2), -0.35 * (k % 2)) for k, cid in enumerate(order)}
        has_stage = any("stage" in lines[i]["props"] for i in sc["lines"]) and st in ("square", "field", "street")
        actors = []
        for cid in order:
            c = cast[cid]
            first = next(i for i in sc["lines"] if any(o["id"] == cid for o in lines[i]["on_screen"]))
            acts, exprs = [], []
            act0 = expr0 = None
            for i in sc["lines"]:
                o = next((o for o in lines[i]["on_screen"] if o["id"] == cid), None)
                if not o:
                    continue
                f = max(0, rel(i) - 2)  # la reacción cae 0-3 cuadros antes de la palabra
                if act0 is None:
                    act0, expr0 = o["act"], o["expr"]
                else:
                    acts.append([f, o["act"]]); exprs.append([f, o["expr"]])
            x, z = pos[cid]
            a_spec = {"look": c["look"], "v": c["v"], "x": x, "z": z, "act": act0, "expr": expr0, "actAt": acts, "exprAt": exprs}
            # mira hacia los otros personajes cuando comparte línea con alguien (diálogo), no a cámara
            if n > 1 and x != 0 and any(len(lines[i]["on_screen"]) > 1 and any(o["id"] == cid for o in lines[i]["on_screen"]) for i in sc["lines"]):
                a_spec["facing"] = 1 if x < 0 else -1
            # entra caminando desde el costado en su primera línea
            o_first = next(o for o in lines[first]["on_screen"] if o["id"] == cid)
            if o_first.get("enter"):
                f0 = max(0, rel(first) - 2)
                side = -1 if x < 0 else 1
                lim = LANE.get(st, 9.0) - 0.3
                a_spec["to"] = [x, z]
                a_spec["x"] = round(max(-lim, min(lim, x + side * 4.0)), 2)
                a_spec["walk"] = [f0, f0 + ENTER]
                after = a_spec["act"] if first == sc["lines"][0] else next((v for f, v in acts if f == f0), "stand")
                if after == "walk":
                    after = "stand"
                if first == sc["lines"][0]:
                    a_spec["act"] = "walk"
                    a_spec["actAt"] = [[f0 + ENTER, after]] + acts
                else:
                    a_spec["actAt"] = [[f, v] for f, v in acts if f != f0] + [[f0, "walk"], [f0 + ENTER, after]]
                    a_spec["actAt"].sort(key=lambda e: e[0])
                a_spec["from"] = f0
            if y0:
                a_spec["y0"] = y0
            if has_stage and c["look"] == "musician":
                a_spec.update(y0=1.1, z=-8.6)
            if first != sc["lines"][0]:
                a_spec["from"] = max(0, rel(first) - 2)
            actors.append(a_spec)
        for a_spec in actors:   # caídas y pasos (sonidos de cosas que pasan de verdad en la imagen)
            if a_spec.get("walk"):
                sfx.append({"f": a + a_spec["walk"][0], "k": "steps", "d": a_spec["walk"][1] - a_spec["walk"][0],
                            "animal": a_spec["look"] in ANIMAL_HEAD})
            evs = ([[a_spec.get("from", 0), a_spec["act"]]] if a_spec["act"] == "fall" else []) + [e for e in a_spec["actAt"] if e[1] == "fall"]
            for f0, _ in evs:
                sfx.append({"f": a + f0 + 4, "k": "thud"})
        # ---- multitud ----
        crowd = []
        cl = [i for i in sc["lines"] if lines[i]["crowd"]["size"] != "none"]
        if cl:
            size = max((CROWD_N[lines[i]["crowd"]["size"]] for i in cl))
            if st in LANE:
                size = min(size, 40 if st != "room" else 12)
                hx = LANE[st]
                xr, zr = [-hx, hx], ([-7, 7] if st == "sea" else [-18, -2.2] if st != "room" else [-5, -1.6])
            else:
                # densidad pareja: el área crece con la cantidad de gente
                hw = {8: 5, 40: 8.5, 150: 15}.get(size, 10)
                xr, zr = [-hw, hw], [-2.2 - 1.3 * hw, -2.2]
            c0 = lines[cl[0]]["crowd"]
            cr = {"n": size, "x": xr, "z": zr, "act": c0["act"], "expr": c0["expr"] if c0["expr"] != "neutral" else None, "seed": si + 1,
                  "looks": next((lines[i]["crowd"].get("looks") for i in cl if lines[i]["crowd"].get("looks")), None)
                  or CROWD_LOOKS.get(st, ["townsman", "townswoman"])}
            if cr["expr"] is None:
                cr.pop("expr")
            if y0:
                cr["y0"] = y0
            if cl[0] != sc["lines"][0]:
                g0 = rel(cl[0])
                cr["grow"] = [g0, g0 + 45]
            crowd.append(cr)
        # ---- props ----
        props, seen = [], set()
        for i in sc["lines"]:
            for p in lines[i]["props"]:
                if p in seen:
                    continue
                seen.add(p)
                if p == "stage":
                    if has_stage:
                        props.append({"kind": "stage", "x": 0, "z": -8})
                    continue
                k = len(props)
                side = 1 if k % 2 == 0 else -1
                px = side * min((n * 1.45) / 2 + 1.6, LANE.get(st, 9) - 0.8)
                props.append({"kind": p, "x": round(px, 2), "z": -1.8, **({"s": 1} if True else {})})
        # ---- cámara y efectos por línea ----
        keys, fx = [], []
        for j, i in enumerate(sc["lines"]):
            # sonidos de la línea (pedidos por el guion)
            if lines[i].get("sfx", "none") != "none":
                w = _word_frame(timings[i], (lines[i].get("punch") or {}).get("word"))
                sfx.append({"f": w if w is not None else starts[i] + 6, "k": lines[i]["sfx"]})
            ln = lines[i]
            vis = [pos[o["id"]] for o in ln["on_screen"] if o["id"] in pos]
            span = 0.0
            if ln["shot"] != "close" and len(vis) > 1:   # diálogo: encuadrar a todos los que están en la línea
                xs = [p[0] for p in vis]
                F = (round((min(xs) + max(xs)) / 2, 2), round(sum(p[1] for p in vis) / len(vis), 2))
                span = max(xs) - min(xs)
            elif ln["focus"] in pos:
                F = pos[ln["focus"]]
            elif ln["focus"] == "crowd" and cl:
                F = (0.0, -5.0)
            elif order:
                F = (0.0, 0.0)
            else:
                F = (0.0, -4.0)
            if has_stage and ln["focus"] in cast and cast[ln["focus"]]["look"] == "musician":
                F = (pos[ln["focus"]][0], -8.6)
            yF = 1.1 if (has_stage and ln["focus"] in cast and cast[ln["focus"]]["look"] == "musician") else y0
            # ¿la línea muestra solo animales? → cámara a la altura de su cabeza
            vis_ids = [o["id"] for o in ln["on_screen"] if o["id"] in pos]
            subj = vis_ids if (ln["shot"] != "close" and len(vis_ids) > 1) else ([ln["focus"]] if ln["focus"] in pos else vis_ids[:1])
            heads = [ANIMAL_HEAD.get(cast[c]["look"], HUMAN_HEAD) for c in subj if c in cast]
            dy, far = 0.0, 1.0
            if heads and all(cast[c]["look"] in ANIMAL_HEAD for c in subj if c in cast):
                dy = max(heads) - HUMAN_HEAD
                far = 1.9 if ln["shot"] == "close" else 1.2
                sitting = any(o["act"] == "sit" for o in ln["on_screen"] if o["id"] in subj)
                if sitting:  # sentado, la cabeza queda más alta y más atrás
                    dy += 0.25
                if ln["shot"] == "close" and len(subj) == 1 and not sitting:   # la cabeza va adelante del cuerpo
                    d = next((a_.get("facing") for a_ in actors if a_["x"] == F[0]), 0)
                    F = (round(F[0] + (-0.2 if d == -1 else 0.2), 2), F[1])
            k = _camera(ln["shot"], F, yF, 1 if (i % 2 == 0) else -1, st, span, dy, far)
            k["f"] = 0 if j == 0 else rel(i)
            if j > 0:
                k["dur"] = 14
            keys.append(k)
            # ---- cámara a la palabra ----
            pp = _punch(ln, timings[i], props, pos, cast, yF, st)
            if pp:
                pose, wf, word = pp
                f = wf - a - 1
                nxt = (starts[i + 1] if i + 1 < len(starts) else total) - a
                if f - k["f"] < MIN_BEFORE and j > 0:      # la palabra está al comienzo: la línea arranca ya ahí
                    k.update(pose)
                    punches.add((i, word))
                elif f - k["f"] >= MIN_BEFORE and nxt - f >= MIN_AFTER:
                    keys.append({**pose, "f": f, "dur": PUNCH_DUR})
                    punches.add((i, word))
            if ln["fx"] != "none":
                P = pos.get(ln["focus"], F)
                hf = ANIMAL_HEAD.get(cast[ln["focus"]]["look"], 1.5) if ln["focus"] in cast else 1.5
                fx.append({"kind": ln["fx"], "x": P[0], "y": yF + hf + 0.45, "z": P[1] + 0.3, "at": rel(i) + 6, "size": 1.0})
                sfx.append({"f": a + rel(i) + 6, "k": ln["fx"]})
            if ln["crowd"]["size"] != "none" and ln["crowd"]["act"] in ("cheer", "dance"):
                sfx.append({"f": starts[i], "k": "cheer", "d": max(30, (starts[i + 1] if i + 1 < len(starts) else total) - starts[i])})
            if ln["caption"]:
                end = starts[i + 1] if i + 1 < len(starts) else total
                captions.append({"a": max(starts[i] + 3, 27), "b": end, "text": ln["caption"]})  # después de la portada del comienzo
        shot = {"a": a, "b": b, "set": st, "light": sc["light"], "cam": keys, "actors": actors, "crowd": crowd, "props": props, "fx": fx}
        if any(a_["look"] == "musician" and (a_["act"] == "play" or any(x[1] == "play" for x in a_["actAt"])) for a_ in actors):
            shot["notes"] = True
        if si > 0:
            prev = scenes[si - 1]
            shot["xfade"] = 8 if prev["set"] != st else 6
        shots.append(shot)
    flash = [starts[1]] if len(starts) > 1 and len(scenes) > 0 else []
    # ---- subtítulos palabra por palabra (03/12) ----
    words = []
    for i, tm in enumerate(timings):
        pw = (lines[i].get("punch") or {}).get("word")
        for w in tm.get("words", []):
            t = w["w"]
            em = bool(pw and _norm(t) == pw) or (i, _norm(t)) in punches or any(c.isdigit() for c in t) or t.endswith("!")
            words.append({"a": round(w["a"] * FPS), "b": round(w["b"] * FPS), "t": t, "em": em})
    spec = {"look": os.getenv("SR_LOOK") or "real", "title": script["title"], "fps": FPS, "total": total, "shots": shots, "captions": captions, "flash": flash,
            "subs": subtitle_groups(words), "sfx": sorted(sfx, key=lambda e: e["f"])}
    print(f"[director] {len(shots)} tomas, {total} cuadros ({total / FPS:.1f}s), {len(captions)} títulos, "
          f"{len(punches)} golpes de cámara, {len(spec['subs'])} subtítulos, {len(sfx)} sonidos")
    return spec
