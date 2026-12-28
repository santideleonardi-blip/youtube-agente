"""StickRider — Guionista.

1) Investiga: Gemini con búsqueda de Google elige una historia REAL poco conocida y junta los datos con fuentes.
2) Escribe: guion con la fórmula medida en 20 shorts de referencia + un "beat" visual por línea (set, luz, toma,
   personajes, acciones) usando SOLO el vocabulario que el motor sabe dibujar.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)
from common import llm  # noqa: E402

SETS = {
    "street": "narrow cobbled old-town lane between gabled houses (Europe, 1400s-1900s)",
    "square": "old-town market square, a town hall at the back (good for crowds, officials, stages, public events)",
    "road": "dirt road through green fields and hills, mountains ahead (journeys, travel, wagons)",
    "shrine": "small stone chapel with a bell tower on a hilltop (church, religion, pilgrims)",
    "field": "open countryside, trees and hills (farms, battles, nature, outdoor experiments)",
    "sea": "wooden ship deck at sea, open water all around (voyages, sailors, pirates, explorers)",
    "desert": "sand dunes with pyramids in the distance (Egypt, deserts, ancient times, expeditions)",
    "snow": "snowy plain with a pine forest and mountains (winter, polar, cold, Russia, expeditions)",
    "room": "interior room with a window and a door (offices, labs, homes, courtrooms, meetings)",
    "city": "modern city street with tall buildings and cars (1900s-today)",
    "western": "Old West frontier town: dirt main street, wooden saloon, sheriff's office, bank, horses, cacti, red mesas (1800s cowboys, gold rush, outlaws, Mexico/US frontier)",
    "castle": "castle courtyard: stone walls with battlements, towers, banners, a throne on a dais and a red carpet (kings, queens, nobles, knights, royal courts, palaces of any era before 1800)",
}
LOOKS = ["townsman", "townswoman", "noble", "musician", "priest", "soldier", "kid", "king", "queen", "worker",
         "suit", "woman", "scientist", "doctor", "sailor", "pilot", "farmer", "cowboy", "sheriff",
         # 07/12: vestuario nuevo
         "knight", "judge", "pirate", "explorer", "monk", "police", "chef", "pharaoh", "roman", "nurse", "artist", "detective"]
LOOK_NOTES = ("knight = armour, steel helmet with plume, cape; judge = black robe and white curly wig; pirate = tricorn hat, "
              "striped shirt, eyepatch or beard; explorer = pith helmet, khaki; monk = hooded robe; police = cap with badge, "
              "uniform (1850s-today); chef = white toque and apron; pharaoh = Egyptian striped headdress; roman = Roman "
              "soldier, helmet with red crest; nurse = white uniform; artist = beret; detective = bowler hat, coat, tie (1880s-1950s); "
              "suit = office/politician with tie; scientist = lab coat and glasses")
# 07/12: colores y accesorios que el motor sabe dibujar para el vestuario propio de cada personaje
COSTUME_COLORS = ["red", "blue", "green", "yellow", "purple", "brown", "black", "white", "gray", "orange", "pink", "navy", "gold", "teal"]
ACCESSORIES = ["none", "glasses", "beard", "moustache", "eyepatch", "cape", "tie", "apron", "hat"]
# StickRider 02/12: animales que el motor dibuja como animales de verdad (animals.ts)
ANIMALS = ["pig", "dog", "chicken", "sheep", "cow", "horse"]
LOOKS = LOOKS + ANIMALS
_ANIMAL_WORDS = {  # palabras completas (para que "caballero" o "Stephen" no se vuelvan animales)
    "pig": r"cerd[oa]s?|cerdit[oa]s?|chanch[oa]s?|puerc[oa]s?|marran[oa]s?|cochin[oa]s?|lech[oó]n|pigs?|piglet|sows?|hogs?|swine|boar|jabal[ií]",
    "dog": r"perr[oa]s?|perrit[oa]s?|cachorr[oa]s?|dogs?|hound|pupp(y|ies)|doggo",
    "chicken": r"gallinas?|gallos?|poll[oa]s?|chickens?|hens?|rooster",
    "sheep": r"ovejas?|corder[oa]s?|carneros?|sheep|lambs?",
    "cow": r"vacas?|toros?|bueye?s?|terner[oa]s?|cows?|bulls?|ox|cattle",
    "horse": r"caballos?|caballit[oa]s?|yeguas?|potr[oa]s?|pony|horses?|mare|stallion",
}


def animal_of(*names):
    """Si el id/nombre de un personaje es un animal, devuelve su look (red de seguridad: el cerdo nunca sale humano)."""
    for n in names:
        for tok in re.split(r"[^a-záéíóúñ]+", str(n or "").lower()):
            for sp, rx in _ANIMAL_WORDS.items():
                if tok and re.fullmatch(rx, tok):
                    return sp
    return None
ACTS = ["stand", "walk", "dance", "wave", "cheer", "sit", "fall", "play",
        "point", "think", "cower", "jump", "run",   # 07/12: señalar/acusar, pensar, temblar de miedo, saltar, salir corriendo
        "carry", "carry_back", "carried"]            # 28/12: cargar a otro en brazos / a caballito, y el que va cargado
BODIES = ["normal", "fat", "thin"]                   # 28/12: contextura del personaje (puede cambiar durante la historia)
SCARED_EXPRS = {"shock", "nervous", "pained", "dazed"}
EXPRS = ["neutral", "stern", "grin", "laugh", "whistle", "nervous", "shock", "relief", "relief_open", "dazed", "pained",
         "smile", "smile_closed", "yawn", "angry", "sad", "suspicious"]   # 28/12: furioso, triste (con lágrima), desconfiado
# 04/12: series fijas (videos de la misma familia comparten palabras: YouTube los recomienda juntos)
SERIES = {
    "juicios": ("Juicios absurdos", "#JuiciosAbsurdos"),
    "guerras": ("Guerras absurdas", "#GuerrasAbsurdas"),
    "inventos": ("Inventos por accidente", "#InventosPorAccidente"),
    "enganos": ("Engaños históricos", "#EngañosHistóricos"),
    "locuras": ("Locuras de la historia", "#LocurasDeLaHistoria"),
    "animales": ("Animales que hicieron historia", "#AnimalesEnLaHistoria"),
    "desastres": ("Desastres absurdos", "#DesastresAbsurdos"),
}
SHOTS = ["wide", "medium", "close", "low", "crowd", "aerial"]
PROPS = ["stage", "wagon", "table", "statue", "barrel", "crate", "chest", "car", "tent", "rock", "cannon", "coins", "well"]
FX = ["none", "burst", "stars", "puff", "splash", "exclaim", "question", "sweat", "anger"]
MOODS = ["jig", "playful", "mystery", "tense", "epic"]
# 03/12: sonidos de cosas que pasan en la línea (además de los automáticos: caídas, pasos, efectos, multitud)
SFX = ["none", "bell", "knock", "coins", "crash", "boing"]
LEARN = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "aprendizaje.md")


def lessons():
    """Lo que Santi dijo que le gustó y lo que no (data/aprendizaje.md). El guionista y el editor lo leen antes de
    cada video: así cada video sale mejor que el anterior."""
    try:
        with open(LEARN, encoding="utf-8") as f:
            txt = f.read().strip()
    except OSError:
        return ""
    return f"""LESSONS FROM THE CHANNEL OWNER (feedback on previous videos; follow ALL of them, they override the
general rules if they disagree):
{txt[-4000:]}"""
# StickRider 01/12: épocas para que los videos vayan rotando (el guionista elige una que no se usó hace poco)
ERAS = {
    "ancient": "Antiquity (before 500 AD): Egypt, Greece, Rome, China, Maya, Inca...",
    "medieval": "Middle Ages (500-1499): kings, knights, castles, Vikings, plagues, crusades",
    "early-modern": "1500-1799: explorers, pirates, conquistadors, colonial Latin America, inventions, early science",
    "old-west": "Old West / frontier (1800s Americas): cowboys, sheriffs, outlaws, gold rush, gauchos, Mexico-US border, railroads",
    "1800s": "1800s anywhere else: industrial revolution, Victorian London, Napoleon, early inventions and medicine",
    "1900s": "1900-1999: world wars, Cold War, space race, cinema, sports, crimes and scams of the century",
    "today": "2000-today: internet, modern business blunders, recent records, viral events, science news",
}

# StickRider 01/12 (pedido de Santi): el FONDO tiene que ser de la época de la historia. Sets permitidos por época
# (el primero es el de "reemplazo" cuando el guion pide uno que no corresponde).
ERA_SETS = {
    "ancient": ["desert", "castle", "field", "road", "sea", "room", "snow"],
    "medieval": ["castle", "street", "square", "shrine", "field", "road", "sea", "snow", "room"],
    "early-modern": ["street", "castle", "square", "shrine", "sea", "field", "road", "snow", "desert", "room"],
    "old-west": ["western", "road", "field", "desert", "snow", "room"],
    "1800s": ["street", "square", "room", "sea", "field", "road", "snow", "shrine", "desert", "castle"],
    "1900s": ["city", "room", "field", "sea", "snow", "road", "desert"],
    "today": ["city", "room", "field", "sea", "snow", "road", "desert"],
}
ROYALS = {"king", "queen", "noble"}
ROYAL_SETS = {"street", "square", "room", "desert"}  # lugares "de pueblo" que se cambian por el castillo si hay reyes


def era_set(st, era, royal):
    """Devuelve un set que corresponda a la época (y castillo si es una historia de reyes antes de 1800)."""
    allowed = ERA_SETS.get(era)
    if not allowed:
        return st
    if st not in allowed:
        st = allowed[0]
    if royal and era in ("ancient", "medieval", "early-modern") and st in ROYAL_SETS and not (era == "ancient" and st == "desert"):
        st = "castle"
    return st


STYLE = """Escribes Shorts de YouTube de 30-35 segundos para el canal StickRider: HISTORIAS REALES contadas por un
narrador masculino sobre dibujos de personajes de palito. Todo en ESPAÑOL NEUTRO latinoamericano (tuteo, nada de
voseo ni de modismos de un solo país; "ustedes", nunca "vosotros").

