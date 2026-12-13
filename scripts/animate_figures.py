"""Rig the 53 existing World0 figure .blend files and export animated GLBs.

Run:  blender -b -P scripts/animate_figures.py -- [slug ...]

Reuses output/World0-figures/<slug>.blend (built by scripts/figures.py). Adds
joint pivots (shoulders, hips), keys four shared clips (Walk, Idle, Wave,
Nod) and writes public/models/figures/<slug>.glb. The head ("Face") is left
unkeyed so the page can aim it at the camera. Models face +Z in glTF.
"""
import sys, math as m
from pathlib import Path
import bpy as b
from mathutils import Matrix

base = Path(__file__).resolve().parents[1]
src = base / "output" / "World0-figures"
dest = base / "public" / "models" / "figures"
dest.mkdir(parents=True, exist_ok=True)
requested = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
FPS = 30
ARM_PARTS = ("Sleeve", "Arm", "Elbow", "Forearm", "Hand")
PROP_PARTS = ("Accessory", "Miniature", "Thumb")


def base_name(n):
    return n.split(".")[0]


def pivot(name, root, p):
    e = b.data.objects.new(name, None)
    b.context.scene.collection.objects.link(e)
    e.parent = root
    e.location = p
    return e


def adopt(obj, piv):
    obj.parent = piv
    obj.matrix_parent_inverse = Matrix.Translation(-piv.location)


def rig(root):
    kids = [o for o in b.data.objects if o.parent == root]
    pivots = {}
    for s, side in ((-1, "L"), (1, "R")):
        pivots["arm" + side] = pivot("Shoulder." + side, root, (s * 0.45, 0, 1.3))
        pivots["leg" + side] = pivot("Hip." + side, root, (s * 0.26, 0, 0.68))
    for o in kids:
        n = base_name(o.name)
        side = "L" if o.location.x < 0 else "R"
        if n in ARM_PARTS and o.type == "MESH":
            adopt(o, pivots["arm" + side])
        elif n == "Sneaker":
            adopt(o, pivots["leg" + side])
        elif n in PROP_PARTS:
            adopt(o, pivots["armL"])  # props are held in the figure's left hand
    return pivots


def key(obj, clip, frames, channel):
    """channel: (path, index, [value per frame])"""
    path, idx, values = channel
    ad = obj.animation_data_create()
    act = next((a for a in b.data.actions if a.name == f"{clip}_{obj.name}"), None)
    if act is None:
        act = b.data.actions.new(f"{clip}_{obj.name}")
    ad.action = act
    for f, v in zip(frames, values):
        setattr(obj, path, [v if i == idx else getattr(obj, path)[i] for i in range(3)])
        obj.keyframe_insert(path, index=idx, frame=f)


def push(obj, clip, length):
    ad = obj.animation_data
    if not ad or not ad.action:
        return
    tr = next((t for t in ad.nla_tracks if t.name == clip), None) or ad.nla_tracks.new()
    tr.name = clip
    strip = tr.strips.new(clip, 1, ad.action)
    strip.extrapolation = "NOTHING"
    ad.action = None


def clip(name, seconds, channels):
    n = max(2, int(seconds * FPS))
    frames = [1 + i for i in range(n + 1)]
    touched = set()
    for obj, path, idx, fn in channels:
        base_val = list(getattr(obj, path))
        key(obj, name, frames, (path, idx, [fn(i / n) for i in range(n + 1)]))
        setattr(obj, path, base_val)
        touched.add(obj)
    for obj in touched:
        push(obj, name, n)


