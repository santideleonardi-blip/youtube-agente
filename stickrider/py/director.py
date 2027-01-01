"""StickRider — Director: convierte el guion (líneas + beats) y los tiempos de la voz en el spec.json del motor.

Gramática de cámara medida en la referencia: casi sin cortes. Las líneas seguidas en el mismo lugar son UNA toma
continua y la cámara se mueve en ráfagas cortas (ease-out) al comienzo de cada línea; cambiar de lugar = fundido.
"""
import copy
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
HOLDS = ("sword", "spear", "torch", "scroll", "map", "bag", "lantern", "book", "flag", "whiteflag", "cup", "flower", "key", "spyglass")
ANIMAL_HEAD = {"pig": 0.6, "dog": 0.75, "chicken": 0.5, "sheep": 0.7, "cow": 1.3, "horse": 1.75}
HUMAN_HEAD = 1.5
CLOSE_LIFT = 0.28      # 01/01: en primer plano (personas) la cámara baja entera: la cara sube en el cuadro y queda arriba del subtítulo
DOF = {"close": 14, "medium": 8, "low": 6, "wide": 0, "crowd": 4, "aerial": 0}
# 03/12 — cámara a la palabra ("punch"): cuando el narrador dice la palabra, la cámara va rápido a la cara o al objeto
SCARED = {"shock", "nervous", "pained", "dazed", "angry", "sad"}   # caras fuertes: la cámara va a la cara
PROP_WORDS = {"barrel": r"barril(es)?|tonel(es)?", "wagon": r"carretas?|carros?|carruajes?|vagon(es)?",
              "table": r"mesas?|escritorios?", "statue": r"estatuas?", "chest": r"cofres?|baul(es)?|tesoros?",
              "car": r"autos?|coches?|carros?|automovil(es)?", "tent": r"carpas?|tiendas?", "rock": r"rocas?|piedras?",
              "crate": r"cajas?|cajones?|cajon", "stage": r"escenarios?|tarimas?",
              "cannon": r"canon|canones|artilleria", "coins": r"monedas?|dinero|fortuna|riquezas?|florines|oro|lingotes?",
              "well": r"pozos?|aljibes?"}   # 25/12: pozo de piedra con torno y techito (well.ts)
FX_WORDS = {"splash": r"agua|ola|olas|mojo|mojado|empapado|lluvia|cayo|chapuzon|salto",
            "exclaim": r"grito|gritaron|asusto|helado|creer|descubrio|vio", "anger": r"enojo|furioso|furiosa|rabia|enfurecio",
            "sweat": r"nervioso|nerviosa|sudaba|desesperado|preocupado", "question": r"confundido|confundida|entendia|sabia",
            "stars": r"golpe|golpeo|cayo|choco|mareado", "puff": r"desaparecio|esfumo|huyo|escapo|nada"}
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
    if p.get("kind") == "well":   # 25/12: el pozo mide 2,6 m de ancho y 3,3 de alto: entero, de tres cuartos y un poco desde arriba
        return {"pos": [round(x + (-3.2 if x > 0 else 3.2), 3), round(y0 + 2.5, 3), round(z + 7.6, 3)], "look": [x, round(y0 + 1.45, 3), z], "fov": 40, "cInf": 8}
    if p.get("kind") in ("cannon", "table"):   # 15/12: objetos largos (2,2-2,3 m): de tres cuartos, enteros
        return {"pos": [round(x + (-1.9 if x > 0 else 1.9), 3), round(y0 + 1.45, 3), round(z + 3.3, 3)], "look": [x, round(y0 + 0.6, 3), z], "fov": 36, "cInf": 10}
    return {"pos": [round(x + 0.35, 3), round(y0 + 1.25, 3), round(z + 2.5, 3)], "look": [x, round(y0 + 0.55, 3), z], "fov": 34, "cInf": 14}


def _word_frame(tm, word):
    for w in tm.get("words", []):
        if word and _norm(w["w"]) == word:
            return round(w["a"] * FPS)
    return None


# 31/12: diálogo. Si la línea hace hablar a alguien ("El capitán gritó: ¡suelten las velas!", "Su esposa le dice: "..."),
# a ese personaje se le mueve la boca con las palabras que dice (las otras las dice el narrador y la boca queda quieta).
SPEECH = (r"(dijo|dice|decia|dijeron|grito|grita|gritaron|gritaba|respondio|responde|contesto|contesta|pregunto|pregunta|"
          r"exclamo|ordeno|ordena|anuncio|anuncia|declaro|susurro|murmuro|aviso|insistio|explico|juro|suplico|rogo|repetia|repitio|"
          r"protesto|reclamo|confeso|sentencio|proclamo|advirtio|ruge|rugio|chillo)")
NOT_SPEAKER = r"(ley|leyes|cartel|carta|letrero|nota|decreto|mensaje|sentencia|diario|periodico|titular|documento|contrato|reglamento|libro|biblia|telegrama|cuenta|cuentan|historia|regla)"


def _syl(w):
    return max(1, len(re.findall(r"[aeiouáéíóúü]+", str(w).lower())))


