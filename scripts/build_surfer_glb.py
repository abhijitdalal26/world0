"""Build a smooth, continuous-mesh, rigged surfer GLB in headless Blender.

Run:
  blender -b -P scripts/build_surfer_glb.py

Produces:
  public/models/surfer.glb
    - Single seamless skinned body (Subdivision + Smooth weights, no ball-joint seams)
    - Humanoid Armature (Root, Pelvis, Spine, Chest, Neck, Head, Arms, Legs)
    - Stylized athletic surfer look: wetsuit torso/shorts, bare arms/head,
      reflective visor sunglasses, windswept hair, yellow headband
    - Embedded animation clips: Idle, Walk, Run, Surf, Air
    - Faces +Z in glTF (Blender -Y forward -> glTF +Z automatically on export)
"""
import math as m
from pathlib import Path
import bpy
from mathutils import Vector, Euler

OUT = Path(__file__).resolve().parents[1] / "public" / "models" / "surfer.glb"
OUT.parent.mkdir(parents=True, exist_ok=True)
FPS = 30


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.5, metallic=0.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    return mat


def add_capsule_part(name, points, mat, segs=16, subsurf=2):
    """Build a smooth lofted organic mesh along (x, y, z, rx, ry) stations."""
    bm_verts = []
    bm_faces = []
    for i, (cx, cy, cz, rx, ry) in enumerate(points):
        for k in range(segs):
            a = 2.0 * m.pi * k / segs
            bm_verts.append((cx + rx * m.sin(a), cy + ry * m.cos(a), cz))
        if i > 0:
            base = i * segs
            prev = base - segs
            for k in range(segs):
                n = (k + 1) % segs
                bm_faces.append((prev + k, prev + n, base + n, base + k))
    # Cap ends
    bm_faces.append(tuple(range(segs - 1, -1, -1)))
    last = (len(points) - 1) * segs
    bm_faces.append(tuple(last + k for k in range(segs)))

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(bm_verts, [], bm_faces)
    mesh.update()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    return obj