LO MÁS IMPORTANTE: QUE SE ENTIENDA A LA PRIMERA Y QUE FLUYA.
El espectador escucha una sola vez, sin poder volver atrás, y no sabe NADA del tema. Cuéntalo como se lo contarías
a un amigo en voz alta: una historia con principio, medio y final, no una lista de datos.
- ORDEN: después del gancho, de principio a fin, en orden cronológico, causa → consecuencia. Nunca saltes adelante y atrás.
- HILO: cada línea sigue a la anterior. Usa conectores naturales al comienzo de muchas líneas: "Entonces", "Pero",
  "Así que", "El problema es que", "Para colmo", "Al final". Nada de frases sueltas o telegráficas
  ("Julio. París. Un hombre." está PROHIBIDO): siempre oraciones completas, con sujeto y verbo.
- UN PROTAGONISTA: di claro qué es (un cocinero francés, un soldado, un rey...) y síguelo. Llámalo por su ROL. Máximo
  1 nombre propio de persona en todo el video, nunca en las líneas 1 y 2, y solo si la historia lo necesita.
- PALABRAS SIMPLES: las que entiende un chico de 12 años. Si aparece algo raro (un cargo, una moneda, un lugar),
  explícalo en 3-5 palabras ("florines, la moneda holandesa"). Nada de tecnicismos ni de palabras rebuscadas.
- POCOS NÚMEROS: máximo 2 números en todo el guion, y solo los que asombran. Redondea ("casi mil", "unos cuatrocientos").
- SIN AMBIGÜEDADES: que nunca haya dudas de quién hace qué. Evita "él/ella/esto" si puede confundir: repite el rol.
- DIÁLOGOS: di siempre quién habla antes de la frase: 'El general le grita al cocinero: "¡Esto es imposible!"'.
- Oraciones de 6-15 palabras. Una idea por oración.

FÓRMULA DEL GUION (medida en 20 shorts virales del género + lo que aprendimos de nuestro canal)
1. GANCHO (línea 1, 7-13 palabras): la paradoja dicha como un hecho, que se entienda sola. Las PRIMERAS 3-4
   PALABRAS ya tienen que ser lo raro (quién + qué cosa imposible). PROHIBIDO empezar con el año, la fecha, el lugar
   o "En el año...": en nuestro canal TODOS los ganchos empezaban con "En mil...", y la gente se iba en los primeros
   segundos. Nada de "¿sabías que...?", ni pregunta, ni introducción.
   El gancho se tiene que poder VER en un solo dibujo con el protagonista en grande haciendo lo imposible: la gente
   decide en el primer cuadro si se queda (medido en nuestro canal: casi la mitad desliza ahí).
   Bien: "Un ejército volvió de la guerra con MÁS soldados de los que se fueron."
   Bien: "Una ciudad intentó curar una epidemia de baile... con más baile."
   Mal: "En mil ochocientos sesenta y seis, un ejército volvió de la guerra con más soldados."
2. LÍNEA 2 = LA LOCURA SIGUE (la más importante después del gancho: medimos que entre el segundo 4 y el 10 se va la
   mayoría). Sigue la ACCIÓN del gancho con el detalle más extremo o ridículo y deja una duda abierta. PROHIBIDO en
   las líneas 1, 2 y 3: años, fechas, siglos y presentaciones ("En mil ciento ochenta y cuatro, el rey Enrique...").
   Tampoco nombres de personas en las líneas 1 y 2.
   Bien: "Pesaba doscientos cuarenta kilos y ya no podía ni subirse a su caballo."
   Mal: "En el año novecientos cincuenta y ocho, el rey Sancho gobernaba León."
3. ESCALADA (3-4 líneas): cada momento más grande que el anterior, conectados con "Pero", "Entonces", "Para colmo".
   El lugar o la época entran acá, de pasada y en pocas palabras ("en la España medieval"), o no entran. El año exacto
   casi nunca hace falta. Incluye 1 diálogo corto o 1 chiste de exageración.
