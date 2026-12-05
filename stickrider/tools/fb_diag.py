"""Diagnóstico del token de Facebook: no sube nada, solo consulta y muestra qué responde Meta."""
import json
import os

import requests

G = "https://graph.facebook.com/v25.0"
tok = os.environ["FB_PAGE_TOKEN"].strip()


def show(name, url, **params):
    params.setdefault("access_token", tok)
    try:
        r = requests.get(url, params=params, timeout=30)
        body = r.json()
    except Exception as e:  # noqa: BLE001
        print(f"== {name}: excepción {e}")
        return {}
    body.pop("access_token", None)
    print(f"== {name}: HTTP {r.status_code}\n{json.dumps(body, indent=1, ensure_ascii=False)[:2500]}\n")
    return body


d = show("debug_token", f"{G}/debug_token", input_token=tok).get("data", {})
show("me (página del token)", f"{G}/me", fields="id,name")
page = d.get("profile_id") or ""
if page:
    show("página", f"{G}/{page}", fields="id,name,is_published,verification_status")
    show("últimos reels", f"{G}/{page}/video_reels", fields="id,status,created_time", limit=5)
app = d.get("app_id")
if app:
    show("app", f"{G}/{app}", fields="id,name,link,category")
