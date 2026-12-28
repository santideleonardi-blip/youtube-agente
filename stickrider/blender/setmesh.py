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
METAL = r"goldMetal"
IRON = r"ironDark|wellIron"
CLOTH = r"bannerCloth|carpet|throneVelvet|flag"


def _lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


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
        if m["img"]:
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
        haze(nt, nd, ln, bs.outputs["BSDF"], 80, 900, 0.55)
        if "banner" in key:      # la niebla no puede tapar el recorte de la tela
            nt.nodes["Material Output"].inputs["Surface"].links[0].from_node.inputs["Fac"].default_value = 0
        me.materials.append(mt)
        if re.search(r"slate|Metal|Cloth|barrel|Rope|well", key, re.I):
            for p in me.polygons: p.use_smooth = True
    return glow, flames
