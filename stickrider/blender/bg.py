"""StickRider 22/12 — fondo en Blender (Cycles) para el set "field" (campo): pasto 3D de hojas de verdad, árboles con
corteza y copa de racimos de hojas reales, lomas, cordillera nevada lejos, cielo HDRI y niebla de distancia.
Los personajes, efectos, carteles y subtítulos NO van acá: los hace el motor de siempre (Remotion, capa "fg" con fondo
transparente) y py/render_bl.py los pega encima. La cámara es la misma: camAt() de src/engine/spec.ts, portada abajo.

27/12: también el set "road" (camino de tierra entre campos, cercas, árboles a los costados y fardos de heno).
uso: python3.13 bg.py trabajos.json
  trabajos.json = {"spec": spec, "jobs": [{"shot": i, "frames": [f, ...], "out": "dir"}]}   (f = cuadro absoluto)
  Todas las tomas de un mismo archivo tienen que ser del mismo lugar (render_bl.py los separa por lugar).
  env: SR_BL_RES (ancho, 720), SR_BL_SAMPLES (12), SR_GRASS (densidad del pasto, 1)
Ejes: three.js (x, y, z) con y arriba -> Blender (-x, z, y) con z arriba (rotación, no espejo)."""
import bpy, math, random, sys, os, json, time
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
PBR = os.path.join(HERE, "..", "public", "pbr") + "/"
RX = int(os.getenv("SR_BL_RES", "720")); SAMPLES = int(os.getenv("SR_BL_SAMPLES", "12"))
random.seed(7)
CFG = json.load(open(sys.argv[1]))
SET = CFG["spec"]["shots"][CFG["jobs"][0]["shot"]]["set"] if CFG["jobs"] else "field"
ROAD = SET == "road"
MESH_SETS = {"castle", "street", "square"}   # 28/12: lugares con la geometría exportada del motor (setmesh.py)
MESH = SET in MESH_SETS
TOWN = SET in ("street", "square")   # 28/12: calle y plaza

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.03
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 1
sc.cycles.transparent_max_bounces = 16
sc.render.resolution_x = RX; sc.render.resolution_y = RX * 16 // 9
sc.render.fps = 30
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = 0.55
sc.render.image_settings.file_format = "PNG"
sc.render.use_persistent_data = True   # la escena se prepara una sola vez para todos los cuadros

def img(path, alpha=False, colorspace="sRGB"):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = colorspace
    if alpha: im.alpha_mode = "STRAIGHT"
    return im

def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; return m, nt, nt.nodes, nt.links, nt.nodes["Principled BSDF"]

HAZE = (0.68, 0.78, 0.92)
HAZE_NODES = []

def haze(nt, nodes, links, shader_out, start, end, amt=0.85):
    """niebla de distancia: mezcla el shader con un color de cielo según la distancia a la cámara"""
    cd = nodes.new("ShaderNodeCameraData")
    mr = nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = start; mr.inputs["From Max"].default_value = end
    mr.inputs["To Max"].default_value = amt
    links.new(cd.outputs["View Distance"], mr.inputs["Value"])
    em = nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*HAZE, 1); em.inputs["Strength"].default_value = 1.0
    HAZE_NODES.append(em)
    mx = nodes.new("ShaderNodeMixShader")
    links.new(mr.outputs["Result"], mx.inputs["Fac"]); links.new(shader_out, mx.inputs[1]); links.new(em.outputs["Emission"], mx.inputs[2])
    links.new(mx.outputs["Shader"], nodes["Material Output"].inputs["Surface"])

# ---------------- terreno: llano en el centro, lomas alrededor ----------------
def road_mask(x, y):
    """27/12: 1 sobre el camino de tierra (|x| < ~2,4 m, con el borde irregular), 0 en el pasto"""
    e = 2.25 + noise.noise(Vector((x / 3, y / 3, 8.2))) * 0.35 + noise.noise(Vector((0.5, y / 17, 2.2))) * 0.3
    return max(0.0, min(1.0, (e - abs(x)) / 0.5 + 0.5))

def terrain_h(x, y):
    if TOWN:   # llano bajo las casas, lomas detrás
        k = max(0.0, min(1.0, math.hypot(max(0.0, abs(x) - 40), max(0.0, -y - (100 if SET == "street" else 50), y - 45)) / 120))
        return k * k * ((noise.noise(Vector((x / 70, y / 70, 0.3))) * 0.5 + 0.5) * 30 + noise.noise(Vector((x / 22, y / 22, 1.7))) * 4) - 0.04
    if MESH:   # 28/12: llano alrededor del castillo, lomas lejos
        d = math.hypot(x, y + 5); k = max(0.0, min(1.0, (d - 75) / 110))
        return k * k * ((noise.noise(Vector((x / 70, y / 70, 0.3))) * 0.5 + 0.5) * 26 + noise.noise(Vector((x / 22, y / 22, 1.7))) * 4) - 0.04
    if ROAD:   # 27/12: llano a lo largo del camino, lomas a los costados (más altas cuanto más lejos)
        dx = abs(x)
        k = max(0.0, min(1.0, (dx - 22) / 110))
        h = (noise.noise(Vector((x / 80, y / 80, 0.3))) * 0.5 + 0.5) * 30 + noise.noise(Vector((x / 25, y / 25, 1.7))) * 4
        flat = min(1.0, max(0.0, (dx - 4) / 10))
        return k * k * h + noise.noise(Vector((x / 9, y / 9, 4.1))) * 0.15 * flat
    d = math.hypot(x, y + 20)
    k = max(0.0, min(1.0, (d - 35) / 90))
    h = (noise.noise(Vector((x / 70, y / 70, 0.3))) * 0.5 + 0.5) * 26 + noise.noise(Vector((x / 22, y / 22, 1.7))) * 4
    flat = min(1.0, max(0.0, (d - 18) / 30))   # 22/12: plano donde actúan los personajes (los pies van al piso de la capa)
    return k * k * h + noise.noise(Vector((x / 9, y / 9, 4.1))) * 0.15 * flat