def _dialogue(ln, tm, cast):
    """(quién habla, [(a, b, sílabas) en segundos]) o None."""
    words = tm.get("words") or []
    toks = ln["text"].split()
    if not words or len(words) != len(toks):
        return None
    span = None
    q0 = next((k for k, t in enumerate(toks) if t[:1] in "\"«“"), None)
    if q0 is not None:   # entre comillas
        q1 = next((k for k in range(q0, len(toks)) if toks[k].rstrip(".,!?;")[-1:] in "\"»”" and (k > q0 or len(toks[k]) > 1)), len(toks) - 1)
        span = (q0, q1, toks[:q0])
    else:                # verbo de decir + dos puntos
        c = next((k for k, t in enumerate(toks) if t.endswith(":")), None)
        if c is not None and c + 1 < len(toks) and any(re.fullmatch(SPEECH, _norm(t)) for t in toks[max(0, c - 3):c + 1]):
            end = next((k for k in range(c + 1, len(toks)) if toks[k][-1:] in ".!?"), len(toks) - 1)
            span = (c + 1, end, toks[:c + 1])
    if not span:
        return None
    q0, q1, before = span
    nb = [_norm(t) for t in before]
    if any(re.fullmatch(NOT_SPEAKER, t) for t in nb[-6:]):
        return None
    ids = [o["id"] for o in ln["on_screen"]]
    who = None
    for cid in ids:   # nombrado antes del verbo (por nombre, id o rol)
        c_ = cast.get(cid, {})
        keys = {_norm(cid)} | {_norm(x) for x in str(c_.get("name") or "").split() if len(x) > 2}
        if keys & set(nb):
            who = cid
            break
    if who is None:
        who = ln.get("focus") if ln.get("focus") in ids else (ids[0] if len(ids) == 1 else None)
    if who is None or cast.get(who, {}).get("look") in ANIMAL_HEAD:
        return None
    return who, [(w["a"], w["b"], _syl(w["w"])) for w in words[q0:q1 + 1]]


def _punch(ln, tm, props, settled, a, cast, y0, st):
    """¿A qué palabra de la línea va la cámara, y a dónde? Devuelve (pose, cuadro de la palabra, palabra) o None.
    Lo pide el guion ("punch"); si no, automático: el objeto que se nombra, o la cara del que se asusta.
    07/12: solo si el objetivo está quieto y en cuadro en ese momento (settled(id, cuadro) da su lugar o None);
    si no, no hay golpe (antes la cámara iba al lugar vacío donde iba a estar el personaje)."""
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
        if me and me["expr"] in SCARED and ln["shot"] != "close":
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
    on_ids = [o["id"] for o in ln["on_screen"]]
    tgt = tgt or (ln["focus"] if ln["focus"] in on_ids else "")
    pr = next((x for x in props if x["kind"] == tgt), None)
    if pr:
        pose = _prop_cam(pr, y0)
    elif tgt in cast and tgt in on_ids:
        here = settled(tgt, wf - a)
        if not here:
            return None
        look = cast[tgt]["look"]
        dy, far = (ANIMAL_HEAD[look] - HUMAN_HEAD, 1.9) if look in ANIMAL_HEAD else (low_dy(ln, [tgt], "close"), 1.0)
        pose = _camera("close", (round(here[0], 2), round(here[1], 2)), y0, 1, st, 0.0, dy, far)
        if ln["shot"] == "close":     # ya estaba cerca: más cerca todavía
            pose["pos"] = [round(pose["look"][q] + (pose["pos"][q] - pose["look"][q]) * 0.7, 3) for q in range(3)]
            pose["fov"] = 30
    else:
        return None
    return pose, wf, word


# 07/12: cada efecto en su lugar: el agua en el piso (y deja un charco), el polvo a los pies, las estrellas
# girando sobre la cabeza, los signos (! ? gotas, enojo) al lado de la cara
FX_PLACE = {"splash": "ground", "puff": "feet", "stars": "above", "burst": "head", "exclaim": "above",
            "question": "above", "sweat": "side", "anger": "side"}


def _fx(kind, focus, spec_of, cast, F, y0, at, end, st=""):
    sp_ = spec_of.get(focus)
    P = _where(sp_, at) if sp_ else None
    if not P:
        # 15/12: antes el efecto se le pegaba a cualquiera que estuviera en cuadro (o flotaba en el aire). Ahora solo
        # va con quien lo vive; si no está, va con el único personaje en cuadro, y si hay varios o ninguno, no va.
        here = [(c_, _where(s2, at)) for c_, s2 in spec_of.items() if _where(s2, at)]
        if len(here) != 1:
            return []
        focus, P = here[0]
        sp_ = spec_of[focus]
    look = cast[focus]["look"] if focus in cast else "townsman"
    hf = ANIMAL_HEAD.get(look, HUMAN_HEAD)
    y = y0 + (sp_.get("y0", 0) - y0 if sp_ and sp_.get("y0") else 0)
    place = FX_PLACE.get(kind, "head")
    x, z = P[0], P[1] + 0.3
    out = []
    if place == "ground" and st == "sea":
        # 15/12: en el barco no hay charco en la cubierta: la ola entra por la borda del lado más cercano
        bx = x + (0.3 if x >= 0 else -0.3)   # a sus pies (en 9:16 el plano medio muestra ±0,7 m), del lado de la borda
        out.append({"kind": "splash", "x": round(bx, 2), "y": y + 0.75, "z": z + 0.1, "at": at, "size": 0.6})
    elif place == "ground":
        out.append({"kind": "splash", "x": x, "y": y + 0.55, "z": z + 0.15, "at": at, "size": 0.85})
        out.append({"kind": "puddle", "x": x, "y": y + 0.03, "z": P[1] + 0.1, "at": at + 3, "size": 1.0, "until": end + 1})
    elif place == "feet":
        out.append({"kind": "puff", "x": x, "y": y + 0.45, "z": z, "at": at, "size": 1.1})
    elif place == "above":
        sz = 0.8 if kind == "stars" else 0.55
        out.append({"kind": kind, "x": x, "y": y + hf + (0.35 if kind == "stars" else 0.55), "z": z, "at": at, "size": sz,
                    **({"dur": 30} if kind != "stars" else {"dur": 28})})
    elif place == "side":
        side = (sp_ or {}).get("facing") or 1
        out.append({"kind": kind, "x": round(x - 0.38 * side, 3), "y": y + hf + 0.15, "z": z + 0.1, "at": at, "size": 0.4, "dur": 30})
    else:
        out.append({"kind": kind, "x": x, "y": y + hf + 0.2, "z": z - 0.25, "at": at, "size": 1.0})
    return out


