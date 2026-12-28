import bpy, math
from mathutils import Vector
def _m(name, col, rough=.5, metal=0, sss=0, bump=0, sheen=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(*col,1); b.inputs["Roughness"].default_value=rough; b.inputs["Metallic"].default_value=metal
    if sss: b.inputs["Subsurface Weight"].default_value=sss; b.inputs["Subsurface Radius"].default_value=(.08,.03,.02)
    if sheen: b.inputs["Sheen Weight"].default_value=sheen
    if bump:
        n=m.node_tree.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=bump; bp=m.node_tree.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=.25; bp.inputs["Distance"].default_value=.01
        m.node_tree.links.new(n.outputs["Fac"],bp.inputs["Height"]); m.node_tree.links.new(bp.outputs["Normal"],b.inputs["Normal"])
    return m
SK=_m("k_skin",(.78,.4,.25),.5,sss=.12); VEL=_m("k_velvet",(.2,.004,.012),.85,bump=120); CAPE=_m("k_cape",(.42,.006,.012),.85,bump=90)
FUR=_m("k_fur",(.9,.87,.8),1,bump=60); GOLD=_m("k_gold",(.95,.6,.14),.25,1); RED=_m("k_gem",(.7,.0,.03),.08); WH=_m("k_white",(.95,.95,.95),.15); BK=_m("k_black",(.012,.01,.012),.2)
HAIR=_m("k_hair",(.1,.035,.012),.7,bump=70); MOU=_m("k_mouth",(.16,.01,.015),.5); TNG=_m("k_tng",(.65,.12,.12),.4); BOOT=_m("k_boot",(.06,.03,.02),.35); PANT=_m("k_pant",(.75,.7,.62),.8)
ROOT=bpy.data.objects.new("king",None); sc.collection.objects.link(ROOT); ROOT.location=(0.72,-0.0,0)
def _e(name,parent=ROOT,loc=(0,0,0)):
    o=bpy.data.objects.new(name,None); sc.collection.objects.link(o); o.parent=parent; o.location=loc; return o
def S(loc,sc3,mat_,parent=ROOT,rot=(0,0,0),seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=1); o=bpy.context.active_object; o.parent=parent; o.location=loc; o.scale=sc3; o.rotation_euler=rot
    for p in o.data.polygons: p.use_smooth=True
    o.data.materials.append(mat_); return o
def Tor(loc,R,r,mat_,parent=ROOT,rot=(0,0,0),sc3=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=64,minor_segments=16); o=bpy.context.active_object; o.parent=parent; o.location=loc; o.rotation_euler=rot; o.scale=sc3
    for p in o.data.polygons: p.use_smooth=True
    o.data.materials.append(mat_); return o
def Tube(pts,r,mat_,parent=ROOT,r1=None):
    cu=bpy.data.curves.new("t","CURVE"); cu.dimensions="3D"; cu.bevel_depth=1; cu.bevel_resolution=5; cu.use_fill_caps=True
    sp=cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts)-1)
    for i,p in enumerate(pts):
        b=sp.bezier_points[i]; b.co=p; b.handle_left_type=b.handle_right_type="AUTO"; b.radius=r+((r1 or r)-r)*i/(len(pts)-1)
    cu.materials.append(mat_); o=bpy.data.objects.new("t",cu); sc.collection.objects.link(o); o.parent=parent; return o
# frente = hacia la cámara = +y
BODY=_e("body",loc=(0,0,.52))
S((0,0,.36),(.52,.46,.48),VEL,BODY); S((0,.03,.24),(.56,.5,.36),VEL,BODY)
Tor((0,.03,.2),.555,.045,GOLD,BODY,sc3=(1,.9,1.1))
b=S((0,.5,.2),(.1,.05,.09),GOLD,BODY); S((0,.545,.2),(.05,.03,.045),RED,BODY)
for z,y in((.42,.475),(.56,.43),(.7,.345)): S((0,y,z),(.028,.02,.028),GOLD,BODY)
# capa + armiño
import bmesh
def cape():
    me=bpy.data.meshes.new("cape"); vs=[];fs=[];N=48;M=16
    for j in range(M+1):
        t=j/M
        for i in range(N+1):
            a=math.radians(-20+220*i/N)+math.pi   # abierta adelante
            R=.34+.42*t**.8+.02*math.sin(i*1.3)*t
            vs.append((R*math.cos(a),R*.92*math.sin(a)-.03,.86-1.22*t))
    for j in range(M):
        for i in range(N): k=j*(N+1)+i; fs.append((k,k+1,k+N+2,k+N+1))
    me.from_pydata(vs,[],fs); o=bpy.data.objects.new("cape",me); sc.collection.objects.link(o); o.parent=BODY; me.materials.append(CAPE)
    for p in me.polygons: p.use_smooth=True
    s=o.modifiers.new("s","SOLIDIFY"); s.thickness=.03
    e=[Vector(vs[M*(N+1)+i]) for i in range(0,N+1,4)]; Tube(e,.05,FUR,BODY)
cape()
Tor((0,.0,.83),.27,.085,FUR,BODY,sc3=(1.1,1,1)); 
import random as _r; _r=_r.Random(4)
for i in range(16):
    a=i/16*6.283; S((.3*math.cos(a)*1.08,.3*math.sin(a),.85+.05*_r.uniform(-1,1)),(.016,.016,.03),BK,BODY,seg=12)
