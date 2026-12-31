import bpy,math
from mathutils import Vector as V
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def mat(n,c,me=0,ro=.6,em=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Metallic'].default_value=me;b.inputs['Roughness'].default_value=ro
    if em:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=em
    return m
RED=mat('qizil',(.62,.02,.025),0,.42);SL=mat('chana',(.5,.008,.015),.25,.22);GO=mat('tilla',(1,.62,.2),1,.22);WH=mat('oq',(.92,.92,.95),0,.8);SK=mat('teri',(.85,.48,.33),0,.6);BR=mat('jun',(.30,.145,.06),0,.75);BD=mat('jun2',(.55,.36,.2),0,.8);AN=mat('shox',(.62,.42,.2),0,.6);DK=mat('qora',(.02,.018,.02),0,.35);NO=mat('burun',(1,.05,.03),0,.3,6);SA=mat('qop',(.55,.33,.08),0,.7);GR=mat('yashil',(.02,.3,.1),0,.4)
G=[]
def obj(n,d,m):
    o=bpy.data.objects.new(n,d);sc.collection.objects.link(o)
    d.materials.clear();d.materials.append(m);G.append(o);return o
def ball(c,s,m,seg=20):
    import bmesh;me=bpy.data.meshes.new('b');b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=seg,v_segments=seg//2+2,radius=1);b.to_mesh(me);b.free();o=obj('b',me,m);o.location=c;o.scale=s if hasattr(s,'__len__') else (s,)*3;return o
def tube(P,R,m,smooth=True,res=3):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=1;cu.bevel_resolution=res;cu.use_fill_caps=True;cu.resolution_u=5
    sp=cu.splines.new('NURBS' if smooth else 'POLY');sp.points.add(len(P)-1)
    for i,p in enumerate(P):sp.points[i].co=(*p,1);sp.points[i].radius=R[i] if hasattr(R,'__len__') else R
    if smooth:sp.use_endpoint_u=True;sp.order_u=min(4,len(P))
    return obj('t',cu,m)
def meta(E,m,res=.07):
    mb=bpy.data.metaballs.new('m%d'%len(G));mb.resolution=res;mb.threshold=.3;o=bpy.data.objects.new('mb%d'%len(G),mb);sc.collection.objects.link(o)
    for c,s in E:
        e=mb.elements.new();e.type='ELLIPSOID';e.co=c;k=max(s);e.radius=k*1.45;e.size_x,e.size_y,e.size_z=[x/k for x in s]
    bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o)
    return obj('mm',me,m)