def _no_empty_frames(keys, spec_of, cast, props, crowd, y0, st, fx=()):
    """07/12: revisa cada movimiento de cámara: si al llegar no hay nadie ni nada en cuadro (zoom a la nada), lo
    cambia por un plano medio del personaje más cercano que esté en ese momento (o de la multitud)."""
    fixed = 0
    for k in keys:
        t = k["f"] + k.get("dur", 14)
        pts, who = [], []
        for cid, sp_ in spec_of.items():
            for tq in (k["f"], t):      # al empezar el movimiento o al llegar (el que sale corriendo cuenta)
                p_ = _where(sp_, tq)
                if p_:
                    break
            if p_:
                h = ANIMAL_HEAD.get(cast[cid]["look"], HUMAN_HEAD) if cid in cast else HUMAN_HEAD
                yb = sp_.get("y0", y0)
                pts += [(p_[0], yb + h * 0.5, p_[1]), (p_[0], yb + h, p_[1])]
                who.append(p_)
        for pr in props:
            pts.append((pr["x"], y0 + 0.5, pr["z"]))
        for e in fx:           # la salpicadura y el charco también son "algo" en cuadro
            if e["at"] <= t <= e.get("until", e["at"] + e.get("dur", 14)):
                pts.append((e["x"], e["y"], e["z"]))
        for cr in crowd:
            if "grow" in cr and cr["grow"][0] + 10 > t:
                continue
            for u in (0.15, 0.5, 0.85):
                for w in (0.2, 0.8):
                    pts.append((cr["x"][0] + (cr["x"][1] - cr["x"][0]) * u, cr.get("y0", y0) + 1.2, cr["z"][0] + (cr["z"][1] - cr["z"][0]) * w))
        if k.pop("_follow", False) or k.pop("_est", False) or not pts or _sees(k, pts):
            continue
        L = k["look"]
        if who:
            F = min(who, key=lambda p_: math.hypot(p_[0] - L[0], p_[1] - L[2]))
            nk = _camera("medium", (round(F[0], 2), round(F[1], 2)), y0, 1, st)
        elif crowd:
            nk = _camera("crowd", (0.0, -5.0), y0, 1, st)
        else:
            continue
        k.update({q: nk[q] for q in ("pos", "look", "fov", "cInf")})
        fixed += 1
    return fixed


# 15/12: plano de presentación por set: (pos, look, fov, cuadro, dur) relativo al comienzo de la escena.
# sea: el barco entero desde adelante y a estribor (en 9:16 entra alto: velas y casco), sube por encima de la
# jarcia por el lado de estribor, detrás del palo, y baja a cubierta (no atraviesa velas ni bauprés).
ESTABLISH = {
    "sea": {"keys": [((15.0, 6.5, -44.0), (0.0, 5.2, -3.0), 40, 0, 1),
                     ((11.0, 15.5, 1.5), (0.0, 3.0, -4.0), 44, 34, 34)],
            "land": 58, "land_dur": 34, "need": 100},
    # 15/12: el resto de los lugares abiertos: vista alta del lugar entero (calle, plaza, pueblo, campo) que baja a
    # la acción; el castillo, de frente con las torres; el desierto, mirando las pirámides. El cuarto no lleva.
    "castle": {"keys": [((2.0, 3.5, 16.0), (0.0, 9.0, -20.0), 44, 0, 1)], "land": 36, "land_dur": 40, "need": 90},
    "desert": {"keys": [((3.0, 7.0, 18.0), (0.0, 18.0, -200.0), 44, 0, 1)], "land": 36, "land_dur": 40, "need": 90},
    **{st_: {"keys": [((3.0, 16.0, 18.0), (0.0, 3.0, -22.0), 44, 0, 1)], "land": 36, "land_dur": 40, "need": 90}
       for st_ in ("street", "square", "city", "western", "road", "field", "shrine", "snow")},
}

SIT_DY = -0.56
COWER_DY = -0.24        # encogido de miedo: en primer plano, el subtítulo le tapaba la boca

def low_dy(ln, who, shot):
    """Cuánto baja la cámara si todos los de la toma están sentados o encogidos (28/12)."""
    acts = [o["act"] for o in ln["on_screen"] if o["id"] in who]
    if acts and all(a_ == "sit" for a_ in acts):
        return SIT_DY
    return COWER_DY if shot == "close" and acts and all(a_ == "cower" for a_ in acts) else 0.0

BEAT, BEAT_MAX = 58, 78   # 28/12: cada cuánto cambia el plano dentro de una línea larga (cuadros)
EST_FROM = 10 * FPS     # 28/12: antes de este cuadro no hay planos de presentación
HEEL = 13              # 15/12: grados de escora cuando el barco se inclina o se hunde
HEEL_WORDS = r"se hundi|hundi[oó]|se hundía|inclin|escor|vuelc|volc[oó]|zozobr|naufrag|tormenta|tempestad|se dio vuelta|se ladea"

RUN = 40               # 07/12: cuadros que tarda en salir corriendo de cuadro (7 m: ~5 m/s, la cámara lo sigue)
STEP = 45              # 07/12: "walk" sin "enter": da unos pasos hacia adelante (o vuelve), no camina en el lugar


def _cam_at(keys, f):
    """15/12: dónde está la cámara en el cuadro f (lo mismo que camAt de spec.ts, sin el acercamiento lento)."""
    def ease(u):
        u = max(0.0, min(1.0, u))
        return 1 - (1 - u) ** 3
    k0 = keys[0]
    pos, look, fov = list(k0["pos"]), list(k0["look"]), k0.get("fov", 36)
    for k in keys[1:]:
        if f < k["f"]:
            break
        u = ease((f - k["f"]) / (k.get("dur") or 14))
        pos = [pos[i] + (k["pos"][i] - pos[i]) * u for i in range(3)]
        look = [look[i] + (k["look"][i] - look[i]) * u for i in range(3)]
        fov = fov + (k.get("fov", fov) - fov) * u
    return {"pos": pos, "look": look, "fov": fov}