HEAD=_e("head",BODY,(0,0,.92))
S((0,0,.3),(.3,.285,.31),SK,HEAD); S((0,.02,.13),(.265,.25,.17),SK,HEAD); S((0,.05,.02),(.21,.19,.09),SK,HEAD)
for s in(-1,1): S((s*.3,0,.29),(.05,.06,.075),SK,HEAD)
S((0,.3,.255),(.062,.062,.055),SK,HEAD)
for s in(-1,1): S((s*.16,.215,.19),(.075,.06,.06),_m("k_cheek",(.88,.38,.29),.5,sss=.2),HEAD)
EY=[];LD=[];BR=[]
for s in(-1,1):
    S((s*.105,.235,.36),(.078,.05,.092),WH,HEAD); EY.append(S((s*.1,.281,.36),(.03,.014,.037),BK,HEAD)); S((s*.092,.293,.375),(.009,.006,.009),WH,HEAD,seg=16)
    LD.append(S((s*.105,.232,.36),(.084,.062,.098),SK,HEAD))
    BR.append(Tube([(s*.04,.292,.49),(s*.11,.29,.525),(s*.19,.245,.49)],.021,HAIR,HEAD,.009))
    Tube([(s*.008,.325,.195),(s*.08,.335,.175),(s*.16,.29,.2),(s*.2,.255,.25)],.034,HAIR,HEAD,.006)
MO=S((0,.258,.115),(.062,.04,.07),MOU,HEAD); S((0,.285,.08),(.04,.02,.022),TNG,HEAD)
for i in range(9): S((_r.uniform(-.24,.24),-.13+_r.uniform(-.1,.02),.36+_r.uniform(-.1,.13)),(.15,.14,.13),HAIR,HEAD)
# corona
CR=_e("crown",HEAD,(0,-.01,.545)); CR.rotation_euler=(math.radians(-6),math.radians(5),0)
def crown():
    me=bpy.data.meshes.new("cr"); N=80; vs=[];fs=[]
    for i in range(N):
        a=i/N*6.2832; u=(i/N*8)%1; top=.1+.13*(1-abs(2*u-1))
        for z,R in((0,.225),(top,.225+.16*top)): vs.append((R*math.cos(a),R*math.sin(a),z))
    for i in range(N): k=2*i; l=2*((i+1)%N); fs.append((k,l,l+1,k+1))
    me.from_pydata(vs,[],fs); o=bpy.data.objects.new("cr",me); sc.collection.objects.link(o); o.parent=CR; me.materials.append(GOLD); m=o.modifiers.new("s","SOLIDIFY"); m.thickness=.02
    Tor((0,0,.012),.23,.022,GOLD,CR); Tor((0,0,.09),.236,.01,GOLD,CR)
    for i in range(8):
        a=(i+.5)/8*6.2832; S((.262*math.cos(a),.262*math.sin(a),.25),(.024,)*3,GOLD,CR,seg=20); S((.242*math.cos(a),.242*math.sin(a),.052),(.02,.02,.024),RED,CR,seg=20)
crown()
# piernas
for s in(-1,1):
    Tube([(s*.17,0,.42),(s*.18,.01,.12)],.085,PANT,ROOT,.07); S((s*.19,.06,.055),(.085,.15,.06),BOOT); Tor((s*.18,.01,.15),.078,.02,FUR)
ARM=[]
for s in(-1,1):
    sh=_e("sh",BODY,(s*.4,.05,.66)); el=_e("el",sh,(s*.13,.08,-.2))
    Tube([(0,0,0),(s*.09,.03,-.09),(s*.13,.08,-.2)],.105,VEL,sh,.08); S((s*.13,.08,-.2),(.083,)*3,VEL,sh)
    Tube([(0,0,0),(-s*.05,.12,.0),(-s*.1,.22,.03)],.08,VEL,el,.075); Tor((-s*.1,.225,.03),.066,.028,FUR,el,rot=(math.radians(90),0,math.radians(s*25)))
    S((-s*.13,.29,.05),(.07,.075,.065),WH if 0 else SK,el)
    for k in range(4): S((-s*(.1+.028*k),.345,.075-.012*k),(.02,.035,.022),SK,el,seg=20)
    S((-s*.075,.29,.105),(.022,.03,.04),SK,el,seg=20); ARM.append((s,sh,el))
SPD=30
def extra_frame(sh_,f):
    place_shadows({**sh_,"actors":[]},f)
    t=(f-T0)/30.0
    br=math.sin(t*2*math.pi*1.1)
    BODY.scale=(1+.015*br,1+.015*br,1-.02*br); BODY.rotation_euler=(0,math.radians(3.5*math.sin(t*2*math.pi*.55)),0)
    HEAD.rotation_euler=(math.radians(4*math.sin(t*5)),math.radians(-5*math.sin(t*2*math.pi*.55+.5)),math.radians(-14*math.sin(t*2.4)))
    ph=t%2.2; bl=1 if .9<ph<1.03 else 0
    for l in LD: l.scale=(.084,.066 if bl else .03,.098)
    for i,b in enumerate(BR): b.location=(0,0,.03+.02*math.sin(t*6))
    op=.5+.5*abs(math.sin(t*9)); MO.scale=(.062-.012*op,.04,.03+.05*op)
    for s,sh,el in ARM:
        up=max(0,min(1,(t-1.1)/.35)); up=up*up*(3-2*up)
        sh.rotation_euler=(math.radians(10*math.sin(t*20)*(1-up)*.25+18*up),math.radians(-s*(88*up+4*math.sin(t*9+s))),0)
        from mathutils import Euler, Quaternion
        el.rotation_mode="QUATERNION"; tgt=sh.rotation_euler.to_quaternion().inverted() @ Euler((math.radians(80),math.radians(s*(14+10*math.sin(t*9))),0)).to_quaternion()
        el.rotation_quaternion=Quaternion().slerp(tgt,up)
    ROOT.location.z=.09*abs(math.sin(max(0,t-1.4)*7)) if t>1.4 else 0
T0=float(os.getenv("K0","30"))
