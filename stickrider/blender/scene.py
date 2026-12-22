"""Prueba StickRider en Blender (Cycles): campo de día con pasto 3D, árboles, cordillera y un personaje dibujado.
uso: python3 scene.py RES_X SAMPLES FRAME_A FRAME_B OUT_PREFIX"""
import bpy, math, random, sys, os
from mathutils import Vector, noise

RX, SAMPLES, FA, FB, OUT = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
HERE = os.path.dirname(os.path.abspath(__file__))
PBR = os.path.join(HERE, "..", "public", "pbr") + "/"
CHAR = os.getenv("SR_CHAR", "/tmp/sr_char/k0000.png")
N = 150
random.seed(7)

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
sc.frame_start, sc.frame_end = 1, N
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = 0.55
sc.render.image_settings.file_format = "PNG"

def img(path, alpha=False, colorspace="sRGB"):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = colorspace
    if alpha: im.alpha_mode = "STRAIGHT"
    return im

def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; return m, nt, nt.nodes, nt.links, nt.nodes["Principled BSDF"]

# ---------------- cielo + sol ----------------
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
wn, wl = w.node_tree.nodes, w.node_tree.links
env = wn.new("ShaderNodeTexEnvironment"); env.image = img(PBR + "sky_day.hdr", colorspace="Linear Rec.709")
map_ = wn.new("ShaderNodeMapping"); tc = wn.new("ShaderNodeTexCoord")
wl.new(tc.outputs["Generated"], map_.inputs["Vector"]); wl.new(map_.outputs["Vector"], env.inputs["Vector"])
map_.inputs["Rotation"].default_value[2] = math.radians(200)
wl.new(env.outputs["Color"], wn["Background"].inputs["Color"]); wn["Background"].inputs["Strength"].default_value = 1.0
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 3.2; sun.angle = math.radians(1.5); sun.color = (1.0, 0.96, 0.9)
so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(50), 0, math.radians(-35))

HAZE = (0.68, 0.78, 0.92)

def haze(nt, nodes, links, shader_out, start, end, amt=0.85):
    """niebla de distancia: mezcla el shader con un color de cielo según la distancia a la cámara"""
    cd = nodes.new("ShaderNodeCameraData")
    mr = nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = start; mr.inputs["From Max"].default_value = end
    mr.inputs["To Max"].default_value = amt
    links.new(cd.outputs["View Distance"], mr.inputs["Value"])
    em = nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*HAZE, 1); em.inputs["Strength"].default_value = 1.0
    mx = nodes.new("ShaderNodeMixShader")
    links.new(mr.outputs["Result"], mx.inputs["Fac"]); links.new(shader_out, mx.inputs[1]); links.new(em.outputs["Emission"], mx.inputs[2])
    links.new(mx.outputs["Shader"], nodes["Material Output"].inputs["Surface"])

# ---------------- terreno: llano en el centro, lomas alrededor ----------------
def terrain_h(x, y):
    d = math.hypot(x, y + 20)
    k = max(0.0, min(1.0, (d - 35) / 90))
    h = (noise.noise(Vector((x / 70, y / 70, 0.3))) * 0.5 + 0.5) * 26 + noise.noise(Vector((x / 22, y / 22, 1.7))) * 4
    return k * k * h + noise.noise(Vector((x / 9, y / 9, 4.1))) * 0.15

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

ground = grid("ground", 700, 220, terrain_h, 0, -250)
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
ln.new(mul.outputs["Result"], bs.inputs["Base Color"])
nm = nd.new("ShaderNodeNormalMap"); ln.new(txn.outputs["Color"], nm.inputs["Color"]); ln.new(nm.outputs["Normal"], bs.inputs["Normal"])
bs.inputs["Roughness"].default_value = 0.95
haze(nt, nd, ln, bs.outputs["BSDF"], 80, 900, 0.55)
ground.data.materials.append(m)

# ---------------- pasto 3D: hojas curvas de verdad, instanciadas ----------------
blades = bpy.data.collections.new("blades")
gm, gnt, gnd, gln, gbs = mat("blade")
grad = gnd.new("ShaderNodeTexCoord"); sep = gnd.new("ShaderNodeSeparateXYZ"); gln.new(grad.outputs["UV"], sep.inputs["Vector"])
gr = gnd.new("ShaderNodeValToRGB"); gr.color_ramp.elements[0].color = (0.05, 0.11, 0.02, 1); gr.color_ramp.elements[1].color = (0.35, 0.52, 0.12, 1)
gln.new(sep.outputs["Y"], gr.inputs["Fac"])
oi = gnd.new("ShaderNodeObjectInfo"); hv = gnd.new("ShaderNodeHueSaturation")
gln.new(gr.outputs["Color"], hv.inputs["Color"])
rmp = gnd.new("ShaderNodeMapRange"); rmp.inputs["To Min"].default_value = 0.75; rmp.inputs["To Max"].default_value = 1.2
gln.new(oi.outputs["Random"], rmp.inputs["Value"]); gln.new(rmp.outputs["Result"], hv.inputs["Value"])
gln.new(hv.outputs["Color"], gbs.inputs["Base Color"])
gbs.inputs["Roughness"].default_value = 0.6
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