def _where(a, f):
    """07/12: dónde está el personaje en el cuadro f de la toma (None si todavía no apareció o ya se fue)."""
    if f < a.get("from", 0):
        return None
    for h0, h1 in a.get("hidden", []):
        if h0 <= f < h1:
            return None
    P = a.get("path")
    if not P:
        return (a["x"], a["z"])
    if f <= P[0][0]:
        return (P[0][1], P[0][2])
    for k in range(1, len(P)):
        if f <= P[k][0]:
            u = (f - P[k - 1][0]) / max(1, P[k][0] - P[k - 1][0])
            return (P[k - 1][1] + (P[k][1] - P[k - 1][1]) * u, P[k - 1][2] + (P[k][2] - P[k - 1][2]) * u)
    return (P[-1][1], P[-1][2])


def _moving(a, f0, f1):
    """¿Se está moviendo (entrando, corriendo, caminando) en algún momento entre f0 y f1?"""
    P = a.get("path") or []
    return any(P[k - 1][0] < f1 and P[k][0] > f0 and (P[k - 1][1], P[k - 1][2]) != (P[k][1], P[k][2]) for k in range(1, len(P)))


def _actor(cid, c, sc, lines, xz, rel, st, y0, has_stage):
    """Un personaje de la escena: acciones, caras y su recorrido (entra caminando, da pasos, sale corriendo).
    07/12: el recorrido es una lista de puntos [cuadro, x, z] ("path"); "hidden" = tramos en que no está."""
    x, z = xz
    lim = LANE.get(st, 9.0) - 0.3
    side = -1 if x < 0 else 1
    a_spec = {"look": c["look"], "v": c["v"], "x": x, "z": z}
    cs = c.get("costume") or {}
    if cs.get("color") or cs.get("accessory") not in (None, "", "none"):
        a_spec["costume"] = {k: v for k, v in cs.items() if v and v != "none"}
    acts, exprs, path, hidden = [], [], [], []
    holds, cur_hold = [], None   # 19/12: objeto en la mano, desde la línea que lo nombra hasta el final de la escena
    body0, bodies = None, []     # 28/12: contextura (puede adelgazar o engordar durante la historia)
    act0 = expr0 = first = gone = None
    cur = (x, z)
    for i in sc["lines"]:
        o = next((o for o in lines[i]["on_screen"] if o["id"] == cid), None)
        if not o:
            continue
        f = max(0, rel(i) - 2) if i else 0   # la reacción cae 0-3 cuadros antes de la palabra; el gancho, en pantalla desde el cuadro 0 (28/12)
        act, expr = o["act"], o["expr"]
        h = o.get("hold")
        if h in HOLDS and h != cur_hold and c["look"] not in ANIMAL_HEAD:
            holds.append([f, h])
            cur_hold = h
        bd = o.get("body") or c.get("body") or ""
        if body0 is None:
            body0 = bd
        elif bd != (bodies[-1][1] if bodies else body0) and bd:
            bodies.append([f, bd])
        arrive = (first is None and o.get("enter")) or gone is not None
        if gone is not None:
            hidden.append([gone, f])
            gone = None
        if first is None:
            first = f
        if arrive:     # entra caminando desde el costado (o vuelve después de haber salido corriendo)
            sx = round(max(-lim, min(lim, x + side * 4.0)), 2)
            path += [[f, sx, z], [f + ENTER, x, z]]
            cur = (x, z)
            seq = [[f, "walk"], [f + ENTER, "stand" if act in ("walk", "run") else act]]
        elif act == "run":   # sale corriendo de cuadro (en calles angostas, hacia el fondo)
            ex, ez = (cur[0], round(cur[1] - 10, 2)) if st in LANE else (round(cur[0] + (side or 1) * 7.0, 2), cur[1])
            path += [[f, cur[0], cur[1]], [f + RUN, ex, ez]]
            seq = [[f, "run"]]
            gone = f + RUN
        elif act == "walk" and not (has_stage and c["look"] == "musician"):   # da unos pasos (no camina en el lugar)
            nz = round(z + 1.1, 2) if cur[1] <= z else z
            path += [[f, cur[0], cur[1]], [f + STEP, cur[0], nz]]
            cur = (cur[0], nz)
            seq = [[f, "walk"], [f + STEP, "stand"]]
        else:
            seq = [[f, act]]
        if act0 is None:
            act0, expr0 = seq[0][1], expr
            acts += seq[1:]
        else:
            acts += seq
            exprs.append([f, expr])
    if gone is not None:
        hidden.append([gone, 10 ** 7])
    a_spec.update(act=act0, expr=expr0, actAt=sorted(acts, key=lambda e: e[0]), exprAt=exprs)
    if holds:
        a_spec["holdAt"] = holds
    if body0:
        a_spec["body"] = body0
    if bodies:
        a_spec["bodyAt"] = bodies
    if path:
        a_spec["path"] = path
    if hidden:
        a_spec["hidden"] = hidden
    if first:
        a_spec["from"] = first
    if y0:
        a_spec["y0"] = y0
    if has_stage and c["look"] == "musician":
        a_spec.update(y0=1.1, z=-8.6)
    return a_spec