def grid(name, size, n, fz, cx=0.0, cy=0.0):
    me = bpy.data.meshes.new(name); vs, fs = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x = cx + (i / n - 0.5) * size; y = cy + (j / n - 0.5) * size
            vs.append((x, y, fz(x, y)))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i; fs.append((a, a + 1, a + n + 2, a + n + 1))
    me.from_pydata(vs, [], fs); me.update()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob

ground = grid("ground", 700, 220 if not ROAD else 120, terrain_h, 0, -250)
if ROAD:   # 27/12: franja fina a lo largo del camino (la máscara del camino necesita vértices cada ~0,25 m)
    def strip(name, w, y0, y1, nx, ny):
        me = bpy.data.meshes.new(name); vs, fs = [], []
        for j in range(ny + 1):
            for i in range(nx + 1):
                x = (i / nx - 0.5) * w; y = y0 + (y1 - y0) * j / ny; vs.append((x, y, terrain_h(x, y) + 0.02))
        for j in range(ny):
            for i in range(nx):
                a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
        me.from_pydata(vs, [], fs); me.update()
        for p in me.polygons: p.use_smooth = True
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob
    road_ob = strip("road", 8, 60, -420, 32, 1440)
m, nt, nd, ln, bs = mat("grass")
tx = nd.new("ShaderNodeTexImage"); tx.image = img(PBR + "grass_diff.jpg")
txn = nd.new("ShaderNodeTexImage"); txn.image = img(PBR + "grass_nor.jpg", colorspace="Non-Color")
co = nd.new("ShaderNodeTexCoord"); mp = nd.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.35, 0.35, 0.35)
ln.new(co.outputs["Object"], mp.inputs["Vector"]); ln.new(mp.outputs["Vector"], tx.inputs["Vector"]); ln.new(mp.outputs["Vector"], txn.inputs["Vector"])
# manchas grandes de color (verde oscuro, oliva, seco)
ns = nd.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 0.04; ns.inputs["Detail"].default_value = 4
ln.new(co.outputs["Object"], ns.inputs["Vector"])
ramp = nd.new("ShaderNodeValToRGB"); r = ramp.color_ramp
r.elements[0].position = 0.35; r.elements[0].color = (0.36, 0.80, 0.24, 1)
r.elements[1].position = 0.7; r.elements[1].color = (0.70, 1.0, 0.36, 1)
ln.new(ns.outputs["Fac"], ramp.inputs["Fac"])
mul = nd.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs["Factor"].default_value = 1.0
ln.new(tx.outputs["Color"], mul.inputs["A"]); ln.new(ramp.outputs["Color"], mul.inputs["B"])
nm = nd.new("ShaderNodeNormalMap"); ln.new(txn.outputs["Color"], nm.inputs["Color"])
if ROAD:   # 27/12: camino de tierra con huellas de ruedas y pasto en el medio; la máscara va en el color del vértice
    dtx = nd.new("ShaderNodeTexImage"); dtx.image = img(PBR + "dirt_diff.jpg"); dtx.projection = "FLAT"
    dtn = nd.new("ShaderNodeTexImage"); dtn.image = img(PBR + "dirt_nor.jpg", colorspace="Non-Color")
    dmp = nd.new("ShaderNodeMapping"); dmp.inputs["Scale"].default_value = (0.45, 0.45, 0.45)
    ln.new(co.outputs["Object"], dmp.inputs["Vector"]); ln.new(dmp.outputs["Vector"], dtx.inputs["Vector"]); ln.new(dmp.outputs["Vector"], dtn.inputs["Vector"])
    dmul = nd.new("ShaderNodeMix"); dmul.data_type = "RGBA"; dmul.blend_type = "MULTIPLY"; dmul.inputs["Factor"].default_value = 1.0
    dmul.inputs["B"].default_value = (0.95, 0.82, 0.68, 1); ln.new(dtx.outputs["Color"], dmul.inputs["A"])
    va = nd.new("ShaderNodeVertexColor"); va.layer_name = "road"
    vsep = nd.new("ShaderNodeSeparateColor"); ln.new(va.outputs["Color"], vsep.inputs["Color"])
    cmix = nd.new("ShaderNodeMix"); cmix.data_type = "RGBA"
    ln.new(vsep.outputs["Red"], cmix.inputs["Factor"]); ln.new(mul.outputs["Result"], cmix.inputs["A"]); ln.new(dmul.outputs["Result"], cmix.inputs["B"])
    # huellas: el canal verde oscurece y humedece un poco
    rut = nd.new("ShaderNodeMix"); rut.data_type = "RGBA"; rut.blend_type = "MULTIPLY"
    rut.inputs["B"].default_value = (0.62, 0.55, 0.5, 1); ln.new(vsep.outputs["Green"], rut.inputs["Factor"]); ln.new(cmix.outputs["Result"], rut.inputs["A"])
    ln.new(rut.outputs["Result"], bs.inputs["Base Color"])
    dnm = nd.new("ShaderNodeNormalMap"); ln.new(dtn.outputs["Color"], dnm.inputs["Color"])
    nmix = nd.new("ShaderNodeMix"); nmix.data_type = "VECTOR"
    ln.new(vsep.outputs["Red"], nmix.inputs["Factor"]); ln.new(nm.outputs["Normal"], nmix.inputs[4]); ln.new(dnm.outputs["Normal"], nmix.inputs[5])
    ln.new(nmix.outputs[1], bs.inputs["Normal"])
else:
    ln.new(mul.outputs["Result"], bs.inputs["Base Color"]); ln.new(nm.outputs["Normal"], bs.inputs["Normal"])
bs.inputs["Roughness"].default_value = 0.95
haze(nt, nd, ln, bs.outputs["BSDF"], 80, 900, 0.55)
ground.data.materials.append(m)
if ROAD:
    road_ob.data.materials.append(m)
    road_ob.visible_shadow = False
    for o_ in (ground,):   # el piso grande, sin camino (el camino va en la franja, 2 cm arriba)
        c0 = o_.data.color_attributes.new("road", "FLOAT_COLOR", "POINT")
        for v in o_.data.vertices: c0.data[v.index].color = (0, 0, 0, 1)
    ground = road_ob
    ca = ground.data.color_attributes.new("road", "FLOAT_COLOR", "POINT")
    for v in ground.data.vertices:
        x, y = v.co.x, v.co.y; rm = road_mask(x, y)
        ruts = sum(max(0.0, 1 - abs(abs(x) - 0.8) / 0.35) for _ in [0]) * rm   # dos huellas a ±0,8 m
        ca.data[v.index].color = (rm, ruts, 0, 1)
