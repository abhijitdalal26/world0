"""Build the original static island portrait in Blender 4.5 LTS."""
import bpy as b, math as m, sys
from pathlib import Path
from mathutils import Vector
out=Path(__file__).resolve().parents[1]/'output'/'Elon'
out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
def color(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4])+(1,)
def mat(name,c,metal=0,rough=.35,glow=0):
    a=b.data.materials.new(name)
    a.diffuse_color=color(c)
    a.use_nodes=True
    s=a.node_tree.nodes.get("Principled BSDF")
    for k,v in [('Base Color',color(c)),('Metallic',metal),('Roughness',rough),('Emission Color',color(c)),('Emission Strength',glow)]:
        s.inputs[k].default_value=v
    return a
ivory=mat('Ceramic','f7f4e8',.08,.29)
edge=mat('Cool titanium','91aeba',.55)
navy=mat('Midnight rubber','17283c',.12)
ink=mat('Visor','061829',.36,.22)
orange=mat('Tangerine','ff6327',.13)
gold=mat('Amber','ffb129',.22)
aqua=mat('Light pipes','4cfff0',.1,.24,2)
sea=mat('Ocean','087e83',.28)
def group(name,pt=(0,0,0),parent=None):
    a=b.data.objects.new(name,None)
    scene.collection.objects.link(a)
    a.parent=parent
    a.location=pt
    return a
root=group('Portrait')
def finish(name,material,p,parent,rot=(0,0,0),bevel=0):
    a=b.context.object
    a.name=name
    a.data.materials.append(material)
    a.parent=parent
    a.location=p
    a.rotation_euler=rot
    if bevel:
        mod=a.modifiers.new('Soft edges','BEVEL')
        mod.width=bevel
        mod.segments=3
        mod.harden_normals=True
        a.modifiers.new('Planar normals','WEIGHTED_NORMAL')
    for f in a.data.polygons:f.use_smooth=True
    return a
def box(name,ma,p,d,r=.025,par=root,rot=(0,0,0)):
    b.ops.mesh.primitive_cube_add(size=1)
    b.context.object.dimensions=d
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(name,ma,p,par,rot,r)
def ball(name,ma,p,d,par=root):
    b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10)
    a=finish(name,ma,p,par)
    a.scale=d
    return a
def tube(name,ma,p,r,h,par=root,axis='z'):
    b.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=h)
    return finish(name,ma,p,par,{'z':(0,0,0),'x':(0,m.pi/2,0),'y':(m.pi/2,0,0)}[axis],min(.018,h*.19))
def rod(name,ma,a,c,r,par=root):
    delta=Vector(c)-Vector(a)
    ob=tube(name,ma,(Vector(a)+Vector(c))/2,r,delta.length,par)
    ob.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
    return ob
skin=mat('Apricot','ffb282',0,.64)
hair=mat('Chestnut','522f26',0,.6)
brown=mat('Cocoa','392323')
shirt=mat('Charcoal','242431',0,.65)
denim=mat('Denim','29395a')
pink=mat('Blush','ff7963')
silver=mat('Steel','ced8dc',.65)
def poly(name,ma,points,y,depth,par,r=.02):
    n=len(points)
    v=[(x,y+dy,z) for dy in [0,depth] for x,z in points]
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(v,[],faces); mesh.update()
    a=b.data.objects.new(name,mesh);scene.collection.objects.link(a);a.parent=par;mesh.materials.append(ma)
    mod=a.modifiers.new('Rounded edges','BEVEL');mod.width=r;mod.segments=2
    return a