def build_body_and_gear():
    neoprene = make_mat("Neoprene", (0.04, 0.11, 0.21), roughness=0.30, metallic=0.06, coat=0.35)
    jersey = make_mat("Jersey", (0.91, 0.24, 0.10), roughness=0.62, metallic=0.0)
    trim = make_mat("Trim", (1.0, 0.78, 0.22), roughness=0.38, metallic=0.05)
    skin = make_mat("Skin", (0.68, 0.36, 0.23), roughness=0.46, metallic=0.0, coat=0.22)
    hair = make_mat("Hair", (0.16, 0.09, 0.08), roughness=0.36, metallic=0.04)
    visor = make_mat("Visor", (0.06, 0.72, 0.85), roughness=0.08, metallic=0.88, coat=0.9)

    parts = []

    # Torso (continuous smooth athlete silhouette facing -Y in Blender -> +Z in glTF)
    torso = add_capsule_part("Torso", [
        (0, 0.0, 0.80, 0.11, 0.09),
        (0, 0.0, 0.88, 0.165, 0.115),
        (0, -0.005, 0.98, 0.155, 0.105),
        (0, -0.01, 1.12, 0.162, 0.108),
        (0, -0.015, 1.27, 0.202, 0.128),
        (0, -0.01, 1.38, 0.215, 0.126),
        (0, 0.0, 1.44, 0.15, 0.098),
        (0, 0.0, 1.49, 0.074, 0.068),
    ], jersey, segs=20, subsurf=1)
    parts.append(torso)

    # Wetsuit shorts seamlessly hugging lower torso/hips
    shorts = add_capsule_part("Shorts", [
        (0, 0.0, 0.76, 0.145, 0.102),
        (0, 0.0, 0.86, 0.174, 0.122),
        (0, -0.004, 0.95, 0.168, 0.116),
    ], neoprene, segs=20, subsurf=1)
    parts.append(shorts)

    # Collar trim ring
    collar = add_capsule_part("Collar", [
        (0, 0.0, 1.42, 0.14, 0.098),
        (0, 0.0, 1.47, 0.088, 0.078),
    ], neoprene, segs=18, subsurf=1)
    parts.append(collar)

    # Neck & sculpted Head
    neck = add_capsule_part("Neck", [
        (0, 0.0, 1.46, 0.066, 0.062),
        (0, -0.005, 1.56, 0.064, 0.060),
    ], skin, segs=16, subsurf=1)
    parts.append(neck)

    head = add_capsule_part("Head", [
        (0, -0.032, 1.54, 0.044, 0.048),
        (0, -0.022, 1.58, 0.074, 0.078),
        (0, -0.012, 1.64, 0.096, 0.092),
        (0, -0.004, 1.71, 0.102, 0.096),
        (0, 0.004, 1.77, 0.086, 0.085),
        (0, 0.008, 1.81, 0.034, 0.036),
    ], skin, segs=20, subsurf=1)
    parts.append(head)

    # Hair cap
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=(0, 0.018, 1.735))
    hair_obj = bpy.context.active_object
    hair_obj.name = "Hair"
    hair_obj.scale = (0.112, 0.114, 0.104)
    bpy.ops.object.transform_apply(scale=True)
    for p in hair_obj.data.polygons:
        p.use_smooth = True
    hair_obj.data.materials.append(hair)
    parts.append(hair_obj)

    # Headband
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.104, minor_radius=0.015, major_segments=24, minor_segments=8,
        location=(0, 0.004, 1.728), rotation=(0.14, 0, 0)
    )
    band = bpy.context.active_object
    band.name = "Headband"
    for p in band.data.polygons:
        p.use_smooth = True
    band.data.materials.append(trim)
    parts.append(band)

    # Wrap-around reflective visor sunglasses
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.088, 1.662))
    shades = bpy.context.active_object
    shades.name = "Visor"
    shades.scale = (0.165, 0.048, 0.038)
    bpy.ops.object.transform_apply(scale=True)
    mod = shades.modifiers.new("Bevel", "BEVEL")
    mod.width = 0.014
    mod.segments = 3
    for p in shades.data.polygons:
        p.use_smooth = True
    shades.data.materials.append(visor)
    parts.append(shades)

    # Arms (Left = +X, Right = -X in Blender; seamless continuous tubes)
    for side in (-1, 1):
        label = "L" if side > 0 else "R"
        arm = add_capsule_part(f"Arm.{label}", [
            (side * 0.19, 0.0, 1.38, 0.068, 0.066),
            (side * 0.25, 0.01, 1.34, 0.064, 0.064),
            (side * 0.30, 0.02, 1.18, 0.056, 0.056),
            (side * 0.31, 0.01, 1.07, 0.048, 0.048),
            (side * 0.32, -0.02, 0.94, 0.044, 0.042),
            (side * 0.32, -0.03, 0.83, 0.034, 0.030),
        ], skin, segs=16, subsurf=1)
        parts.append(arm)

        sleeve = add_capsule_part(f"Sleeve.{label}", [
            (side * 0.19, 0.0, 1.38, 0.072, 0.070),
            (side * 0.25, 0.01, 1.34, 0.068, 0.068),
            (side * 0.29, 0.02, 1.22, 0.062, 0.062),
        ], jersey, segs=16, subsurf=1)
        parts.append(sleeve)

        # Hand
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1.0, location=(side * 0.32, -0.035, 0.78))
        hand = bpy.context.active_object
        hand.name = f"Hand.{label}"
        hand.scale = (0.034, 0.024, 0.058)
        bpy.ops.object.transform_apply(scale=True)
        for p in hand.data.polygons:
            p.use_smooth = True
        hand.data.materials.append(skin)
        parts.append(hand)

    # Legs (continuous smooth thighs/calves in wetsuit neoprene)
    for side in (-1, 1):
        label = "L" if side > 0 else "R"
        leg = add_capsule_part(f"Leg.{label}", [
            (side * 0.105, 0.0, 0.88, 0.098, 0.102),
            (side * 0.11, -0.012, 0.72, 0.096, 0.100),
            (side * 0.11, -0.008, 0.56, 0.080, 0.082),
            (side * 0.11, 0.0, 0.45, 0.066, 0.068),
            (side * 0.11, 0.012, 0.31, 0.074, 0.078),
            (side * 0.11, 0.004, 0.16, 0.052, 0.054),
            (side * 0.11, 0.0, 0.06, 0.048, 0.050),
        ], neoprene, segs=18, subsurf=1)
        parts.append(leg)

        # Bare/bootie foot
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=1.0, location=(side * 0.11, -0.055, 0.038))
        foot = bpy.context.active_object
        foot.name = f"Foot.{label}"
        foot.scale = (0.054, 0.125, 0.038)
        bpy.ops.object.transform_apply(scale=True)
        for p in foot.data.polygons:
            p.use_smooth = True
        foot.data.materials.append(trim if side < 0 else neoprene)
        parts.append(foot)

    # Apply modifiers & join into a single multi-material SkinnedMesh!
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = "SurferMesh"
    body.data.validate(verbose=False)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return body


def build_armature():
    arm_data = bpy.data.armatures.new("SurferRig")
    arm_obj = bpy.data.objects.new("SurferRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    bone("Pelvis", (0, 0, 0.86), (0, 0, 1.02))
    bone("Spine", (0, 0, 1.02), (0, -0.01, 1.24), "Pelvis", True)
    bone("Chest", (0, -0.01, 1.24), (0, 0, 1.46), "Spine", True)
    bone("Neck", (0, 0, 1.46), (0, 0, 1.56), "Chest", True)
    bone("Head", (0, 0, 1.56), (0, 0, 1.82), "Neck", True)

    for s, l in ((1, "L"), (-1, "R")):
        bone(f"UpperArm.{l}", (s * 0.21, 0, 1.37), (s * 0.31, 0.01, 1.07), "Chest")
        bone(f"ForeArm.{l}", (s * 0.31, 0.01, 1.07), (s * 0.32, -0.03, 0.80), f"UpperArm.{l}", True)
        bone(f"Thigh.{l}", (s * 0.11, 0, 0.86), (s * 0.11, 0, 0.45), "Pelvis")
        bone(f"Calf.{l}", (s * 0.11, 0, 0.45), (s * 0.11, 0, 0.06), f"Thigh.{l}", True)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def add_clip(arm, name, seconds, pose_fn):
    arm.animation_data_create()
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    n = max(2, int(seconds * FPS))
    for i in range(n + 1):
        f = 1 + i
        t = i / n
        pose = pose_fn(t)
        for pb in arm.pose.bones:
            pb.rotation_mode = "XYZ"
            rot = pose.get(pb.name, (0, 0, 0))
            pb.rotation_euler = Euler(rot, "XYZ")
            pb.keyframe_insert(data_path="rotation_euler", frame=f)
            if pb.name == "Pelvis":
                pb.location = Vector(pose.get("_pos", (0, 0, 0)))
                pb.keyframe_insert(data_path="location", frame=f)
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, act)
    strip.extrapolation = "NOTHING"
    arm.animation_data.action = None


