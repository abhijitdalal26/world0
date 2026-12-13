"""Stylized survey satellite with articulated-looking panel frames and a dish."""
from pathlib import Path
import bpy as b
from math import pi,sin,cos
from mathutils import Vector
base=Path(__file__).resolve().parents[1]
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
materials={}
def finish(c,bevel=0):
    o=b.context.object
    if c not in materials:
        mat=b.data.materials.new(c);mat.use_nodes=True
        bs=mat.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,)
        bs.inputs['Metallic'].default_value=.16
        bs.inputs['Roughness'].default_value=.34
        materials[c]=mat
    o.data.materials.append(materials[c])
    if bevel:
        mod=o.modifiers.new('Bevel','BEVEL');mod.width=bevel;mod.segments=2
        b.ops.object.modifier_apply(modifier=mod.name)
    return o
def box(x,y,z,w,d,h,c,edge=0):
    b.ops.mesh.primitive_cube_add(location=(x,y,z),size=1)
    b.context.object.dimensions=(w,d,h)
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    finish(c,edge)
def rod(a,q,r,c):
    v=Vector(q)-Vector(a)
    b.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=v.length,location=(Vector(q)+Vector(a))/2,rotation=v.to_track_quat('Z','Y').to_euler())
    finish(c)
white='e0eff7';grey='7d99ac';ink='102646';gold='ed9f27'
box(0,0,0,.93,.77,.86,gold,.074)
for k in [-1,1]:
    box(0,0,k*.41,1.01,.83,.091,white,.023)
    box(k*.49,0,0,.083,.75,.82,grey,.014)
    rod((k*.5,0,0),(k*.99,0,0),.058,white)
    rod((k*.58,0,0),(k*.72,0,0),.111,ink)
    for i in range(3):
        x=k*(1.09+i*.565)
        box(x,0,0,.551,.078,1.17,white,.019)
        for j in range(2):
            for l in range(4):
                box(x+(j-.5)*.249,-.044,(l-1.5)*.274,.234,.024,.256,['294dbc','1c3176','2467be'][(i+j+l)%3])
                box(x+(j-.5)*.249,.044,(l-1.5)*.274,.234,.024,.256,'284995')
    rod((k*.38,0,.45),(k*.49,0,.92),.016,white)
    rod((k*.49,0,.92),(k*.49,0,1),.027,'ff6840')
for j in range(5):box((j-2)*.15,-.396,0,.043,.043,.66,'ffce59')
rod((0,-.39,.12),(0,-.63,.26),.11,ink)
# Concave reflector and its feed.
for j in range(24):
    def v(i,r):
        a=i*pi/12
        return (r*cos(a),-.59-.157*(r/.408)**2+.29*r*sin(a),.26+r*sin(a))
    for lo,hi in [(.001,.195),(.195,.408)]:
        mesh=b.data.meshes.new('Panel')
        mesh.from_pydata([v(j,lo),v(j,hi),v(j+1,hi),v(j+1,lo)],[],[(0,1,2,3)])
        o=b.data.objects.new('Reflector',mesh);b.context.collection.objects.link(o)
        b.context.view_layer.objects.active=o;finish(white if j%3 else 'b5d6e5')
    if j%8==0:rod(v(j,.399),(0,-.99,.39),.012,grey)
rod((0,-.91,.36),(0,-1.04,.405),.069,ink)
rod((0,0,-.4),(0,0,-.65),.23,ink)
rod((0,0,-.65),(0,0,-.72),.2,'52c4de')
b.ops.object.select_all(action='SELECT');b.ops.object.join()
b.ops.object.origin_set(type='ORIGIN_CURSOR')
b.ops.object.transform_apply(location=True,rotation=True,scale=True)
b.context.object.name='Surveyor'
for mat in materials.values():mat.use_backface_culling=False
(base/'output').mkdir(exist_ok=True)
b.ops.wm.save_as_mainfile(filepath=str(base/'output/Satellite.blend'))
b.ops.export_scene.gltf(filepath=str(base/'public/models/Satellite.glb'),export_format='GLB',export_animations=False)
