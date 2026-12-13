"""Twin triangular pavilions. Stylized for the island footprint."""
from pathlib import Path
import bpy as b, math as m
from mathutils import Vector
exec(Path(__file__).with_name('apple_park.py').read_text().split('def ring')[0])
for s in [-1,1]:
    center=Vector((s*.603,0,0))
    corners=[Vector((s*.87*m.cos(a),.95*m.sin(a),0)) for a in [0,2*m.pi/3,4*m.pi/3]]
    def floor(z,scale,depth,c):
        vs=[tuple(center+v*scale+Vector((0,0,z+k))) for k in [0,depth] for v in corners]
        mesh=b.data.meshes.new('Facade')
        mesh.from_pydata(vs,[],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)])
        ob=b.data.objects.new('Pavilion',mesh)
        b.context.scene.collection.objects.link(ob)
        b.context.view_layer.objects.active=ob
        finish(c)
    floor(.025,.95,.62,'144358')
    for j in range(4):floor(.033+j*.194,1,.038,'9dd338' if j==1 else 'edf8ff')
    for i in range(3):
        for k in range(11):
            pt=center+corners[i].lerp(corners[(i+1)%3],k/11)*.957
            block(pt.x,pt.y,.344,.019,.019,.59,'799fa8')
    floor(.65,1.05,.042,'eef6f9')
    def pt(i,j):
        v=(corners[0]*(8-i-j)+corners[1]*i+corners[2]*j)*.13125
        return center+v+Vector((0,0,.692+.076*((i-j)%3==0)+.16*min(i,j,8-i-j)/3))
    for i in range(8):
        for j in range(8-i):
            faces=[[pt(i,j),pt(i+1,j),pt(i,j+1)]]
            if i+j<7:faces.append([pt(i+1,j),pt(i+1,j+1),pt(i,j+1)])
            for k,vs in enumerate(faces):
                mesh=b.data.meshes.new("Skylight")
                mesh.from_pydata(vs,[],[(0,1,2) if s>0 else (2,1,0)])
                ob=b.data.objects.new('Roof',mesh)
                b.context.scene.collection.objects.link(ob)
                b.context.view_layer.objects.active=ob
                finish('5591ac' if (i+j*3+k)%7==1 else ['ffffff','d3e4ee','f4f9fd'][(i+j+k)%3])
block(0,0,.17,.52,.23,.16,'679599')
block(0,0,.263,.54,.25,.033,'9bcf3d')
exec(('b.ops.object.select_all'+Path(__file__).with_name('apple_park.py').read_text().split('b.ops.object.select_all')[1]).replace('ApplePark','NvidiaCampus').replace('Apple Park','NVIDIA Campus'))
