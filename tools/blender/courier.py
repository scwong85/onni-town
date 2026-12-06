"""Chibi anime courier. Node names are the animation contract with src/render/character.ts:
root (body + head + arms + bag), FootL / FootR, ArmL / ArmR, Head, Umbrella, Scarf tail.
Feet are at y=0 (the game offsets by the capsule), head about 1/3 of height."""
import math
import bpy
import bmesh
from lib import Asset, hexrgb, mat


def build_courier():
    a = Asset('Courier')
    skin = mat('skin', hexrgb('#ffd9c0'))
    blush = mat('blush', hexrgb('#ff9fa8'))
    hair = mat('hair', hexrgb('#4a3b5c'))
    hair2 = mat('hair_light', hexrgb('#6b5a82'))
    eye = mat('eye', hexrgb('#2a2236'))
    iris = mat('iris', hexrgb('#5aa7c9'))
    white = mat('eye_white', hexrgb('#ffffff'))
    coat = mat('coat', hexrgb('#f2a65a'))
    coat2 = mat('coat_trim', hexrgb('#fff1dc'))
    scarf = mat('scarf', hexrgb('#d9506a'))
    pants = mat('pants', hexrgb('#5a4a6a'))
    boot = mat('boot', hexrgb('#6b4a3a'))
    leather = mat('leather', hexrgb('#8a5a3c'))
    paper = mat('paper', hexrgb('#fffaf0'))
    umb_a = mat('umbrella_a', hexrgb('#d9506a'))
    umb_b = mat('umbrella_b', hexrgb('#fff1dc'))
    metal = mat('metal', hexrgb('#c9b27a'))

    root = a.empty('root')
    # ---- body: coat as a soft A-line, belt, buttons, trim
    a.sphere(0.3, (0, 0.66, 0), coat, scale=(1.02, 1.05, 0.9), parent=root)
    a.cyl(0.36, 0.34, (0, 0.38, 0), coat, verts=18, smooth=True, scale=(1, 1, 0.88), parent=root)
    a.cyl(0.372, 0.06, (0, 0.22, 0), coat2, verts=18, smooth=True, scale=(1, 1, 0.88), parent=root)
    a.cyl(0.3, 0.07, (0, 0.5, 0), leather, verts=16, smooth=True, scale=(1.02, 1, 0.9), parent=root)
    a.box((0.07, 0.07, 0.03), (0, 0.5, 0.28), metal, parent=root)
    for i in range(2):
        a.sphere(0.03, (0, 0.72 + i * 0.12, 0.27), metal, seg=8, rings=6, parent=root)
    # ---- scarf: ring + a tail that waves in the animator
    a.torus(0.2, 0.085, (0, 0.98, 0), scarf, rot=(0, 0, 0), parent=root)
    tail = a.empty('ScarfTail', (-0.12, 0.96, -0.2), parent=root)
    a.box((0.12, 0.45, 0.04), (0, -0.2, 0), scarf, rot=(8, 0, 0), parent=tail)
    a.box((0.12, 0.04, 0.045), (0, -0.4, 0.0), coat2, rot=(8, 0, 0), parent=tail)

    # ---- head
    head = a.empty('Head', (0, 1.32, 0), parent=root)
    a.sphere(0.44, (0, 0, 0), skin, scale=(1.0, 0.95, 0.96), seg=24, rings=16, parent=head)
    # hair: back mass, fringe locks, side locks, ahoge
    a.sphere(0.475, (0, 0.07, -0.07), hair, scale=(1.0, 0.9, 1.0), seg=24, rings=16, parent=head)
    a.sphere(0.35, (0, -0.12, -0.2), hair, scale=(1.05, 1.1, 0.8), seg=16, rings=10, parent=head)
    for i, x in enumerate((-0.3, -0.15, 0.0, 0.15, 0.3)):
        s = 1.0 if i % 2 == 0 else 0.85
        a.cone(0.11, 0.0, 0.3 * s, (x, 0.2 - abs(x) * 0.25, 0.37 - abs(x) * 0.18), hair, rot=(180 + 20, 0, x * -40), verts=8, smooth=True, parent=head)
    for sx in (-1, 1):
        a.cone(0.11, 0.0, 0.42, (sx * 0.4, -0.12, 0.12), hair, rot=(180, 0, sx * 6), verts=8, smooth=True, parent=head)
        a.sphere(0.09, (sx * 0.43, -0.3, 0.1), hair2, scale=(1, 1.3, 1), seg=8, rings=6, parent=head)
    ahoge = a.cone(0.05, 0.0, 0.34, (0.04, 0.55, 0.05), hair2, rot=(0, 0, -25), verts=6, smooth=True, parent=head)
    # hair clip
    a.box((0.13, 0.04, 0.03), (0.27, 0.28, 0.37), metal, rot=(0, 0, 25), parent=head)
    # eyes: iris, pupil, two highlights; brows; blush; mouth
    for sx in (-1, 1):
        # calm, slightly sleepy anime eye: flat dark iris, small pupil, one soft highlight, lash line on top
        a.sphere(0.078, (sx * 0.19, -0.07, 0.395), iris, scale=(0.78, 1.0, 0.22), seg=14, rings=8, parent=head)
        a.sphere(0.052, (sx * 0.19, -0.085, 0.408), eye, scale=(0.75, 1.0, 0.2), seg=12, rings=8, parent=head)
        a.sphere(0.02, (sx * 0.175, -0.04, 0.42), white, seg=8, rings=6, parent=head)
        a.box((0.17, 0.028, 0.02), (sx * 0.19, -0.005, 0.405), eye, rot=(0, 0, sx * -10), parent=head)
        a.box((0.14, 0.02, 0.02), (sx * 0.19, 0.1, 0.4), hair, rot=(0, 0, sx * -8), parent=head)
        a.cyl(0.07, 0.01, (sx * 0.3, -0.17, 0.33), blush, rot=(75, 0, sx * 20), verts=12, parent=head)
    a.box((0.07, 0.018, 0.02), (0, -0.2, 0.415), eye, parent=head)

    # ---- arms (swing in the animator) with hands
    for name, sx in (('ArmL', -1), ('ArmR', 1)):
        arm = a.empty(name, (sx * 0.36, 0.86, 0), parent=root)
        a.cyl(0.085, 0.3, (sx * 0.02, -0.14, 0), coat, rot=(0, 0, sx * 12), verts=10, smooth=True, parent=arm)
        a.sphere(0.095, (sx * 0.05, -0.31, 0), coat2, scale=(1, 0.6, 1), seg=10, rings=6, parent=arm)
        a.sphere(0.085, (sx * 0.06, -0.38, 0), skin, seg=10, rings=7, parent=arm)

    # ---- courier bag on the hip: flap, strap, a letter poking out
    a.box((0.36, 0.3, 0.14), (0.36, 0.52, -0.08), leather, parent=root)
    a.box((0.38, 0.12, 0.16), (0.36, 0.63, -0.08), leather, parent=root)
    a.box((0.07, 0.07, 0.03), (0.36, 0.6, 0.0), metal, parent=root)
    a.box((0.06, 0.62, 0.035), (0.02, 0.72, 0.1), leather, rot=(0, 0, -38), parent=root)
    a.box((0.2, 0.012, 0.15), (0.34, 0.72, -0.08), paper, rot=(0, 15, 8), parent=root)

    # ---- feet: legs + boots, origin at hip height 0.1 above ground (animator lifts these nodes)
    for name, sx in (('FootL', -1), ('FootR', 1)):
        f = a.empty(name, (sx * 0.14, 0.1, 0))
        a.cyl(0.075, 0.22, (0, 0.18, 0), pants, verts=10, smooth=True, parent=f)
        a.sphere(0.115, (0, 0.0, 0.04), boot, scale=(1.0, 0.8, 1.45), seg=12, rings=8, parent=f)
        a.box((0.2, 0.07, 0.16), (0, -0.07, 0.07), leather, parent=f)

    # ---- umbrella (closed by default; the animator scales it open for glides): striped dome, ribs, handle
    um = a.empty('Umbrella', (0, 2.35, 0), parent=root)
    me = bpy.data.meshes.new('dome')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=0.95)
    bm.faces.ensure_lookup_table()
    for f in list(bm.faces):
        c = f.calc_center_median()
        if c.z < -0.02:
            bm.faces.remove(f)
    bm.faces.ensure_lookup_table()
    import math as m
    for f in bm.faces:
        c = f.calc_center_median()
        f.material_index = int(((m.atan2(c.y, c.x) + m.pi) / (2 * m.pi)) * 8) % 2
        f.smooth = True
    bm.to_mesh(me)
    bm.free()
    dome = bpy.data.objects.new('dome', me)
    bpy.context.scene.collection.objects.link(dome)
    me.materials.append(umb_a); me.materials.append(umb_b)
    for p in me.polygons:
        p.use_smooth = True
    dome.parent = um
    a.parts.append(dome)
    a.cyl(0.025, 1.0, (0, -0.45, 0), leather, verts=6, parent=um)
    a.sphere(0.04, (0, 0.97, 0), metal, seg=8, rings=6, parent=um)
    a.torus(0.09, 0.02, (0.09, -0.97, 0), leather, rot=(90, 0, 0), parent=um)
    a.join_by_material()
    return a
