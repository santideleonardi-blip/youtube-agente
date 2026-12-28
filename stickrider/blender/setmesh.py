"""StickRider 28/12 — lugares del motor (sets.ts) llevados a Blender. La geometría sale de tools/setdump (la misma que usa
Remotion, así cámara y personajes coinciden) y acá se arma con materiales de Cycles. Sirve para cualquier lugar: exportarlo,
agregar las claves de material que falten en ROLE y sumar el set a MESH_SETS de bg.py."""
import bpy, json, os, re
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
# clave de material (regex) -> (textura, proyección, repeticiones por metro o por uv, tinte, contraste de la normal)
ROLE = [
    (r"cobbleHD", ("cobble", "box", 0.4, (0.95, 0.93, 0.9), 1.3)),
    (r"castleStone|stoneHDw|stone", ("castle", "uv", 1.0, (1.55, 1.42, 1.25), 1.0)),
    (r"trimCastleStone", ("plaster", "box", 0.8, (0.95, 0.88, 0.76), 0.8)),
    (r"wellStone\d", ("rock", "box", 0.9, None, 0.8)),
    (r"wood|barrel|crate", ("wood", "box", 0.7, None, 0.6)),
]
# 28/12 (calle y plaza): revoque, tejas y ladrillo; el tinte sale del color del motor dividido por el promedio de la textura
TOWN_ROLE = [
    (r"^wall#", ("plaster", "box", 0.45, (0.41, 0.37, 0.36), 1.0, 1.0)),
    (r"^(roof#|roofRed)", ("roof", "uv", 1.0, (0.43, 0.28, 0.16), 1.0, 0.5)),
    (r"^chim$", ("brick", "box", 0.9, None, 1.0, 1.0)),
]
FACADE = r"^h[fs]R?\d"                                       # láminas pintadas de las casas: llevan el revoque real encima
METAL = r"goldMetal"
IRON = r"ironDark|wellIron|houseIron|^iron$"
CLOTH = r"bannerCloth|carpet|throneVelvet|flag"


def _lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def cobble(rects, mat, img, pbr_dir, haze):
    """28/12: piso de adoquines (x0, x1, y0, y1 en ejes de Blender)"""
    for x0, x1, y0, y1 in rects:
        me = bpy.data.meshes.new("cobble"); me.from_pydata([(x0, y0, 0.012), (x1, y0, 0.012), (x1, y1, 0.012), (x0, y1, 0.012)], [], [(0, 1, 2, 3)]); me.update()
        uv = me.uv_layers.new()
        for i, (x, y) in enumerate([(x0, y0), (x1, y0), (x1, y1), (x0, y1)]): uv.data[i].uv = (x * 0.4, y * 0.4)
        ob = bpy.data.objects.new("cobble", me); bpy.context.scene.collection.objects.link(ob)
        mt, nt, nd, ln, bs = mat("cobbleGround")
        t = nd.new("ShaderNodeTexImage"); t.image = img(pbr_dir + "cobble_diff.jpg")
        nn = nd.new("ShaderNodeTexImage"); nn.image = img(pbr_dir + "cobble_nor.jpg", colorspace="Non-Color")
        rr = nd.new("ShaderNodeTexImage"); rr.image = img(pbr_dir + "cobble_rough.jpg", colorspace="Non-Color")
        tc = nd.new("ShaderNodeTexCoord"); no = nd.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 0.35; no.inputs["Detail"].default_value = 5
        ln.new(tc.outputs["Object"], no.inputs["Vector"])
        mr = nd.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.7
        mr.inputs["To Min"].default_value = 0.72; mr.inputs["To Max"].default_value = 1.1; ln.new(no.outputs["Fac"], mr.inputs["Value"])
        hv = nd.new("ShaderNodeHueSaturation"); ln.new(mr.outputs["Result"], hv.inputs["Value"]); ln.new(t.outputs["Color"], hv.inputs["Color"])
        ln.new(hv.outputs["Color"], bs.inputs["Base Color"]); ln.new(rr.outputs["Color"], bs.inputs["Roughness"])
        nm = nd.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.3; ln.new(nn.outputs["Color"], nm.inputs["Color"]); ln.new(nm.outputs["Normal"], bs.inputs["Normal"])
        haze(nt, nd, ln, bs.outputs["BSDF"], 80, 900, 0.55); me.materials.append(mt)


