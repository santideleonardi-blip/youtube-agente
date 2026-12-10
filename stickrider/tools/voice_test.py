"""StickRider — prueba de voces (10/12/2026).

Narra el mismo guion con Kokoro (la voz actual) y con varias voces de ElevenLabs, para compararlas de oído.
Deja un mp3 por voz en la carpeta de salida (el workflow "StickRider — probar voces" los sube como Artifact).

Voces de ElevenLabs: las de SR_ELEVEN_VOICES (ids separados por coma) o, si está vacío, las de la cuenta:
primero las que agregaste vos desde la Voice Library y después las de fábrica (máx. MAX_VOICES).

Uso: python stickrider/tools/voice_test.py stickrider/examples/cerda-falaise.es.script.json out_dir
"""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "py"))

import tts_eleven  # noqa: E402
import voice  # noqa: E402

MAX_VOICES = int(os.getenv("SR_MAX_VOICES") or "5")


def to_mp3(wav, mp3):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-b:a", "160k", mp3], check=True)
    os.remove(wav)


def slug(s):
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")[:40] or "voz"


def check(meta, n_lines):
    lines_ok = sum(1 for m in meta if m)
    words = sum(len(m.get("words", [])) for m in meta if m)
    return f"{lines_ok}/{n_lines} líneas, {words} palabras con tiempo"


def main():
    script, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    lines = [l["text"] for l in json.load(open(script, encoding="utf-8"))["lines"]]
    report = []

    os.environ["SR_TTS"] = "kokoro"
    meta, secs = voice.speak(lines, os.path.join(out, "tmp.wav"))
    to_mp3(os.path.join(out, "tmp.wav"), os.path.join(out, "00-kokoro-alex-ACTUAL.mp3"))
    report.append(f"00-kokoro-alex-ACTUAL.mp3 — {secs:.1f} s — {check(meta, len(lines))}")

    if not tts_eleven.key():
        report.append("Sin ELEVENLABS_API_KEY: solo se generó Kokoro.")
    else:
        ids = [x.strip() for x in (os.getenv("SR_ELEVEN_VOICES") or "").split(",") if x.strip()]
        names = {}
        try:
            vs = tts_eleven.list_voices()
            vs.sort(key=lambda v: v.get("category") == "premade")  # primero las que agregó Santi
            names = {v["voice_id"]: v.get("name", v["voice_id"]) for v in vs}
            if not ids:
                ids = [v["voice_id"] for v in vs][:MAX_VOICES]
            report.append("Voces en la cuenta: " + ", ".join(f"{v.get('name')} ({v.get('category')}) = {v['voice_id']}" for v in vs))
        except Exception as e:  # noqa: BLE001
            report.append(f"No pude listar las voces: {str(e)[:200]}")
        os.environ["SR_TTS"] = "eleven"
        for i, vid in enumerate(ids, 1):
            os.environ["SR_ELEVEN_VOICE"] = vid
            name = f"{i:02d}-eleven-{slug(names.get(vid, vid))}-{vid}.mp3"
            try:
                meta, secs = voice._speak(lines, os.path.join(out, "tmp.wav"), "eleven")
                to_mp3(os.path.join(out, "tmp.wav"), os.path.join(out, name))
                report.append(f"{name} — {secs:.1f} s — {check(meta, len(lines))}")
            except Exception as e:  # noqa: BLE001
                report.append(f"{name} — FALLÓ: {str(e)[:300]}")

    txt = "\n".join(report)
    print(txt)
    with open(os.path.join(out, "LEEME.txt"), "w", encoding="utf-8") as f:
        f.write(txt + "\n")


if __name__ == "__main__":
    main()