4. RE-GANCHO (a la mitad, 1 línea corta): la promesa o la pregunta que obliga a quedarse ("Pero lo peor todavía no
   había pasado.", "¿Y por qué nadie lo detuvo?").
5. GIRO: una línea que empieza con "Resulta que" y explica el porqué real, simple, con una comparación de la vida
   cotidiana ("Es como cuando...").
6. REMATE (última línea): corto (máx. 10 palabras), con ironía, y VUELVE a la imagen y a las palabras del gancho, para
   que al repetirse el video parezca que sigue. Nada de moraleja, ni preguntas, ni pedir likes: el sistema agrega solo
   una única frase de cierre.
- 70-82 palabras en total, 8-9 líneas. Es un límite DURO: el video entero dura 30-35 segundos. Si sobra, saca datos.
- Cada línea tiene que poder MOSTRARSE. Los datos tienen que ser verdaderos y coincidir con las fuentes; si los
  historiadores no se ponen de acuerdo en un número, di "algunos dicen" o usa la estimación moderna. Los diálogos
  son dramatizaciones: no inventes citas presentadas como reales.
- Los números y años van con LETRAS, como se dicen ("cuatrocientos", "mil quinientos dieciocho"), para que la voz
  los lea bien. Los nombres extranjeros, en su forma española si existe; si no, que sean fáciles de pronunciar."""


def _grounded_text(prompt):
    """Una consulta con búsqueda de Google (para datos reales). Devuelve texto."""
    from google.genai import types
    client = llm._get_client()
    last = None
    for model in llm._available_models():
        try:
            cfg = types.GenerateContentConfig(tools=[types.Tool(google_search=types.GoogleSearch())], temperature=0.7)
            resp = llm._with_timeout(lambda: client.models.generate_content(model=model, contents=prompt, config=cfg), 180)
            txt = resp.text or ""
            urls = []
            try:
                for c in resp.candidates or []:
                    gm = getattr(c, "grounding_metadata", None)
                    for ch in (getattr(gm, "grounding_chunks", None) or []):
                        w = getattr(ch, "web", None)
                        if w and getattr(w, "uri", None):
                            urls.append({"title": getattr(w, "title", ""), "uri": w.uri})
            except Exception:  # noqa: BLE001
                pass
            if txt.strip():
                print(f"[guionista] investigación con {model} ({len(urls)} fuentes)")
                return txt, urls
        except Exception as e:  # noqa: BLE001
            last = e
            print(f"[guionista] {model} sin búsqueda: {str(e)[:160]}")
    raise RuntimeError(f"no pude investigar con búsqueda: {last}")


def _research_offline(prompt):
    """Sin búsqueda web (el plan gratis de Gemini no la incluye): el modelo investiga con lo que sabe y solo elige
    historias muy documentadas. Las fuentes se citan por nombre de obra/artículo, no con links inventados."""
    out = llm.ask_json(prompt + """

You have NO web access for this answer: choose only a story that is very well documented (it has its own
Wikipedia/Britannica article and appears in museums, encyclopedias or major newspapers), use only facts you are
sure of, and mark anything uncertain as disputed. Answer as JSON:
{"notes": "the full plain-text answer with the sections above",
 "sources": [{"title": "Wikipedia (English or Spanish) / Britannica article title or book", "uri": ""}]}""",
                       system="You are a careful history researcher. Output only JSON.", temperature=0.7)
    notes = str(out.get("notes", "")).strip()
    if len(notes) < 200:
        raise RuntimeError("investigación sin búsqueda demasiado corta")
    srcs = [s for s in out.get("sources", []) if isinstance(s, dict) and s.get("title")][:4]
    print(f"[guionista] investigación SIN búsqueda web ({len(srcs)} fuentes por nombre)")
    return notes, srcs


# videos anteriores a la rotación (no tienen "era" guardada)
OLD_ERAS = {"marathon-st-louis-1904-carvajal": "1900s", "guerra-de-los-pasteles-santa-anna": "1800s",
            "operacion-mincemeat-huelva-1943": "1900s", "liechtenstein-ejercito-81-soldados-1866": "1800s",
            "eclipse-colon-jamaica-1504": "early-modern", "guerra-del-cerdo-1859": "1800s",
            "el-falso-cirujano-demara-1951": "1900s"}


def era_hint(state):
    """Qué épocas usaron los últimos videos y cuáles faltan, para que el canal vaya cambiando de época."""
    vids = state.get("videos", [])
    era = lambda v: v.get("era") or OLD_ERAS.get(v.get("story_key", ""), "")  # noqa: E731
    last = [era(v) for v in vids[-4:] if era(v)]
    count = {k: sum(1 for v in vids if era(v) == k) for k in ERAS}
    free = sorted((k for k in ERAS if k not in last), key=lambda k: count[k])
    menu = "\n".join(f"- {k}: {d} (used {count[k]} times)" for k, d in ERAS.items())
    return f"""ERA ROTATION (very important, so the channel does not feel repetitive): these are the eras/settings:
{menu}
The last videos used: {json.dumps(last)}. Pick a story from an era NOT in that list. Prefer the eras we have used
least (in this order: {", ".join(free)}). Write which one you chose in the ERA line."""


def research(state, insights):
    used = [v.get("story_key", "") for v in state.get("videos", [])][-80:]
    recent = [v.get("title", "") for v in state.get("videos", [])][-4:]
    eras = era_hint(state)
    prompt = f"""Find ONE true, little-known, surprising story for a 30-second YouTube Short IN SPANISH for a Spanish-speaking
audience (Latin America and Spain). "All kinds of real stories": history, science, crime that's funny not gory, business
blunders, weird laws, sports, inventions, disasters with a twist, kings and fools. Mix world stories with stories from
Latin America and Spain. It must have a paradox or ironic twist, cause and effect you can SHOW with simple
cartoon characters, and facts verifiable on reputable sites (Britannica, Smithsonian, History.com, BBC, NatGeo,
university or museum pages, major newspapers, also reputable Spanish-language sources).
Avoid these stories already used: {json.dumps(used)}
Our last videos were: {json.dumps(recent, ensure_ascii=False)}. Pick a DIFFERENT KIND of story than the last 2
(if they were absurd/funny wars, go for a heist, a con, a spy trick, an invention, a mystery, a rescue, a crazy bet...).
{eras}
{insights}
First brainstorm 5 candidate stories (all from allowed eras) and score each 1-10 on: (a) how jaw-dropping the paradox is in ONE sentence,
(b) how visual and funny it is with simple cartoon characters: can the paradox itself be understood from ONE picture, with the
sound off, showing one big character doing the impossible thing? (c) how solid the facts are. Pick the best total
(never a story whose facts are shaky). Then research ONLY that one.
Search the web, verify the key facts and numbers, then answer in plain text with:
CANDIDATES (the 5, with scores, one line each):
STORY KEY: a short unique slug
ERA: one of {", ".join(ERAS)}
TITLE IDEA:
WHEN / WHERE:
WHAT HAPPENED (8-12 bullet facts with numbers, names, dates):
THE TWIST:
WHY IT HAPPENED (the real mechanism, simply):
DISPUTED POINTS (what historians/sources disagree on):"""
    if os.getenv("SR_NO_SEARCH") != "1":
        try:
            return _grounded_text(prompt)
        except Exception as e:  # noqa: BLE001
            print(f"[guionista] la búsqueda web no está disponible ({str(e)[:120]}): sigo sin búsqueda")
    return _research_offline(prompt)


def write(notes, sources, insights=""):
    sets = "\n".join(f"- {k}: {v}" for k, v in SETS.items())
    era_sets = "; ".join(f"{k}: {', '.join(v)}" for k, v in ERA_SETS.items())
    prompt = f"""{STYLE}

RESEARCH NOTES (the only facts you may use):
{notes}

{insights}

{lessons()}

Now write the short as JSON. The spoken "text", the "title", the "description" and the "tags" are in SPANISH (neutral
Latin American). The vocabulary values below stay exactly as written (they are codes for the animation engine).
Every line gets a visual "beat" built ONLY from this vocabulary:
SETS:
{sets}
LIGHT: day | golden (sunset, warm) | night (use for the "You see," explanation or dark moments; change light only
  with the story, at most 3 changes)
SHOT: wide (establish, show the place) | medium (one or two characters, waist up) | close (a face, for reactions,
  dialogue and jokes) | low (hero/dramatic, from below) | crowd (many people) | aerial (from above, scale, numbers)
LOOKS (character costumes): {", ".join(LOOKS)}
  ({LOOK_NOTES})
COSTUME (per cast member, so each character is recognisable at a glance and the same all video long):
  "costume": {{"color": one of {", ".join(COSTUME_COLORS)}, "accessory": one of {", ".join(ACCESSORIES)}}}.
  Give the protagonist a strong colour (red, yellow, orange...) and the rival a contrasting one (blue, black,
  purple...); never two cast members with the same colour. Accessory only when it fits the person (a sailor's beard,
  a scholar's glasses, a pirate's eyepatch, a king's cape, a 1900s gentleman's hat).
  ANIMALS ({", ".join(ANIMALS)}) are drawn as real animals, not people. If an animal is a character of the story
  (a pig on trial, a hero dog, a horse...), put it in the cast with its ANIMAL look, never a human look. Animal acts:
  stand, walk, sit, fall (collapsed), dance (jumping around), wave (wagging); expressions work on animals too.
ACTS: {", ".join(ACTS)}   (play = playing a drum/instrument; fall = lying on the ground; point = pointing at someone,
  accusing, showing; think = hand on chin, wondering, planning; cower = trembling with fear; jump = jumping for joy
  or in fright; run = runs OUT of the frame: fleeing, escaping, chasing; walk = takes a few steps;
  carry = holds ANOTHER person in his arms; carry_back = carries ANOTHER person on his back; the person being carried
  is also on_screen in that line with act "carried". Only one carrier per line. For a crowd where everybody carries
  somebody use crowd act "carry" or "carry_back")
BODY (per cast member): {", ".join(BODIES)}. fat = a hugely fat, funny round body; use it when the story is about somebody
  very fat, thin for somebody starved or skinny. If the body changes during the story (a diet, a famine), add
  "body" to that member inside "on_screen" from the line where it has changed on; it stays like that afterwards.
EXPRESSIONS: {", ".join(EXPRS)}
  (angry = furious, teeth; sad = tear; suspicious = squinting, distrust; shock = wide eyes. EXAGGERATE: change the
  expression of the focus character on almost every line, so each line has its own reaction)
PROPS (optional, max 2 per line): {", ".join(PROPS)}
  (chest = open treasure chest full of gold; coins = money bags and gold coins (money, fortune, bribes, wages);
  cannon = old bronze cannon on a wooden carriage (wars, ships, forts); well = old stone water well with a roof, a
  windlass and a bucket (villages, castles, farms; never an oil well); use them whenever the line talks about them)
FX (optional cartoon effect on the focus character, ONLY the character who feels it, and that character must be
  on_screen in that line; never on a narration line where nobody reacts): {", ".join(FX)}
  (burst = impact/shock behind the head; stars = dizzy over the head; puff = dust cloud at the feet (vanishing,
  failure); splash = water splashing on the ground, leaves a puddle (rain, river, falling into water, getting wet);
  exclaim = red "!" over the head (sudden discovery); question = "?" over the head (confusion, mystery);
  sweat = sweat drops (nervous, in trouble); anger = red anger mark (furious))
MUSIC MOOD (whole video): {", ".join(MOODS)}

Rules for beats:
- THE BACKGROUND MUST MATCH THE ERA AND THE STORY (the viewer must recognise the era at a glance): kings, queens,
  nobles, knights or a royal court -> "castle"; cowboys, sheriffs, outlaws, gold rush -> "western"; Egypt or ancient
  deserts -> "desert"; 1900s-today -> "city" or "room"; medieval/old towns -> "street"/"square". Allowed sets per
  era: {era_sets}. Never put a modern city in an old story or a medieval lane in a modern one.
- When the place does not matter or the scene is simply outdoors (travelling, meeting, waiting, running away, a
  battle), prefer "road", "field", "street", "square" or "castle" if the era allows them: they are our best-looking backgrounds (made in Blender).
  Never use them when the story clearly happens somewhere else.
- Keep the SAME set for consecutive lines that happen in the same place (the camera then moves continuously
  between lines instead of cutting). Change set only when the story changes place (max 4 sets per video).
- Vary the SHOT from line to line (never the same shot 3 times in a row).
- THE FIRST FRAME DECIDES EVERYTHING (viewers swipe in under a second). Line 1: "shot" is medium or close, "focus" is
  the protagonist, 1 or 2 characters on_screen, "enter" false, an ACTIVE act (never stand) with an extreme expression,
  and the objects of the paradox visible as props. A stranger with the sound off must see something impossible going
  on. Never an empty place, a far view or people just standing. Line 2: also medium or close, same place, still action.
  Wide, aerial and crowd views only from line 4 on.
- The MYSTERY line and the "Resulta que" line usually switch to night light (explanation mood).
  Dialogue and jokes: close. Numbers: aerial or crowd with a caption.
- "on_screen": the cast members visible in that line (1-4), each with act and expr that ILLUSTRATE the line
  literally (shock when surprised, laugh when mocking, dazed, pained, cheer when celebrating...).
- "crowd": none | few (8) | many (40) | huge (150), with an act, when the story has many people.
- "caption": optional 1-4 characters/words shown big on screen for a key number or year, written with digits
  (e.g. "240 KG", "$2M"); at most 2 captions per video. In lines 1-3 only a shocking amount, never a year.
- Cast: 1-4 recurring characters with ids, a look that fits the era and role, and v (0-9) to vary colours/face.
- MAKE IT ALIVE: every line has at least one character with a NON-neutral expression that matches the words, and
  the acts change during the video (walk, wave, cheer, fall, sit, dance), never a whole video of people standing.
  Use "fx" on the 2-4 funniest or most surprising moments (burst = shock/impact, stars = dizzy/defeat,
  puff = disappearing/failure, splash = water). Use era-fitting props to dress the place (1-2 per scene).
- "punch" (CAMERA TO THE WORD, use it on 3-5 lines): {{"word": "one word copied EXACTLY from that line's text",
  "target": "a cast id or one of the line's props"}}. Exactly when the narrator says that word the camera rushes to
  the target: to the FACE of a character when he gets scared/surprised or says something key, or to the OBJECT
  being named ("...y abrieron el COFRE" -> word "cofre", target "chest"). That word is also highlighted in the
  subtitles. Pick the word that carries the surprise, not "el" or "y".
- "sfx" (optional sound of a physical event in the line): {", ".join(SFX)} (bell = church/school bell, knock =
  door knock or judge's gavel, coins = money, crash = something breaks/falls, boing = comic jump/bounce). Falls,
  footsteps, crowds and fx already have their own sound: use sfx only 1-3 times per video.
- "enter": true on an on_screen member makes that character WALK INTO the frame on that line (use it when a new
  person arrives in the story: 1-3 times per video).
- SAY = SHOW = DO (most important visual rule): at every moment the picture shows EXACTLY what the narrator is
  saying. The person the line talks about is on_screen and is the "focus"; they DO the verb of the line (ran away /
  fled -> run; accused / pointed / showed -> point; wondered / planned -> think; trembled / was terrified -> cower;
  jumped / celebrated -> jump or cheer; fell / fainted / died -> fall; walked / arrived -> walk or enter) and their
  face shows the feeling of the line. Every object the line names is in "props" (if it exists in PROPS); every
  animal the line names is on_screen with its animal look; water/rain/river/getting wet -> fx "splash". Nobody is
  on_screen who has nothing to do with that line, and nothing happens on screen that the line doesn't say.
  When the story moves to a new place, the line that says so is the one that changes "set".
- "crowd.looks": 1-3 LOOKS for the crowd that fit the era and place (e.g. modern city: suit, woman, worker; ancient
  or medieval: townsman, townswoman, farmer; ship: sailor; army: soldier; Old West: cowboy, townsman, townswoman).
  Never a medieval crowd in a modern story.

JSON format:
{{
 "story_key": "slug-en-ingles",
 "era": "the ERA code from the research notes ({"|".join(ERAS)})",
 "cover": "TEXTO DE PORTADA en español: 2-5 palabras que den ganas de tocar el video (la paradoja, no el título repetido; ej.: 'CURARON EL BAILE... BAILANDO')",
 "title": "en español, máx. 70 caracteres, genera curiosidad, sin mentir, sin hashtags",
 "description": "2-3 oraciones en español + 'Fuentes:' con 1-3 fuentes de la investigación (la URL si la hay; si no, el nombre del artículo, p. ej. 'Wikipedia: Tulipomanía'). Nunca inventes URLs.",
 "tags": ["8-12 tags en español"], "mood": "jig",
 "series": "the SERIES code this story belongs to ({"|".join(SERIES)}): {"; ".join(f"{k} = {v[0]}" for k, v in SERIES.items())}. Use "locuras" only if no other fits.",
 "question": "UNA pregunta de opinión en español, máx. 12 palabras, para que el espectador responda en los comentarios (va escrita, el narrador no la dice) (elegir un bando, qué hubiera hecho, a quién culpa). Ej.: '¿Tú la hubieras declarado culpable?'. Nada de '¿Te gustó?'",
 "first_comment": "el primer comentario del canal debajo del video: otra pregunta corta y divertida para responder (máx. 120 caracteres, 0-1 emoji, sin links, sin pedir suscripción). Ej.: '¿Culpable o inocente? 👇'",
 "cast": [{{"id": "anna", "name": "Anna (the name as the narrator says it, or the role: 'el juez')", "look": "townswoman", "v": 1, "body": "normal", "costume": {{"color": "red", "accessory": "none"}}}}],
 "lines": [
  {{"text": "línea hablada en español", "set": "street", "light": "day", "shot": "wide", "focus": "anna or crowd",
    "on_screen": [{{"id": "anna", "act": "dance", "expr": "dazed", "enter": false}}],
    "crowd": {{"size": "none", "act": "stand", "expr": "neutral", "looks": ["townsman", "townswoman"]}},
    "props": [], "fx": "none", "caption": "", "punch": {{"word": "", "target": ""}}, "sfx": "none"}}
 ]
}}
Sources you may cite: {json.dumps(sources[:6])}"""
    sysmsg = "You are a top Spanish-language YouTube Shorts writer and storyboard artist. Output only JSON."
    out = llm.ask_json(prompt, system=sysmsg, temperature=0.85)
    draft = validate(out)
    try:
        rev = llm.ask_json(REVIEW.format(style=STYLE, notes=notes, draft=json.dumps(out, ensure_ascii=False),
                                         sets="|".join(SETS), shots="|".join(SHOTS), looks="|".join(LOOKS), acts="|".join(ACTS),
                                         exprs="|".join(EXPRS), props="|".join(PROPS), fx="|".join(FX), moods="|".join(MOODS),
                                         sfx="|".join(SFX), colors="|".join(COSTUME_COLORS), accs="|".join(ACCESSORIES), lessons=lessons()),
                           system=sysmsg, temperature=0.6)
        if isinstance(rev, dict) and "lines" not in rev:  # a veces lo devuelve envuelto: {"short": {...}}
            rev = next((v for v in rev.values() if isinstance(v, dict) and "lines" in v), rev)
        better = validate(rev)
        better["era"] = better["era"] or draft["era"]
        print("[guionista] guion revisado y mejorado")
        return fix_problems(better, notes, sysmsg)
    except Exception as e:  # noqa: BLE001
        print(f"[guionista] la revisión falló ({str(e)[:120]}): uso el primer borrador")
        return fix_problems(draft, notes, sysmsg)


REVIEW = """{style}

RESEARCH NOTES (the only facts you may use):
{notes}

Here is a DRAFT short (JSON). You are now the strict editor. Two goals, in this order:
(A) a viewer who knows NOTHING about the topic understands the whole story on ONE listen and could retell it;
(B) they watch to the last second.
Read the draft OUT LOUD in your head, line by line, as that viewer, and fix everything that fails:
1. CLARITY: is it obvious who the protagonist is (his role) and what happens? Any line that needs
   context the viewer doesn't have, any weird word, any confusing "él/ella/esto", any unexplained place, title or
   currency → rewrite it simply. Max 1 person's name, max 2 numbers in the whole script.
2. FLOW: the story goes in chronological order, cause → consequence, and every line connects to the previous one
   (use "Entonces", "Pero", "Así que", "Para colmo", "Al final"...). Rewrite telegraphic or choppy lines as full,
   natural spoken sentences. Two lines in a row must never sound like separate facts from a list.
3. HOOK: would a stranger scrolling stop on line 1, and understand it without context? Keep the strongest,
   simplest paradox (no question, no "sabías que"). Line 1 must NOT start with a year, a date, a place or "En el
   año / En mil..." — the first 3-4 words are already the weird thing.
3a. LINE 2 (seconds 4-10, where most viewers leave): it continues the ACTION of the hook with its most extreme or
   ridiculous detail and leaves an open question. No year, date or century in lines 1-3, no person's name in lines 1-2,
   no "introducing" the character. The era/place comes later in a few words, or not at all.
3b. RE-HOOK: around the middle there is one short line that promises something even crazier is coming.
3c. LENGTH: 70-82 words, 8-9 lines, HARD limit. Cut the weakest facts, never the hook, the twist or the ending.
3d. FIRST FRAME: line 1 is medium or close on the protagonist, in the middle of an active act (never stand), extreme
   expression, the paradox's objects as props. Line 2 also medium or close. Wide/aerial/crowd only from line 4 on.
4. Every line adds something new or bigger; cut filler and repetitions; 6-15 words per sentence.
5. One short dialogue (saying who speaks) and one exaggeration joke in the escalation; the "Resulta que" line
   explains the real reason simply with an everyday comparison; the last line is a short ironic ending (max 12
   words) that makes clear how it all ended and goes back to the image and words of the hook (the video loops).
6. Facts match the notes exactly; numbers and years written in letters; neutral Latin American Spanish.
7. Visual beats: every line can be SHOWN with the vocabulary; expressions and acts illustrate the words literally;
   shot variety (never the same shot 3 times in a row); fx on the 2-4 strongest moments; era-fitting crowd looks;
   new characters "enter"; at most 3 sets and 3 light changes; 0-2 captions on shocking amounts (never a year in lines 1-3); 3-5 "punch" (camera
   to the word: the face of the scared/surprised character or the object named, with the word copied exactly from
   the line, also after you rewrite it); sfx only on physical events (bell, knock, coins, crash, boing), 1-3 times.
7a. SAY = SHOW = DO: for EVERY line check that the picture shows what is being said at that moment: the person
   talked about is on_screen and the focus, doing the verb (run, point, think, cower, jump, fall, walk/enter...),
   with the feeling on the face; named objects are props; named animals are on_screen; water -> splash; nobody
   unrelated on screen. Each cast member keeps a distinct "costume" colour (and accessory if it fits).
7b. BACKGROUND = ERA: every "set" must look like the era and the story (kings/queens/nobles/knights -> castle;
   cowboys/sheriffs/gold rush -> western; Egypt -> desert; 1900s-today -> city/room). Fix any set that doesn't fit.
8. Title: makes people curious without lying, max 70 characters. Keep "series", and make "question" a real
   opinion question (pick a side / what would you do / who is to blame) and "first_comment" a short question too.
Allowed values for the beats (keep using ONLY these codes): sets {sets}; light day|golden|night;
shot {shots}; looks {looks}; acts {acts}; expressions {exprs}; props {props}; fx {fx}; mood {moods};
sfx {sfx}; costume colours {colors}; accessories {accs}.

DRAFT:
{draft}

{lessons}

Return the FULL improved short as JSON in exactly the same format as the draft: the SAME top-level keys
(story_key, era, cover, title, description, tags, mood, series, question, first_comment, cast, lines), not wrapped inside another object.
Keep each cast member's "name" and "costume"."""


_YEAR_START = re.compile(r"^\s*(en\s+(el\s+año\s+|el\s+)?(mil|dos\s+mil|\d{3,4}|\w*cientos|quinientos|siglo|el\s+siglo|los\s+años|(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))[^,]*,)\s*", re.I)


def fix_hook(text):
    """Red de seguridad: si el gancho igual arranca con el año ("En mil ochocientos..., X"), se lo saca para que
    las primeras palabras sean la paradoja. El año queda para la línea 2."""
    m = _YEAR_START.match(text)
    if not m:
        return text
    rest = text[m.end():].strip()
    if len(rest.split()) < 5:
        return text
    print(f"[guionista] gancho sin el año al principio: {rest}")
    return rest[0].upper() + rest[1:]


# ---- 28/12: el arranque (en 34 videos, el 47 % desliza en el primer cuadro y la caída más fuerte es del segundo 4 al 10,
# cuando la línea 2 decía "En mil ciento ochenta y cuatro, el rey Enrique...") ----
MAX_WORDS = 84          # con la voz Franco (~2,8 palabras/s) + la frase de cierre = unos 35 s
EARLY_WORDS = 32        # palabras que entran en los primeros ~12 segundos
_UNITS = (r"(cien|ciento|\w+cientos|quinientos|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|"
          r"quince|dieci\w+|veint\w+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)")
_MONTHS = r"(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)"
_DATE = re.compile(rf"\b(en|del?|desde|hacia|año|verano de|invierno de)\s+(el\s+)?(año\s+)?((mil|dos mil)\s+{_UNITS}\b|1\d{{3}}\b|20\d{{2}}\b)"
                   rf"|\baño\s+(mil|dos mil|{_UNITS}|\d+)\b|\bsiglos?\s+\w+|\ben {_MONTHS}\b|\bde {_MONTHS}\b|\baños\s+(veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b", re.I)
_YEAR_CAPTION = re.compile(r"^\s*(1\d{3}|20\d{2}|\d{1,4}\s*[ad]\.?\s*c\.?)\s*$", re.I)


def _early(lines):
    """Índices de las líneas que empiezan en los primeros ~12 segundos (siempre las 3 primeras)."""
    out, n = [], 0
    for i, l in enumerate(lines):
        if i < 3 or n < EARLY_WORDS:
            out.append(i)
        n += len(l["text"].split())
    return out


def _person_names(cast, text):
    """Nombres propios de personajes del elenco que aparecen en la línea ("Enrique", no "el rey")."""
    names = {w for c in cast for w in re.findall(r"\b[A-ZÁÉÍÓÚÑ][a-záéíóúñü]{2,}", c.get("name", "")[0:1].lower() + c.get("name", "")[1:]
                                                if c.get("name", "").lower().startswith(("el ", "la ", "un ", "una ", "los ", "las ")) else c.get("name", ""))}
    roles = {"rey", "reina", "juez", "capitán", "general", "soldado", "ladrón", "papa", "médico", "doctor", "príncipe", "alcalde", "sheriff", "policía"}
    first = (re.findall(r"\w+", text) or [""])[0]
    return sorted(n for n in names if n.lower() not in roles and re.search(rf"\b{re.escape(n)}\b", text)
                  and not (n == first and any(c.get("name", "").lower() == n.lower() and c["look"] in ANIMALS for c in cast)))


def problems(s):
    """Lo que todavía rompe las reglas del arranque o de la duración (vacío = está bien)."""
    L, out = s["lines"], []
    words = sum(len(l["text"].split()) for l in L)
    if words > MAX_WORDS:
        out.append(f"The script has {words} words: cut it to 70-82 (merge or remove the weakest lines, keep hook, twist and ending).")
    for i in _early(L):
        m = _DATE.search(L[i]["text"])
        if m:
            out.append(f'Line {i + 1} says a date ("{m.group(0)}") in the first 12 seconds: remove it and keep the action going.')
    for i in (0, 1):
        n = _person_names(s["cast"], L[i]["text"])
        if n:
            out.append(f'Line {i + 1} names a person ({", ".join(n)}): use the role instead ("el rey", "el ladrón").')
    return out


def fix_problems(s, notes, sysmsg):
    """28/12: hasta 2 correcciones puntuales con el modelo; si igual queda una fecha al comienzo de una línea, se la saca acá."""
    for _ in range(2):
        bad = problems(s)
        if not bad:
            break
        print(f"[guionista] corrijo el arranque/largo: {' | '.join(bad)}"[:300])
        try:
            r = llm.ask_json("Fix ONLY these problems in this YouTube Short (Spanish), and change nothing else:\n- " + "\n- ".join(bad)
                             + "\nEvery line must still connect naturally with the previous one, stay true to the notes, and keep its visual beats. "
                             "If you rewrite a line, copy the punch word again from the new text.\n\nNOTES:\n" + notes + "\n\nSHORT:\n"
                             + json.dumps(s, ensure_ascii=False) + "\n\nReturn the full JSON in exactly the same format, not wrapped.",
                             system=sysmsg, temperature=0.4)
            if isinstance(r, dict) and "lines" not in r:
                r = next((v for v in r.values() if isinstance(v, dict) and "lines" in v), r)
            new = validate(r)
        except Exception as e:  # noqa: BLE001
            print(f"[guionista] la corrección falló ({str(e)[:120]})")
            break
        new["era"] = new["era"] or s["era"]
        if len(problems(new)) <= len(bad):
            s = new
    for i in _early(s["lines"]):
        s["lines"][i]["text"] = fix_hook(s["lines"][i]["text"])
    left = problems(s)
    print("[guionista] arranque y largo OK" if not left else f"[guionista] ⚠️ quedó sin corregir: {' | '.join(left)}"[:300])
    return s


def strong_open(cast, lines):
    """28/12: el primer cuadro muestra al protagonista en grande y en acción, y la línea 2 no se aleja. Sin años en
    pantalla en los primeros ~12 segundos."""
    for i in _early(lines):
        cap = lines[i]["caption"]
        if _YEAR_CAPTION.match(cap) or (re.fullmatch(r"\d{3,4}", cap.strip()) and _DATE.search(lines[i]["text"])):
            lines[i]["caption"] = ""
    for i, ln in enumerate(lines[:2]):
        on = ln["on_screen"]
        if not on and cast:
            nxt = next((o["id"] for l in lines for o in l["on_screen"]), cast[0]["id"])
            on.append({"id": nxt, "act": "stand", "expr": "shock", "enter": False})
        if not on:
            continue
        if ln["focus"] not in [o["id"] for o in on]:
            ln["focus"] = on[0]["id"]
        if ln["shot"] not in ("medium", "close"):
            ln["shot"] = "medium"
        if i == 1:
            for o in on:
                if o["id"] == ln["focus"] and o["expr"] == "neutral":
                    o["expr"] = "nervous"
        if i == 0:
            me = next(o for o in on if o["id"] == ln["focus"])
            if me["act"] == "carried":       # el protagonista del cuadro es el que carga
                me = next((o for o in on if o["act"] in ("carry", "carry_back")), me)
                ln["focus"] = me["id"]
            ln["on_screen"] = on = [me] + sorted([o for o in on if o is not me], key=lambda o: o["act"] != "carried")[:1]   # más gente = la cámara se aleja
            for o in on:
                o["enter"] = False
            if me["expr"] == "neutral":
                me["expr"] = "shock"
            if me["act"] == "run":      # saldría de cuadro en el gancho
                me["act"] = "jump"
            elif me["act"] in ("stand", "walk") and not me.get("hold"):
                me["act"] = ("cower" if me["expr"] in SCARED_EXPRS else "cheer" if me["expr"] in ("laugh", "grin", "relief", "relief_open") else "point")


def _pick(v, allowed, default):
    v = str(v or "").strip().lower()
    return v if v in allowed else default


def _norm(w):
    import unicodedata
    w = unicodedata.normalize("NFD", str(w).lower())
    return re.sub(r"[^a-z0-9ñ]", "", "".join(c for c in w if unicodedata.category(c) != "Mn"))


def _punch(p, text, ids, props):
    """Cámara a la palabra: la palabra tiene que estar en la línea y el objetivo ser un personaje o un prop de la línea."""
    if not isinstance(p, dict):
        return None
    word = _norm(p.get("word"))
    if not word or word not in [_norm(w) for w in text.split()]:
        return None
    tgt = str(p.get("target") or "").strip().lower()
    tgt = re.sub(r"[^a-z0-9_]", "", tgt)
    if tgt not in ids and tgt not in props:
        tgt = ""
    return {"word": word, "target": tgt}


def validate(s):
    """Limpia el JSON del modelo para que el motor nunca reciba algo que no sabe dibujar."""
    cast = []
    for c in s.get("cast", [])[:5]:
        cid = re.sub(r"[^a-z0-9_]", "", str(c.get("id", "")).lower()) or f"c{len(cast)}"
        look = _pick(c.get("look"), LOOKS, "townsman")
        sp = animal_of(c.get("id"), c.get("name"), c.get("role"))
        if sp and look not in ANIMALS:
            print(f"[guionista] {cid} es un animal ({sp}), no una persona: lo dibujo como animal")
            look = sp
        cs = c.get("costume") if isinstance(c.get("costume"), dict) else {}
        col = _pick(cs.get("color"), COSTUME_COLORS, "")
        if col and any(x.get("costume", {}).get("color") == col for x in cast):
            col = ""          # dos personajes con el mismo color se confunden
        try:
            v = int(c.get("v", len(cast))) % 10
        except (TypeError, ValueError):
            v = len(cast)
        cast.append({"id": cid, "look": look, "v": v, "name": " ".join(str(c.get("name") or "").split())[:40],
                     "body": _pick(c.get("body"), ["fat", "thin"], ""),   # "" = la de siempre del look
                     "costume": {"color": col, "accessory": _pick(cs.get("accessory"), ACCESSORIES, "none")}})
    ids = {c["id"] for c in cast}
    era = _pick(s.get("era"), ERAS, "")
    royal = any(c["look"] in ROYALS for c in cast)
    lines, prev_set = [], None
    for ln in s.get("lines", []):
        text = str(ln.get("text", "")).strip()
        if not text:
            continue
        st = era_set(_pick(ln.get("set"), SETS, prev_set or "street"), era, royal)
        prev_set = st
        on = []
        for o in ln.get("on_screen", [])[:4]:
            oid = re.sub(r"[^a-z0-9_]", "", str(o.get("id", "")).lower())
            if oid in ids:
                on.append({"id": oid, "act": _pick(o.get("act"), ACTS, "stand"), "expr": _pick(o.get("expr"), EXPRS, "neutral"),
                           "enter": bool(o.get("enter")), **({"body": o["body"]} if o.get("body") in BODIES else {})})
        cr = ln.get("crowd") or {}
        size = _pick(cr.get("size"), ["none", "few", "many", "huge"], "none")
        props = [p for p in (_pick(x, PROPS, "") for x in ln.get("props", [])[:2]) if p]
        focus = re.sub(r"[^a-z0-9_]", "", str(ln.get("focus", "")).lower())
        lines.append({
            "text": text, "set": st, "light": _pick(ln.get("light"), ["day", "golden", "night"], "day"),
            "shot": _pick(ln.get("shot"), SHOTS, "medium"),
            "focus": focus if focus in ids or focus == "crowd" else (on[0]["id"] if on else "crowd"),
            "on_screen": on, "crowd": {"size": size, "act": _pick(cr.get("act"), ACTS, "stand"), "expr": _pick(cr.get("expr"), EXPRS, "neutral"),
                      "looks": [x for x in (_pick(v, LOOKS, "") for v in (cr.get("looks") or [])[:3]) if x]},
            "props": props, "fx": _pick(ln.get("fx"), FX, "none"), "caption": str(ln.get("caption", "") or "")[:8],
            "punch": _punch(ln.get("punch"), text, ids, props), "sfx": _pick(ln.get("sfx"), SFX, "none"),
        })
    if len(lines) < 6:
        raise ValueError(f"guion demasiado corto ({len(lines)} líneas)")
    lines[0]["text"] = fix_hook(lines[0]["text"])
    sync_beats(cast, lines)
    strong_open(cast, lines)
    words = sum(len(l["text"].split()) for l in lines)
    print(f"[guionista] {len(lines)} líneas, {words} palabras: {s.get('title')}")
    return {
        "story_key": re.sub(r"[^a-z0-9-]", "", str(s.get("story_key", "")).lower().replace(" ", "-"))[:60] or "story",
        "title": str(s.get("title", "Una historia real"))[:90], "description": str(s.get("description", "")),
        "cover": " ".join(str(s.get("cover") or s.get("title") or "").split())[:48],
        "tags": [str(t)[:40] for t in s.get("tags", [])][:12], "mood": _pick(s.get("mood"), MOODS, "playful"),
        "cast": cast, "lines": lines, "era": era,
        "series": _pick(s.get("series"), list(SERIES), "locuras"),
        "question": _question(s.get("question")),
        "first_comment": " ".join(str(s.get("first_comment") or "").split())[:200],
    }


# ---- 07/12: lo que se dice = lo que se ve = lo que hacen ----
# Red de seguridad después del guionista y del editor: lee cada línea y, si el texto nombra una acción, un
# sentimiento, un objeto, un animal, agua o un personaje que no está en la imagen, lo agrega.
_VERBS = [   # (verbo en la línea, acción del personaje en foco)
    (r"(sali[oó]|salieron|se fue|se fueron)\s+corriendo|corri[oó]|corrieron|hu[ií]a|huy[oó]|huyeron|escap[oó]|escaparon|se escap|persigui", "run"),
    (r"salt[oó]|saltaron|saltaba|brinc", "jump"),
    (r"señal[oó]|señalaron|señalando|apunt[oó]|acus[oó]|acusaron|acusaba|mostr[oó] (el|la|los|las|su)", "point"),
    (r"pens[oó]|pensaron|pensaba|se pregunt|dud[oó]|ide[oó]|plane[oó]|tram[oó]|calcul[oó]|no entend", "think"),
    (r"tembl|aterroriz|se escondi|se escond[ií]a|muerto de miedo|muertos de miedo|p[aá]nico", "cower"),
    (r"se cay[oó]|cay[oó] al|se desmay|desmay[oó]|tropez|qued[oó] tirad|muri[oó]|murieron|se derrumb", "fall"),
    (r"bail[oó]|bailaron|bailaba|bailando", "dance"),
    (r"celebr|festej|aplaud|ovacion|gan[oó]|ganaron", "cheer"),
    (r"se sent[oó]|se sentaron|sentad[oa]", "sit"),
    (r"salud[oó]|saludaron", "wave"),
    (r"camin[oó]|caminaron|caminaba|march[oó]|marcharon|cruz[oó]|recorri[oó]", "walk"),
]
# 15/12: el signo (!, ?, gotas, enojo) solo sale cuando una PERSONA siente eso en la línea (verbo de alguien), no por
# palabras sueltas del narrador ("una historia increíble", "un misterio", "algo extraño") que antes llenaban de signos.
_FEELINGS = [   # (palabras, expresión, efecto)
    (r"furios|enfureci|estall[oó] de (furia|rabia)|rojo de (furia|rabia|ira)", "angry", "anger"),   # 28/12: antes que "gritó"
    (r"grit[oó]|gritaron|se asust|se horroriz|no pod[ií]a(n)? creer|qued[oó] helad|quedaron helad|en shock", "shock", "exclaim"),
    (r"asust|horroriz|sorprend|incre[ií]ble", "shock", ""),
    (r"se ri[oó]|se rieron|re[ií]an|burl|carcajad|risa", "laugh", ""),
    (r"llor|triste|lament|solo y|abandonad", "sad", ""),
    (r"dolor|herid", "pained", ""),
    (r"se enoj|se enfureci|estall[oó] de (furia|rabia)|furios[oa] grit", "angry", "anger"),
    (r"enoj|furi|indign|rabia", "angry", ""),
    (r"sospech|desconfi|raro|no le cre", "suspicious", ""),
    (r"sudaba|sudaron|se desesper", "nervous", "sweat"),
    (r"nervios|preocup|desesper|apurad", "nervous", ""),
    (r"confundid|no sab[ií]a(n)? qu[eé] hacer|no entend[ií]a(n)?", "nervous", "question"),
    (r"no sab[ií]a(n)? qu[eé]|misterio|nadie sab[ií]a|extrañ", "nervous", ""),
    (r"feliz|alegr|content|encantad|orgullos", "grin", ""),
    (r"aliviad|alivio", "relief", ""),
]
# 15/12: la salpicadura es para alguien que se moja o cae al agua DELANTE de la cámara; "el barco se hundió", "la
# lluvia" o "el mar" sueltos ya no ponen un charco a los pies del personaje.
_WATER = (r"cay[oó] al (agua|r[ií]o|mar|lago|pozo)|cayeron al (agua|r[ií]o|mar|lago)|se tir[oó] al|se tiraron al|"
          r"salt[oó] al (agua|r[ií]o|mar|lago)|se zambull|chapuz|empapad|lo empap|la empap|un balde de agua|lo moj|la moj")
# 28/12: cargar a otro y contextura
_ON_BACK = r"(sobre|en|a) (la|las|su|sus) espaldas?|a cuestas|a caballito|(sobre|en) (los|sus) hombros"
_IN_ARMS = r"en brazos|carg(ó|aron|aba|aban|ando|ar) (a|al|con) (el|la|los|las|su|sus|un|una)?\s*\w+"
_FAT = r"gord[oa]s?|gord[ií]sim[oa]s?|obes[oa]s?|obesidad|panz[oó]n|pesaba (más de )?(ciento|doscient|trescient)\w*"
_SLIM = r"adelgaz\w*|flac[oa]s?|baj[oó] de peso|perdi[oó] (la mitad de su|\w+) (peso|kilos)"
_CROWD = r"multitud|miles de|cientos de|todo el pueblo|toda la ciudad|el p[uú]blico|la gente|ej[eé]rcito|los vecinos|una muchedumbre"
_PROP_WORDS = {"barrel": r"barril(es)?|tonel(es)?", "wagon": r"carretas?|carruajes?|diligencias?|vag[oó]n|vagones",
               "table": r"mesas?|escritorios?|banquete", "statue": r"estatuas?", "chest": r"cofres?|ba[uú]l(es)?|tesoros?",
               "car": r"autos?|coches?|autom[oó]vil(es)?", "tent": r"carpas?", "rock": r"rocas?|piedras?",
               "crate": r"cajas?|cajones?|caj[oó]n", "stage": r"escenarios?|tarimas?",
               # 15/12: cañones y dinero (aparecen en muchas historias: guerras, barcos, estafas, herencias)
               "cannon": r"cañ[oó]n|cañones|artiller[ií]a",
               "coins": r"monedas?|dinero|fortuna|riquezas?|florines|d[oó]lares|pesos de oro|lingotes?|su oro|el oro",
               "well": r"pozos?(?! de petr[oó]leo| petrol)|aljibes?"}   # 25/12: pozo de agua de piedra
_MODERN = {"1900s", "today", "modern", "2000s"}


# 19/12: objetos que un personaje tiene EN LA MANO cuando la línea los nombra (el motor los dibuja en su mano).
# En orden: el primero que aparece en la línea gana.
_HOLD_WORDS = [
    ("whiteflag", r"bandera blanca|se rindi[oó]|se rindieron|rendici[oó]n"),
    ("flag", r"banderas?|estandartes?"),
    ("sword", r"espadas?|sables?|dagas?|pu[ñn]al(es)?"),
    ("spear", r"lanzas?|tridentes?|arpones?|arp[oó]n"),
    ("torch", r"antorchas?"),
    ("lantern", r"linternas?|candil(es)?|l[aá]mparas? de aceite"),
    ("spyglass", r"catalejos?|telescopios?"),
    ("map", r"mapas?"),
    ("scroll", r"cartas?|pergaminos?|documentos?|contratos?|decretos?|testamentos?|telegramas?|cheques?|t[ií]tulos? de propiedad"
               r"|firm[oó]|firmaron|recibos?|manuscritos?|peri[oó]dicos?|diplomas?|certificados?|acciones de la"),
    ("book", r"libros?|biblias?|cuadernos?"),
    ("key", r"llaves?"),
    ("cup", r"copas?|c[aá]liz|vino|cerveza|brind[oó]|brindis|trofeos?"),
    ("flower", r"flor(es)?|tulip[aá]n(es)?|bulbos?|ramos? de"),
    ("bag", r"bolsas?|sacos? de|monedas|dinero|fortuna|sobornos?|soborn[oó]|recompensa|pag[oó]|pagaron|cobr[oó]|cobraron"),
]
HOLDS = [k for k, _ in _HOLD_WORDS]


def _has(rx, text):
    return re.search(r"(?<![a-záéíóúñ])(" + rx + r")", text) is not None


def sync_beats(cast, lines):
    """Ajusta los beats para que la imagen muestre lo que dice cada línea (acciones, caras, objetos, animales,
    agua, multitudes y personajes nombrados). Solo agrega o corrige; nunca saca lo que el guionista puso bien."""
    by_id = {c["id"]: c for c in cast}
    changes, fx_left = 0, 5 - sum(1 for l in lines if l["fx"] != "none")
    for ln in lines:
        t = ln["text"].lower()
        ids_on = [o["id"] for o in ln["on_screen"]]
        # 1) el personaje o animal que se nombra, en pantalla
        for c in cast:
            words = [w for w in {c["id"].replace("_", " "), c.get("name", "").lower()} if len(w) > 2]
            names = any(_has(re.escape(w), t) for w in words) or (
                c["look"] in ANIMALS and _has(_ANIMAL_WORDS[c["look"]], t)
                and not any(by_id.get(i, {}).get("look") == c["look"] for i in ids_on)
                and c is next(x for x in cast if x["look"] == c["look"]))   # el primero de esa especie, si no hay otro en pantalla
            if names and c["id"] not in ids_on and len(ln["on_screen"]) < 4:
                ln["on_screen"].append({"id": c["id"], "act": "stand", "expr": "neutral", "enter": False})
                ids_on.append(c["id"])
                changes += 1
                if ln["focus"] not in ids_on or ln["focus"] == "crowd" and len(ids_on) == 1:
                    ln["focus"] = c["id"]
        for sp, rx in _ANIMAL_WORDS.items():   # un animal que se nombra y no está en el elenco: se suma
            if _has(rx, t) and not any(c["look"] == sp for c in cast) and len(cast) < 6 and len(ln["on_screen"]) < 4:
                cid = sp if sp not in by_id else f"{sp}2"
                c = {"id": cid, "look": sp, "v": len(cast), "name": "", "costume": {"color": "", "accessory": "none"}}
                cast.append(c)
                by_id[cid] = c
                ln["on_screen"].append({"id": cid, "act": "stand", "expr": "neutral", "enter": False})
                changes += 1
        me = next((o for o in ln["on_screen"] if o["id"] == ln["focus"]), ln["on_screen"][0] if ln["on_screen"] else None)
        # 2) el verbo de la línea, hecho por el personaje en foco
        if me:
            for rx, act in _VERBS:
                if _has(rx, t):
                    if me["act"] != act and not any(_has(r2, t) for r2, a2 in _VERBS if a2 == me["act"]):
                        me["act"] = act
                        changes += 1
                    break
            # 3) la cara (y un signo) según el sentimiento de la línea: del que está en foco y de los demás nombrados
            named = [o for o in ln["on_screen"] if o is me or any(
                len(w) > 2 and _has(re.escape(w), t) for w in {o["id"].replace("_", " "), by_id.get(o["id"], {}).get("name", "").lower()})]
            for rx, ex, fxk in _FEELINGS:
                if _has(rx, t):
                    for o in named:
                        if o["expr"] in ("neutral", "smile", "smile_closed") or (ex == "shock" and o["expr"] not in SCARED_EXPRS):
                            o["expr"] = ex
                            changes += 1
                    if fxk and ln["fx"] == "none" and fx_left > 0:
                        ln["fx"] = fxk
                        fx_left -= 1
                        changes += 1
                    break
            if me["act"] == "cower" and me["expr"] in ("neutral", "smile", "grin", "laugh"):
                me["expr"] = "nervous"
        # la multitud hace lo que dice la línea cuando la línea habla de ella
        if ln["crowd"]["size"] != "none" or _has(_CROWD, t):
            for rx, act in _VERBS:
                if _has(rx, t) and (ln["focus"] == "crowd" or not ln["on_screen"] or _has(_CROWD, t)):
                    ca = {"jump": "cheer", "run": "walk", "point": "stand", "think": "stand", "cower": "stand"}.get(act, act)
                    if ln["crowd"]["act"] != ca:
                        ln["crowd"]["act"] = ca
                        changes += 1
                    if act == "cower":
                        ln["crowd"]["expr"] = "nervous"
                    break
        # 4) agua → salpicadura y charco
        if ln["fx"] == "splash" and not _has(_WATER, t):   # 15/12: splash del guionista sin nadie que se moje
            acts = {o["act"] for o in ln["on_screen"]}
            wave = ln["set"] == "sea" and _has(r"agua entr|ola|olas", t)   # en el barco, el agua que entra por la borda
            if not wave and not (_has(r"agua|mar|r[ií]o|lago|ola|lluvia", t) and acts & {"fall", "run", "jump"}):
                ln["fx"] = "none"
                changes += 1
        if _has(_WATER, t) and ln["fx"] in ("none", "burst", "puff") and fx_left > 0:
            fx_left -= ln["fx"] == "none"
            ln["fx"] = "splash"
            changes += 1
        # 5) los objetos que se nombran, en el lugar
        for kind, rx in _PROP_WORDS.items():
            if kind == "car" and ln["set"] not in ("city", "room"):
                continue
            if kind == "stage" and ln["set"] not in ("square", "field", "street"):
                continue
            if _has(rx, t) and kind not in ln["props"] and len(ln["props"]) < 2:
                ln["props"].append(kind)
                changes += 1
        # 7) 19/12: el objeto que se nombra, en la mano de quien lo usa (el nombrado en la línea, si no el que está en foco)
        hk = next((k for k, rx in _HOLD_WORDS if _has(rx, t)), None)
        if hk:
            humans = [o for o in ln["on_screen"] if by_id.get(o["id"], {}).get("look") not in ANIMALS]
            named_h = [o for o in humans if any(len(w) > 2 and _has(re.escape(w), t)
                       for w in {o["id"].replace("_", " "), by_id.get(o["id"], {}).get("name", "").lower()})]
            who = (named_h or [o for o in humans if o["id"] == ln["focus"]] or [None])[0]
            if who is not None and who.get("hold") != hk:
                who["hold"] = hk
                changes += 1
        # 8) 28/12: uno carga a otro ("en brazos", "sobre la espalda de sus esposas"): se tiene que ver
        style = "carry_back" if _has(_ON_BACK, t) else "carry" if _has(_IN_ARMS, t) else ""
        if style and not any(o["act"] in ("carry", "carry_back") for o in ln["on_screen"]):
            hum = [o for o in ln["on_screen"] if by_id.get(o["id"], {}).get("look") not in ANIMALS]
            if len(hum) >= 2:
                who = next((o for o in hum if o["act"] != "carried" and o["id"] == ln["focus"]), next((o for o in hum if o["act"] != "carried"), hum[0]))
                load = next((o for o in hum if o is not who and o["act"] == "carried"), next(o for o in hum if o is not who))
                who["act"], load["act"] = style, "carried"
                changes += 1
            if ln["crowd"]["size"] != "none":
                ln["crowd"]["act"] = style
                changes += 1
        # 9) 28/12: gordos y flacos: la contextura del que está en foco según lo que dice la línea
        if me and by_id.get(me["id"], {}).get("look") not in ANIMALS:
            c = by_id[me["id"]]
            if _has(_SLIM, t):
                me["body"] = "normal"
            elif _has(_FAT, t) and "body" not in me and not c.get("body") and not any(
                    o.get("body") for l in lines for o in l["on_screen"] if o["id"] == c["id"]):
                c["body"] = "fat"
                changes += 1
        # 6) "miles de personas", "el pueblo", "el ejército": que se vea la gente
        if _has(_CROWD, t) and ln["crowd"]["size"] == "none" and ln["set"] not in ("room",):
            ln["crowd"]["size"] = "huge" if _has(r"miles de|todo el pueblo|toda la ciudad|ej[eé]rcito", t) else "many"
            if _has(r"ej[eé]rcito|soldados", t):
                ln["crowd"]["looks"] = ["soldier"]
            changes += 1
    if changes:
        print(f"[guionista] imagen sincronizada con el texto: {changes} ajuste(s)")
    return changes


def _question(q):
    """La pregunta del final (04/12, para que comenten): una sola oración corta con signos de pregunta."""
    q = " ".join(str(q or "").split()).strip()
    if not q or len(q.split()) > 16:
        return ""
    q = q.rstrip("?").lstrip("¿")
    return f"¿{q[0].upper()}{q[1:]}?"
