"""StickRider — Publicar cada Short también como Reel en la página de Facebook (03/12).

Necesita dos secrets en GitHub: SR_FB_PAGE_ID (el número de la página) y SR_FB_PAGE_TOKEN (token de página que no
vence, con permisos pages_show_list, pages_read_engagement y pages_manage_posts). Si no están, no hace nada.

El reel se programa para la MISMA hora que el Short de YouTube. Si Facebook no acepta programarlo, se publica en el
momento. La descripción invita a seguir el canal de YouTube."""
import os
import time

import requests

API = os.getenv("SR_FB_API") or "v25.0"
GRAPH = f"https://graph.facebook.com/{API}"


def enabled():
    return bool(os.getenv("FB_PAGE_TOKEN"))


def page_id(tok):
    """El id de la página sale del propio token de página (/me). Así no importa si SR_FB_PAGE_ID quedó mal."""
    me = requests.get(f"{GRAPH}/me", params={"fields": "id,name", "access_token": tok}, timeout=60).json()
    if me.get("id"):
        return me["id"]
    return (os.getenv("FB_PAGE_ID") or "").strip()


def description(script, yt_channel):
    """Texto del reel: el gancho, la invitación a YouTube y hashtags."""
    hook = (script.get("description") or script["lines"][0]["text"]).strip()
    yt = f"\n\n▶️ Más historias reales todos los días en YouTube: {yt_channel}" if yt_channel else \
        "\n\n▶️ Más historias reales todos los días en YouTube: buscá StickRider"
    return (f"{script['title']}\n\n{hook}{yt}\n👉 Seguinos también acá para no perderte ninguna."
            "\n\n#historia #historiasreales #curiosidades #datoscuriosos #stickrider")[:2200]


def _post(url, **data):
    r = requests.post(url, data=data, timeout=120)
    if r.status_code >= 400:
        raise RuntimeError(f"{r.status_code} {r.text[:300]}")
    return r.json()


def publish_reel(video, script, publish_at=None, yt_channel=""):
    """Sube el video como reel. publish_at: datetime UTC (se programa) o None (se publica ya). Devuelve el id."""
    tok = os.environ["FB_PAGE_TOKEN"].strip()
    page = page_id(tok)
    start = _post(f"{GRAPH}/{page}/video_reels", upload_phase="start", access_token=tok)
    vid = start["video_id"]
    size = os.path.getsize(video)
    with open(video, "rb") as f:
        r = requests.post(f"https://rupload.facebook.com/video-upload/{API}/{vid}", data=f, timeout=600,
                          headers={"Authorization": f"OAuth {tok}", "offset": "0", "file_size": str(size)})
    if r.status_code >= 400 or not r.json().get("success", True):
        raise RuntimeError(f"subida: {r.status_code} {r.text[:300]}")
    # esperar a que Facebook termine de recibir el archivo
    for _ in range(30):
        st = requests.get(f"{GRAPH}/{vid}", params={"fields": "status", "access_token": tok}, timeout=60).json()
        up = (st.get("status") or {}).get("uploading_phase", {}).get("status")
        if up in (None, "complete"):
            break
        time.sleep(5)
    desc = description(script, yt_channel)
    now = time.time()
    if publish_at and publish_at.timestamp() - now > 15 * 60:
        try:
            _post(f"{GRAPH}/{page}/video_reels", upload_phase="finish", video_id=vid, video_state="SCHEDULED",
                  scheduled_publish_time=int(publish_at.timestamp()), description=desc, access_token=tok)
            print(f"[facebook] reel {vid} programado para {publish_at:%Y-%m-%d %H:%M} UTC")
            return vid
        except Exception as e:  # noqa: BLE001
            print(f"[facebook] no aceptó programarlo ({str(e)[:200]}): lo publico ahora")
    _post(f"{GRAPH}/{page}/video_reels", upload_phase="finish", video_id=vid, video_state="PUBLISHED",
          description=desc, access_token=tok)
    print(f"[facebook] reel {vid} publicado")
    return vid


def yt_channel_url():
    """Link del canal de YouTube (para la descripción). Vacío si no se puede averiguar."""
    try:
        from common.youtube_auth import youtube
        it = youtube().channels().list(part="snippet", mine=True).execute()["items"][0]
        h = it["snippet"].get("customUrl")
        return f"https://www.youtube.com/{h}" if h else f"https://www.youtube.com/channel/{it['id']}"
    except Exception as e:  # noqa: BLE001
        print(f"[facebook] no pude averiguar el link del canal: {str(e)[:120]}")
        return ""