ground.visible_shadow = False   # 22/12: las lomas lejanas tapaban el sol bajo del atardecer (todo en sombra)

# ---------------- pasto 3D: hojas curvas de verdad, instanciadas ----------------
blades = bpy.data.collections.new("blades")
gm, gnt, gnd, gln, gbs = mat("blade")
grad = gnd.new("ShaderNodeTexCoord"); sep = gnd.new("ShaderNodeSeparateXYZ"); gln.new(grad.outputs["UV"], sep.inputs["Vector"])
gr = gnd.new("ShaderNodeValToRGB"); gr.color_ramp.elements[0].color = (0.04, 0.10, 0.015, 1); gr.color_ramp.elements[1].color = (0.30, 0.52, 0.08, 1)
gln.new(sep.outputs["Y"], gr.inputs["Fac"])
oi = gnd.new("ShaderNodeObjectInfo"); hv = gnd.new("ShaderNodeHueSaturation")
gln.new(gr.outputs["Color"], hv.inputs["Color"])
rmp = gnd.new("ShaderNodeMapRange"); rmp.inputs["To Min"].default_value = 0.75; rmp.inputs["To Max"].default_value = 1.2
gln.new(oi.outputs["Random"], rmp.inputs["Value"]); gln.new(rmp.outputs["Result"], hv.inputs["Value"])
gln.new(hv.outputs["Color"], gbs.inputs["Base Color"])
gbs.inputs["Roughness"].default_value = 0.85   # 22/12: con sol bajo las hojas brillaban blancas
gbs.inputs["Subsurface Weight"].default_value = 0.0
try:
    gbs.inputs["Transmission Weight"].default_value = 0.0
except Exception:
    pass