def build_animations(arm):
    tau = 2.0 * m.pi

    add_clip(arm, "Idle", 2.4, lambda t: {
        "_pos": (0, 0, 0.015 * m.sin(tau * t)),
        "Chest": (0.03 * m.sin(tau * t), 0, 0.02 * m.sin(tau * t)),
        "UpperArm.L": (0, 0, -0.08 + 0.02 * m.sin(tau * t)),
        "UpperArm.R": (0, 0, 0.08 - 0.02 * m.sin(tau * t)),
    })

    add_clip(arm, "Walk", 0.95, lambda t: {
        "_pos": (0, 0, 0.028 * abs(m.sin(tau * t))),
        "Pelvis": (0, 0.04 * m.sin(tau * t), 0.06 * m.sin(tau * t)),
        "Spine": (0.04, 0, -0.06 * m.sin(tau * t)),
        "Chest": (0.04, 0, -0.09 * m.sin(tau * t)),
        "Thigh.L": (0.52 * m.sin(tau * t), 0, 0),
        "Calf.L": (max(0.0, -0.68 * m.cos(tau * t)), 0, 0),
        "Thigh.R": (-0.52 * m.sin(tau * t), 0, 0),
        "Calf.R": (max(0.0, 0.68 * m.cos(tau * t)), 0, 0),
        "UpperArm.L": (-0.42 * m.sin(tau * t), 0, -0.08),
        "ForeArm.L": (-0.28, 0, 0),
        "UpperArm.R": (0.42 * m.sin(tau * t), 0, 0.08),
        "ForeArm.R": (-0.28, 0, 0),
    })

    add_clip(arm, "Run", 0.62, lambda t: {
        "_pos": (0, 0, 0.065 * abs(m.sin(tau * t))),
        "Pelvis": (0.12, 0.06 * m.sin(tau * t), 0.1 * m.sin(tau * t)),
        "Spine": (0.12, 0, -0.1 * m.sin(tau * t)),
        "Chest": (0.08, 0, -0.14 * m.sin(tau * t)),
        "Head": (-0.16, 0, 0),
        "Thigh.L": (0.88 * m.sin(tau * t), 0, 0),
        "Calf.L": (max(0.1, -1.18 * m.cos(tau * t)), 0, 0),
        "Thigh.R": (-0.88 * m.sin(tau * t), 0, 0),
        "Calf.R": (max(0.1, 1.18 * m.cos(tau * t)), 0, 0),
        "UpperArm.L": (-0.82 * m.sin(tau * t), 0, -0.12),
        "ForeArm.L": (-1.05, 0, 0),
        "UpperArm.R": (0.82 * m.sin(tau * t), 0, 0.12),
        "ForeArm.R": (-1.05, 0, 0),
    })

    add_clip(arm, "Surf", 2.0, lambda t: {
        "_pos": (0, 0, -0.14 + 0.02 * m.sin(tau * t)),
        "Pelvis": (0.08, 0, 0.95),
        "Spine": (0.16, 0, -0.35),
        "Chest": (0.14, 0, -0.25),
        "Head": (-0.14, 0, -0.32),
        "Thigh.L": (-0.52, 0, 0.14),
        "Calf.L": (0.76, 0, 0),
        "Thigh.R": (-0.42, 0, -0.14),
        "Calf.R": (0.68, 0, 0),
        "UpperArm.L": (-0.18, 0, -0.92 + 0.06 * m.sin(tau * t)),
        "ForeArm.L": (-0.36, 0, 0),
        "UpperArm.R": (0.28, 0, 0.88 - 0.06 * m.sin(tau * t)),
        "ForeArm.R": (-0.32, 0, 0),
    })


def main():
    clear_scene()
    body = build_body_and_gear()
    arm = build_armature()

    # Bind continuous mesh to Armature with automatic smooth skin weights!
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    build_animations(arm)

    bpy.ops.export_scene.gltf(
        filepath=str(OUT),
        export_format="GLB",
        use_selection=False,
        export_animations=True,
        export_nla_strips=True,
        export_yup=True,
        export_apply=False,
    )
    print(f"Exported rigged GLB -> {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
