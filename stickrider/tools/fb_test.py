"""Prueba de la conexión con la página de Facebook: lee la página, sube un video corto como BORRADOR (no se
publica), confirma que llegó y lo borra."""
import os
import subprocess
import sys
import time

import requests

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "py"))
import facebook  # noqa: E402

page, tok = os.environ["FB_PAGE_ID"].strip(), os.environ["FB_PAGE_TOKEN"].strip()
G = facebook.GRAPH
me = requests.get(f"{G}/me", params={"fields": "id,name", "access_token": tok}, timeout=60).json()
print("[fb-test] el token es de:", me, "| id cargado en SR_FB_PAGE_ID tiene", len(page.strip()), "caracteres;",
      "coincide con el token" if me.get("id") == page.strip() else "NO coincide con el dueño del token")
acc = requests.get(f"{G}/me/accounts", params={"fields": "id,name", "access_token": tok}, timeout=60).json()
print("[fb-test] páginas que ve el token:", acc.get("data", acc))
info = requests.get(f"{G}/{page}", params={"fields": "id,name,followers_count", "access_token": tok}, timeout=60).json()
print("[fb-test] página:", info)
if "error" in info:
    sys.exit(1)
dbg = requests.get(f"{G}/debug_token", params={"input_token": tok, "access_token": tok}, timeout=60).json().get("data", {})
print(f"[fb-test] token: tipo={dbg.get('type')} vence={dbg.get('expires_at')} permisos={dbg.get('scopes')}")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=0x1f6f96:s=1080x1920:r=30:d=4",
                "-f", "lavfi", "-i", "sine=f=440:d=4:sample_rate=48000", "-shortest", "-c:v", "libx264",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-ac", "2", "/tmp/fbtest.mp4"], check=True)
start = facebook._post(f"{G}/{page}/video_reels", upload_phase="start", access_token=tok)
vid = start["video_id"]
r = requests.post(f"https://rupload.facebook.com/video-upload/{facebook.API}/{vid}", data=open("/tmp/fbtest.mp4", "rb"),
                  headers={"Authorization": f"OAuth {tok}", "offset": "0", "file_size": str(os.path.getsize("/tmp/fbtest.mp4"))}, timeout=300)
print("[fb-test] subida:", r.status_code, r.text[:200])
res = facebook._post(f"{G}/{page}/video_reels", upload_phase="finish", video_id=vid, video_state="DRAFT",
                     description="prueba StickRider (borrador, se borra sola)", access_token=tok)
print("[fb-test] borrador:", res)
time.sleep(10)
print("[fb-test] estado:", requests.get(f"{G}/{vid}", params={"fields": "status", "access_token": tok}, timeout=60).json())
d = requests.delete(f"{G}/{vid}", params={"access_token": tok}, timeout=60).json()
print("[fb-test] borrado:", d)
print("[fb-test] OK")