gm.node_tree.nodes["Material Output"].target = "ALL"
for k in range(16):
    me = bpy.data.meshes.new(f"bl{k}"); vs, fs, uvs = [], [], []
    H = random.uniform(0.09, 0.26); Wd = random.uniform(0.008, 0.014); bend = random.uniform(0.04, 0.16); seg = 5
    for s in range(seg + 1):
        t = s / seg; x = bend * t * t; z = H * t; wd = Wd * (1 - t) ** 0.8 + 0.0008
        yaw = k * 2.39996; cy_, sy_ = math.cos(yaw), math.sin(yaw)
        vs += [(x * cy_ + wd * sy_, x * sy_ - wd * cy_, z), (x * cy_ - wd * sy_, x * sy_ + wd * cy_, z)]   # 16 variantes giradas (el pelo con OB_Y no gira la instancia)
    for s in range(seg):
        a = s * 2; fs.append((a, a + 1, a + 3, a + 2))
    me.from_pydata(vs, [], fs); me.update()
    uv = me.uv_layers.new()
    for p in me.polygons:
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index; uv.data[li].uv = (vi % 2, (vi // 2) / seg)
    for p in me.polygons: p.use_smooth = True
    me.materials.append(gm)
    ob = bpy.data.objects.new(f"bl{k}", me); blades.objects.link(ob)

def patch(name, size, cy, n, count):
    ob = grid(name, size, n, terrain_h, 0, cy)
    if ROAD:   # 27/12: el pasto no se reparte sobre el camino: se sacan las caras que caen encima
        import bmesh
        bm_ = bmesh.new(); bm_.from_mesh(ob.data)
        bmesh.ops.delete(bm_, geom=[f for f in bm_.faces if road_mask(f.calc_center_median().x, f.calc_center_median().y) > 0.5], context="FACES")
        bm_.to_mesh(ob.data); bm_.free()
    vg = ob.vertex_groups.new(name="dens")
    for v in ob.data.vertices:
        d = math.hypot(v.co.x, v.co.y + 6)
        w_ = max(0.0, min(1.0, 1.0 - (d - 14) / 55)) ** 1.6
        if ROAD: w_ *= max(0.0, 1.0 - road_mask(v.co.x * 0.88, v.co.y))   # 27/12: el pasto ralea al llegar al camino
        vg.add([v.index], w_, "REPLACE")
    psys = ob.modifiers.new("hair", "PARTICLE_SYSTEM").particle_system
    psys.vertex_group_density = "dens"
    ps = psys.settings
    ps.type = "HAIR"; ps.count = count; ps.use_advanced_hair = True
    ps.render_type = "COLLECTION"; ps.instance_collection = blades; ps.use_collection_pick_random = True
    ps.particle_size = 1.0; ps.size_random = 0.5
    ps.use_rotations = True; ps.rotation_mode = "OB_Y"; ps.rotation_factor_random = 0.06
    ps.hair_length = 1.0; ps.distribution = "RAND"
    ob.show_instancer_for_render = False
    return ob

if not MESH: patch("grass", 150, -20, 90 if not ROAD else 300, int(1100000 * float(os.getenv("SR_GRASS", "1"))))

# ---------------- árboles: tronco con corteza + copa de racimos de hojas reales ----------------
leaf_img = img(PBR + "veg/leafcluster_a.png", alpha=True)
lm, lnt, lnd, lln, lbs = mat("leaves")
lt = lnd.new("ShaderNodeTexImage"); lt.image = leaf_img
lhv = lnd.new("ShaderNodeHueSaturation"); loi = lnd.new("ShaderNodeObjectInfo")
lmr = lnd.new("ShaderNodeMapRange"); lmr.inputs["To Min"].default_value = 0.7; lmr.inputs["To Max"].default_value = 1.15
lln.new(loi.outputs["Random"], lmr.inputs["Value"]); lln.new(lmr.outputs["Result"], lhv.inputs["Value"])
lln.new(lt.outputs["Color"], lhv.inputs["Color"]); lln.new(lhv.outputs["Color"], lbs.inputs["Base Color"])
lln.new(lt.outputs["Alpha"], lbs.inputs["Alpha"])
lbs.inputs["Roughness"].default_value = 0.7
tl = lnd.new("ShaderNodeBsdfTranslucent"); lln.new(lhv.outputs["Color"], tl.inputs["Color"])
lmx = lnd.new("ShaderNodeMixShader"); lmx.inputs["Fac"].default_value = 0.35
lln.new(lbs.outputs["BSDF"], lmx.inputs[1]); lln.new(tl.outputs["BSDF"], lmx.inputs[2])
haze(lnt, lnd, lln, lmx.outputs["Shader"], 80, 900, 0.55)
# la niebla tapa el alfa: se reconecta el alfa dentro de la mezcla
out = lnd["Material Output"]; mix_shader = out.inputs["Surface"].links[0].from_node
tr = lnd.new("ShaderNodeBsdfTransparent"); am = lnd.new("ShaderNodeMixShader")
lln.new(lt.outputs["Alpha"], am.inputs["Fac"]); lln.new(tr.outputs["BSDF"], am.inputs[1]); lln.new(mix_shader.outputs["Shader"], am.inputs[2])
lln.new(am.outputs["Shader"], out.inputs["Surface"])

card = bpy.data.meshes.new("card")
card.from_pydata([(-0.5, 0, -0.5), (0.5, 0, -0.5), (0.5, 0, 0.5), (-0.5, 0, 0.5)], [], [(0, 1, 2, 3)]); card.update()
cuv = card.uv_layers.new(); [setattr(cuv.data[i], "uv", uv) for i, uv in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
card.materials.append(lm)
leafcol = bpy.data.collections.new("leafcards")
cardob = bpy.data.objects.new("cardob", card); leafcol.objects.link(cardob)

bm, bnt, bnd, bln, bbs = mat("bark")
bt = bnd.new("ShaderNodeTexImage"); bt.image = img(PBR + "veg/tree__island_tree_01_branches_diff_1k.jpg")
bco = bnd.new("ShaderNodeTexCoord"); bmp = bnd.new("ShaderNodeMapping"); bmp.inputs["Scale"].default_value = (2, 2, 0.6)
bln.new(bco.outputs["Object"], bmp.inputs["Vector"]); bln.new(bmp.outputs["Vector"], bt.inputs["Vector"])
bt.projection = "BOX"; bt.projection_blend = 0.3
bmul = bnd.new("ShaderNodeMix"); bmul.data_type = "RGBA"; bmul.blend_type = "MULTIPLY"; bmul.inputs["Factor"].default_value = 1.0
bmul.inputs["B"].default_value = (0.42, 0.33, 0.26, 1); bln.new(bt.outputs["Color"], bmul.inputs["A"])
bln.new(bmul.outputs["Result"], bbs.inputs["Base Color"]); bbs.inputs["Roughness"].default_value = 0.9
haze(bnt, bnd, bln, bbs.outputs["BSDF"], 80, 900, 0.55)

def branch_curve(pts, r0, r1, name):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1.0; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        t = i / (len(pts) - 1); sp.points[i].co = (*p, 1); sp.points[i].radius = r0 + (r1 - r0) * t
    cu.materials.append(bm)
    ob = bpy.data.objects.new(name, cu); sc.collection.objects.link(ob); return ob

def tree(x, y, h, k):
    z0 = terrain_h(x, y) - 0.2
    lean = Vector((random.uniform(-0.2, 0.2), random.uniform(-0.2, 0.2), 0))
    trunk = [Vector((x, y, z0)) + lean * (t * t) + Vector((0, 0, h * 0.55 * t)) for t in [i / 6 for i in range(7)]]
    branch_curve([tuple(p) for p in trunk], h * 0.035, h * 0.018, f"trunk{k}")
    top = trunk[-1]; centers = []
    for b in range(6):
        a = b / 6 * math.tau + random.uniform(-0.4, 0.4); up = random.uniform(0.2, 0.45)
        st = trunk[4 + b % 3]; L = h * random.uniform(0.22, 0.32)
        end = st + Vector((math.cos(a) * L, math.sin(a) * L, L * (0.6 + up)))
        mid = (st + end) / 2 + Vector((0, 0, L * 0.1))
        branch_curve([tuple(st), tuple(mid), tuple(end)], h * 0.016, h * 0.006, f"br{k}_{b}")
        centers.append(end)
    centers.append(top + Vector((0, 0, h * 0.2)))
    # copa: varias nubes de racimos alrededor de las puntas de las ramas
    for ci, c in enumerate(centers):
        R = h * random.uniform(0.17, 0.24)
        # 130 láminas con un racimo de hojas, giradas al azar (geometría directa, sin partículas)
        from mathutils import Matrix
        vs, fs, uvl = [], [], []
        for q_ in range(130):
            v = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 0.75))).normalized() * R * random.uniform(0.3, 1.0) ** 0.5
            ctr = c + v; sz = h * 0.19 * random.uniform(0.65, 1.35) / 2
            rot = Matrix.Rotation(random.uniform(0, math.tau), 3, "Z") @ Matrix.Rotation(random.uniform(-1.2, 1.2), 3, "X")
            b0 = len(vs)
            for (px, pz) in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
                vs.append(tuple(ctr + rot @ Vector((px * sz, 0, pz * sz))))
            fs.append((b0, b0 + 1, b0 + 2, b0 + 3)); uvl += [(0, 0), (1, 0), (1, 1), (0, 1)]
        me = bpy.data.meshes.new(f"crown{k}_{ci}"); me.from_pydata(vs, [], fs); me.update()
        uvly = me.uv_layers.new()
        for i_, uvv in enumerate(uvl): uvly.data[i_].uv = uvv
        me.materials.append(lm)
        ob = bpy.data.objects.new(f"crown{k}_{ci}", me); sc.collection.objects.link(ob)

trees = [(-7, -16, 7.5), (6.5, -22, 8.5), (-14, -34, 9), (12, -40, 8), (-3, -58, 9.5), (20, -64, 10), (-24, -70, 9), (3, -95, 10),
         (-40, -110, 11), (35, -120, 10), (-60, -60, 9), (55, -85, 10)]