def build(slug):
    b.ops.wm.open_mainfile(filepath=str(src / (slug + ".blend")))
    for o in list(b.data.objects):
        if o.type in ("LIGHT", "CAMERA"):
            b.data.objects.remove(o, do_unlink=True)
    root = b.data.objects[slug]
    for o in b.data.objects:
        o.animation_data_clear()
    p = rig(root)
    tau = 2 * m.pi
    swing, arm = 0.55, 0.5
    # Walk: one full stride per loop, arms opposite the legs, small bob and sway.
    clip("Walk", 1.0, [
        (p["legL"], "rotation_euler", 0, lambda t: swing * m.sin(tau * t)),
        (p["legR"], "rotation_euler", 0, lambda t: -swing * m.sin(tau * t)),
        (p["armR"], "rotation_euler", 0, lambda t: swing * 0.9 * m.sin(tau * t)),
        # the left arm carries the prop, so it swings less
        (p["armL"], "rotation_euler", 0, lambda t: -arm * 0.28 * m.sin(tau * t)),
        (root, "location", 2, lambda t: 0.06 * abs(m.sin(tau * t))),
        (root, "rotation_euler", 2, lambda t: 0.05 * m.sin(tau * t)),
    ])
    # Idle: breathing and a weight shift.
    clip("Idle", 3.2, [
        (root, "location", 2, lambda t: 0.018 * m.sin(tau * t)),
        (p["armR"], "rotation_euler", 0, lambda t: 0.06 * m.sin(tau * t)),
        (p["armL"], "rotation_euler", 0, lambda t: -0.03 * m.sin(tau * t)),
        (root, "rotation_euler", 2, lambda t: 0.025 * m.sin(tau * t)),
    ])
    # Wave: right arm raises, waves, lowers.
    def env(t):
        return min(1.0, t / 0.18, (1 - t) / 0.18)
    clip("Wave", 2.0, [
        (p["armR"], "rotation_euler", 0, lambda t: -2.55 * env(t)),
        (p["armR"], "rotation_euler", 1, lambda t: 0.35 * env(t) * m.sin(tau * 3 * t)),
        (p["armR"], "rotation_euler", 2, lambda t: -0.55 * env(t)),
        (root, "location", 2, lambda t: 0.02 * env(t) * abs(m.sin(tau * 2 * t))),
    ])
    # Nod: small acknowledging dip of the whole upper body.
    clip("Nod", 1.2, [
        (root, "location", 2, lambda t: -0.04 * m.sin(m.pi * t)),
        (p["armR"], "rotation_euler", 0, lambda t: 0.12 * m.sin(m.pi * t)),
    ])
    # Two-segment bevels keep the soft, clay-like edges of the renders at a modest file size.
    for o in b.data.objects:
        for mod in getattr(o, "modifiers", []):
            if mod.type == "BEVEL":
                mod.segments = 2
        if o.type == "CURVE":
            o.data.bevel_resolution = 2
    # Sit: legs out in front (the legs are rigid), arms resting forward on a desk, light typing.
    clip("Sit", 2.4, [
        (p["legL"], "rotation_euler", 0, lambda t: -1.5),
        (p["legR"], "rotation_euler", 0, lambda t: -1.5),
        (p["armR"], "rotation_euler", 0, lambda t: -1.1 + 0.07 * m.sin(tau * 5 * t)),
        (p["armL"], "rotation_euler", 0, lambda t: -1.0 + 0.03 * m.sin(tau * t)),
        (root, "location", 2, lambda t: 0.012 * m.sin(tau * t)),
    ])
    b.context.scene.frame_set(0)  # clips start at frame 1, so the exported rest pose is neutral
    b.ops.object.select_all(action="DESELECT")
    for o in b.data.objects:
        o.select_set(True)
    b.ops.export_scene.gltf(
        filepath=str(dest / (slug + ".glb")),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips_merged_animation_name="",
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_image_format="NONE",
        export_texcoords=False,
    )
    print("OK", slug, round((dest / (slug + ".glb")).stat().st_size / 1024), "KB")


slugs = requested or sorted(p.stem for p in src.glob("*.blend"))
for s in slugs:
    try:
        build(s)
    except Exception as e:  # keep going so one broken file does not block the rest
        print("FAIL", s, repr(e))
