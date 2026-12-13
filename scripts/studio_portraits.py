from pathlib import Path
import bpy as b
from mathutils import Vector
import json

base = Path(__file__).resolve().parent.parent
here = base / "public/figures/studio"
here.mkdir(exist_ok=True, parents=True)
names = json.loads((base / "src/studioPeople.json").read_text())
# Head scale, side tilt and turn in radians, keyed independently of manifest order.
poses = {
    "elon-musk": (0.9, -0.084, 0.073),
    "sam-altman": (0.86, 0.044, 0.045),
    "jensen-huang": (0.9, -0.06, 0.15),
    "tim-cook": (0.86, 0.023, 0.09),
    "lex-fridman": (0.87, -0.025, 0.02),
    "jeff-bezos": (0.88, 0.05, 0.12),
    "demis-hassabis": (0.87, -0.025, 0.08),
    "daniela-amodei": (0.89, 0.068, 0.09),
    "larry-ellison": (0.88, -0.08, 0.15),
    "john-ternus": (0.87, 0.025, 0.05),
    "nikhil-kamath": (0.86, 0.04, 0.12),
    "dwarkesh-patel": (0.89, -0.025, 0.03),
    "marques-brownlee": (0.89, 0.055, 0.1),
    "mukesh-ambani": (0.9, -0.056, 0.08),
    "lei-jun": (0.87, 0.023, 0.075),
}
for slug in names:
    b.ops.wm.open_mainfile(
        filepath=str(base / "output" / "World0-figures" / (slug + ".blend"))
    )
    s = b.context.scene
    root = b.data.objects[slug]
    face = b.data.objects["Face"]
    f, tilt, turn = poses[slug]
    face.scale *= f
    face.location.z -= 0.77 * (1 - f)
    face.rotation_euler.y = tilt
    face.rotation_euler.z = turn
    for obj in root.children:
        if obj.name.startswith("Sneaker"):
            obj.scale.z *= 1.085
        else:
            obj.location.z += 0.054
    for obj in face.children:
        if obj.name.startswith("Curl") and slug in ("sam-altman", "lex-fridman"):
            obj.scale.z *= 0.87 if slug == "sam-altman" else 0.58
            obj.location.z -= 0.04 if slug == "sam-altman" else 0.074
            obj.rotation_euler.y += 0.27 if slug == "sam-altman" else -0.25
        if slug == "tim-cook" and obj.name.startswith(("Fringe", "Side part")):
            obj.scale.z *= 0.65
        if slug == "jensen-huang" and obj.name.startswith("Fringe"):
            obj.rotation_euler.y -= 0.1
        if slug in ("jeff-bezos", "demis-hassabis") and obj.name.startswith("Eye"):
            obj.scale.z *= 0.91
        if slug == "daniela-amodei" and obj.name.startswith("Side locks"):
            obj.scale.z *= 0.83
    if slug == "tim-cook":
        mat = b.data.materials.get("Visor")
        if mat:
            mat.node_tree.nodes.get("Principled BSDF").inputs[
                "Base Color"
            ].default_value = (0.075, 0.089, 0.102, 1)
    if slug == "jensen-huang":
        mat = b.data.materials.get("Charcoal")
        if mat:
            mat.node_tree.nodes.get("Principled BSDF").inputs[
                "Roughness"
            ].default_value = 0.32
    cam = s.camera
    cam.location = (2.3, -10, 5.61)
    cam.rotation_euler = (
        (Vector((0, 0, 1.635)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    cam.data.ortho_scale = 3.88
    s.render.resolution_x = 320
    s.render.resolution_y = 480
    s.cycles.samples = 12
    s.cycles.max_bounces = 3
    s.render.filepath = str(here / (slug + ".png"))
    b.ops.render.render(write_still=True)
    print("FINISHED", slug, flush=True)