if ROAD:   # 27/12: árboles a los dos lados del camino, como en el motor (6 a 36 m del centro), y algunos lejos
    rr = random.Random(11); trees = []
    for k in range(34):
        side = 1 if k % 2 else -1
        trees.append((side * (7 + rr.random() * 28), 18 - k * 7.5 - rr.random() * 4, 7 + rr.random() * 4.5))
    for k in range(10):
        side = 1 if k % 2 else -1
        trees.append((side * (45 + rr.random() * 60), -40 - rr.random() * 200, 9 + rr.random() * 4))
if MESH:   # 28/12: árboles afuera de las murallas
    trees = [(-34, -30, 11), (36, -44, 12), (-46, -62, 12), (30, -74, 13), (-28, -84, 12), (52, -20, 11), (-60, -10, 11), (14, -96, 13), (-10, -104, 13)]
if SET == "street":
    trees = [(-9, -116, 11), (8, -124, 12), (-22, -132, 12), (24, -138, 13), (-3, -150, 12), (-40, -120, 12), (40, -110, 12)]
if SET == "square":   # los cuatro árboles de la plaza (como en el motor) y algunos detrás de las casas; x de Blender = -x del motor
    trees = [(23, 14, 7), (-23, 14, 7), (23, -26, 7), (-23, -26, 7), (-34, -58, 13), (16, -62, 13), (44, -50, 12), (-12, -70, 14), (-52, -20, 12), (52, -8, 12)]
for k, (x, y, h) in enumerate(trees):
    tree(x, y, h, k)

# ---------------- 27/12 camino: cercas de madera y fardos de heno ----------------
if ROAD:
    rr = random.Random(23)
    wm, wnt, wnd, wln, wbs = mat("fencewood")
    wt = wnd.new("ShaderNodeTexImage"); wt.image = img(PBR + "wood_diff.jpg"); wt.projection = "BOX"; wt.projection_blend = 0.3
    wco = wnd.new("ShaderNodeTexCoord"); wmp = wnd.new("ShaderNodeMapping"); wmp.inputs["Scale"].default_value = (0.6, 0.6, 0.6)
    wln.new(wco.outputs["Object"], wmp.inputs["Vector"]); wln.new(wmp.outputs["Vector"], wt.inputs["Vector"])
    wmul = wnd.new("ShaderNodeMix"); wmul.data_type = "RGBA"; wmul.blend_type = "MULTIPLY"; wmul.inputs["Factor"].default_value = 1.0
    wmul.inputs["B"].default_value = (0.95, 0.88, 0.8, 1); wln.new(wt.outputs["Color"], wmul.inputs["A"])   # madera gris, a la intemperie
    wln.new(wmul.outputs["Result"], wbs.inputs["Base Color"]); wbs.inputs["Roughness"].default_value = 0.9
    haze(wnt, wnd, wln, wbs.outputs["BSDF"], 80, 900, 0.55)

    def box(vs, fs, c, sx, sy, sz, rz=0.0, rx=0.0):
        from mathutils import Matrix
        R = Matrix.Rotation(rz, 3, "Z") @ Matrix.Rotation(rx, 3, "X"); b0 = len(vs)
        for dx, dy, dz in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
            vs.append(tuple(Vector(c) + R @ Vector((dx * sx, dy * sy, dz * sz))))
        for f_ in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
            fs.append(tuple(b0 + i for i in f_))

    vs, fs = [], []
    for sx_ in (-3.6, 3.6):   # cerca de postes y dos travesaños a cada lado (de y = 30 a -120)
        ys = [30 - i * 2.5 for i in range(61)]
        for y in ys:
            z0 = terrain_h(sx_, y)
            box(vs, fs, (sx_ + rr.uniform(-0.04, 0.04), y, z0 + 0.55), 0.06, 0.06, 0.62, rr.uniform(-0.2, 0.2), rr.uniform(-0.04, 0.04))
        for a, b in zip(ys[:-1], ys[1:]):
            for hgt in (0.55, 0.95):
                z0 = terrain_h(sx_, (a + b) / 2) + hgt + rr.uniform(-0.03, 0.03)
                box(vs, fs, (sx_ + 0.07 * (1 if sx_ > 0 else -1), (a + b) / 2, z0), 0.025, 1.3, 0.05, 0, rr.uniform(-0.02, 0.02))
    me = bpy.data.meshes.new("fence"); me.from_pydata(vs, [], fs); me.update(); me.materials.append(wm)
    ob = bpy.data.objects.new("fence", me); sc.collection.objects.link(ob)

    # fardos redondos de heno acostados en los campos
    hm, hnt, hnd, hln, hbs = mat("hay")
    hco = hnd.new("ShaderNodeTexCoord")
    hwv = hnd.new("ShaderNodeTexWave"); hwv.wave_type = "RINGS"; hwv.inputs["Scale"].default_value = 6; hwv.inputs["Distortion"].default_value = 6
    hwv.inputs["Detail"].default_value = 3; hln.new(hco.outputs["Generated"], hwv.inputs["Vector"])
    hns = hnd.new("ShaderNodeTexNoise"); hns.inputs["Scale"].default_value = 40; hns.inputs["Detail"].default_value = 6
    hmp = hnd.new("ShaderNodeMapping"); hmp.inputs["Scale"].default_value = (1, 1, 12); hln.new(hco.outputs["Object"], hmp.inputs["Vector"]); hln.new(hmp.outputs["Vector"], hns.inputs["Vector"])
    hmx = hnd.new("ShaderNodeMath"); hmx.operation = "MULTIPLY"; hln.new(hwv.outputs["Fac"], hmx.inputs[0]); hln.new(hns.outputs["Fac"], hmx.inputs[1])
    hr = hnd.new("ShaderNodeValToRGB"); hr.color_ramp.elements[0].color = (0.22, 0.16, 0.06, 1); hr.color_ramp.elements[1].color = (0.78, 0.62, 0.32, 1)
    hln.new(hmx.outputs["Value"], hr.inputs["Fac"]); hln.new(hr.outputs["Color"], hbs.inputs["Base Color"]); hbs.inputs["Roughness"].default_value = 0.95
    hbump = hnd.new("ShaderNodeBump"); hbump.inputs["Strength"].default_value = 0.6; hln.new(hns.outputs["Fac"], hbump.inputs["Height"]); hln.new(hbump.outputs["Normal"], hbs.inputs["Normal"])
    haze(hnt, hnd, hln, hbs.outputs["BSDF"], 80, 900, 0.55)
    for k in range(9):
        side = 1 if k % 2 else -1
        x = side * (10 + rr.random() * 22); y = 8 - k * 13 - rr.random() * 6
        for n in range(1 + int(rr.random() * 2.6)):
            r_ = rr.uniform(0.7, 0.8); L = rr.uniform(1.15, 1.3); yaw = rr.uniform(0, math.pi)
            bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r_, depth=L,
                                                location=(x + n * 1.5 * math.cos(yaw + 1.57), y + n * 1.5 * math.sin(yaw + 1.57), terrain_h(x, y) + r_ - 0.08),
                                                rotation=(math.pi / 2, 0, yaw))
            hb = bpy.context.active_object
            bv = hb.modifiers.new("bv", "BEVEL"); bv.width = 0.12; bv.segments = 4
            for p_ in hb.data.polygons: p_.use_smooth = True
            hb.data.materials.append(hm)