def box(c,s,m,rot=0,bv=.04):
    import bmesh;me=bpy.data.meshes.new('q');b=bmesh.new();bmesh.ops.create_cube(b,size=1)
    for v in b.verts:v.co=V((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    bmesh.ops.bevel(b,geom=b.edges[:],offset=bv,segments=2,affect='EDGES');b.to_mesh(me);b.free();o=obj('q',me,m);o.location=c;o.rotation_euler=(0,rot*.4,rot);return o
def join(name):
    global G
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();by={}
    import bmesh
    for o in G:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world);by.setdefault(o.data.materials[0].name,[]).append(me)
    for o in G:bpy.data.objects.remove(o)
    G=[];e=bpy.data.objects.new(name,None);sc.collection.objects.link(e)
    for mn,ms in by.items():
        b=bmesh.new()
        for m in ms:b.from_mesh(m)
        n=bpy.data.meshes.new(name+'_'+mn);b.to_mesh(n);b.free();n.materials.clear();n.materials.append(bpy.data.materials[mn])
        for p in n.polygons:p.use_smooth=True;p.material_index=0
        n.set_sharp_from_angle(angle=.9);o=bpy.data.objects.new(n.name,n);sc.collection.objects.link(o);o.parent=e
    return e
# ---------- chana (+X oldinga)
prof=[(-1.75,.62),(-1.95,1.2),(-2.12,1.95),(-1.95,2.15),(-1.72,1.98),(-1.55,1.45),(-1.15,1.12),(-.2,1.02),(.55,1.05),(1.05,1.25),(1.42,1.72),(1.72,1.98),(1.98,1.85),(1.98,1.55),(1.72,1.5),(1.55,1.1),(1.2,.7),(.6,.5),(-1.1,.48)]
def smooth(P,k=3):
    for _ in range(k):
        Q=[]
        for i in range(len(P)):
            a,b=P[i],P[(i+1)%len(P)];Q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        P=Q
    return P
Pp=smooth(prof,2)
cu=bpy.data.curves.new('s','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=.62;cu.bevel_depth=.07;cu.bevel_resolution=3
sp=cu.splines.new('POLY');sp.points.add(len(Pp)-1)
for i,p in enumerate(Pp):sp.points[i].co=(p[0],p[1],0,1)
sp.use_cyclic_u=True;o=obj('s',cu,SL);o.rotation_euler=(math.pi/2,0,0)
for y in(-.72,.72):
    tube([(a,y,b) for a,b in Pp[::2]]+[(Pp[0][0],y,Pp[0][1])],.045,GO,False,2)
    tube([(-2.1,y*.95,.12),(-1.2,y*.95,.02),(.8,y*.95,.02),(1.9,y*.95,.12),(2.65,y*.95,.55),(2.75,y*.95,1.05),(2.35,y*.95,1.2),(2.2,y*.95,.92),(2.4,y*.95,.82)],.055,GO)
    for x in(-1.2,0,1.1):tube([(x,y*.95,.03),(x+.1,y*.95,.55)],.045,GO)
    for x,z,q in((-.9,.8,.13),(-.3,.77,.1),(.3,.77,.13),(.85,.85,.1)):ball((x,y*1.02,z),(q,.04,q),GO,12)
# qop va sovg'alar
meta([((-1.15,0,1.9),(.72,.66,.78)),((-1.25,0,2.6),(.36,.34,.3)),((-1.0,.3,1.6),(.5,.45,.45))],SA,.12);tube([(-1.3,0,2.62),(-1.32,.05,2.9),(-1.45,.1,3.05)],[.2,.13,.26],SA)
b=ball((-1.29,0,2.74),(.24,.24,.06),GO,14)
box((-.72,-.38,1.62),(.4,.4,.42),GR,.4);box((-.72,-.38,1.62),(.43,.1,.45),GO,.4,.01);box((-1.62,.32,2.35),(.38,.38,.36),RED,.8);box((-1.62,.32,2.35),(.41,.09,.39),WH,.8,.01)
# Qorbobo
meta([((.18,0,1.55),(.56,.56,.6)),((.12,0,2.0),(.42,.48,.45)),((.62,.24,1.35),(.42,.2,.2)),((.62,-.24,1.35),(.42,.2,.2))],RED,.09)
for y in(-1,1):
    tube([(.15,.42*y,2.12),(.42,.6*y,1.85),(.85,.4*y,1.98)],[.19,.17,.14],RED);ball((.9,.38*y,2.0),(.15,.15,.15),WH,12);ball((1.04,.36*y,2.03),(.13,.12,.12),DK,12)
    ball((1.1,.24*y,1.32),(.2,.15,.22),DK,12)
a=ball((.2,0,1.52),(.585,.585,.075),DK);ball((.76,0,1.52),(.06,.13,.1),GO,12)
ball((.2,0,2.62),(.29,.28,.31),SK);ball((.48,0,2.6),(.07,.075,.065),SK,12)
for y in(-1,1):ball((.44,.1*y,2.7),(.03,.035,.045),DK,8);ball((.44,.12*y,2.8),(.05,.08,.03),WH,8);ball((.47,.09*y,2.52),(.07,.12,.055),WH,10);ball((.42,.16*y,2.57),(.06,.06,.05),SK,8)
meta([((.42,0,2.36),(.2,.27,.22)),((.44,0,2.12),(.16,.2,.22)),((.25,.2,2.42),(.17,.12,.2)),((.25,-.2,2.42),(.17,.12,.2)),((.42,0,1.95),(.1,.1,.14))],WH,.06)
tube([(.18,0,2.82),(.12,0,3.1),(-.05,.02,3.3),(-.32,.06,3.28),(-.48,.08,3.05)],[.31,.24,.16,.09,.05],RED);ball((-.5,.08,2.98),.12,WH,14)
import bmesh
for i in range(18):
    q=i/18*2*math.pi;ball((.18+.3*math.cos(q),.3*math.sin(q),2.82),.085,WH,8)
join('chana')
# ---------- bug'u
E=[((0,0,1.55),(.66,.34,.4)),((-.45,0,1.6),(.4,.33,.38)),((.5,0,1.62),(.38,.31,.42)),((.88,0,2.0),(.2,.17,.32)),((1.05,0,2.4),(.17,.15,.28)),((1.28,0,2.72),(.25,.16,.19)),((1.56,0,2.63),(.19,.12,.12)),((-.55,.2,1.32),(.22,.13,.32)),((-.55,-.2,1.32),(.22,.13,.32)),((.52,.19,1.3),(.18,.11,.28)),((.52,-.19,1.3),(.18,.11,.28))]
meta(E,BR,.09);meta([((.62,0,1.55),(.26,.24,.34)),((.88,0,1.78),(.16,.16,.24))],BD,.09)
ball((1.75,0,2.66),.085,NO,12)
for y in(-1,1):
    ball((1.36,.135*y,2.8),(.04,.03,.045),DK,8);tube([(1.13,.1*y,2.86),(1.02,.28*y,2.98),(.94,.36*y,2.94)],[.05,.075,.015],BR)
    tube([(1.18,.07*y,2.9),(1.08,.2*y,3.2),(.92,.36*y,3.5),(.98,.42*y,3.85)],[.045,.04,.034,.014],AN);tube([(1.06,.23*y,3.24),(1.25,.3*y,3.42),(1.32,.32*y,3.62)],[.035,.028,.01],AN);tube([(.94,.35*y,3.48),(.74,.42*y,3.66),(.7,.44*y,3.85)],[.03,.024,.01],AN);tube([(1.13,.13*y,3.05),(1.38,.16*y,3.14)],[.03,.01],AN)
tube([(-.92,0,1.72),(-1.08,0,1.86),(-1.12,0,2.0)],[.09,.08,.02],BD)
R=[(.8*0+.62+.27*0,.38*math.cos(q),1.62+.46*math.sin(q)) for q in [i/16*2*math.pi for i in range(17)]];tube(R,.045,RED,False,2)
for i in range(1,16,2):ball(R[i],.06,GO,8)
tube([(.62,.36,1.62),(-.95,.38,1.6)],.03,RED,False,2);tube([(.62,-.36,1.62),(-.95,-.38,1.6)],.03,RED,False,2)
join('bugu')
for n,x,y in(('ol1',.52,.19),('ol2',.52,-.19),('or1',-.55,.2),('or2',-.55,-.2)):
    f=n[0:2]=='ol'
    P=[(0,0,.1),(.1 if f else -.08,0,-.35),(-.02 if f else -.2,0,-.75),(-.1 if f else -.1,0,-1.12)]
    tube([V(p)+V((0,0,0)) for p in P],[.15,.1,.055,.05],BR);tube([P[3],(P[3][0]+.06,0,-1.26)],[.055,.075],DK)
    e=join(n);e.location=(x,y,1.25)
# ---------- harflar (ramz yozuvi)
F='/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf';import os
fo=bpy.data.fonts.load(F if os.path.exists(F) else '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf');KO=mat('kok_harf',(.015,.03,.42),.3,.25)
for t in('GURLAN','TUMANI'):
    for i,ch in enumerate(t):
        cu=bpy.data.curves.new('h','FONT');cu.body=ch;cu.font=fo;cu.size=1;cu.align_x='CENTER';cu.extrude=.11;cu.bevel_depth=.015;cu.bevel_resolution=1;cu.resolution_u=4;o=obj('h',cu,KO);o.rotation_euler=(math.pi/2,0,0);join(f'{t}{i}')
tot=0
for o in bpy.data.objects:
    if o.type=='MESH':tot+=len(o.data.polygons)
print('POLI',tot)
bpy.ops.export_scene.gltf(filepath='santa.glb',export_format='GLB',export_yup=True,export_texcoords=False,export_animations=False)
