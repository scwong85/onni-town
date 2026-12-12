"""Small helpers for building low-poly assets in Blender (run with the `bpy` module, see build_assets.py)."""
import math
import bpy
import bmesh
from mathutils import Vector

_mats = {}


def mat(name, rgb, emissive=0.0):
    """Named flat material. The game re-colours materials by name, so names are the contract."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = 0.9
    if emissive:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emissive
    _mats[name] = m
    return m


def hexrgb(h):
    h = h.lstrip('#')
    lin = lambda c: ((c / 255 + 0.055) / 1.055) ** 2.4 if c / 255 > 0.04045 else c / 255 / 12.92
    return tuple(lin(int(h[i:i + 2], 16)) for i in (0, 2, 4))


def cv(p):
    return (p[0], -p[2], p[1])


class Asset:
    """An empty root with mesh children; join_by_material() merges them to one mesh per material."""

    def __init__(self, name, loc=(0, 0, 0)):
        self.name = name
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)
        self.root.location = cv(loc)
        self.parts = []

    def _finish(self, o, material, loc, rot, scale, smooth, parent=None):
        # All coordinates passed in are Three.js ones (y up, +z toward the viewer); Blender is z up, -y front.
        o.location = cv(loc)
        o.rotation_euler = (math.radians(rot[0]), math.radians(-rot[2]), math.radians(rot[1]))
        o.scale = (scale[0], scale[2], scale[1])
        if material is not None:
            o.data.materials.append(material)
        if smooth:
            for p in o.data.polygons:
                p.use_smooth = True
        o.parent = parent or self.root
        self.parts.append(o)
        return o

    def vault(self, rx, ry, length, loc, material, segs=14, thick=None, smooth=True, parent=None):
        """A barrel vault along z: a half-ellipse (rx wide each side, ry high) swept over `length`. With `thick` it is
        a shell open underneath (a roof); without, a solid half-cylinder (the gable fill under it)."""
        bm = bmesh.new()
        half = length / 2

        def ring(ax, ay, z):
            return [bm.verts.new(cv((math.cos(math.pi * i / segs) * ax, math.sin(math.pi * i / segs) * ay, z))) for i in range(segs + 1)]
        of, ob = ring(rx, ry, half), ring(rx, ry, -half)
        for i in range(segs):
            bm.faces.new((of[i], of[i + 1], ob[i + 1], ob[i]))
        if thick:
            inf, inb = ring(rx - thick, ry - thick, half), ring(rx - thick, ry - thick, -half)
            for i in range(segs):
                bm.faces.new((inf[i], inb[i], inb[i + 1], inf[i + 1]))
                bm.faces.new((of[i], inf[i], inf[i + 1], of[i + 1]))
                bm.faces.new((ob[i], ob[i + 1], inb[i + 1], inb[i]))
            for k in (0, segs):
                bm.faces.new((of[k], ob[k], inb[k], inf[k]))
        else:
            bm.faces.new(of)
            bm.faces.new(list(reversed(ob)))
            bm.faces.new((of[0], ob[0], ob[segs], of[segs]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('vault')
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new('vault', me)
        bpy.context.scene.collection.objects.link(o)
        o = self._finish(o, material, loc, (0, 0, 0), (1, 1, 1), False, parent)
        if smooth:
            # Smooth the curve only: the flat ends and rims stay crisp.
            for p in o.data.polygons:
                p.use_smooth = abs(p.normal.y) < 0.5 and p.area > 0
        return o

    def box(self, size, loc, material, rot=(0, 0, 0), smooth=False, parent=None):
        bpy.ops.mesh.primitive_cube_add(size=1)
        return self._finish(bpy.context.active_object, material, loc, rot, size, smooth, parent)

    def sphere(self, radius, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), seg=14, rings=9, smooth=True, parent=None):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=radius)
        return self._finish(bpy.context.active_object, material, loc, rot, scale, smooth, parent)

    def ico(self, radius, loc, material, scale=(1, 1, 1), sub=1, rot=(0, 0, 0), parent=None):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=radius)
        return self._finish(bpy.context.active_object, material, loc, rot, scale, False, parent)

    def cyl(self, radius, depth, loc, material, rot=(0, 0, 0), verts=12, smooth=False, scale=(1, 1, 1), parent=None):
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth)
        return self._finish(bpy.context.active_object, material, loc, rot, scale, smooth, parent)

    def cone(self, r1, r2, depth, loc, material, rot=(0, 0, 0), verts=12, smooth=False, scale=(1, 1, 1), parent=None):
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth)
        return self._finish(bpy.context.active_object, material, loc, rot, scale, smooth, parent)

    def torus(self, major, minor, loc, material, rot=(0, 0, 0), parent=None):
        bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=16, minor_segments=6)
        return self._finish(bpy.context.active_object, material, loc, rot, (1, 1, 1), True, parent)

    def prism(self, w, d, h, loc, material, rot=(0, 0, 0), overhang=0.0, parent=None):
        """Gable roof prism: ridge along local Y, base w x d at z=0, peak at z=h."""
        me = bpy.data.meshes.new('prism')
        x, y = w / 2 + overhang, d / 2 + overhang
        v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (0, -y, h), (0, y, h)]
        f = [(0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5), (0, 3, 2, 1)]
        me.from_pydata(v, [], f)
        me.update()
        o = bpy.data.objects.new('prism', me)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        return self._finish(o, material, loc, rot, (1, 1, 1), False, parent)

    def empty(self, name, loc=(0, 0, 0), parent=None):
        e = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(e)
        e.location = cv(loc)
        e.parent = parent or self.root
        return e

    def join_by_material(self):
        """Merge all mesh parts sharing a material into one object (keeps their world transforms)."""
        groups = {}
        for o in self.parts:
            if o.type == 'MESH' and o.data.materials:
                groups.setdefault((o.parent.name if o.parent else '', o.data.materials[0].name), []).append(o)
        for (pname, mname), objs in groups.items():
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            bpy.ops.object.join()
            j = bpy.context.active_object
            j.name = f'{pname}__{mname}'
        self.parts = []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def export(path, objects=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in (objects or bpy.context.scene.objects):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_materials='EXPORT', export_cameras=False, export_lights=False,
    )