def _sees(k, pts):
    """07/12: ¿la cámara k tiene algo en cuadro (9:16)? pts = puntos (x, y, z) de personajes, objetos y gente."""
    P, L = k["pos"], k["look"]
    fw = [L[i] - P[i] for i in range(3)]
    n = math.sqrt(sum(v * v for v in fw)) or 1
    fw = [v / n for v in fw]
    right = [-fw[2], 0.0, fw[0]]
    rn = math.hypot(right[0], right[2]) or 1
    right = [right[0] / rn, 0.0, right[2] / rn]
    up = [right[1] * fw[2] - right[2] * fw[1], right[2] * fw[0] - right[0] * fw[2], right[0] * fw[1] - right[1] * fw[0]]
    th = math.tan(math.radians(k.get("fov", 36) / 2))
    for q in pts:
        v = [q[i] - P[i] for i in range(3)]
        d = sum(v[i] * fw[i] for i in range(3))
        if d < 0.4 or d > 45:
            continue
        if abs(sum(v[i] * right[i] for i in range(3))) / d < th * 9 / 16 * 0.92 and abs(sum(v[i] * up[i] for i in range(3))) / d < th * 0.95:
            return True
    return False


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
    if shot == "close" and far == 1.0:   # 01/01: cara en el tercio de arriba; el subtítulo (y 1235) le tapaba la boca
        pos[1] -= CLOSE_LIFT
        look[1] -= CLOSE_LIFT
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


CARRY = {"carry": "arms", "carry_back": "back"}


def _pull_carried(lines, cast):
    """28/12: en las líneas donde uno carga a otro, el cargado sale del elenco de la línea (lo dibuja el que carga).
    Devuelve {línea: (quien carga, ficha del cargado, su id)}. Sin a quién cargar, el que "carga" queda parado."""
    out = {}
    for i, ln in enumerate(lines):
        hum = [o for o in ln["on_screen"] if o["id"] in cast and cast[o["id"]]["look"] not in ANIMAL_HEAD]
        who = next((o for o in hum if o["act"] in CARRY), None)
        rest = [o for o in hum if o is not who]
        load = next((o for o in rest if o["act"] == "carried"), rest[0] if rest else None) if who else None
        if who and load:
            c = cast[load["id"]]
            cs = {k: v for k, v in (c.get("costume") or {}).items() if v and v != "none"}
            card = {"look": c["look"], "v": c["v"], "style": CARRY[who["act"]], "expr": load["expr"] if load["expr"] != "neutral" else "nervous"}
            if cs:
                card["costume"] = cs
            if load.get("body") or c.get("body"):
                card["body"] = load.get("body") or c["body"]
            out[i] = (who["id"], card, load["id"])
            ln["on_screen"] = [o for o in ln["on_screen"] if o is not load]
            if ln["focus"] == load["id"]:
                ln["focus"] = who["id"]
            if ln["shot"] in ("close", "low"):
                ln["shot"] = "medium"     # en un primer plano no se ve que lo carga
            if (ln.get("punch") or {}).get("target") == load["id"]:
                ln["punch"] = None
            who["act"], who["enter"] = "stand", False
        for o in ln["on_screen"]:
            if o["act"] in CARRY or o["act"] == "carried":
                o["act"] = "stand"
    return out


