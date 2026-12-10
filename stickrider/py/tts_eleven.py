"""StickRider — voz de ElevenLabs (opcional; 10/12/2026).

Se usa solo si SR_TTS=eleven y está ELEVENLABS_API_KEY. Si algo falla, voice.speak vuelve a Kokoro.
Pide el audio "con tiempos" (with-timestamps): ElevenLabs devuelve cuándo suena cada LETRA, y de ahí sacamos el
inicio y el fin de cada palabra, igual que con Kokoro (subtítulos palabra por palabra y golpes de cámara).

Variables:
  ELEVENLABS_API_KEY   clave de la API (secret de GitHub SR_ELEVENLABS_API_KEY)
  SR_ELEVEN_VOICE      id de la voz (la que elija Santi en la prueba)
  SR_ELEVEN_MODEL      modelo (por defecto eleven_multilingual_v2, el mejor en español)
  SR_ELEVEN_SPEED      velocidad 0.7–1.2 (por defecto 1.05)
"""
import base64
import os
import subprocess

import numpy as np
import requests

API = "https://api.elevenlabs.io/v1"
SR = 24000


def key():
    return os.getenv("ELEVENLABS_API_KEY") or ""


def model():
    return os.getenv("SR_ELEVEN_MODEL") or "eleven_multilingual_v2"


def speed():
    return float(os.getenv("SR_ELEVEN_SPEED") or "1.05")


def _h():
    return {"xi-api-key": key(), "Content-Type": "application/json"}


def list_voices():
    """Voces de la cuenta: [{voice_id, name, category, labels}]."""
    r = requests.get(f"{API}/voices", headers=_h(), timeout=60)
    r.raise_for_status()
    return r.json().get("voices", [])


def _decode(mp3):
    """mp3 → float32 mono a 24 kHz (con ffmpeg)."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SR), "pipe:1"],
                       input=mp3, capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


def _words(text, al):
    """[(palabra, inicio, fin)] a partir de los tiempos por letra. None si no coincide con text.split()."""
    if not al:
        return None
    chars, st, en = al.get("characters") or [], al.get("character_start_times_seconds") or [], al.get("character_end_times_seconds") or []
    out, cur = [], None
    for c, s, e in zip(chars, st, en):
        if c.isspace():
            if cur:
                out.append(cur); cur = None
            continue
        if cur is None:
            cur = [c, s, e]
        else:
            cur[0] += c; cur[2] = e
    if cur:
        out.append(cur)
    words = text.split()
    if len(out) != len(words):
        return None
    return [(w, float(s), float(e)) for w, (_, s, e) in zip(words, out)]


def tts(text, voice_id, previous_text="", next_text=""):
    """Devuelve (audio float32 24 kHz, [(palabra, inicio, fin)] o None)."""
    body = {
        "text": text,
        "model_id": model(),
        "voice_settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True,
                           "speed": speed()},
    }
    if previous_text:
        body["previous_text"] = previous_text
    if next_text:
        body["next_text"] = next_text
    r = requests.post(f"{API}/text-to-speech/{voice_id}/with-timestamps", params={"output_format": "mp3_44100_128"},
                      headers=_h(), json=body, timeout=180)
    if r.status_code >= 400:
        raise RuntimeError(f"ElevenLabs {r.status_code}: {r.text[:300]}")
    j = r.json()
    a = _decode(base64.b64decode(j["audio_base64"]))
    return a, _words(text, j.get("alignment"))
