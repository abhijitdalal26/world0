"""Small static campus models. One vertex-colored mesh per campus."""
from pathlib import Path
import bpy as b, math as m
from mathutils import Vector as V
from math import pi,sin,cos
base=Path(__file__).resolve().parents[1]
b.context.preferences.filepaths.save_version=0
glass='326476';white='e5f4f7';teal='2c9ba3';steel='839fa9'
verts=[];faces=[];colors=[]
def face(col,*pts):
    i=len(verts)
    verts.extend(pts)
    faces.append(tuple(range(i,i+len(pts))))
    colors.extend([tuple((v/255)**2.2 for v in bytes.fromhex(col))+(1,)]*len(pts))
def box(x,y,z,w,d,h,c):
    p=[(x+u*w/2,y+v*d/2,z+l*h/2) for l in [-1,1] for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    for ids in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        face(c,*(p[k] for k in ids))
def export(name):
    b.ops.wm.read_factory_settings(use_empty=True)
    me=b.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    me.update()
    a=me.color_attributes.new('Color','BYTE_COLOR','POINT')
    for c,x in zip(a.data,colors):c.color=x
    mat=b.data.materials.new('Paint')
    mat.use_nodes=True
    nd=mat.node_tree
    node=nd.nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
    nd.links.new(node.outputs[0],nd.nodes.get('Principled BSDF').inputs[0])
    me.materials.append(mat)
    ob=b.data.objects.new(name,me);b.context.scene.collection.objects.link(ob)
    b.context.view_layer.objects.active=ob
    b.ops.wm.save_as_mainfile(filepath=str(base/'output'/(name+'.blend')))
    b.ops.export_scene.gltf(filepath=str(base/'public/models'/(name+'.glb')),export_format='GLB',export_animations=False)
    verts.clear();faces.clear();colors.clear()
def pane(c,a,b,d):
    mid=(a+b+d)/3
    inner=[p.lerp(mid,.066) for p in (a,b,d)]
    face(c,*inner)
    for j,v in enumerate([a,b,d]):face(white,v,[b,d,a][j],inner[(j+1)%3],inner[j])
box(0,0,.064,1.62,1.86,.08,'83b759')
for x,y,r in [(-.447,.354,.397),(.427,.284,.43),(0,-.33,.566)]:
    def pt(i,j):
        a=(i+.5*(j%2))*pi/7;t=-1.14+j*2.7/9
        return V((x+r*cos(a)*cos(t),y+r*sin(a)*cos(t),.1+r*(.905+sin(t))))
    for j in range(9):
        for i in range(14):
            a,q,g,d=pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)
            p=[a,q,g,d] if j%2 else [q,g,d,a]
            for k in (1,2):pane([teal,'65bfc3','438d98','76ccd2'][(j+i+k)%4],p[0],p[k],p[k+1])
box(0,-.833,.183,.369,.253,.182,glass)
box(0,-.842,.285,.42,.295,.038,white)
export('AmazonSpheres')
box(0,0,.266,1.64,1.91,.45,glass)
for i in range(-7,8):
    box(i*.105,0,.27,.016,1.932,.447,white)
    box(0,i*.124,.27,1.656,.016,.447,white)
for u in range(-1,2):
    for v in range(-1,2):
        def roof(i,j):
            x=i/4-1;y=j/4-1
            return V(((2*u+x)*.30,(2*v+y)*.337,.502+.462*(1-abs(x)**1.26)*(1-abs(y)**1.26)))
        for i in range(8):
            for j in range(8):
                face(['24567b','287796','558faa','366883'][(i+2*j+u)%4],roof(i,j),roof(i+1,j),roof(i+1,j+1),roof(i,j+1))
        box(.6*u,.674*v,.954,.122,.133,.034,white)
        box(.6*u,.674*v,.974,.082,.093,.014,'98cfd4')
        box(.6*u,.674*v-.332,.5,.612,.018,.028,white)
        box(.6*u-.29,.674*v,.5,.017,.677,.027,white)
for i,c in enumerate(['4387ff','fa4537','fbb609','38b478']):box(-.27+i*.18,-.992,.23,.137,.086,.34,c)
export('BayView')
box(0,0,.34,1.54,2.026,.594,'c8d2d3')
box(0,0,.659,1.602,2.074,.065,white)
box(0,-1.018,.425,1.553,.035,.255,glass)
for i in range(16):box(-.74+.098*i,-1.038,.421,.011,.016,.263,steel)
for t in [-1,1]:
    box(t*.775,0,.41,.027,1.99,.165,glass)
    for j in range(13):box(t*.795,.152*j-.923,.361,.036,.029,.568,white)
for x in [-.56,-.28,.28,.56]:
    box(x,-1.026,.18,.165,.06,.27,'c72531')
    box(x,-1.061,.27,.136,.015,.027,white)
for i in range(13):
    for j in range(13):
        letter=(j==2 and 2<=i<=10) or (i==6 and 2<j<11)
        box((i-6)*.116,(6-j)*.152,.704,.108,.14,.024,white if letter else ['254760','244d71','28557d'][i%3])
export('GigaTexas')
for j in range(23):
    def pt(k,h,z):
        a=k*pi/10
        radius=.534-.198*(h/23)**2
        return (radius*cos(a),radius*sin(a),z)
    for k in range(20):
        z=.05+j*.132
        for bottom,top,c in [(0,.108,glass if j<19 else '91d2de'),(.108,.132,white)]:
            face(c,pt(k,j,z+bottom),pt(k+1,j,z+bottom),pt(k+1,j+1,z+top),pt(k,j+1,z+top))
face(steel,*[pt(k,23,.05+23*.132) for k in range(20)])
box(0,0,.132,1.22,1.22,.198,'91a9ab')
export('SalesforceTower')
