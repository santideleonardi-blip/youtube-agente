"""StickRider — publicar YA un video que quedó programado (lo pasa a público y actualiza state.json).
Uso: python stickrider/py/publish_now.py <youtube_id>"""
import datetime as dt
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)
from common.youtube_auth import youtube  # noqa: E402

STATE = os.path.join(ROOT, "stickrider", "data", "state.json")


def main(vid):
    yt = youtube()
    item = yt.videos().list(part="status", id=vid).execute()["items"][0]
    status = item["status"]
    print(f"[publicar-ya] antes: {status.get('privacyStatus')} publishAt={status.get('publishAt')}")
    status.pop("publishAt", None)
    status["privacyStatus"] = "public"
    yt.videos().update(part="status", body={"id": vid, "status": status}).execute()
    print(f"[publicar-ya] público: https://youtu.be/{vid}")

    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(STATE, encoding="utf-8") as f:
        state = json.load(f)
    for v in state.get("videos", []):
        if v.get("youtube_id") == vid:
            v["publish_at"] = now
            v["published_manually"] = True
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)
    print(f"[publicar-ya] state.json: publish_at={now}")


if __name__ == "__main__":
    main(sys.argv[1])
