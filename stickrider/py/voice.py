"""StickRider — Voz: un narrador masculino en español, claro y fluido.

La voz se genera por PÁRRAFOS (varias líneas juntas), no línea por línea: así la entonación sigue el hilo de la
historia en vez de "reiniciarse" en cada oración.

03/12: el modelo dice además CUÁNDO suena cada fonema (una copia del modelo con la salida "duration" a la vista,
ver timed_model). Con eso sabemos el momento exacto de cada PALABRA: los cortes de línea caen entre palabras, la
cámara puede ir a lo que se nombra justo cuando se nombra, y los subtítulos van palabra por palabra.
Si el modelo con tiempos no está, se vuelve al método viejo (buscar las pausas en el audio)."""
import os

import numpy as np
import soundfile as sf

MODELS = os.getenv("KOKORO_DIR") or os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "models")
VOICE = os.getenv("SR_VOICE") or "em_alex"          # español; alternativa: em_santa
SPEED = float(os.getenv("SR_VOICE_SPEED") or "1.1")
MAX_CHARS = 260  # largo de cada párrafo que se genera de una vez
# 03/12: "es" en espeak es español de España (pronuncia la z y la c como θ: "θeɾða"). "es-419" = latinoamericano.
LANG = os.getenv("SR_LANG") or "es-419"


def _voice(k, spec):
    if "," not in spec and ":" not in spec:
        return spec
    mix = None
    for part in spec.split(","):
        name, w = part.split(":")
        v = k.get_voice_style(name.strip()) * float(w)
        mix = v if mix is None else mix + v
    return mix


def _chunks(lines):
    """Agrupa líneas seguidas en párrafos de hasta MAX_CHARS (la pregunta y el giro abren párrafo nuevo)."""
    groups, cur, n = [], [], 0
    for i, t in enumerate(lines):
        brk = cur and (n + len(t) > MAX_CHARS or t.lstrip().lower().startswith(("resulta que", "¿")))
        if brk:
            groups.append(cur); cur, n = [], 0
        cur.append(i); n += len(t) + 1
    if cur:
        groups.append(cur)
    return groups


def _silences(a, sr, thr=0.012, min_len=0.07):
    """Tramos de silencio (inicio, fin) en segundos."""
    hop = int(sr * 0.01)
    env = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, len(a) - hop, hop)])
    quiet = env < thr
    out, s0 = [], None
    for k, q in enumerate(quiet):
        if q and s0 is None:
            s0 = k
        elif not q and s0 is not None:
            if (k - s0) * 0.01 >= min_len:
                out.append((s0 * 0.01, k * 0.01))
            s0 = None
    return out


def _split_points(a, sr, texts):
    """Dónde termina cada línea dentro del audio de un párrafo: la pausa más cercana a la posición esperada
    (proporcional a la cantidad de letras), respetando el orden."""
    dur = len(a) / sr
    total = sum(len(t) for t in texts)
    sil = _silences(a, sr)
    cuts, acc, last = [], 0, 0.0
    for t in texts[:-1]:
        acc += len(t)
        exp = dur * acc / total
        cands = [(abs((s + e) / 2 - exp), (s + e) / 2) for s, e in sil if (s + e) / 2 > last + 0.4 and abs((s + e) / 2 - exp) < 1.6]
        cut = min(cands)[1] if cands else exp
        cuts.append(cut); last = cut
    return cuts


def timed_model(base):
    """Copia del modelo de Kokoro que además devuelve la duración de cada fonema (la red ya la calcula por dentro,
    en /encoder/Gather_output_0; solo se la expone como salida "duration"). Se genera una vez y queda al lado."""
    out = base.replace(".onnx", ".timed.onnx")
    if os.path.exists(out):
        return out
    try:
        import onnx
        from onnx import TensorProto, helper
        m = onnx.load(base)
        src = "/encoder/Gather_output_0"
        if not any(src in n.output for n in m.graph.node):
            return base
        m.graph.node.append(helper.make_node("Identity", [src], ["duration"]))
        m.graph.output.append(helper.make_tensor_value_info("duration", TensorProto.INT64, None))
        onnx.save(m, out + ".tmp")
        os.replace(out + ".tmp", out)
        return out
    except Exception as e:  # noqa: BLE001
        print(f"[voz] sin tiempos por palabra (no pude preparar el modelo: {str(e)[:120]})")
        return base


