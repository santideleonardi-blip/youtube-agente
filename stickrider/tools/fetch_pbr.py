"""StickRider — baja texturas y cielos REALES de Poly Haven (CC0, dominio público) a public/pbr/.
Se corre una sola vez desde el workflow "StickRider — bajar texturas" y el resultado queda en el repo.

Para cada "rol" (adoquines, pasto, pared de castillo...) se prueban nombres conocidos y, si ninguno existe, se busca
por palabra clave en el catálogo. Queda un manifest.json con lo que se eligió."""
import json
import os
import sys
import urllib.request

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "pbr")
UA = {"User-Agent": "StickRider-engine/1.0 (github.com/santideleonardi-blip/youtube-agente)"}

# rol: (resolución, [nombres a probar], [palabras para buscar si no hay ninguno])
TEX = {
    "cobble": ("2k", ["cobblestone_floor_01", "cobblestone_floor_08", "cobblestone_01", "cobblestone_large_01", "cobblestone_floor_03"], ["cobble"]),
    "grass": ("2k", ["sparse_grass", "aerial_grass_rock", "grass_path_2", "forrest_ground_01", "leafy_grass"], ["grass"]),
    "dirt": ("2k", ["dirt", "brown_mud", "forest_ground_04", "dry_ground_01", "rocky_trail"], ["dirt", "mud", "ground"]),
    "sand": ("1k", ["aerial_beach_01", "coast_sand_01", "sand_01", "aerial_sand"], ["sand"]),
    "snow": ("1k", ["snow_02", "snow_field_aerial", "snow_01", "snow_03"], ["snow"]),
    "planks": ("2k", ["wood_floor_deck", "wood_planks", "weathered_planks", "plank_flooring", "wood_planks_grey"], ["plank"]),
    "floor": ("1k", ["wood_floor", "laminate_floor_02", "wood_floor_worn", "herringbone_parquet"], ["floor"]),
    "castle": ("1k", ["castle_wall_slates", "castle_brick_01", "medieval_blocks_02", "stone_brick_wall_001", "castle_brick_02_red"], ["castle", "blocks"]),
    "plaster": ("1k", ["painted_plaster_wall", "beige_wall_001", "plastered_wall", "yellow_plaster", "white_plaster_02"], ["plaster"]),
    "brick": ("1k", ["red_brick_03", "brick_wall_001", "red_bricks_04", "brick_wall_02"], ["brick"]),
    "roof": ("1k", ["roof_tiles", "clay_roof_tiles", "roof_09", "roof_tiles_14"], ["roof"]),
    "asphalt": ("1k", ["asphalt_02", "asphalt_track", "asphalt_01", "asphalt_road"], ["asphalt"]),
    "rock": ("1k", ["rock_wall", "rock_face", "rocks_ground_01", "rock_boulder_dry"], ["rock"]),
    "wood": ("1k", ["wood_table_001", "worn_planks", "fine_grained_wood", "rough_wood"], ["wood"]),
}
HDRI = {
    "day": ["kloofendal_48d_partly_cloudy_puresky", "kloofendal_43d_clear_puresky", "qwantani_puresky", "partly_cloudy_puresky"],
    "golden": ["kloofendal_misty_morning_puresky", "belfast_sunset_puresky", "qwantani_sunset_puresky", "venice_sunset"],
    "night": ["kloppenheim_02_puresky", "moonless_golf", "satara_night_no_lamps", "dikhololo_night"],
    "interior": ["brown_photostudio_02", "lebombo", "small_empty_room_1", "artist_workshop"],
}

# modelos 3D (glTF, 1k): árboles y arbustos reales. rol: ([nombres a probar], [palabras para buscar])
MODELS = {
    "tree_a": (["island_tree_01", "tree_small_02", "island_tree_02"], ["tree"]),
    "tree_b": (["island_tree_02", "island_tree_03", "jacaranda_tree"], ["tree"]),
    "pine": (["fir_tree_01", "pine_tree_01", "fir_sapling", "pine_sapling_small"], ["pine", "fir"]),
    "bush": (["shrub_01", "shrub_02", "searsia_lucida", "shrub_04"], ["shrub", "bush"]),
    "grass": (["grass_medium_01", "grass_medium_02", "grass_bermuda_01"], ["grass"]),
}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def pick(catalog, names, words):
    for n in names:
        if n in catalog:
            return n
    for w in words:
        for slug in sorted(catalog):
            if w in slug:
                return slug
    return None


