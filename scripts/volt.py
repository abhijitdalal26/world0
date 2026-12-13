"""Build the original Volt guide and studio preview in Blender 4.5 LTS."""
import bpy as b, math as m, sys
from pathlib import Path
from mathutils import Vector
out=Path(__file__).resolve().parents[1]/'output'/'Volt'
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
root=group('VOLT')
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
for sign in [-1,1]:
    foot=group('Boot',(sign*.213,-.045 if sign<0 else .035,0),root)
    foot.rotation_euler.z=sign*.13
    box('Outsole',navy,(0,-.044,.062),(.374,.49,.113),.048,foot)
    box('Toe cap',ivory,(0,-.05,.153),(.37,.48,.183),.083,foot)
    box('Tread',orange,(0,-.286,.131),(.163,.018,.045),.008,foot)
    tube('Cuff',orange,(0,.006,.252),.14,.088,foot)
    tube('Piston',edge,(0,.006,.34),.103,.14,foot)
    ball('Knee',navy,(0,.007,.426),(.132,.13,.128),foot)
    box('Kneepad',sea,(0,-.109,.43),(.174,.064,.12),.032,foot)
    rod('Thigh',navy,(0,0,.44),(-sign*.06,0,.634),.115,foot)
box('Waist',navy,(0,0,.63),(.6,.376,.224),.093)
box('Power pack',orange,(0,.24,.877),(.635,.32,.608),.09)
for z in [.77,.85,.93]:box('Cooling fins',navy,(0,.397,z),(.422,.036,.03),.013)
box('Pressure suit',sea,(0,0,.925),(.72,.476,.558),.14)
box('Chest plate',ivory,(0,-.084,.95),(.718,.381,.461),.127)
box('Belt',navy,(0,-.009,.693),(.698,.481,.105),.046)
box('Clasp',edge,(0,-.25,.69),(.167,.049,.093),.02)
tube('Chest medallion',ink,(0,-.285,.951),.163,.046,root,'y')
verts=[(.016,.112),(-.076,-.009),(-.01,-.009),(-.045,-.117),(.082,.031),(.008,.031),(.057,.112)]
mesh=b.data.meshes.new('Lightning')
mesh.from_pydata([(x,-.314,z+.95) for x,z in verts],[],[list(range(len(verts)))])
bolt=b.data.objects.new('Lightning',mesh)
scene.collection.objects.link(bolt)
bolt.parent=root
mesh.materials.append(gold)
bolt.modifiers.new('Relief','SOLIDIFY').thickness=.009
tube('Neck',navy,(0,0,1.221),.222,.162)
tube('Collar',orange,(0,0,1.19),.296,.061)
head=group('Head',(0,0,1.647),root)
head.rotation_euler=(.012,-.057,.12)
box('Helmet seam',navy,(0,.042,0),(1.187,.746,.86),.269,head)
box('Helmet',ivory,(0,.07,.015),(1.22,.754,.891),.261,head)
box('Visor rim',sea,(0,-.24,0),(1.143,.46,.751),.221,head)
box('Face',ink,(0,-.297,.003),(1.104,.414,.705),.2,head)
for s in [-1,1]:
    box('Eye',aqua,(s*.201,-.51,.044),(.084,.04,.184),.02,head)
    for j in range(2):box('Cheek',orange,(s*(.292+.044*j),-.493,-.079),(.019,.02,.054),.008,head,(0,.32,0))
    tube('Headset',navy,(s*.59,.012,0),.246,.132,head,'x')
    tube('Headset cap',orange,(s*.663,.012,0),.205,.095,head,'x')
    tube('Hub',gold,(s*.715,.012,0),.129,.033,head,'x')
    tube('Signal',aqua,(s*.737,.012,0),.075,.018,head,'x')
for i in range(-3,3):
    def smile(t):return (t*.035,-.511,-.131+.0048*t*t)
    rod('Smile',aqua,smile(i),smile(i+1),.015,head)
tube('Aerial base',navy,(-.339,.003,.438),.076,.078,head)
rod('Aerial',edge,(-.34,0,.44),(-.425,0,.658),.024,head)
ball('Beacon',orange,(-.425,0,.672),(.086,)*3,head)
for s in [-1,1]:
    ball('Shoulder',navy,(s*.383,0,1.037),(.137,)*3)
    elbow=(.703,0,.926) if s>0 else (-.552,.012,.754)
    rod('Sleeve',orange,(s*.412,0,1.047),elbow,.119)
    ball('Joint',navy,elbow,(.119,)*3)