def _word_times(k, text, timings):
    """[(palabra, inicio, fin)] a partir de los tiempos de cada fonema. Cada palabra del texto se fonetiza sola para
    saber cuántas "palabras fonéticas" ocupa (un número como 1386 se dice en varias)."""
    groups, cur = [], []
    for t in timings:
        if t.phoneme == " ":
            if cur:
                groups.append(cur); cur = []
        else:
            cur.append(t)
    if cur:
        groups.append(cur)
    words = text.split()
    counts = [max(1, len(k.tokenizer.phonemize(w, LANG).split())) for w in words]
    if sum(counts) != len(groups):
        return None
    out, g = [], 0
    for w, n in zip(words, counts):
        seg = [t for grp in groups[g:g + n] for t in grp if t.phoneme.strip() and t.phoneme not in ',.;:?!¿¡"—-…()']
        seg = seg or groups[g]
        out.append((w, seg[0].start, seg[-1].end))
        g += n
    return out


def engine():
    """'eleven' si está pedida y hay clave; si no, 'kokoro'."""
    if (os.getenv("SR_TTS") or "").lower() == "eleven" and os.getenv("ELEVENLABS_API_KEY") and os.getenv("SR_ELEVEN_VOICE"):
        return "eleven"
    return "kokoro"


def speak(lines, out_wav):
    """Genera la voz por párrafos. Devuelve [{start, end}] en segundos para cada línea.
    10/12: con SR_TTS=eleven usa ElevenLabs (py/tts_eleven.py); si falla, vuelve entera a Kokoro."""
    if engine() == "eleven":
        try:
            return _speak(lines, out_wav, "eleven")
        except Exception as e:  # noqa: BLE001
            print(f"[voz] ElevenLabs falló, sigo con Kokoro: {str(e)[:200]}")
    return _speak(lines, out_wav, "kokoro")


def _speak(lines, out_wav, eng):
    k = voice = None
    if eng == "kokoro":
        from kokoro_onnx import Kokoro
        k = Kokoro(timed_model(os.path.join(MODELS, "kokoro-v1.0.onnx")), os.path.join(MODELS, "voices-v1.0.bin"))
        voice = _voice(k, VOICE)
    else:
        import tts_eleven
    parts, meta, t, sr = [], [None] * len(lines), 0.0, 24000
    exact = 0
    chunks = _chunks(lines)
    paras = [" ".join(lines[i].strip() for i in g) for g in chunks]
    for ci, g in enumerate(chunks):
        texts = [lines[i].strip() for i in g]
        text = paras[ci]
        raw = None
        if eng == "eleven":
            a, raw = tts_eleven.tts(text, os.getenv("SR_ELEVEN_VOICE"),
                                    previous_text=" ".join(paras[:ci])[-600:],
                                    next_text=paras[ci + 1] if ci + 1 < len(paras) else "")
            sr, tm = tts_eleven.SR, []
        elif getattr(k, "has_timings", False):
            a, sr, tm = k.create_timed(text, voice=voice, speed=SPEED, lang=LANG)
        else:
            (a, sr), tm = k.create(text, voice=voice, speed=SPEED, lang=LANG), []
        nz = np.where(np.abs(a) > 0.01)[0]
        off = 0
        if len(nz):
            off = max(0, nz[0] - 200)
            a = a[off: nz[-1] + 400]
        dur = len(a) / sr
        wt = raw if eng == "eleven" else (_word_times(k, text, tm) if tm else None)
        if wt:
            wt = [(w, max(0.0, s0 - off / sr), min(dur, e0 - off / sr)) for w, s0, e0 in wt]
            exact += 1
            # corte de línea = en el medio del hueco entre la última palabra de una línea y la primera de la otra
            n_w = [len(x.split()) for x in texts]
            cuts, acc = [], 0
            for n in n_w[:-1]:
                acc += n
                cuts.append((wt[acc - 1][2] + wt[acc][1]) / 2)
        else:
            cuts = _split_points(a, sr, texts)
        bounds = [0.0] + cuts + [dur]
        acc = 0
        for j, i in enumerate(g):
            meta[i] = {"start": round(t + bounds[j], 3), "end": round(t + bounds[j + 1], 3)}
            n = len(texts[j].split())
            if wt:
                meta[i]["words"] = [{"w": w, "a": round(float(t + s0), 3), "b": round(float(t + e0), 3)} for w, s0, e0 in wt[acc:acc + n]]
            acc += n
        gap = 0.32  # respiración entre párrafos
        parts += [a, np.zeros(int(gap * sr), dtype=a.dtype)]
        t += len(a) / sr + gap
    sf.write(out_wav, np.concatenate(parts), sr)
    words = sum(len(x.split()) for x in lines)
    print(f"[voz] {t:.1f}s, {words} palabras, {words / t:.2f} palabras/s, {len(_chunks(lines))} párrafos"
          f" ({exact} con tiempo exacto por palabra), "
          + (f"ElevenLabs {os.getenv('SR_ELEVEN_VOICE')}" if eng == "eleven" else f"Kokoro {VOICE}, acento {LANG}"))
    return meta, t
