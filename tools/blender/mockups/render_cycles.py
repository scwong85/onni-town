"""Hero renders of the courier mock-ups in Blender Cycles (CPU, headless), with Freestyle ink lines.

  /tmp/bpyenv/bin/python tools/blender/mockups/render_cycles.py [ids...] [--lod lod0] [--out DIR] [--samples 48]

Writes <id>_cycles.png (transparent background, 900 x 1200) and lineup_cycles.png when all five are rendered.
"""
import math
import os
import sys

import bpy  # noqa: I001
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import courier_hd as hd  # noqa: E402

# A light pose per courier (degrees): head tilt (x nod, y turn, z roll), arms (x swing forward, z out to the side).
POSES = {
    'ronja': dict(head=(4, -8, 5), armL=(0, -8), armR=(-25, 12)),
    'kai': dict(head=(-4, 10, -4), armL=(-35, -10), armR=(20, 20)),
    'wilma': dict(head=(6, -6, 8), armL=(-10, -6), armR=(-20, 10)),
    'bruno': dict(head=(2, 6, -3), armL=(10, -18), armR=(10, 18)),
    'siri': dict(head=(-6, -12, -6), armL=(30, -25), armR=(-30, 25)),
}


def pose(b, cid):
    p = POSES.get(cid, {})
    hx, hy, hz = p.get('head', (0, 0, 0))
    # Blender axes: x right, y back, z up. Three's x-rotation (nod) is Blender x; Three's y (turn) is Blender z.
    b.nodes['Head'].rotation_euler = (math.radians(-hx), math.radians(hz), math.radians(hy))
    for k, sx in (('armL', -1), ('armR', 1)):
        ax, az = p.get(k, (0, 0))
        b.nodes['ArmL' if k == 'armL' else 'ArmR'].rotation_euler = (math.radians(ax), 0, math.radians(az * sx))


def setup(samples):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = 900, 1200
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    w = bpy.data.worlds.new('world')
    s.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.95, 0.9, 0.82, 1)
    bg.inputs['Strength'].default_value = 0.4

    def area(name, loc, energy, size, color):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        o = bpy.data.objects.new(name, ld)
        s.collection.objects.link(o)
        o.location = loc
        d = Vector((0, 0, 1.0)) - Vector(loc)
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    area('key', (2.6, -3.2, 4.0), 380, 2.5, (1.0, 0.95, 0.88))
    area('fill', (-3.2, -2.4, 1.8), 110, 3.0, (0.85, 0.9, 1.0))
    area('rim', (-1.0, 3.2, 3.2), 420, 1.5, (1.0, 0.92, 0.8))
    # ground that only catches shadows
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1.0, fill_type='NGON', location=(0, 0, 0))
    g = bpy.context.active_object
    g.is_shadow_catcher = True
    gc = bpy.data.collections.new('ground')
    s.collection.children.link(gc)
    s.collection.objects.unlink(g)
    gc.objects.link(g)
    cam_d = bpy.data.cameras.new('cam')
    cam_d.lens = 85
    cam = bpy.data.objects.new('cam', cam_d)
    s.collection.objects.link(cam)
    s.camera = cam
    # Freestyle ink lines: silhouettes, borders and creases, a warm dark brown like the game's diorama style
    s.render.use_freestyle = True
    s.render.line_thickness_mode = 'ABSOLUTE'
    s.render.line_thickness = 1.6
    vl = s.view_layers[0]
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(120)
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new('lines')
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new('ink')
    ls.select_by_visibility = True
    ls.select_by_collection = True
    ls.collection = bpy.data.collections['ground']
    ls.collection_negation = 'EXCLUSIVE'
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.linestyle.color = (0.16, 0.1, 0.12)
    ls.linestyle.thickness = 2.2
    return cam


def frame(cam, cid):
    c = hd.COURIERS[cid]
    h = c.get('height', 1.0)
    top = 2.25 * h
    k = max(1.0, h * 1.12) if c.get('hatfn') == 'beanie' else 1.0  # room for the pompom
    cam.location = (1.25 * k, -5.9 * k, top * 0.58)
    target = Vector((0, 0, top * 0.44))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()


def soften():
    """Cycles look: matte cloth, a little sheen on hair, subsurface on skin (set in courier_hd.mat)."""
    for m in bpy.data.materials:
        if not m.use_nodes or 'Principled BSDF' not in m.node_tree.nodes:
            continue
        b = m.node_tree.nodes['Principled BSDF']
        if m.name.startswith('hair') or m.name.startswith('beard'):
            b.inputs['Roughness'].default_value = 0.45
            b.inputs['Specular IOR Level'].default_value = 0.6
        elif m.name in ('metal', 'silver', 'lens', 'glint'):
            b.inputs['Metallic'].default_value = 0.6 if m.name != 'lens' else 0.0
            b.inputs['Roughness'].default_value = 0.3
        else:
            b.inputs['Specular IOR Level'].default_value = 0.25


if __name__ == '__main__':
    args = sys.argv[1:]
    lod = args[args.index('--lod') + 1] if '--lod' in args else 'lod0'
    out = args[args.index('--out') + 1] if '--out' in args else os.path.join(HERE, 'out')
    samples = int(args[args.index('--samples') + 1]) if '--samples' in args else 48
    ids = [a for a in args if a in hd.COURIERS] or list(hd.COURIERS)
    os.makedirs(out, exist_ok=True)
    for cid in ids:
        b = hd.build_courier(cid, lod)
        pose(b, cid)
        soften()
        cam = setup(samples)
        frame(cam, cid)
        s = bpy.context.scene
        s.render.filepath = os.path.join(out, f'{cid}_cycles.png')
        bpy.ops.render.render(write_still=True)
        print('rendered', s.render.filepath)