def patch(name, size_x, size_y, cy, n, count, cut=None):
    ob = grid(name, max(size_x, size_y), n, terrain_h, 0, cy)
    ob.location.z = 0.0
    ps = ob.modifiers.new("hair", "PARTICLE_SYSTEM").particle_system.settings
    ps.type = "HAIR"; ps.count = count; ps.use_advanced_hair = True
    ps.render_type = "COLLECTION"; ps.instance_collection = blades; ps.use_collection_pick_random = True
    ps.particle_size = 1.0; ps.size_random = 0.5
    ps.use_rotations = True; ps.rotation_mode = "OB_Y"; ps.rotation_factor_random = 0.06
    ps.hair_length = 1.0; ps.distribution = "RAND"
    ob.show_instancer_for_render = False
    return ob

GS = float(os.getenv("GS", "1"))
patch("grass_near", 30, 30, -9, 30, int(380000 * GS))
patch("grass_mid", 80, 80, -45, 40, int(420000 * GS))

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
for k, (x, y, h) in enumerate(trees):
    tree(x, y, h, k)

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

# ---------------- personaje dibujado: lámina con la secuencia de cuadros ----------------
SU = 0.00216
cm, cnt, cnd, cln, cbs = mat("char")
cimg = img(CHAR, alpha=True); cimg.source = "SEQUENCE"
ct = cnd.new("ShaderNodeTexImage"); ct.image = cimg
ct.image_user.frame_duration = N; ct.image_user.frame_start = 1; ct.image_user.frame_offset = -1; ct.image_user.use_auto_refresh = True
cnd.remove(cbs)
em = cnd.new("ShaderNodeEmission"); cln.new(ct.outputs["Color"], em.inputs["Color"]); em.inputs["Strength"].default_value = 1.25
df = cnd.new("ShaderNodeBsdfDiffuse"); cln.new(ct.outputs["Color"], df.inputs["Color"])
lp = cnd.new("ShaderNodeLightPath")
# a la cámara: emisión (colores planos del dibujo); a la luz y a los rebotes: difuso (sombra con la forma del dibujo)
sw = cnd.new("ShaderNodeMixShader"); cln.new(lp.outputs["Is Camera Ray"], sw.inputs["Fac"]); cln.new(df.outputs["BSDF"], sw.inputs[1]); cln.new(em.outputs["Emission"], sw.inputs[2])
ctr = cnd.new("ShaderNodeBsdfTransparent"); am2 = cnd.new("ShaderNodeMixShader")
cln.new(ct.outputs["Alpha"], am2.inputs["Fac"]); cln.new(ctr.outputs["BSDF"], am2.inputs[1]); cln.new(sw.outputs["Shader"], am2.inputs[2])
cln.new(am2.outputs["Shader"], cnd["Material Output"].inputs["Surface"])
cme = bpy.data.meshes.new("charm")
wq, hq = 600 * SU / 2, 1000 * SU; base = -(1000 - 975) * SU
cme.from_pydata([(-wq, 0, base), (wq, 0, base), (wq, 0, base + hq), (-wq, 0, base + hq)], [], [(0, 1, 2, 3)]); cme.update()
cuv2 = cme.uv_layers.new(); [setattr(cuv2.data[i], "uv", uv) for i, uv in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
cme.materials.append(cm)
ch = bpy.data.objects.new("king", cme); sc.collection.objects.link(ch)
ch.visible_shadow = True
WALK = int(N * 0.62)
ch.location = (0, -3.2, terrain_h(0, -3.2)); ch.keyframe_insert("location", frame=1)
ch.location = (0, -0.4, terrain_h(0, -0.4)); ch.keyframe_insert("location", frame=WALK)
for fc in ch.animation_data.action.fcurves if hasattr(ch.animation_data.action, "fcurves") else []:
    for kp in fc.keyframe_points: kp.interpolation = "LINEAR"

# ---------------- cámara 9:16, se acerca despacio, foco en el personaje ----------------
cam = bpy.data.cameras.new("cam"); cam.sensor_fit = "VERTICAL"; cam.angle_y = math.radians(40)
cam.dof.use_dof = True; cam.dof.focus_object = ch; cam.dof.aperture_fstop = 7.0
co_ = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co_); sc.camera = co_
tgt = bpy.data.objects.new("tgt", None); sc.collection.objects.link(tgt)
con = co_.constraints.new("TRACK_TO"); con.target = tgt; con.track_axis = "TRACK_NEGATIVE_Z"; con.up_axis = "UP_Y"
co_.location = (0.4, 5.5, 1.55); co_.keyframe_insert("location", frame=1)
co_.location = (0.15, 3.2, 1.45); co_.keyframe_insert("location", frame=N)
tgt.location = (0, -2.5, 1.15); tgt.keyframe_insert("location", frame=1)
tgt.location = (0, -0.4, 1.25); tgt.keyframe_insert("location", frame=N)

if os.getenv("DBG"):
    cam.dof.use_dof = False
    co_.constraints.clear(); co_.animation_data_clear(); tgt.animation_data_clear()
    x, y, z, tx_, ty, tz = map(float, os.getenv("DBG").split(","))
    co_.location = (x, y, z); tgt.location = (tx_, ty, tz); co_.constraints.new("TRACK_TO").target = tgt
    co_.constraints[0].track_axis = "TRACK_NEGATIVE_Z"; co_.constraints[0].up_axis = "UP_Y"
# ---------------- render ----------------
import time
for f in range(FA, FB + 1):
    sc.frame_set(f)
    sc.render.filepath = f"{OUT}{f:04d}.png"
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[blender] cuadro {f}: {time.time() - t0:.1f} s", flush=True)