def stroke(ma,pts,r,par):
    c=b.data.curves.new('Stroke','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3
    sp=c.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for pt,v in zip(sp.bezier_points,pts):pt.co=v;pt.handle_left_type=pt.handle_right_type='AUTO'
    a=b.data.objects.new('Expression',c);scene.collection.objects.link(a);a.parent=par;c.materials.append(ma)
    for p in (pts[0],pts[-1]):ball('End',ma,p,(r,)*3,par)
for s in [-1,1]:
    leg=group('Sneaker',(s*.265,0,0),root);leg.rotation_euler.z=s*.18
    box('Sole',ivory,(0,-.07,.077),(.422,.598,.125),.054,leg)
    box('Shoe',shirt,(0,-.07,.179),(.418,.59,.204),.095,leg)
    box('Jeans',denim,(0,0,.444),(.365,.42,.51),.09,leg,(0,-s*.12,0))
    rod('Sleeve',shirt,(s*.422,0,1.27),(s*.66,-.015,1.055),.206)
    rod('Arm',skin,(s*.65,-.016,1.07),(s*.766,-.117,.903),.141)
    ball('Elbow',skin,(s*.765,-.12,.9),(.14,)*3)
    rod('Forearm',skin,(s*.77,-.12,.9),(s*.61,-.29,.80),.133)
    ball('Hand',skin,(s*.604,-.288,.798),(.152,)*3)
box('Jeans',denim,(0,0,.64),(.824,.56,.344),.135)
box('T-shirt',shirt,(0,0,1.067),(1.065,.732,.823),.2)
tube('Neck',skin,(0,0,1.49),.246,.172)
stroke(ivory,[(.015,-.372,1.01),(.15,-.372,1.105),(.275,-.372,1.148)],.013,root)
poly('Star',ivory,[(.276,1.145),(.31,1.16),(.326,1.215),(.345,1.162),(.392,1.15),(.343,1.132),(.325,1.08),(.31,1.131)],-.38,.015,root,.002)
h=group('Face',(0,0,2.237),root)
h.rotation_euler=(-.17,-.084,.073)
box('Face',skin,(0,0,0),(1.95,1.504,1.606),.456,h)
box('Hair',brown,(0,.189,.32),(2.065,1.407,1.492),.443,h)
for s in [-1,1]:
    ball('Ear',skin,(s*.94,-.125,-.201),(.185,.151,.239),h)
    x=s*.422
    ball('Eye',brown,(x,-.755,-.046),(.097,.043,.151),h)
    ball('Spark',ivory,(x+.027,-.795,.024),(.024,.009,.03),h)
    cheek=ball('Freckles',pink,(s*.587,-.737,-.269),(.144,.02,.075),h);cheek.rotation_euler.z=s*.16
    stroke(hair,[(x-.126,-.76,.219-s*.025),(x,-.763,.271),(x+.126,-.76,.218+s*.025)],.03,h)
    poly('Temple',brown,[(s*.8,.63),(s*1.026,.72),(s*.927,-.036),(s*.859,.265)],-.468,.418,h,.056)
stroke(brown,[(-.14,-.757,-.319),(-.021,-.759,-.322),(.114,-.758,-.278),(.172,-.758,-.213)],.02,h)
for j,pts in enumerate([
[(-.99,.43),(-1.145,.84),(-.834,1.012),(-.48,.88),(-.58,.669)],
[(-.834,.823),(-.917,1.198),(-.448,1.14),(.118,.909),(.057,.608),(-.392,.631)],
[(.292,.62),(.62,1.121),(1.071,.905),(1.105,.73),(.881,.403),(.675,.615)],
[(.062,.725),(.316,1.006),(.421,1.339),(.681,1.083),(.723,.839),(.544,.68)],
[(-.17,.643),(-.35,.983),(-.536,1.144),(-.077,1.331),(.301,1.231),(.506,1.001),(.376,.671),(.164,.583)]
]):
    poly('Quiff',hair if j!=3 else brown,pts,-.632-j*.037,.915,h,.092)
rocket=group('Miniature',(-.547,-.551,.952),root);rocket.rotation_euler.y=-.39
tube('Hull',silver,(0,0,0),.169,.789,rocket)
for z in [-.16,.14]:tube('Band',edge,(0,0,z),.171,.016,rocket)
b.ops.mesh.primitive_cone_add(vertices=16,radius1=.17,radius2=.037,depth=.277)
finish('Nose',silver,(0,0,.529),rocket,bevel=.022)
ball('Tip',ink,(0,0,.653),(.049,.049,.065),rocket)
for s in [-1,1]:
    poly('Fin',shirt,[(s*.147,-.34),(s*.276,-.391),(s*.269,-.173),(s*.146,-.019)],-.044,.088,rocket)
    poly('Fin',shirt,[(s*.149,.32),(s*.245,.281),(s*.192,.476),(s*.116,.515)],-.044,.088,rocket)
tube('Base',shirt,(0,0,-.408),.133,.084,rocket)
ball('Grip',skin,(-.719,-.587,.883),(.126,.129,.149))
ball('Thumb',skin,(-.641,-.69,.946),(.103,.074,.069))
portrait=set(scene.objects)
grass=mat('Grass','8cc949')
sand=mat('Sand','ffdb91')
water=mat('Lagoon','16bfd3',0,.46,.25)
leaf=mat('Pine','18875d')
tube('Beach',sand,(0,0,-.21),2.36,.28)
tube('Lawn',grass,(0,0,-.095),2.165,.19)
box('Water',water,(0,0,-.409),(100,100,.12),0)
for j in range(25):
    a=j*2.4
    box('Wave',ivory,(m.sin(a)*(2.55+j%4*.38),m.cos(a)*(2.55+j%4*.38),-.347),(.232,.043,.009),.004)
for x,y,f in [(-1.62,-.344,.83),(1.46,.53,.93),(1.81,.07,.53),(-1.83,.266,.58),(.97,1.4,.61)]:
    tube('Trunk',hair,(x,y,.153),.047,.307)
    for k in range(3):
        b.ops.mesh.primitive_cone_add(vertices=7,radius1=(.34-.042*k)*f,depth=.553*f)
        tree=finish('Tree',leaf if k!=2 else grass,(x,y,(.485+.2*k)*f),root)
        for p in tree.data.polygons:p.use_smooth=False
scene.world=b.data.worlds.new('Sky')
scene.world.color=(.59,.76,.92)
def point(a,p):a.rotation_euler=(Vector(p)-a.location).to_track_quat('-Z','Y').to_euler()
for p,power,shade in [((-4,-5,7),737,(1,.846,.71)),((4,-4,4),376,(.86,.94,1)),((2,3,6),822,(1,.94,.8))]:
    b.ops.object.light_add(type='AREA',location=p)
    a=b.context.object;a.data.energy=power;a.data.size=4;a.data.color=shade
    point(a,(0,0,1.65))
b.ops.object.camera_add(location=(2.3,-10,5.61))
cam=scene.camera=b.context.object
point(cam,(0,0,1.949))
cam.data.type='ORTHO';cam.data.ortho_scale=5.05
tag=group('Overhead label',(0,1.992,-6),cam)
label=mat('Nameplate','103649',0,.84,.1)
box('Label',label,(0,0,0),(2.083,.477,.15),.075,tag)
poly('Pointer',label,[(-.104,-.212),(0,-.33),(.104,-.212)],0,.045,tag)
b.ops.object.text_add()
title=b.context.object
title.parent=tag;title.location=(0,0,.081)
title.data.body="Elon Musk"
title.data.align_x='CENTER';title.data.align_y='CENTER'
title.data.font=b.data.fonts.load('C:/Windows/Fonts/arialbd.ttf')
title.data.font.pack()
title.data.size=.388
title.data.materials.append(mat('Lettering','ffffff',0,.6,1.45))
for ob in tag.children:ob.visible_shadow=False
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_x=scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.filepath=str(out/'Elon.png')
if '--marker' in sys.argv:
    for ob in scene.objects:
        if ob not in portrait and ob.type in ('MESH','FONT'):ob.hide_render=True
    scene.render.film_transparent=True
    scene.render.resolution_x=384
    scene.render.resolution_y=576
    point(cam,(0,0,1.72))
    cam.data.ortho_scale=3.78
    scene.render.filepath=str(out.parents[1]/'public'/'elon-marker.png')
b.ops.render.render(write_still=True)