"""Blender 4.5. Generic lab staff torso, with legs animated separately in Three.js."""
import bpy as b
import json
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / "output" / "Researcher"
out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
materials = {}
ink, skin, jacket, mint = "182440", "d68a60", "f3f9ff", "00bda9"

def block(name, color, x,y,z,w,h,d,r=0):
    if color not in materials:
        mat = b.data.materials.new(color)
        mat.diffuse_color = tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        materials[color] = mat
    b.ops.mesh.primitive_cube_add(size=1, location=(x,-z,y))
    obj = b.context.object
    obj.name = name
    obj.dimensions = w,d,h
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.data.materials.append(materials[color])
    if r:
        bevel = obj.modifiers.new("Soft edges","BEVEL")
        bevel.width = r
        bevel.segments = 2
        b.ops.object.modifier_apply(modifier=bevel.name)

block("Overshirt", jacket,0,201,0,152,142,110,15)
block("Hoodie",mint,0,220,54,62,104,12,5)
block("Hood",mint,0,255,-20,181,46,116,19)
block("Head",skin,0,325,4,171,145,150,31)
block("Hair",ink,0,392,-6,189,72,174,31)
block("Fringe",ink,-51,367,62,73,43,44,16)
block("Bun",ink,22,430,-56,92,84,90,34)
block("Smile",ink,0,289,79,22,5,4)
block("Bridge",ink,0,328,84,21,8,7)
for s in (-1,1):
    block("Frame",ink,s*39,326,80,67,49,12,5)
    block("Glass","adebfd",s*39,326,87,50,33,4)
    block("Eye",ink,s*34,325,90,12,20,4)
    block("Sleeve",jacket,s*91,205,8,51,91,103,17)
    block("Cuff",mint,s*91,188,63,50,51,29,9)
    block("Hand",skin,s*90,188,93,42,43,49,12)
block("Laptop",ink,0,190,111,160,99,17,8)
block("Cover","344d85",0,190,121,146,87,5)
for k,h in enumerate((16,35,26,45)):
    block("Graph",mint,k*15-22,167+h/2,125,10,h,4)

# Export indexed, millimetre-quantized geometry for the existing instanced crowd.
parts = []
for obj in scene.objects:
    mesh = obj.data
    mesh.calc_loop_triangles()
    vertices = []
    for vertex in mesh.vertices:
        x,y,z = obj.matrix_world @ vertex.co
        vertices.extend((round(x), round(z), round(-y)))
    parts.append(dict(color="#"+obj.active_material.name, vertices=vertices,
                      indices=[i for tri in mesh.loop_triangles for i in tri.vertices]))
(root/"src"/"researcher.json").write_text(json.dumps(parts,separators=(",",":")))

for s in (-1,1):
    block("Preview leg",ink,s*39,79,0,57,123,55,6)
    block("Preview shoe",jacket,s*39,21,15,64,38,89,9)
b.ops.object.camera_add(location=(460,-1120,575))
scene.camera = cam = b.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 570
cam.data.clip_end = 4000
cam.rotation_euler = (Vector((0,0,232))-cam.location).to_track_quat("-Z","Y").to_euler()
scene.world = b.data.worlds.new("Studio")
scene.world.color = (.12,.18,.26)
for pos,energy in [((-400,-600,820),9),((600,-320,440),4),((0,540,850),8)]:
    b.ops.object.light_add(type="SUN",location=pos)
    sun = b.context.object
    sun.rotation_euler = (Vector((0,0,220))-sun.location).to_track_quat("-Z","Y").to_euler()
    sun.data.energy = energy
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene.render.resolution_x = scene.render.resolution_y = 480
scene.render.filepath = str(out/"preview.png")
b.ops.wm.save_as_mainfile(filepath=str(out/"Researcher.blend"))
b.ops.render.render(write_still=True)