wave=group('Greeting',(.703,0,.926),root)
wave.rotation_euler.y=.48
tube('Forearm',ivory,(0,0,.15),.11,.224,wave)
tube('Stripe',orange,(0,0,.24),.112,.058,wave)
tube('Wrist',navy,(0,0,.294),.078,.067,wave)
box('Glove',navy,(0,0,.384),(.228,.144,.167),.05,wave)
for i in [-1,0,1]:
    box('Fingertip',ivory,(i*.086,0,.513),(.072,.113,.173-abs(i)*.033),.035,wave,(0,i*.18,0))
box('Thumb',ivory,(-.14,-.033,.414),(.086,.111,.142),.038,wave,(0,-.66,0))
rod('Arm',ivory,(-.55,0,.755),(-.51,-.29,.801),.101)
tab=group('Diagnostics',(-.494,-.355,.8),root)
tab.rotation_euler=(.15,-.168,-.07)
box('Tablet',navy,(0,0,0),(.37,.067,.463),.032,tab)
box('Glass',sea,(0,-.035,.01),(.306,.016,.375),.007,tab)
for i,h in enumerate([.064,.12,.09,.158]):box('Meter',aqua,((i-1.5)*.058,-.048,-.1+h/2),(.033,.014,h),.006,tab)
box('Charge',gold,(0,-.049,.124),(.209,.011,.024),.004,tab)
for j in range(3):box('Grip',ivory,(-.166,-.035,-.111+.062*j),(.111,.084,.053),.019,tab)
root.scale=(.75,)*3
for frame,angle in [(1,.48),(16,.27),(32,.63),(48,.27),(64,.48)]:
    wave.rotation_euler.y=angle
    wave.keyframe_insert(data_path='rotation_euler',frame=frame)
    head.rotation_euler.z=.12+.45*(angle-.48)
    head.keyframe_insert(data_path='rotation_euler',frame=frame)
scene.frame_start=1
scene.frame_end=64
scene.render.fps=24
scene.frame_set(1)
# Keep the studio editable while batching meshes by animation pivot for the web.
if '--web' in sys.argv:
    b.context.view_layer.update()
    groups={}
    for ob in list(scene.objects):
        if ob.type!='MESH':continue
        pivot=ob.parent if ob.parent in [head,wave] else root
        groups.setdefault(pivot,[]).append(ob)
        for mod in ob.modifiers:
            if mod.type=='BEVEL':mod.segments=2 if ob.name in ['Helmet','Face','Visor rim','Helmet seam'] else 1
    for pivot,objects in groups.items():
        b.ops.object.select_all(action='DESELECT')
        for ob in objects:ob.select_set(True)
        b.context.view_layer.objects.active=objects[0]
        b.ops.object.convert(target='MESH')
        b.ops.object.join()
        b.context.object.name=pivot.name+' shell'
    dest=out.parents[1]/'public'/'models'
    dest.mkdir(exist_ok=True)
    b.ops.export_scene.gltf(filepath=str(dest/'Volt.glb'),export_format='GLB',export_apply=True,export_animation_mode='SCENE',export_force_sampling=True)
    sys.exit(0)
tube('Plinth',navy,(0,0,-.074),.826,.127,None)
tube('Ring',aqua,(0,0,-.052),.83,.017,None)
tube('Stage',sea,(0,0,-.019),.812,.038,None)
box('Studio',mat('Studio blue','326077'),(0,0,-.255),(200,200,.23),0,None)
scene.world=b.data.worlds.new('Sky')
scene.world.color=(.3,.4,.51)
def point(a,p):a.rotation_euler=(Vector(p)-a.location).to_track_quat('-Z','Y').to_euler()
def light(p,power,size,c):
    b.ops.object.light_add(type='AREA',location=p)
    a=b.context.object
    a.data.energy=power
    a.data.shape='DISK'
    a.data.size=size
    a.data.color=c
    point(a,(0,0,.98))
light((-2.6,-3.5,4.3),370,3,(1,.88,.74))
light((3.6,-1.7,2.7),220,3,(.69,.84,1))
light((.3,2.2,3.4),480,2,(.56,.95,1))
b.ops.object.camera_add(location=(2.35,-6.8,3.14))
scene.camera=b.context.object
point(scene.camera,(.05,0,.85))
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=2.62
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_x=scene.render.resolution_y=800
scene.render.resolution_percentage=100
scene.render.filepath=str(out/'Volt.png')
b.ops.wm.save_as_mainfile(filepath=str(out/'Volt.blend'))
b.ops.render.render(write_still=True)
