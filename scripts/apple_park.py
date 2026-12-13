"""Stylized campus ring for Three.js. Local units match the island grid."""
from pathlib import Path
import bpy as b, math as m,random
b.ops.wm.read_factory_settings(use_empty=True)
random.seed(54)
mats={}
def finish(key):
    o=b.context.object
    if key not in mats:
        mat=b.data.materials.new(key)
        mat.diffuse_color=[(int(key[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
        mats[key]=mat
    o.data.materials.append(mats[key])
def block(x,y,z,w,d,h,col,a=0):
    b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(0,0,a))
    b.context.object.scale=(w,d,h)
    finish(col)
def ring(r,w,z,h,col):
    verts=[];faces=[]
    for j in range(80):
        a=j*m.pi/40
        for rad,top in [(r-w/2,z),(r+w/2,z),(r+w/2,z+h),(r-w/2,z+h)]:
            verts.append((rad*m.cos(a),rad*m.sin(a),top))
        for k in range(4):
            u=j*4+k;v=j*4+(k+1)%4
            faces.append((u,(u+4)%320,(v+4)%320,v))
    mesh=b.data.meshes.new("Annulus")
    mesh.from_pydata(verts,[],faces)
    ob=b.data.objects.new("Ring",mesh)
    b.context.scene.collection.objects.link(ob);b.context.view_layer.objects.active=ob
    finish(col)
ring(.79,.335,.035,.419,'236080')
for j in range(5):ring(.79,.388,.026+j*.107,.021,'eff4f3')
ring(.79,.408,.476,.025,'ffffff')
ring(.79,.275,.501,.009,'264e69')
ring(.79,.012,.51,.006,'95bad0')
for j in range(64):
    a=j*m.pi/32
    for r in [.621,.96]:
        block(r*m.cos(a),r*m.sin(a),.246,.011,.016,.432,'9dd0dc',a)
    block(.79*m.cos(a),.79*m.sin(a),.511,.277,.009,.005,'aac7cc',a)
ring(.414,.052,.019,.01,'f2dfb0')
for j in range(36):
    a=j*2.4;r=random.choice([.29,.515,.54])
    x,y=r*m.cos(a),r*m.sin(a)
    block(x,y,.07,.019,.019,.14,'78463b')
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=random.uniform(.046,.088),location=(x,y,.14))
    finish(random.choice(['197952','46ad59','8fbe3e']))
b.ops.mesh.primitive_cylinder_add(vertices=32,radius=.19,depth=.027,location=(.03,.02,.019))
b.context.object.scale.y=.7
finish('42c6d8')
b.ops.object.select_all(action='SELECT')
b.ops.object.join()
b.context.scene.cursor.location=(0,0,0)
b.ops.object.origin_set(type='ORIGIN_CURSOR')
b.context.object.name="Apple Park"
base=Path(__file__).resolve().parents[1]
b.ops.wm.save_as_mainfile(filepath=str(base/'output/ApplePark.blend'))
b.ops.export_scene.gltf(filepath=str(base/'public/models/ApplePark.glb'),export_format='GLB',export_animations=False)
