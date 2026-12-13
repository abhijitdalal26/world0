"""Stylized island miniatures, in the same scene units as src/starbase.ts."""
from pathlib import Path
import bpy as b
from math import sin, cos, pi
from mathutils import Vector
base=Path(__file__).resolve().parents[1]
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
silver='c4d3df'
white='f3fafb'
dark='202b39'
ink='111d29'
steel='738494'
gold='e49327'
verts=[];faces=[];colors=[]
def face(c,*ps):
    start=len(verts)
    verts.extend(ps)
    faces.append(tuple(range(start,len(verts))))
    colors.extend([tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,)]*len(ps))
def panel(points,c):
    for seq in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        face(c,*(points[k] for k in seq))
def box(x,y,z,w,d,h,c):
    panel([(x+a*w/2,y+l*d/2,z+t*h/2) for t in [-1,1] for a,l in [(-1,-1),(1,-1),(1,1),(-1,1)]],c)
def shell(lo,hi,r,R,c,tiles=False):
    def p(j,rad,z):
        a=j*pi/16
        return (rad*cos(a),rad*sin(a),z)
    for j in range(32):
        shade=c
        if tiles and 10<=j<24:
            shade=dark if j%4 else ink
        elif c==silver:
            shade=[silver,'b1c4d1','ebf3f8','d2e2ee','b4c7d8','a6bdcf','a6b6c3','c3d4dc'][j%8]
        face(shade,p(j,r,lo),p(j+1,r,lo),p(j+1,R,hi),p(j,R,hi))
def finish(name):
    me=b.data.meshes.new(name)
    me.from_pydata(verts,[],faces);me.update()
    attr=me.color_attributes.new('Color','BYTE_COLOR','POINT')
    for a,c in zip(attr.data,colors):a.color=c
    mat=b.data.materials.new(name+' finish');mat.use_nodes=True
    nodes=mat.node_tree
    col=nodes.nodes.new('ShaderNodeVertexColor');col.layer_name='Color'
    shader=nodes.nodes.get('Principled BSDF')
    shader.inputs['Metallic'].default_value=.23
    shader.inputs['Roughness'].default_value=.38
    nodes.links.new(col.outputs[0],shader.inputs['Base Color'])
    me.materials.append(mat)
    obj=b.data.objects.new(name,me)
    b.context.collection.objects.link(obj)
    verts.clear();faces.clear();colors.clear()
    return obj
for ship in [True,False]:
    height=1.13 if ship else 1.92
    shell(0,height,.19,.19,silver,ship)
    for i in range(1,13 if ship else 22):
        z=i*.087
        shell(z,z+.004,.191,.191,steel,ship)
    for k in [-1,1]:
        face(ink,*[(.19*cos(k*j*pi/16),.19*sin(k*j*pi/16),height if k==1 else 0) for j in range(32)])
    if ship:
        curve=[(1.13,.19),(1.22,.181),(1.3,.16),(1.38,.12),(1.46,.066),(1.515,.016),(1.525,.001)]
        for (z,r),(Z,R) in zip(curve,curve[1:]):shell(z,Z,r,R,silver,True)
        for sign in [-1,1]:
            for z,h,w in [(.02,.48,.16),(.968,.282,.098)]:
                outline=[(.165,z),(.19+w,z+.023),(.19+w,z+h*.37),(.17,z+h)]
                panel([(sign*x,y,u) for y in [-.026,.026] for x,u in outline],dark)
                box(sign*.19,-.031,z+h*.45,.02,.021,h*.84,white)
        for i in range(3):box(.068,-.181,.94+i*.036,.096,.014,.015,ink)
        for j in range(9):box(-.056,-.187,.22+.064*j,.012,.016,.049,steel)
    else:
        for z,h,c in [(0,.093,dark),(.093,.017,white),(1.79,.027,white),(1.817,.095,ink),(1.912,.008,silver)]:
            shell(z,z+h,.194,.194,c)
        for j in range(20):
            a=j*pi/10
            box(.192*cos(a),.192*sin(a),1.866,.018,.018,.098,silver)
        for sign in [-1,1]:
            box(sign*.186,-.04,.92,.021,.034,1.52,white)
            for j in range(8):box(sign*(.2+.021*j),0,1.719,.011,.142,.077,dark)
            for y in [-.068,0,.068]:box(sign*.274,y,1.717,.185,.012,.092,ink)
        for j in range(3):box(0,-.192,1.18+.06*j,.072,.012,.033,ink)
    obj=finish('ShipSkin' if ship else 'BoosterSkin')
    obj.location=(.27,.73,2.21 if ship else .29)
for j in range(8):
    z=.36+j*.363
    box(-.4,.73,z,.481,.513,.031,steel)
    for y in [.484,.982]:box(-.4,y,z+.059,.49,.018,.015,gold)
    for x in [-.628,-.17]:
        for y in [.484,.982]:box(x,y,z+.032,.015,.017,.066,white)
box(-.4,.73,3.335,.46,.43,.135,dark)
box(-.4,.505,3.348,.396,.018,.057,'50b8cb')
box(-.599,.7,3.499,.023,.023,.202,white)
box(-.599,.7,3.611,.035,.035,.035,'eb4723')
finish('TowerTrim')
b.ops.wm.save_as_mainfile(filepath=str(base/'output/Starbase.blend'))
for obj in b.context.scene.objects:obj.location=(0,0,0)
b.ops.export_scene.gltf(filepath=str(base/'public/models/Starbase.glb'),export_format='GLB',export_animations=False)
