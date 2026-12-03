"""Sube a Facebook como reel un Short que ya se hizo (bajado del artifact de su corrida), programado a la hora de
YouTube. Uso: fb_post.py <carpeta del artifact> <youtube_id>"""
import datetime as dt
import glob
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "py"))
import facebook  # noqa: E402

art, yid = sys.argv[1], sys.argv[2]
state_p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "state.json")
state = json.load(open(state_p))
rec = next(v for v in state["videos"] if v.get("youtube_id") == yid)
if rec.get("facebook_id"):
    print(f"[fb-post] ya está en Facebook ({rec['facebook_id']})"); sys.exit(0)
video = sorted(glob.glob(os.path.join(art, "**", "*.mp4"), recursive=True))[-1]
script = json.load(open(sorted(glob.glob(os.path.join(art, "**", "script.json"), recursive=True))[-1]))
print(f"[fb-post] {video} — {script['title']}")
when = dt.datetime.fromisoformat(rec["publish_at"].replace("Z", "+00:00"))
rec["facebook_id"] = facebook.publish_reel(video, script, when, os.getenv("SR_YT_CHANNEL") or "")
json.dump(state, open(state_p, "w"), indent=1, ensure_ascii=False)