# ---------------- cordillera nevada lejos ----------------
def mtn_h(x, y):
    p = Vector((x / 260, y / 260, 0.5))
    ridge = 0.0; a = 1.0; f = 1.0
    for o in range(6):
        n = 1 - abs(noise.noise(p * f + Vector((o * 3.1, 0, 0))))
        ridge += a * n * n; a *= 0.5; f *= 2.1
    fall = max(0.0, min(1.0, (-y - 720) / 220))
    return ridge * 85 * fall - 10

mtn = grid("mtn", 1600, 260, mtn_h, 0, -800)
mm, mnt, mnd, mln, mbs = mat("rock")
rt = mnd.new("ShaderNodeTexImage"); rt.image = img(PBR + "rock_diff.jpg"); rt.projection = "BOX"; rt.projection_blend = 0.3
mco = mnd.new("ShaderNodeTexCoord"); mmp = mnd.new("ShaderNodeMapping"); mmp.inputs["Scale"].default_value = (0.03, 0.03, 0.03)
mln.new(mco.outputs["Object"], mmp.inputs["Vector"]); mln.new(mmp.outputs["Vector"], rt.inputs["Vector"])
geo = mnd.new("ShaderNodeNewGeometry"); sxyz = mnd.new("ShaderNodeSeparateXYZ"); mln.new(geo.outputs["Position"], sxyz.inputs["Vector"])
nz = mnd.new("ShaderNodeSeparateXYZ"); mln.new(geo.outputs["Normal"], nz.inputs["Vector"])
mns = mnd.new("ShaderNodeTexNoise"); mns.inputs["Scale"].default_value = 0.02; mln.new(geo.outputs["Position"], mns.inputs["Vector"])
hs = mnd.new("ShaderNodeMath"); hs.operation = "MULTIPLY_ADD"; hs.inputs[1].default_value = 60; hs.inputs[2].default_value = 0
mln.new(mns.outputs["Fac"], hs.inputs[0]); add = mnd.new("ShaderNodeMath"); add.operation = "ADD"
mln.new(sxyz.outputs["Z"], add.inputs[0]); mln.new(hs.outputs["Value"], add.inputs[1])
sn = mnd.new("ShaderNodeMapRange"); sn.inputs["From Min"].default_value = 120; sn.inputs["From Max"].default_value = 135
mln.new(add.outputs["Value"], sn.inputs["Value"])
fl = mnd.new("ShaderNodeMapRange"); fl.inputs["From Min"].default_value = 0.45; fl.inputs["From Max"].default_value = 0.7
mln.new(nz.outputs["Z"], fl.inputs["Value"])
snow = mnd.new("ShaderNodeMath"); snow.operation = "MULTIPLY"; mln.new(sn.outputs["Result"], snow.inputs[0]); mln.new(fl.outputs["Result"], snow.inputs[1])
fo = mnd.new("ShaderNodeMapRange"); fo.inputs["From Min"].default_value = 80; fo.inputs["From Max"].default_value = 30
mln.new(add.outputs["Value"], fo.inputs["Value"])
fo2 = mnd.new("ShaderNodeMath"); fo2.operation = "MULTIPLY"; mln.new(fo.outputs["Result"], fo2.inputs[0]); mln.new(fl.outputs["Result"], fo2.inputs[1])
c1 = mnd.new("ShaderNodeMix"); c1.data_type = "RGBA"; c1.inputs["B"].default_value = (0.06, 0.1, 0.05, 1)
mln.new(fo2.outputs["Value"], c1.inputs["Factor"]); mln.new(rt.outputs["Color"], c1.inputs["A"])
c2 = mnd.new("ShaderNodeMix"); c2.data_type = "RGBA"; c2.inputs["B"].default_value = (0.85, 0.88, 0.93, 1)
mln.new(snow.outputs["Value"], c2.inputs["Factor"]); mln.new(c1.outputs["Result"], c2.inputs["A"])
mln.new(c2.outputs["Result"], mbs.inputs["Base Color"]); mbs.inputs["Roughness"].default_value = 0.85
haze(mnt, mnd, mln, mbs.outputs["BSDF"], 150, 1100, 0.7)
mtn.data.materials.append(mm)
mtn.visible_shadow = False


GLOW, FLAMES = [], []
if MESH:
    sys.path.insert(0, HERE); import setmesh
    GLOW, FLAMES = setmesh.build(SET, mat, img, PBR, haze)
    if TOWN: setmesh.cobble([(-9, 9, -90, 30)] if SET == "street" else [(-26, 26, -26, 40)], mat, img, PBR, haze)
TORCH = []
for x, y, z in FLAMES:   # 28/12: cada antorcha alumbra (de noche fuerte, al atardecer apenas)
    pl = bpy.data.lights.new("torch", "POINT"); pl.color = (1.0, 0.5, 0.18); pl.shadow_soft_size = 0.15
    po = bpy.data.objects.new("torch", pl); po.location = (-x + (0.35 if x > 0 else -0.35), z, y + 0.1); sc.collection.objects.link(po); TORCH.append(pl)