def main():
    os.makedirs(OUT, exist_ok=True)
    man = {"license": "CC0 (Poly Haven, polyhaven.com)", "textures": {}, "hdri": {}}
    tex = json.loads(get("https://api.polyhaven.com/assets?t=textures"))
    for role, (res, names, words) in TEX.items():
        slug = pick(tex, names, words)
        if not slug:
            print(f"[pbr] {role}: no encontré nada"); continue
        files = json.loads(get(f"https://api.polyhaven.com/files/{slug}"))
        got = {}
        for key, suf in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")):
            node = files.get(key, {})
            r = res if res in node else next(iter(node), None)
            if not r or "jpg" not in node[r]:
                continue
            data = get(node[r]["jpg"]["url"])
            path = os.path.join(OUT, f"{role}_{suf}.jpg")
            with open(path, "wb") as f:
                f.write(data)
            got[suf] = r
        man["textures"][role] = {"slug": slug, **got}
        print(f"[pbr] {role}: {slug} {got}")
    hd = json.loads(get("https://api.polyhaven.com/assets?t=hdris"))
    for role, names in HDRI.items():
        slug = pick(hd, names, [])
        if not slug:
            print(f"[pbr] cielo {role}: no encontré"); continue
        files = json.loads(get(f"https://api.polyhaven.com/files/{slug}"))
        node = files["hdri"].get("2k") or files["hdri"].get("1k")
        with open(os.path.join(OUT, f"sky_{role}.hdr"), "wb") as f:
            f.write(get(node["hdr"]["url"]))
        man["hdri"][role] = slug
        print(f"[pbr] cielo {role}: {slug}")
    # modelos
    md = json.loads(get("https://api.polyhaven.com/assets?t=models"))
    man["catalog_models"] = {k: {"cat": v.get("categories"), "tags": v.get("tags"), "poly": v.get("polycount")}
                             for k, v in md.items() if any(w in k for w in ("tree", "shrub", "bush", "plant", "grass", "fern", "pine", "fir", "rock", "boulder", "car", "lamp", "lantern", "candle"))}
    man["models"] = {}
    used = set()
    for role, (names, words) in MODELS.items():
        slug = pick({k: 1 for k in md if k not in used}, names, words)
        if not slug:
            print(f"[pbr] modelo {role}: no encontré"); continue
        used.add(slug)
        try:
            files = json.loads(get(f"https://api.polyhaven.com/files/{slug}"))
            node = files["gltf"].get("1k") or next(iter(files["gltf"].values()))
            g = node["gltf"]
            dst = os.path.join(OUT, "models", role)
            os.makedirs(dst, exist_ok=True)
            with open(os.path.join(dst, "model.gltf"), "wb") as f:
                f.write(get(g["url"]))
            for rel, inc in g.get("include", {}).items():
                fp = os.path.join(dst, rel)
                os.makedirs(os.path.dirname(fp), exist_ok=True)
                with open(fp, "wb") as f:
                    f.write(get(inc["url"]))
            # el .gltf referencia los archivos por su nombre original: lo dejamos tal cual (mismas rutas relativas)
            info = json.loads(get(f"https://api.polyhaven.com/info/{slug}"))
            man["models"][role] = {"slug": slug, "polycount": info.get("polycount"), "dimensions": info.get("dimensions")}
            print(f"[pbr] modelo {role}: {slug} {man['models'][role]}")
        except Exception as e:  # noqa: BLE001
            print(f"[pbr] modelo {role}: {slug} falló: {e}")
    with open(os.path.join(OUT, "manifest.json"), "w") as f:
        json.dump(man, f, indent=1)
    total = sum(os.path.getsize(os.path.join(d, x)) for d, _, fs in os.walk(OUT) for x in fs) / 1e6
    print(f"[pbr] listo: {total:.0f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())