def build(script, timings, total_s):
    lines = copy.deepcopy(script["lines"])
    cast = {c["id"]: c for c in script["cast"]}
    carried = _pull_carried(lines, cast)
    starts = [round(t["start"] * FPS) for t in timings]
    total = math.ceil((total_s + 0.35) * FPS)
    # ---- escenas: líneas seguidas con el mismo set y la misma luz ----
    scenes = []
    for i, ln in enumerate(lines):
        if scenes and scenes[-1]["set"] == ln["set"] and scenes[-1]["light"] == ln["light"] and not ln.get("loop"):   # el cierre es su propia toma (28/12)
            scenes[-1]["lines"].append(i)
        else:
            scenes.append({"set": ln["set"], "light": ln["light"], "lines": [i]})
    shots, captions, punches, sfx = [], [], set(), []
    shown = set()   # 15/12: lugares que ya tuvieron su plano de presentación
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
        if si == 0:
            pos0 = pos
        elif lines[sc["lines"][0]].get("loop"):   # 28/12: el cierre repite el cuadro del comienzo (mismos lugares)
            pos = {cid: pos0.get(cid, p_) for cid, p_ in pos.items()}
        has_stage = any("stage" in lines[i]["props"] for i in sc["lines"]) and st in ("square", "field", "street")
        actors = []
        for cid in order:
            actors.append(_actor(cid, cast[cid], sc, lines, pos[cid], rel, st, y0, has_stage))
        spec_of = dict(zip(order, actors))
        for i in sc["lines"]:    # 28/12: quién carga a quién, y mientras tanto el cargado no está parado aparte
            if i not in carried:
                continue
            who, card, lid_ = carried[i]
            f0 = 0 if i == 0 else rel(i) - 2 if rel(i) > 2 else 0
            nx = next((j for j in sc["lines"] if j > i and any(o["id"] in (who, lid_) for o in lines[j]["on_screen"])), None)
            f1 = rel(nx) - 2 if nx is not None else 10 ** 7
            ca = [e for e in spec_of[who].get("carryAt", []) if e[0] < f0]
            spec_of[who]["carryAt"] = ca + [[f0, card]] + ([[f1, None]] if nx is not None else [])
            if lid_ in spec_of:
                spec_of[lid_].setdefault("hidden", []).append([f0, f1])
        for i in sc["lines"]:   # 31/12: el que habla mueve la boca con sus palabras
            dl = _dialogue(lines[i], timings[i], cast)
            if dl and dl[0] in spec_of:
                spec_of[dl[0]].setdefault("talk", []).extend(
                    [max(0, round(w0 * FPS) - a), max(1, round(w1 * FPS) - a), n_] for w0, w1, n_ in dl[1])
        for cid, a_spec in spec_of.items():   # mira hacia los otros cuando comparte línea con alguien (diálogo), no a cámara
            if n > 1 and a_spec["x"] != 0 and any(len(lines[i]["on_screen"]) > 1 and any(o["id"] == cid for o in lines[i]["on_screen"]) for i in sc["lines"]):
                a_spec["facing"] = 1 if a_spec["x"] < 0 else -1
        if si == 0:
            face0 = {cid: s_.get("facing") for cid, s_ in spec_of.items()}
        elif lines[sc["lines"][0]].get("loop"):   # mismo perfil que en el gancho
            for cid, s_ in spec_of.items():
                s_.pop("facing", None)
                if face0.get(cid):
                    s_["facing"] = face0[cid]
        for a_spec in actors:   # caídas y pasos (sonidos de cosas que pasan de verdad en la imagen)
            P = a_spec.get("path") or []
            for k in range(1, len(P)):
                if (P[k - 1][1], P[k - 1][2]) != (P[k][1], P[k][2]):
                    sfx.append({"f": a + P[k - 1][0], "k": "steps", "d": P[k][0] - P[k - 1][0], "animal": a_spec["look"] in ANIMAL_HEAD})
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
                xr, zr = [-hx, hx], ([-7, -1.6] if st == "sea" else [-18, -2.2] if st != "room" else [-5, -1.6])
            else:
                # densidad pareja: el área crece con la cantidad de gente
                hw = {8: 5, 40: 8.5, 150: 15}.get(size, 10)
                xr, zr = [-hw, hw], [-2.2 - 1.3 * hw, -2.2]
            c0 = lines[cl[0]]["crowd"]
            cr = {"n": size, "x": xr, "z": zr, "act": c0["act"], "expr": c0["expr"] if c0["expr"] != "neutral" else None, "seed": 1 if lines[sc["lines"][0]].get("loop") else si + 1,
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
                if p == "well":   # 25/12: el pozo va al aire libre y con lugar (no en el barco, el cuarto, la ciudad ni la calle angosta), más atrás
                    if st in ("sea", "room", "city") or LANE.get(st, 9) < 5:
                        continue
                    px = side * min((n * 1.45) / 2 + 3.0, LANE.get(st, 9) - 1.7)
                    props.append({"kind": p, "x": round(px, 2), "z": -3.6, "s": 1})
                    continue
                px = side * min((n * 1.45) / 2 + 1.6, LANE.get(st, 9) - 0.8)
                props.append({"kind": p, "x": round(px, 2), "z": -1.8, "s": 1, **({"y": y0} if y0 else {})})   # 15/12: en el barco, sobre la cubierta
        # ---- cámara y efectos por línea ----
        keys, fx = [], []
        for j, i in enumerate(sc["lines"]):
            # sonidos de la línea (pedidos por el guion)
            if lines[i].get("sfx", "none") != "none":
                w = _word_frame(timings[i], (lines[i].get("punch") or {}).get("word"))
                sfx.append({"f": w if w is not None else starts[i] + 6, "k": lines[i]["sfx"]})
            ln = lines[i]
            kf = 0 if j == 0 else rel(i)
            nxt_f = (starts[i + 1] if i + 1 < len(starts) else total) - a
            shot_k = ln["shot"]
            # 07/12: la cámara mira solo a quien está DE VERDAD en cuadro en ese momento (no al lugar donde va a
            # estar alguien que todavía no apareció, ni al punto vacío de una multitud que no existe)
            ids = [o["id"] for o in ln["on_screen"] if o["id"] in spec_of]
            t0, t1 = kf + 2, min(nxt_f, kf + ENTER + 4)
            seen = {}
            for c_ in ids:
                ps = [p_ for p_ in (_where(spec_of[c_], t0), _where(spec_of[c_], t1)) if p_]
                if ps:
                    seen[c_] = ps
            crowd_here = bool(cl) and (not crowd or "grow" not in crowd[0] or crowd[0]["grow"][0] <= t1)
            focus = ln["focus"]
            if focus == "crowd" and not crowd_here:
                focus = next(iter(seen), "")
            elif focus in spec_of and focus not in seen:
                focus = next(iter(seen), "crowd" if crowd_here else "")
            if focus == "crowd" and shot_k in ("close", "medium", "low"):
                shot_k = "crowd"
            if focus in seen and shot_k == "close" and _moving(spec_of[focus], kf, kf + 30):
                shot_k = "medium"      # entra o sale caminando: un primer plano mostraría el lugar vacío
            span = 0.0
            if shot_k != "close" and len(seen) > 1 or (focus in seen and shot_k != "close" and _moving(spec_of[focus], kf, t1)):
                pts = [p_ for v in seen.values() for p_ in v]   # encuadrar a todos (y el recorrido del que entra)
                xs = [p_[0] for p_ in pts]
                F = (round((min(xs) + max(xs)) / 2, 2), round(sum(p_[1] for p_ in pts) / len(pts), 2))
                span = max(xs) - min(xs)
            elif focus in seen:
                F = tuple(round(v, 2) for v in seen[focus][-1])
            elif focus == "crowd":
                F = (0.0, -5.0)
            else:
                F = (0.0, -4.0)
                if shot_k not in ("wide", "aerial"):
                    shot_k = "wide"
            if i in carried:
                if carried[i][1]["style"] == "arms":
                    span = max(span, 0.3)    # el cargado ocupa 1,7 m de ancho
                if shot_k == "close":
                    shot_k = "medium"
            elif focus in cast and shot_k in ("medium", "low") and any((o.get("body") or cast[o["id"]].get("body")) == "fat" for o in ln["on_screen"] if o["id"] == focus):
                span = max(span, 0.02)       # panza entera en cuadro
            mus = has_stage and focus in cast and cast[focus]["look"] == "musician"
            if mus:
                F = (pos[focus][0], -8.6)
            yF = 1.1 if mus else y0
            # ¿la línea muestra solo animales? → cámara a la altura de su cabeza
            vis_ids = list(seen)
            subj = vis_ids if (shot_k != "close" and len(vis_ids) > 1) else ([focus] if focus in seen else vis_ids[:1])
            heads = [ANIMAL_HEAD.get(cast[c]["look"], HUMAN_HEAD) for c in subj if c in cast]
            dy, far = 0.0, 1.0
            if heads and all(cast[c]["look"] in ANIMAL_HEAD for c in subj if c in cast):
                dy = max(heads) - HUMAN_HEAD
                far = 1.9 if shot_k == "close" else 1.2
                sitting = any(o["act"] == "sit" for o in ln["on_screen"] if o["id"] in subj)
                if sitting:  # sentado, la cabeza queda más alta y más atrás
                    dy += 0.25
                if shot_k == "close" and len(subj) == 1 and not sitting:   # la cabeza va adelante del cuerpo
                    d = spec_of[subj[0]].get("facing", 0) if subj[0] in spec_of else 0
                    F = (round(F[0] + (-0.2 if d == -1 else 0.2), 2), F[1])
            elif shot_k in ("close", "medium", "low") and subj:
                dy = low_dy(ln, subj, shot_k)       # 28/12: sentado en el piso la cara queda más abajo (tapada por los subtítulos)
            k = _camera(shot_k, F, yF, 1 if (i % 2 == 0 or ln.get("loop")) else -1, st, span, dy, far)   # loop: mismo lado que el gancho
            k["f"] = kf
            if j > 0:
                k["dur"] = 14
            # 15/12: plano de presentación. La primera vez que la historia llega a un lugar que se nombra (el barco),
            # la cámara arranca desde afuera mostrándolo entero y después baja a donde está la acción.
            # 28/12: nunca en los primeros 10 s (ahí se va la gente y los personajes quedaban diminutos). Si el lugar ya
            # apareció al comienzo, se muestra entero en la primera línea que empieza después de los 10 s.
            est = ESTABLISH.get(st) if st not in shown and starts[i] >= EST_FROM and not ln.get("loop") else None
            if est and nxt_f - kf >= est["need"]:
                shown.add(st)
                for e in est["keys"]:
                    keys.append({"pos": e[0], "look": e[1], "fov": e[2], "cInf": 0, "f": kf + e[3], "dur": e[4], "_est": True})
                k["f"], k["dur"] = kf + est["land"], est["land_dur"]
            keys.append(k)
            # ---- cámara a la palabra (solo si el objetivo está quieto y en cuadro en ese momento) ----
            def settled(cid, f_, _s=spec_of):
                sp_ = _s.get(cid)
                if not sp_ or _moving(sp_, f_ - 4, f_ + PUNCH_DUR + 6):
                    return None
                return _where(sp_, f_ + PUNCH_DUR)
            pp = None if ln.get("loop") or i in carried else _punch(ln, timings[i], props, settled, a, cast, yF, st)   # el cierre termina quieto, como arranca el video
            if pp:
                pose, wf, word = pp
                f = wf - a - 1
                if f - k["f"] < MIN_BEFORE and j > 0:      # la palabra está al comienzo: la línea arranca ya ahí
                    k.update(pose)
                    punches.add((i, word))
                elif f - k["f"] >= MIN_BEFORE and nxt_f - f >= MIN_AFTER:
                    keys.append({**pose, "f": f, "dur": PUNCH_DUR})
                    punches.add((i, word))
            # 28/12: la imagen cambia cada ~2 s: si la línea sigue más de 2,6 s sin otro movimiento, la cámara pasa de plano
            # medio a la cara (o al revés) justo al empezar una palabra. En el gancho y la línea 2 nunca se aleja más que "medium".
            if not ln.get("loop") and i not in carried and focus in spec_of:
                base = "close" if shot_k != "close" else "medium"
                last_f = max(k_["f"] for k_ in keys)
                near = base
                while nxt_f - last_f >= BEAT_MAX and kf >= 0:
                    want = last_f + BEAT
                    ws = [round(w_["a"] * FPS) - a for w_ in timings[i].get("words", [])]
                    fq = min((w_ for w_ in ws if last_f + 40 <= w_ <= nxt_f - 24), key=lambda w_: abs(w_ - want), default=None)
                    pf = settled(focus, fq) if fq is not None else None
                    if pf is None:
                        break
                    an = cast[focus]["look"] in ANIMAL_HEAD
                    hd = (ANIMAL_HEAD[cast[focus]["look"]] - HUMAN_HEAD) if an else low_dy(ln, [focus], near)
                    nk = _camera(near, (round(pf[0], 2), round(pf[1], 2)), yF, -1 if len(keys) % 2 else 1, st, 0.0, hd, (1.9 if near == "close" else 1.2) if an else 1.0)
                    keys.append({**nk, "f": fq - 1, "dur": 10})
                    last_f, near = fq, "medium" if near == "close" else "close"
            if ln["fx"] != "none":
                fx_at = rel(i) + 6
                # 15/12: el efecto sale con la palabra que lo provoca ("el agua entró", "gritó", "furioso"), no al
                # comienzo de la línea
                rxw = FX_WORDS.get(ln["fx"])
                if rxw:
                    hit = next((w_ for w_ in timings[i].get("words", []) if re.fullmatch(rxw, _norm(w_["w"]))), None)
                    if hit:
                        fx_at = max(fx_at, round(hit["a"] * FPS) - a)
                sp_f = spec_of.get(focus)
                runs = ln["fx"] == "splash" and sp_f and any(h0 > kf and h0 <= nxt_f + RUN for h0, _ in sp_f.get("hidden", []))
                if runs:   # "corrió y se tiró al agua": la salpicadura es donde se tira, y ahí desaparece
                    fx_at = max(fx_at, rel(i) + RUN * 2 // 3)
                    for h in sp_f["hidden"]:
                        if kf < h[0] <= nxt_f + RUN:
                            h[0] = fx_at + 2
                got = _fx(ln["fx"], focus, spec_of, cast, F, yF, fx_at, nxt_f, st)
                for e_ in got:
                    e_["_sfx"] = ln["fx"] if ln["fx"] in ("burst", "stars", "puff", "splash") else "pop"
                fx += got
            # 07/12: el que sale corriendo: la cámara lo acompaña (paneo) y, cuando ya no está, va a lo que queda
            # (el charco donde se tiró, otro personaje o la multitud). Antes la cámara quedaba mirando el piso vacío.
            for o in ln["on_screen"]:
                sp_r = spec_of.get(o["id"])
                h0 = next((h[0] for h in (sp_r or {}).get("hidden", []) if kf < h[0] <= nxt_f + 4), None)
                if not sp_r or h0 is None or h0 - kf < 12:
                    continue
                end_p = _where(sp_r, h0 - 1)
                ty = "medium" if shot_k in ("close", "low") else shot_k if shot_k in ("medium", "wide") else "medium"
                for fq in range(kf + 2, h0, 8):      # paneo que lo sigue: un punto cada 8 cuadros, mirando adonde va a estar
                    p_ = _where(sp_r, min(h0 - 1, fq + 8))
                    if p_:
                        fk = _camera(ty, (round(p_[0], 2), round(p_[1], 2)), yF, 1, st)
                        keys.append({**fk, "f": fq, "dur": 10, "_follow": True})
                if nxt_f - h0 >= 20 and not any(e["kind"] == "puddle" and e["at"] <= h0 + 4 for e in fx):
                    rest = [(c_, _where(s2, h0 + 10)) for c_, s2 in spec_of.items() if c_ != o["id"]]
                    rest = [(c_, p_) for c_, p_ in rest if p_]
                    if rest:
                        c_, p_ = min(rest, key=lambda r: abs(r[1][0] - end_p[0]))
                        nk = _camera("medium", (round(p_[0], 2), round(p_[1], 2)), yF, 1, st)
                    elif crowd:
                        nk = _camera("crowd", (0.0, -5.0), yF, 1, st)
                    else:
                        nk = _camera("wide", (0.0, -4.0), yF, 1, st)
                    keys.append({**nk, "f": h0 + 4, "dur": 14})
                break
            if ln["crowd"]["size"] != "none" and ln["crowd"]["act"] in ("cheer", "dance"):
                sfx.append({"f": starts[i], "k": "cheer", "d": max(30, (starts[i + 1] if i + 1 < len(starts) else total) - starts[i])})
            if ln["caption"]:
                end = starts[i + 1] if i + 1 < len(starts) else total
                captions.append({"a": max(starts[i] + 3, 27), "b": end, "text": ln["caption"]})  # después de la portada del comienzo
        keys.sort(key=lambda k_: k_["f"])
        # 15/12: "se hundió", "se inclinó", "la tormenta": en el barco, la cámara se escora con la cubierta mientras
        # dura la línea (y vuelve a nivel en la siguiente). Antes la peor parte de la historia se veía igual que el resto.
        if st == "sea":
            for j, i in enumerate(sc["lines"]):
                if not re.search(HEEL_WORDS, lines[i]["text"].lower()):
                    continue
                f0_ = 0 if j == 0 else rel(i)
                f1_ = (starts[i + 1] if i + 1 < len(starts) else total) - a
                r_ = HEEL if i % 2 == 0 else -HEEL
                ins = [k_ for k_ in keys if f0_ <= k_["f"] < f1_ and not k_.get("_est")]   # desde afuera no se escora la cámara
                est_here = any(k_.get("_est") and f0_ <= k_["f"] < f1_ for k_ in keys)
                if not est_here and (not ins or ins[0]["f"] > f0_ + 2):
                    ins.insert(0, {**_cam_at(keys, f0_), "f": f0_, "dur": 20})
                    keys.append(ins[0])
                for k_ in ins:
                    k_["roll"] = r_
                if f1_ < (b - a) and not any(k_["f"] == f1_ for k_ in keys):   # la línea siguiente ya trae su toma (a nivel)
                    keys.append({**_cam_at(keys, f1_), "f": f1_, "dur": 24, "roll": 0})
            keys.sort(key=lambda k_: k_["f"])
        fixed = _no_empty_frames(keys, spec_of, cast, props, crowd, y0, st, fx)
        if fixed:
            print(f"[director] escena {si + 1}: {fixed} encuadre(s) vacío(s) corregido(s)")
        # 15/12: un efecto solo queda si la cámara lo ve mientras pasa (si no, era un ruido sin imagen o un signo
        # pegado fuera de cuadro). El sonido del efecto va solo si el efecto quedó.
        kept = []
        for e_ in fx:
            t0_, t1_ = e_["at"], e_.get("until", e_["at"] + e_.get("dur", 14))
            pt = (e_["x"], e_["y"], e_["z"])
            vis = sum(1 for tq in range(t0_, t1_ + 1, 3) if _sees(_cam_at(keys, tq), [pt]))
            snd = e_.pop("_sfx", None)
            if vis * 3 >= min(12, t1_ - t0_):
                kept.append(e_)
                if snd and e_["kind"] != "puddle":
                    sfx.append({"f": a + e_["at"], "k": snd})
        if len(kept) < len(fx):
            print(f"[director] escena {si + 1}: {len(fx) - len(kept)} efecto(s) fuera de cuadro, sacado(s)")
        fx = [e_ for e_ in kept if e_["kind"] != "puddle" or any(o["kind"] == "splash" and abs(o["at"] + 3 - e_["at"]) <= 1 for o in kept)]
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