# ---------------- cielo y sol según la luz de la toma ----------------
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
wn, wl = w.node_tree.nodes, w.node_tree.links
env = wn.new("ShaderNodeTexEnvironment")
map_ = wn.new("ShaderNodeMapping"); tc = wn.new("ShaderNodeTexCoord")
wl.new(tc.outputs["Generated"], map_.inputs["Vector"]); wl.new(map_.outputs["Vector"], env.inputs["Vector"])
wl.new(env.outputs["Color"], wn["Background"].inputs["Color"])
sun = bpy.data.lights.new("sun", "SUN"); sun.angle = math.radians(1.5)
so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
# (hdr, fuerza del cielo, sol, color del sol, elevación, acimut respecto de la cámara, color de la niebla) — lights.ts
LIGHT = {
    "day": ("sky_day.hdr", 1.0, 3.2, (1.0, 0.96, 0.9), 48, 75, (0.68, 0.78, 0.92)),
    "golden": ("sky_golden.hdr", 1.0, 6.5, (1.0, 0.7, 0.42), 16, 120, (0.62, 0.58, 0.66)),
    "night": ("sky_night.hdr", 1.0, 0.25, (0.6, 0.7, 1.0), 28, 110, (0.05, 0.07, 0.13)),
}
_sky_az = {}