def build(name, mat, img, pbr_dir, haze):
    """arma el lugar; devuelve los nodos que brillan de noche (vidrios) y las llamas [(x, y, z)]"""
    z = np.load(os.path.join(HERE, "sets", name + ".npz")); meta = json.loads(str(z["meta"]))
    glow, flames = [], []
    for i, m in enumerate(meta):
        V, F = z[f"v{i}"], z[f"f{i}"].astype(np.int32)
        me = bpy.data.meshes.new(f"set{i}")
        co = np.stack([-V[:, 0], V[:, 2], V[:, 1]], 1).astype(np.float32)      # three.js -> Blender
        # vértices soldados por posición (para que el bisel de luz no marque cada triángulo)
        n = len(F) // 3
        me.vertices.add(len(co)); me.vertices.foreach_set("co", co.ravel())
        me.loops.add(len(F)); me.loops.foreach_set("vertex_index", F)
        me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, 3 * n, 3, dtype=np.int32))
        me.update(calc_edges=True)
        uv = me.uv_layers.new(); uv.data.foreach_set("uv", V[F][:, 3:5].astype(np.float32).ravel())
        me.validate()
        ob = bpy.data.objects.new(f"set{i}", me); bpy.context.scene.collection.objects.link(ob)
        key, col = m["key"], _lin(m["col"])
        mt, nt, nd, ln, bs = mat(f"set_{i}_{key}")
        bs.inputs["Roughness"].default_value = 0.88
        role = next((r for rx, r in reversed(ROLE) if re.search(rx, key, re.I)), None)
        if key.startswith("trimCastle"): role = ROLE[2][1]
        town = next((r for rx, r in TOWN_ROLE if re.search(rx, key)), None) if not m["img"] else None
        if town:
            tex, proj, k, mean, ns, gain = town
            base = _lin("#" + key.split("#")[1]) if "#" in key else col
            role = (tex, proj, k, tuple(min(2.4, gain * b_ / m_) for b_, m_ in zip(base, mean)) if mean else (1.25, 1.1, 1.0), ns)
        if "WinGlass" in key:      # vidrio: oscuro y con reflejo del cielo; de noche se prenden los "Lit"
            bs.inputs["Base Color"].default_value = (0.03, 0.05, 0.075, 1); bs.inputs["Roughness"].default_value = 0.06
            bs.inputs["Specular IOR Level"].default_value = 1.0
            if "Lit" in key:
                bs.inputs["Emission Color"].default_value = (1.0, 0.62, 0.26, 1); bs.inputs["Emission Strength"].default_value = 0.0; glow.append(bs)
        elif key == "lampGlassW":
            bs.inputs["Base Color"].default_value = (*col, 1); bs.inputs["Roughness"].default_value = 0.25
            bs.inputs["Emission Color"].default_value = (1.0, 0.68, 0.32, 1); bs.inputs["Emission Strength"].default_value = 0.0; glow.append(bs)
            grp = []
            for p in V[:, :3]:
                g = next((g for g in grp if abs(g[0][0] - p[0]) < 0.8 and abs(g[0][2] - p[2]) < 0.8), None)
                grp.append([p]) if g is None else g.append(p)
            flames += [tuple(np.mean(g, 0)) for g in grp]
        elif key == "waterFlat":
            bs.inputs["Base Color"].default_value = (0.03, 0.12, 0.16, 1); bs.inputs["Roughness"].default_value = 0.05
        elif key == "leafBush":
            t = nd.new("ShaderNodeTexImage"); t.image = img(pbr_dir + "veg/leafcluster_bush.png", alpha=True)
            ln.new(t.outputs["Color"], bs.inputs["Base Color"]); ln.new(t.outputs["Alpha"], bs.inputs["Alpha"])
        elif m["img"] and re.search(FACADE, key):
            t = nd.new("ShaderNodeTexImage"); t.image = img(os.path.join(HERE, "sets", m["img"]))
            pl = nd.new("ShaderNodeTexImage"); pl.image = img(pbr_dir + "plaster_diff.jpg")
            pn = nd.new("ShaderNodeTexImage"); pn.image = img(pbr_dir + "plaster_nor.jpg", colorspace="Non-Color")
            tc = nd.new("ShaderNodeTexCoord"); mp = nd.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.45, 0.45, 0.45)
            ln.new(tc.outputs["Object"], mp.inputs["Vector"])
            for q in (pl, pn): q.projection = "BOX"; q.projection_blend = 0.25; ln.new(mp.outputs["Vector"], q.inputs["Vector"])
            nr = nd.new("ShaderNodeMix"); nr.data_type = "RGBA"; nr.blend_type = "MULTIPLY"; nr.inputs["Factor"].default_value = 1.0
            nr.inputs["B"].default_value = (2.4, 2.6, 2.75, 1); ln.new(pl.outputs["Color"], nr.inputs["A"])       # revoque con promedio 1
            mx = nd.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1.0
            ln.new(t.outputs["Color"], mx.inputs["A"]); ln.new(nr.outputs["Result"], mx.inputs["B"])
            # humedad: más oscuro abajo y manchas grandes
            no = nd.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 0.6; no.inputs["Detail"].default_value = 6; ln.new(tc.outputs["Object"], no.inputs["Vector"])
            mr = nd.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.65
            mr.inputs["To Min"].default_value = 0.72; mr.inputs["To Max"].default_value = 1.05; ln.new(no.outputs["Fac"], mr.inputs["Value"])
            hv = nd.new("ShaderNodeHueSaturation"); ln.new(mr.outputs["Result"], hv.inputs["Value"]); ln.new(mx.outputs["Result"], hv.inputs["Color"])
            ln.new(hv.outputs["Color"], bs.inputs["Base Color"])
            nm = nd.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.0; ln.new(pn.outputs["Color"], nm.inputs["Color"]); ln.new(nm.outputs["Normal"], bs.inputs["Normal"])
        elif m["img"]:
            t = nd.new("ShaderNodeTexImage"); t.image = img(os.path.join(HERE, "sets", m["img"]), alpha="banner" in key)
            mx = nd.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1.0
            mx.inputs["B"].default_value = (*(col if "carpet" not in key else (0.62, 0.42, 0.42)), 1)
            ln.new(t.outputs["Color"], mx.inputs["A"]); ln.new(mx.outputs["Result"], bs.inputs["Base Color"])
            if "banner" in key: ln.new(t.outputs["Alpha"], bs.inputs["Alpha"])
            if "Glass" in key:
                bs.inputs["Roughness"].default_value = 0.15
                ln.new(t.outputs["Color"], bs.inputs["Emission Color"]); bs.inputs["Emission Strength"].default_value = 0.0; glow.append(bs)
        elif role:
            tex, proj, k, tint, ns = role
            t = nd.new("ShaderNodeTexImage"); t.image = img(pbr_dir + tex + "_diff.jpg")
            nn = nd.new("ShaderNodeTexImage"); nn.image = img(pbr_dir + tex + "_nor.jpg", colorspace="Non-Color")
            rr = nd.new("ShaderNodeTexImage"); rr.image = img(pbr_dir + tex + "_rough.jpg", colorspace="Non-Color")
            tc = nd.new("ShaderNodeTexCoord"); mp = nd.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (k, k, k)
            ln.new(tc.outputs["UV" if proj == "uv" else "Object"], mp.inputs["Vector"])
            for q in (t, nn, rr):
                if proj == "box": q.projection = "BOX"; q.projection_blend = 0.25
                ln.new(mp.outputs["Vector"], q.inputs["Vector"])
            c = tint or tuple(min(1.8, x * 3.4) for x in col)      # sin tinte propio: el color del motor sobre la textura
            mx = nd.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs["Factor"].default_value = 1.0
            mx.inputs["B"].default_value = (*c, 1); ln.new(t.outputs["Color"], mx.inputs["A"])
            # manchas grandes (humedad y desgaste): rompen la repetición de la textura
            no = nd.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 0.35; no.inputs["Detail"].default_value = 5
            ln.new(tc.outputs["Object"], no.inputs["Vector"])
            mr = nd.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.7
            mr.inputs["To Min"].default_value = 0.68; mr.inputs["To Max"].default_value = 1.12; ln.new(no.outputs["Fac"], mr.inputs["Value"])
            hv = nd.new("ShaderNodeHueSaturation"); ln.new(mr.outputs["Result"], hv.inputs["Value"]); ln.new(mx.outputs["Result"], hv.inputs["Color"])
            ln.new(hv.outputs["Color"], bs.inputs["Base Color"]); ln.new(rr.outputs["Color"], bs.inputs["Roughness"])
            nm = nd.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = ns; ln.new(nn.outputs["Color"], nm.inputs["Color"])
            ln.new(nm.outputs["Normal"], bs.inputs["Normal"])
        else:
            bs.inputs["Base Color"].default_value = (*col, 1)
        if re.search(METAL, key): bs.inputs["Metallic"].default_value = 1.0; bs.inputs["Roughness"].default_value = 0.3
        elif re.search(IRON, key): bs.inputs["Metallic"].default_value = 0.7; bs.inputs["Roughness"].default_value = 0.5
        elif re.search(CLOTH, key): bs.inputs["Roughness"].default_value = 1.0; bs.inputs["Specular IOR Level"].default_value = 0.05
        if key == "flame":
            bs.inputs["Emission Color"].default_value = (1.0, 0.45, 0.1, 1); bs.inputs["Emission Strength"].default_value = 6.0
            c = V[:, :3]; seen = {}
            for x, y, zz in c: seen.setdefault((round(float(x) / 2), round(float(zz) / 2)), []).append((x, y, zz))
            flames += [tuple(np.mean(q, 0)) for q in seen.values()]
        if name in ("street", "square") and bs.inputs["Base Color"].links and key != "leafBush":   # colores vivos, como en el motor
            src = bs.inputs["Base Color"].links[0].from_socket; gm = nd.new("ShaderNodeGamma"); gm.inputs["Gamma"].default_value = 1.3
            hs = nd.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 1.2
            ln.new(src, gm.inputs["Color"]); ln.new(gm.outputs["Color"], hs.inputs["Color"]); ln.new(hs.outputs["Color"], bs.inputs["Base Color"])
        haze(nt, nd, ln, bs.outputs["BSDF"], 80, 900, 0.55)
        if "banner" in key:      # la niebla no puede tapar el recorte de la tela
            nt.nodes["Material Output"].inputs["Surface"].links[0].from_node.inputs["Fac"].default_value = 0
        me.materials.append(mt)
        if re.search(r"slate|Metal|Cloth|barrel|Rope|well", key, re.I):
            for p in me.polygons: p.use_smooth = True
    return glow, flames
