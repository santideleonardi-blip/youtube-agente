"""Agente 1 — Investigador de tendencias.

Busca los videos del nicho que más vistas están sacando en los últimos días
y elige el próximo tema (sin repetir los que ya hicimos).
"""
import datetime as dt
import re

import config
from common import llm
from common.youtube_auth import youtube


def _trending_videos(days=10, per_query=15):
    yt = youtube()
    since = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    ids = []
    for q in config.TREND_QUERIES:
        try:
            res = yt.search().list(
                part="id", q=q, type="video", order="viewCount", publishedAfter=since,
                relevanceLanguage="en", maxResults=per_query,
            ).execute()
            ids += [i["id"]["videoId"] for i in res.get("items", [])]
        except Exception as e:  # noqa: BLE001
            print(f"[tendencias] búsqueda '{q}' falló: {e}")
    ids = list(dict.fromkeys(ids))[:50]
    if not ids:
        return []
    res = yt.videos().list(part="snippet,statistics,contentDetails", id=",".join(ids)).execute()
    now = dt.datetime.now(dt.timezone.utc)
    out = []
    for it in res.get("items", []):
        pub = dt.datetime.fromisoformat(it["snippet"]["publishedAt"].replace("Z", "+00:00"))
        hours = max((now - pub).total_seconds() / 3600, 1)
        views = int(it["statistics"].get("viewCount", 0))
        out.append({
            "title": it["snippet"]["title"],
            "channel": it["snippet"]["channelTitle"],
            "views": views,
            "views_per_hour": round(views / hours),
            "duration": it["contentDetails"]["duration"],
        })
    out.sort(key=lambda x: x["views_per_hour"], reverse=True)
    return out[:20]


_STOP = {"what", "would", "happen", "if", "you", "your", "a", "an", "the", "had", "have", "for", "of", "like", "in",
         "on", "to", "and", "were", "was", "could", "did", "only", "all", "with", "every", "one", "days", "day", "hours",
         "seconds", "minutes", "30", "24", "5", "10", "earth", "suddenly", "became", "real", "got", "power", "powers",
         "stopped", "stop", "forever", "could", "can", "turned", "made", "lived", "spent", "ate", "drank", "world", "human", "humans"}


def _key(topic):
    return {w for w in re.findall(r"[a-z0-9]+", topic.lower()) if w not in _STOP and len(w) > 2}


def _repeats(topic, done):
    """True si el tema comparte la palabra clave con uno ya hecho (p. ej. 'Chameleon Tongue' largo y después Short)."""
    k = _key(topic)
    return any(k & _key(d) for d in done)


def run(state, fmt, notes, topic_insights=None, series=None):
    serie = config.SERIES.get(series or "classic", config.SERIES["classic"])
    trending = []
    try:
        trending = _trending_videos()
    except Exception as e:  # noqa: BLE001
        print(f"[tendencias] no pude consultar YouTube: {e}")
    done = [v["topic"] for v in state["videos"]][-150:]
    top = [v for v in state["videos"] if v.get("views")]
    top = sorted(top, key=lambda v: v["views"], reverse=True)[:5]

    import random

    formula = random.random() < config.WINNING_FORMULA_SHARE.get(fmt, 0.5)
    # 04/12: los temas sobre TU cuerpo (bebidas energéticas 40, 30 días bajo el agua 45, tardígrado 43 vistas) le ganan
    # a los del mundo o la física abstracta (fricción 0, la Tierra frenada 1, gravedad 8, la Tierra sin girar 1).
    formula_rule = (f"\nTHIS VIDEO MUST USE OUR WINNING FORMULA (it is what our viewers watch): {config.WINNING_FORMULA} "
                    f"Make it fit the series treatment below.\n" if formula else
                    "\nThis time explore a DIFFERENT kind of topic than animal abilities (keep testing new ideas), "
                    "but it MUST be about what happens to YOUR OWN BODY (a habit, a food or drink, an extreme situation "
                    "you survive, a change in your body). NEVER a topic about the Earth, gravity, physics laws, the sun, "
                    "the planet or 'everything in the world' changing: on our channel those get 0-8 views.\n")
    print(f"[tendencias] {'fórmula ganadora (animales)' if formula else 'tema de exploración'}")
    pick = llm.ask_json(
        f"""You are the trend researcher of a faceless YouTube channel.
Niche: {config.NICHE_DESCRIPTION}
Next video format: {fmt} ({'YouTube Short, under 60 seconds' if fmt == 'short' else 'long video, 8-10 minutes'}).

What is getting the most views per hour in the niche right now:
{trending or "No live data available — rely on your knowledge of evergreen viral 'what if' topics."}

Our best performing videos so far: {[(v['title'], v['views']) for v in top] or "none yet"}
Topics we ALREADY covered (never repeat or closely rephrase these): {done or "none"}
Analyst notes: {notes}
What the analyst learned about which TOPICS work on OUR channel (highest priority, follow it): {topic_insights or "no data yet"}

Pick ONE topic with the highest viral potential. Never copy another creator's exact title or
premise word for word: if you take inspiration from a trending video, give it a clearly different twist for this format. Prefer topics that ride a current
trend or are proven evergreen curiosities, and that can be explained visually. Avoid medical, financial
or legal advice, real tragedies, gore or politics.

{formula_rule}
This video belongs to the series "{serie['label']}": the topic must be {serie['topic_hint']}
Max, the channel's character, will live it. Phrase it the way people search it, without naming Max
(e.g. "What would happen if you didn't sleep for 30 days?").

The topic MUST be phrased as "What would happen if ...?" (the channel's signature format).
Return JSON: {{"topic": "What would happen if ...?", "angle": "the specific hook/angle that makes it irresistible",
"why": "short reason based on the data"}}""",
        temperature=1.0,
    )
    # 04/12: hasta 3 intentos. Antes, si el segundo tema también repetía, se quedaba con el PRIMERO (el repetido):
    # así salió "Gravity Doubled" el 03/12, que ya se había hecho el 14/11.
    for _ in range(3):
        if not (isinstance(pick, dict) and _repeats(pick.get("topic", ""), done[-60:])):
            break
        dup = pick.get("topic")
        print(f"[tendencias] el tema repite uno ya hecho ({dup}): pido otro")
        retry = llm.ask_json(
            f"""The topic "{dup}" repeats a video our channel ALREADY made. Our past topics: {done[-60:]}
Pick a COMPLETELY different "What would happen if ...?" topic (different animal / object / situation), for the series
"{serie['label']}" ({serie['topic_hint']}), format {fmt}. Same JSON format:
{{"topic": "What would happen if ...?", "angle": "...", "why": "..."}}""", temperature=1.0)
        if isinstance(retry, dict) and retry.get("topic"):
            retry.setdefault("angle", pick.get("angle")); retry.setdefault("why", pick.get("why"))
            pick = retry
    if isinstance(pick, dict):
        pick["series"] = series or "classic"
    print(f"[tendencias] tema elegido ({series or 'classic'}): {pick.get('topic')} — {pick.get('why')}")
    return pick