def sky_sun_az(path):
    """acimut (radianes, en coordenadas de la textura) del punto más brillante del cielo HDRI = el sol"""
    if path in _sky_az: return _sky_az[path]
    import numpy as np
    im = env.image; wd, ht = im.size
    px = np.empty(wd * ht * 4, dtype=np.float32); im.pixels.foreach_get(px)
    lum = px.reshape(ht, wd, 4)[..., :3].sum(-1)
    lum[: ht // 2] = 0            # solo la mitad de arriba (la imagen va de abajo hacia arriba en Blender)
    y, x = divmod(int(lum.argmax()), wd)
    _sky_az[path] = (x / wd) * 2 * math.pi
    return _sky_az[path]

def set_light(light, fwd_b):
    hdr, sky, se, scol, el, az, hz = LIGHT.get(light, LIGHT["day"])
    env.image = bpy.data.images.load(PBR + hdr, check_existing=True); env.image.colorspace_settings.name = "Linear Rec.709"
    if light == "day": sky, se, az, el = 1.15, 4.6, 128, 40   # 28/12: el sol viene de atrás de la cámara (antes, a contraluz: camino y murallas oscuros)
    if MESH and light == "day": az, el, sky = 152, 46, 1.3   # castillo: más de frente, para que las torres no tapen de sombra el muro
    if MESH and light == "golden": az = 138
    if SET == "street" and light == "day": az, el, sky, se = 164, 54, 1.35, 5.2   # calle angosta: a lo largo, para que entre el sol
    if SET == "square" and light == "day": az, el = 140, 44
    if TOWN and light == "golden": az, el, se, scol, sky = 160, 27, 8.0, (1.0, 0.6, 0.3), 0.8   # más alto: las casas tapaban el sol del atardecer
    wn["Background"].inputs["Strength"].default_value = sky
    for n in HAZE_NODES: n.inputs["Color"].default_value = (*hz, 1)
    # sol: como el motor, relativo a la cámara de la toma (girado `az` grados desde adelante, a `el` de altura)
    fa = math.atan2(fwd_b.y, fwd_b.x)
    sa = fa - math.radians(az)          # el motor gira -az alrededor de +y; el cambio de ejes es una rotación: -az alrededor de +z
    d = Vector((math.cos(sa) * math.cos(math.radians(el)), math.sin(sa) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    so.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()   # la lámpara ilumina hacia su -Z
    sun.energy = se; sun.color = scol
    for pl in TORCH: pl.energy = ({"night": 55, "golden": 12} if TOWN else {"night": 260, "golden": 60}).get(light, 0)
    for g_ in GLOW: g_.inputs["Emission Strength"].default_value = ({"night": 2.4, "golden": 1.0} if TOWN else {"night": 6.0, "golden": 1.2}).get(light, 0.0)
    # el sol del cielo HDRI hacia el mismo lado que la lámpara: Cycles lee el equirectangular con
    # u = 0.5 - atan2(y, x) / 2pi del vector ya girado R  ->  R = pi - acimut_lámpara - 2pi*u_sol
    map_.inputs["Rotation"].default_value[2] = (math.pi - sa - sky_sun_az(hdr)) if light != "night" else 0.0
    sc.view_settings.exposure = {"day": 0.55, "golden": 0.9, "night": 0.7 if SET == "street" else 1.0 if TOWN else 1.5 if MESH else 0.9}.get(light, 0.55)

# ---------------- cámara (camAt de spec.ts) ----------------
cam = bpy.data.cameras.new("cam"); cam.sensor_fit = "VERTICAL"; cam.sensor_height = 24.0
co_ = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co_); sc.camera = co_
co_.rotation_mode = "QUATERNION"

def ease_out(u): u = max(0.0, min(1.0, u)); return 1 - (1 - u) ** 3
def lerp3(a, b, t): return [a[i] + (b[i] - a[i]) * t for i in range(3)]

def cam_at(s, f):
    ks = s["cam"]; k0 = ks[0]
    pos, look, fov, since = k0["pos"], k0["look"], k0.get("fov", 36), f - k0["f"]
    cinf = k0.get("cInf", (s.get("dof") or {}).get("cInf", 0)); roll = k0.get("roll", 0)
    for k in ks[1:]:
        if f < k["f"]: break
        u = ease_out((f - k["f"]) / k.get("dur", 14))
        pos = lerp3(pos, k["pos"], u); look = lerp3(look, k["look"], u); fov = fov + (k.get("fov", fov) - fov) * u
        cinf = cinf + (k.get("cInf", cinf) - cinf) * u; roll = roll + (k.get("roll", 0) - roll) * u
        since = f - k["f"]
    creep = min(0.25, 0.015 * (since / 30))
    pos = lerp3(pos, look, creep)
    w_ = 0.025 * math.sin(f / 23 + s["a"])
    sway = roll * 0.18 * math.sin(f / 11 + s["a"]) if roll else 0
    return [pos[0] + w_, pos[1] + 0.6 * w_, pos[2]], look, fov, cinf, roll + sway

B = lambda p: Vector((-p[0], p[2], p[1]))   # three.js (set local) -> Blender

def place_cam(s, f):
    pos, look, fov, cinf, roll = cam_at(s, f - s["a"])
    p, l = B(pos), B(look)
    co_.location = p
    q = (l - p).to_track_quat("-Z", "Y")
    if roll:
        from mathutils import Quaternion
        q = q @ Quaternion((0, 0, 1), math.radians(roll))
    co_.rotation_quaternion = q
    cam.angle_y = math.radians(fov)
    dist = (l - p).length
    if cinf > 0.5:   # desenfoque: el mismo círculo de confusión en el infinito que el motor (px a 1080 de ancho)
        fl = 12.0 / math.tan(math.radians(fov) / 2)            # mm (sensor de 24 mm de alto)
        coc = cinf / 1080 * 13.5                                 # mm en el sensor (13,5 mm de ancho)
        cam.dof.use_dof = True; cam.dof.focus_distance = dist
        cam.dof.aperture_fstop = max(1.2, fl * fl / (coc * max(1.0, dist * 1000 - fl)))
    else:
        cam.dof.use_dof = False
    return (l - p)

# ---------------- 28/12: sombra de los personajes ----------------
# Los personajes son la capa de arriba (Remotion); acá va un cuerpo que la cámara no ve pero que tapa el sol: la sombra cae
# sobre el piso, los escalones y las paredes de Blender, y se mueve con el personaje.
ANIMAL = {"pig": (0.55, 0.45), "dog": (0.45, 0.4), "chicken": (0.22, 0.3), "sheep": (0.55, 0.5), "cow": (0.95, 0.85), "horse": (1.0, 1.0)}
_prox = []

def _proxy(k):
    while len(_prox) <= k:
        parts = []
        for nm in ("torso", "head", "legL", "legR"):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0)
            o_ = bpy.context.active_object; o_.name = f"proxy{len(_prox)}_{nm}"
            o_.visible_camera = False; o_.visible_glossy = False; o_.visible_diffuse = False; o_.visible_transmission = False
            parts.append(o_)
        _prox.append(parts)
    return _prox[k]

def _at(L, f, first=None):
    v = first
    for t, x in L or []:
        if f >= t: v = x
    return v

def place_shadows(s, f):
    fs, n = f - s["a"], 0
    for a in s.get("actors", []):
        if fs < a.get("from", 0) or any(h0 <= fs < h1 for h0, h1 in a.get("hidden", [])): continue
        x, z = a["x"], a["z"]; P = a.get("path")
        if P:
            if fs <= P[0][0]: x, z = P[0][1:]
            elif fs >= P[-1][0]: x, z = P[-1][1:]
            else:
                for p0, p1 in zip(P, P[1:]):
                    if fs <= p1[0]:
                        u = (fs - p0[0]) / max(1, p1[0] - p0[0]); x = p0[1] + (p1[1] - p0[1]) * u; z = p0[2] + (p1[2] - p0[2]) * u; break
        y0, sc_ = a.get("y0", 0), a.get("scale", 1)
        act, body, load = _at(a.get("actAt"), fs, a.get("act")), _at(a.get("bodyAt"), fs, a.get("body")), _at(a.get("carryAt"), fs)
        T, Hd, L1, L2 = _proxy(n); n += 1
        an = ANIMAL.get(a["look"])
        if an:
            shp = [((0, 0, an[1]), (an[0], 0.22, an[1] * 0.42)), ((an[0] * (-1 if a.get("facing") == -1 else 1), 0, an[1] * 1.35), (0.2, 0.16, 0.2)),
                   ((an[0] * 0.6, 0, an[1] * 0.35), (0.07, 0.07, an[1] * 0.4)), ((-an[0] * 0.6, 0, an[1] * 0.35), (0.07, 0.07, an[1] * 0.4))]
        elif act == "fall":
            shp = [((0, 0, 0.2), (0.45, 0.3, 0.2)), ((0.55, 0, 0.25), (0.24, 0.24, 0.24)), ((-0.5, 0.1, 0.08), (0.3, 0.05, 0.05)), ((-0.5, -0.1, 0.08), (0.3, 0.05, 0.05))]
        else:
            w_ = 0.46 if body == "fat" else 0.2
            tw = (0.85, 0.24) if load and load.get("style") == "arms" else (w_, max(0.16, w_ * 0.7))
            shp = [((0, 0, 0.92), (tw[0], tw[1], 0.36)), ((0, 0, 1.42 + (0.45 if load and load.get("style") == "back" else 0)), (0.26, 0.24, 0.26)),
                   ((-0.1, 0, 0.34), (0.035, 0.035, 0.36)), ((0.1, 0, 0.34), (0.035, 0.035, 0.36))]
        for o_, (c, d) in zip((T, Hd, L1, L2), shp):
            o_.location = (-(x + c[0] * sc_), z + c[1] * sc_, y0 + c[2] * sc_); o_.scale = tuple(v * sc_ for v in d)
    for parts in _prox[n:]:
        for o_ in parts: o_.location = (0, 0, -500)

if os.getenv("SR_BL_EXTRA"): exec(open(os.environ["SR_BL_EXTRA"]).read())   # pruebas (personaje 3D)

# ---------------- render ----------------
cfg = json.load(open(sys.argv[1]))
spec = cfg["spec"]
for job in cfg["jobs"]:
    s = spec["shots"][job["shot"]]
    os.makedirs(job["out"], exist_ok=True)
    fwd = None
    for f in job["frames"]:
        outp = os.path.join(job["out"], f"bg_{f:05d}.png")
        if os.path.exists(outp): continue
        if os.getenv("SR_BL_DEADLINE") and time.time() > float(os.environ["SR_BL_DEADLINE"]):
            print("[blender] ⚠️ llegó la hora límite: dejo de renderizar (el resto va con el motor de siempre)", flush=True)
            sys.exit(0)
        d = place_cam(s, f)
        if fwd is None:
            c0 = cam_at(s, 0); fwd = B(c0[1]) - B(c0[0]); fwd.z = 0; fwd.normalize()
            set_light(s["light"], fwd)
        place_shadows(s, f)
        if "extra_frame" in globals(): extra_frame(s, f)
        sc.render.filepath = outp
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[blender] toma {job['shot']} cuadro {f}: {time.time() - t0:.1f} s", flush=True)
