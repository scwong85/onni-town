"""Research mock-up: higher-detail couriers (NOT used by the game; see docs/research/courier-graphics.md).

Builds Ronja, Kai, Wilma, Bruno and Siri with sculpted-looking shapes instead of the game's primitive spheres and
boxes: a chibi head with a jaw and a nose bump, a painted face texture (an atlas of four expressions), anime hair
made of swept, tapered locks, a lathed coat with folds at the hem, mitten hands with thumbs, soled shoes and each
courier's own props. Keeps the game's node contract (root, Head, ArmL, ArmR, FootL, FootR, ScarfTail, Umbrella) and
the material names the game recolours by, so a model like this could drop into src/render/character.ts.

Three levels of detail come from the same code (Q presets below):
  lod0  hero: menus, turntable, portraits (subdivided twice)
  lod1  close-up in play (about 2x today's budget)
  lod2  town view, inside today's budget

  /tmp/bpyenv/bin/python tools/blender/mockups/courier_hd.py [ids...] [--lod lod0,lod1,lod2] [--ao] [--cycles]

Writes tools/blender/mockups/out/<id>_<lod>.glb (+ face atlas PNGs) and prints triangle counts.
"""
import math
import os
import sys

import bpy  # noqa: I001  (bpy first: it makes bmesh and mathutils importable)
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, HERE)
import faces  # noqa: E402  (the painted face atlas)

# ------------------------------------------------------------------------------------------------ quality presets
Q = {
    'lod0': dict(head=8, head_sub=2, ring=10, smul=1.6, sweep_sub=1, lathe=40, lathe_sub=1, box=4, box_sub=1, small=3, small_sub=1, tex=2048),
    'lod1': dict(head=6, head_sub=1, ring=6, smul=0.6, sweep_sub=0, lathe=22, lathe_sub=0, box=3, box_sub=0, small=1, small_sub=0, tex=1024),
    'lod2': dict(head=5, head_sub=0, ring=4, smul=0.4, sweep_sub=0, lathe=14, lathe_sub=0, box=2, box_sub=0, small=1, small_sub=0, tex=512),
}
q = Q['lod1']


# ------------------------------------------------------------------------------------------------ small maths
def V(x, y, z):
    """Three.js coordinates (y up, +z toward the viewer) to Blender (z up, -y front)."""
    return Vector((x, -z, y))


def T(v):
    return Vector((v[0], v[2], -v[1]))


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def hexrgb(h):
    h = h.lstrip('#')
    lin = lambda c: ((c / 255 + 0.055) / 1.055) ** 2.4 if c / 255 > 0.04045 else c / 255 / 12.92
    return tuple(lin(int(h[i:i + 2], 16)) for i in (0, 2, 4))


def shade(h, k):
    h = h.lstrip('#')
    return '#' + ''.join(f'{max(0, min(255, int(int(h[i:i + 2], 16) * k))):02x}' for i in (0, 2, 4))


def catmull(pts, n):
    """n samples along a Catmull-Rom spline through pts (Vectors)."""
    P = [pts[0] + (pts[0] - pts[1])] + list(pts) + [pts[-1] + (pts[-1] - pts[-2])]
    segs = len(pts) - 1
    out = []
    for i in range(n):
        u = i / (n - 1) * segs
        k = min(int(u), segs - 1)
        t = u - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    return out


# ------------------------------------------------------------------------------------------------ scene helpers
_mats = {}


def mat(name, hexcol, rough=0.75, tex=None, sss=0.0):
    key = name
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hexrgb(hexcol), 1)
    b.inputs['Roughness'].default_value = rough
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (0.05, 0.02, 0.01)
    if tex:
        img = bpy.data.images.load(tex)
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = img
        m.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
    _mats[key] = m
    return m


def detail(size):
    """Subdivision for a rounded part by its size: small buttons and laces stay cheap."""
    if size < 0.07:
        return q['small'] + 1, q['small_sub']
    if size < 0.2:
        return q['box'], q['small_sub'] if size < 0.12 else q['box_sub']
    return q['box'] + 1, q['box_sub']


class Builder:
    def __init__(self, name):
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)
        self.nodes = {}
        self.parts = []

    def empty(self, name, loc, parent=None):
        e = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(e)
        e.location = V(*loc)
        e.parent = parent or self.root
        self.nodes[name] = e
        return e

    def obj(self, bm, material, parent, sub=0, smooth_shade=True, name='part', bevel=0.0):
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        me.materials.append(material)
        for p in me.polygons:
            p.use_smooth = smooth_shade
        o.parent = parent
        if sub:
            md = o.modifiers.new('sub', 'SUBSURF')
            md.levels = sub
            md.render_levels = sub
        self.parts.append(o)
        return o

    # ---- primitives (all coordinates are node-local, Three.js axes) ----------------------------------------
    def quadsphere(self, level, fn, material, parent, sub=None, uv=None, name='qs', mat2=None, split=None):
        """A cube subdivided `level` times and pushed onto the unit sphere, then deformed by fn(x, y, z) -> (x, y, z)."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2.0)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=max(0, level - 1), use_grid_fill=True)
        for v in bm.verts:
            c = T(v.co)
            p = c.normalized()
            v.co = V(*fn(p.x, p.y, p.z, c))
        if uv:
            layer = bm.loops.layers.uv.new('UVMap')
            for f in bm.faces:
                for lp in f.loops:
                    lp[layer].uv = uv(T(lp.vert.co))
        if mat2 is not None:  # a second material on the faces split() picks (the back of the head: plain skin)
            for f in bm.faces:
                f.material_index = 1 if split(T(f.calc_center_median())) else 0
        o = self.obj(bm, material, parent, q['head_sub'] if sub is None else sub, name=name)
        if mat2 is not None:
            o.data.materials.append(mat2)
        return o

    def rbox(self, size, loc, material, parent, n=5.0, rot=(0, 0, 0), bend=None, sub=None, name='box'):
        """A rounded box (superellipsoid): smooth normals, no bevel artifacts. bend(x, y, z) may deform it."""
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2

        def f(x, y, z, c):
            nn = (abs(c.x) ** n + abs(c.y) ** n + abs(c.z) ** n) ** (1 / n)
            p = Vector((c.x / nn * sx, c.y / nn * sy, c.z / nn * sz))
            if bend:
                p = Vector(bend(p.x, p.y, p.z))
            p = Matrix.Rotation(math.radians(rot[1]), 3, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 3, 'X') @ Matrix.Rotation(math.radians(rot[2]), 3, 'Z') @ p
            return (p.x + loc[0], p.y + loc[1], p.z + loc[2])
        lv, sb = detail(max(size))
        return self.quadsphere(lv, f, material, parent, sub=sb if sub is None else sub, name=name)

    def ell(self, r, loc, material, parent, scale=(1, 1, 1), level=None, sub=None, name='ell', rot=(0, 0, 0)):
        def f(x, y, z, c):
            p = Vector((x * r * scale[0], y * r * scale[1], z * r * scale[2]))
            p = Matrix.Rotation(math.radians(rot[1]), 3, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 3, 'X') @ Matrix.Rotation(math.radians(rot[2]), 3, 'Z') @ p
            return (p.x + loc[0], p.y + loc[1], p.z + loc[2])
        lv, sb = detail(2 * r * max(scale))
        return self.quadsphere(level or lv, f, material, parent, sub=sb if sub is None else sub, name=name)

    def sweep(self, pts, radius, material, parent, flat=1.0, normal=None, ring=None, samples=None, closed=False,
              sub=None, name='sweep', caps=True, rmod=None, square=2.0):
        """A tube along a spline. radius(t) or a number; `flat` squashes the profile along `normal(p)` (a ribbon
        whose thin side faces that way: hair locks lie on the head, straps on the body). rmod(t, a) -> factor."""
        rmax = radius if not callable(radius) else max(radius(t / 8) for t in range(9))
        ring = ring or (max(4, q['ring'] - 2) if rmax < 0.025 else q['ring'])
        P = [Vector(p) for p in pts]
        if closed:
            m = len(P)
            per = max(1, round(56 * q['smul'] / m))
            S = []
            for i in range(m):
                p0, p1, p2, p3 = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
                for j in range(per):
                    t = j / per
                    S.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
        else:
            n = samples or max(4, int(len(pts) * 3 * q['smul']))
            S = catmull(P, n)
        rf = radius if callable(radius) else (lambda t, r=radius: r)
        bm = bmesh.new()
        rings = []
        N = len(S)
        prev_b = None
        for i, p in enumerate(S):
            t = i / (N - 1) if not closed else i / N
            if closed:
                tan = (S[(i + 1) % N] - S[(i - 1) % N]).normalized()
            else:
                tan = (S[min(i + 1, N - 1)] - S[max(i - 1, 0)]).normalized()
            nv = Vector(normal(p)) if normal else (prev_b if prev_b is not None else Vector((0, 1, 0)))
            nv = (nv - tan * nv.dot(tan))
            if nv.length < 1e-6:
                nv = Vector((1, 0, 0)) - tan * tan.x
            nv.normalize()
            if not normal:
                prev_b = nv
            bv = tan.cross(nv).normalized()
            r = rf(t)
            if r < 1e-4 and not closed and (i == 0 or i == N - 1):
                rings.append([bm.verts.new(V(*p))])
                continue
            rr = []
            for k in range(ring):
                a = 2 * math.pi * k / ring
                m = rmod(t, a) if rmod else 1.0
                ca, sa = math.cos(a), math.sin(a)
                if square != 2.0:  # a rounded rectangle: flat faces for straps and belts
                    ca, sa = math.copysign(abs(ca) ** (2 / square), ca), math.copysign(abs(sa) ** (2 / square), sa)
                off = bv * ca * r * m + nv * sa * r * flat * m
                rr.append(bm.verts.new(V(*(p + off))))
            rings.append(rr)
        L = len(rings)
        for i in range(L - 1 + (1 if closed else 0)):
            A, B = rings[i], rings[(i + 1) % L]
            if len(A) == 1 and len(B) == 1:
                continue
            if len(A) == 1:
                for k in range(ring):
                    bm.faces.new((A[0], B[k], B[(k + 1) % ring]))
            elif len(B) == 1:
                for k in range(ring):
                    bm.faces.new((A[k], B[0], A[(k + 1) % ring]))
            else:
                for k in range(ring):
                    bm.faces.new((A[k], B[k], B[(k + 1) % ring], A[(k + 1) % ring]))
        if caps and not closed:
            for rr, flip in ((rings[0], True), (rings[-1], False)):
                if len(rr) > 2:
                    f = bm.faces.new(list(reversed(rr)) if flip else rr)
                    bmesh.ops.poke(bm, faces=[f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self.obj(bm, material, parent, q['sweep_sub'] if sub is None else sub, name=name)

    def lathe(self, profile, material, parent, seg=None, sx=1.0, sz=1.0, wave=None, cap0=True, cap1=True,
              center=(0, 0, 0), sub=None, name='lathe', arc=None):
        """Surface of revolution round y. profile: [(y, r)] bottom to top. wave(theta, y) -> radius factor.
        theta 0 faces +z (the front)."""
        seg = seg or q['lathe']
        bm = bmesh.new()
        rings = []
        pr = catmull([Vector((r, y, 0)) for y, r in profile], max(len(profile), int(len(profile) * 2 * q['smul'])))
        a0, a1 = arc or (0, 2 * math.pi)
        full = arc is None
        cnt = seg if full else seg + 1
        for p in pr:
            r, y = p.x, p.y
            rr = []
            for k in range(cnt):
                th = a0 + (a1 - a0) * k / seg
                w = wave(th, y) if wave else 1.0
                rr.append(bm.verts.new(V(center[0] + math.sin(th) * r * sx * w, center[1] + y, center[2] + math.cos(th) * r * sz * w)))
            rings.append(rr)
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for k in range(seg):
                k2 = (k + 1) % cnt
                bm.faces.new((A[k], A[k2], B[k2], B[k]))
        if full:
            if cap0:
                f = bm.faces.new(list(reversed(rings[0])))
                bmesh.ops.poke(bm, faces=[f])
            if cap1:
                f = bm.faces.new(rings[-1])
                bmesh.ops.poke(bm, faces=[f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self.obj(bm, material, parent, q['lathe_sub'] if sub is None else sub, name=name)

    def join(self):
        """One mesh per (node, material), like the game's build (fewer draw calls)."""
        groups = {}
        for o in self.parts:
            groups.setdefault((o.parent.name, o.data.materials[0].name, 'noline' in o.name), []).append(o)
        for (pname, mname, nl), objs in groups.items():
            for o in objs:
                bpy.context.view_layer.objects.active = o
                for md in list(o.modifiers):
                    bpy.ops.object.modifier_apply(modifier=md.name)
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1:
                bpy.ops.object.join()
            j = bpy.context.active_object
            j.name = f'{pname}__{mname}' + ('__noline' if nl else '')
        self.parts = []


def orient(o, point, normal, spin=0.0):
    """Move a part built round the origin (its axis along +y, Three.js axes) to `point`, the axis along `normal`."""
    nb = V(*Vector(normal).normalized())
    rq = Vector((0, 0, 1)).rotation_difference(nb)
    o.data.transform(Matrix.Translation(V(*point)) @ rq.to_matrix().to_4x4() @ Matrix.Rotation(spin, 4, 'Z'))
    return o


# ------------------------------------------------------------------------------------------------ the head
HEAD_R = 0.44


def head_fn(x, y, z, c):
    x, y, z = x * HEAD_R, y * HEAD_R * 0.95, z * HEAD_R * 0.96
    # a soft jaw: the lower front narrows into a small, slightly forward chin
    if y < 0:
        k = smooth(0.0, -0.40, y)
        f = smooth(-0.15, 0.35, z)
        x *= 1 - 0.20 * k * (0.45 + 0.55 * f)
        z += 0.025 * k * f
        y -= 0.025 * k * f
    # cheeks: a touch fuller just under the eyes
    if z > 0:
        ch = math.exp(-((abs(x) - 0.25) ** 2 + (y + 0.15) ** 2) / 0.012)
        z += 0.012 * ch
        # a flatter face plane, so the painted eyes are not stretched round the sphere
        z *= 1 - 0.06 * smooth(0.25, 0.42, z) * smooth(-0.35, -0.05, y)
        # nose: a tiny bump the toon ramp catches
        z += 0.016 * math.exp(-(x ** 2 + (y + 0.135) ** 2) / 0.0009)
    return (x, y, z)


def face_uv(p):
    u = 0.5 + p.x / 0.9
    v = 0.5 + p.y / 0.9
    return (u * 0.5, 0.5 + v * 0.5)  # cell 0 (top left) of the 2 x 2 expression atlas


def hair_pt(az, el, k=1.08, dy=0.0):
    """A point on a sphere round the head: az 0 = front, + toward +x; el 0 = eye level, 90 = top (degrees)."""
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e) * HEAD_R * k, math.sin(e) * HEAD_R * 0.95 * k + dy, math.cos(a) * math.cos(e) * HEAD_R * 0.96 * k))


def head_out(p):
    return Vector(p) - Vector((0, 0.0, -0.02))


def lock(b, mat_, parent, path, width, flat=0.45, tip=0.0, start=1.0, name='lock'):
    """An anime hair lock: a ribbon lying on the head, wide at the root and tapering to a point."""
    def r(t):
        root = smooth(0.0, 0.12, t) * (1 - start) + start
        return max(tip, width * root * (1 - t) ** 0.9)
    return b.sweep(path, r, mat_, parent, flat=flat, normal=head_out, name=name)


def hair_cap(b, m, head, front_y=0.2, back_y=-0.3, k=1.07, side_y=-0.02):
    """The hair's base volume: a shell round the skull pulled inside the head where the face shows."""
    def f(x, y, z, c):
        p = Vector((x * HEAD_R * k, y * HEAD_R * 0.95 * k + 0.035, z * HEAD_R * 0.96 * k - 0.02))
        # retreat inside the head over the face (front, below the hairline) and under the ears
        front = smooth(0.05, 0.3, z) * smooth(front_y + 0.04, front_y - 0.06, p.y)
        side = smooth(side_y + 0.05, side_y - 0.05, p.y) * smooth(-0.25, 0.0, z)
        nape = smooth(back_y + 0.06, back_y - 0.04, p.y)
        s = max(front, side, nape)
        p = p * (1 - 0.2 * s)
        return (p.x, p.y, p.z)
    return b.quadsphere(max(3, q['head'] - 1), f, m, head, name='haircap')


def build_head(b, c, head):
    skin = mat('face', c['skin'], sss=0.15, tex=c['face_tex'])
    sk = mat('skin', c['skin'], sss=0.15)
    # the painted face covers the front half only; the back of the head is plain skin (the projection would mirror)
    b.quadsphere(q['head'], head_fn, skin, head, uv=face_uv, name='head', mat2=sk, split=lambda p: p.z < -0.02)
    for sx in (-1, 1):  # ears, mostly under the hair
        b.ell(0.07, (sx * 0.425, -0.085, -0.01), sk, head, scale=(0.45, 1.0, 0.75), rot=(0, sx * -20, 0), sub=q['small_sub'], name='ear')


# ------------------------------------------------------------------------------------------------ hair styles
def hair_bob(b, c, head, hm, hl):
    hair_cap(b, hm, head, front_y=0.22)
    # fringe: locks from the crown over the forehead, alternating lengths, tips flicking to the sides
    n = 9
    for i in range(n):
        u = (i / (n - 1)) * 2 - 1
        az = u * 62
        L = 0.95 if i % 2 == 0 else 0.8
        tip_el = lerp(26, 6, L) + abs(u) * 6
        pts = [hair_pt(az * 0.45, 72, 1.0), hair_pt(az * 0.8, 46, 1.1), hair_pt(az * 0.98, 26, 1.1), hair_pt(az * 1.08 + u * 6, tip_el, 1.05)]
        lock(b, hm if i % 3 else hl, head, pts, 0.105 - abs(u) * 0.02, name='fringe')
    # side locks framing the face down to the jaw
    for sx in (-1, 1):
        pts = [hair_pt(sx * 70, 45, 1.06), hair_pt(sx * 78, 18, 1.1), hair_pt(sx * 82, -15, 1.08), hair_pt(sx * 76, -42, 1.05, dy=-0.02), hair_pt(sx * 70, -52, 1.0, dy=-0.03)]
        lock(b, hm, head, pts, 0.11, name='side')
        pts = [hair_pt(sx * 100, 40, 1.07), hair_pt(sx * 104, 5, 1.12), hair_pt(sx * 102, -30, 1.1), hair_pt(sx * 92, -50, 1.12, dy=-0.02)]
        lock(b, hm, head, pts, 0.13, name='side2')
    # the back: locks down to the nape, the tips turning out
    n = 7
    for i in range(n):
        u = (i / (n - 1)) * 2 - 1
        az = 180 + u * 70
        pts = [hair_pt(az, 55, 1.05), hair_pt(az, 15, 1.12), hair_pt(az, -25, 1.1), hair_pt(az + u * 6, -48, 1.18, dy=-0.01)]
        lock(b, hm, head, pts, 0.16, name='back')
    if c.get('hatfn'):
        return
    # an ahoge (a single upright strand)
    pts = [hair_pt(10, 80, 1.04), Vector((0.06, 0.62, 0.05)), Vector((0.15, 0.68, 0.12)), Vector((0.2, 0.64, 0.17))]
    b.sweep(pts, lambda t: 0.035 * (1 - t) + 0.002, hl, head, flat=0.4, normal=lambda p: (0, 0, 1), name='ahoge')


def hair_spiky(b, c, head, hm, hl):
    hair_cap(b, hm, head, front_y=0.24, back_y=-0.22)
    for i in range(7):  # short spiky fringe
        u = (i / 6) * 2 - 1
        az = u * 60
        pts = [hair_pt(az * 0.5, 62, 1.02), hair_pt(az * 0.9, 40, 1.12), hair_pt(az * 1.05 + u * 10, 22 + abs(u) * 4, 1.2)]
        lock(b, hm, head, pts, 0.11, flat=0.6, name='spike')
    for i in range(12):  # spikes out round the sides and back, under the cap
        az = 75 + i * (210 / 11)
        az = az if az <= 180 else az
        pts = [hair_pt(az, 30, 1.0), hair_pt(az, 10, 1.15), hair_pt(az + 8, -8 + (i % 2) * 6, 1.32)]
        lock(b, hm if i % 2 else hl, head, pts, 0.12, flat=0.65, name='spike')
    for sx in (-1, 1):  # sideburns
        pts = [hair_pt(sx * 80, 20, 1.03), hair_pt(sx * 84, -5, 1.06), hair_pt(sx * 80, -25, 1.03)]
        lock(b, hm, head, pts, 0.07, name='burn')


def hair_braids(b, c, head, hm, hl, tie):
    hair_cap(b, hm, head, front_y=0.24, back_y=-0.18)
    for i in range(8):  # short bangs falling from under the headscarf's edge
        u = (i / 7) * 2 - 1
        az = u * 58
        pts = [hair_pt(az * 0.9, 40, 1.07), hair_pt(az, 25, 1.11), hair_pt(az * 1.06 + u * 4, 9 + (i % 2) * 6 + abs(u) * 6, 1.07)]
        lock(b, hm if i % 3 else hl, head, pts, 0.1, name='fringe')
    for sx in (-1, 1):
        # a plaited braid: lobes along a curve, each a little twisted
        start = hair_pt(sx * 100, -10, 1.08)
        path = [start, start + Vector((sx * 0.03, -0.15, 0.06)), start + Vector((sx * 0.04, -0.33, 0.12)), start + Vector((sx * 0.02, -0.5, 0.16))]
        S = catmull([Vector(p) for p in path], 7)
        for j in range(6):
            p = S[j]
            r = 0.075 - j * 0.006
            off = Vector((sx * (0.012 if j % 2 else -0.012), 0, 0))
            b.ell(r, tuple(p + off), hm if j % 2 else hl, head, scale=(1.0, 1.25, 0.9), rot=((-1) ** j * 20, 0, sx * (25 if j % 2 else -25)), name='plait')
        end = S[6]
        b.sweep([end + Vector((0, 0.03, 0)), end + Vector((0, -0.02, 0))], 0.04, tie, head, name='tie')
        b.sweep([end + Vector((0, -0.02, 0)), end + Vector((sx * 0.01, -0.1, 0.01)), end + Vector((sx * 0.03, -0.16, 0.02))], lambda t: 0.05 * (1 - t) + 0.005, hm, head, name='tuft')


def hair_crop(b, c, head, hm, hl):
    hair_cap(b, hm, head, front_y=0.28, back_y=-0.2, k=1.04)
    for sx in (-1, 1):
        pts = [hair_pt(sx * 80, 25, 1.02), hair_pt(sx * 84, 0, 1.05), hair_pt(sx * 82, -20, 1.03)]
        lock(b, hm, head, pts, 0.08, name='burn')


def hair_ponytail(b, c, head, hm, hl, tie):
    hair_cap(b, hm, head, front_y=0.2, back_y=-0.15)
    n = 7
    for i in range(n):  # swept fringe, all to one side
        u = i / (n - 1)
        az = lerp(-55, 60, u)
        pts = [hair_pt(az * 0.3 - 20, 74, 1.02), hair_pt(az * 0.8 - 10, 48, 1.1), hair_pt(az + 5, 24, 1.1), hair_pt(az + 16, 6 + (i % 2) * 8, 1.05)]
        lock(b, hm if i % 3 else hl, head, pts, 0.11, name='fringe')
    for sx in (-1, 1):
        pts = [hair_pt(sx * 74, 40, 1.06), hair_pt(sx * 80, 10, 1.1), hair_pt(sx * 82, -22, 1.08), hair_pt(sx * 74, -44, 1.04)]
        lock(b, hm, head, pts, 0.08, name='side')
    # a high ponytail: a tie at the back of the crown, then three locks swinging down and out to one side
    base = hair_pt(180, 30, 1.08)
    b.sweep([base + Vector((0, 0, 0.04)), base + Vector((0, 0, -0.04))], 0.07, tie, head, name='tie')
    for j, (dx, w, col) in enumerate(((0.0, 0.13, hm), (-0.05, 0.09, hl), (0.06, 0.09, hm))):
        pts = [base + Vector((dx * 0.3, 0.0, -0.03)), base + Vector((dx + 0.03, 0.02, -0.16)), base + Vector((dx * 1.3 + 0.08, -0.16, -0.27)), base + Vector((dx * 1.2 + 0.08, -0.42, -0.26)), base + Vector((dx + 0.1, -0.6, -0.16))]
        b.sweep(pts, lambda t, w=w: max(0.003, w * (0.75 + 0.25 * math.sin(math.pi * min(1, t * 1.8))) * (1 - t) ** 0.8), col, head, flat=0.75, name='tail')


# ------------------------------------------------------------------------------------------------ hats and head extras
def brim(b, m, head, y, r_in, depth, span, droop, center=(0, 0, -0.04), back=False, name='peak'):
    """A cap's peak: a curved brim following the crown, sloping down at the front edge."""
    R = r_in + depth / 2
    sgn = -1 if back else 1

    def bend(x, yy, z):
        a = x / R
        rr = R + z
        return (center[0] + math.sin(a) * rr, y + yy - droop * (z + depth / 2) / depth - 0.02 * (a / (span / 2 / R)) ** 2, center[2] + sgn * math.cos(a) * rr)
    b.rbox((span, 0.028, depth), (0, 0, 0), m, head, n=3.0, bend=bend, name=name)


def hat_postcap(b, c, head):
    a, bb = mat('hat_a', c['hat'][0]), mat('hat_b', c['hat'][1])
    b.lathe([(0.27, 0.43), (0.33, 0.445), (0.45, 0.46), (0.55, 0.45), (0.6, 0.41), (0.62, 0.3), (0.625, 0.0)], a, head, center=(0, 0, -0.05), name='crown')
    b.lathe([(0.265, 0.455), (0.28, 0.461), (0.35, 0.461), (0.365, 0.455)], bb, head, center=(0, 0, -0.05), cap0=False, cap1=False, name='band')
    brim(b, a, head, 0.28, 0.4, 0.2, 0.62, 0.07)
    # the horn badge
    m = mat('metal', '#e8b84a', rough=0.35)
    b.ell(0.065, (0, 0.42, 0.41), m, head, scale=(1, 1, 0.3), rot=(-10, 0, 0), name='badge')
    horn = [Vector((-0.035, 0.42, 0.435)), Vector((0.0, 0.448, 0.44)), Vector((0.03, 0.42, 0.435)), Vector((0.026, 0.395, 0.43))]
    b.sweep(horn, lambda t: 0.008 + 0.01 * t, mat('ink', '#7a4a1e'), head, ring=6, name='horn')


def hat_capback(b, c, head):
    a, bb = mat('hat_a', c['hat'][0]), mat('hat_b', c['hat'][1])
    prof = [(0.24, 0.45), (0.33, 0.462), (0.43, 0.45), (0.52, 0.405), (0.59, 0.33), (0.645, 0.22), (0.68, 0.1), (0.69, 0.0)]
    b.lathe(prof, a, head, center=(0, 0, -0.02), name='crown')
    for k in range(6):  # panel seams, following the crown
        th = k * math.pi / 3
        pts = [Vector((math.sin(th) * (r + 0.004), y, math.cos(th) * (r + 0.004) - 0.02)) for y, r in prof[1:-1]] + [Vector((0, 0.694, -0.02))]
        b.sweep(pts, 0.006, bb, head, ring=4, name='seam')
    b.ell(0.045, (0, 0.69, -0.02), bb, head, scale=(1, 0.5, 1), name='button')

    brim(b, bb, head, 0.255, 0.42, 0.2, 0.6, 0.03, center=(0, 0, -0.02), back=True)
    b.rbox((0.16, 0.06, 0.02), (0, 0.31, -0.47), bb, head, n=3, name='strap')


def hat_headscarf(b, c, head):
    a, bb = mat('hat_a', c['hat'][0]), mat('hat_b', c['hat'][1])
    R = (0.49, 0.47, 0.485)
    C0 = Vector((0, 0.08, -0.05))
    edge = lambda z: 0.1 + z * 0.5  # high over the forehead, low at the nape

    def f(x, y, z, cc):
        p = Vector((x * R[0], y * R[1], z * R[2])) + C0
        s_ = smooth(edge(p.z) + 0.03, edge(p.z) - 0.03, p.y)
        p = C0 + (p - C0) * (1 - 0.2 * s_)
        az = math.atan2(p.x, p.z)
        p += (p - C0).normalized() * 0.006 * math.sin(az * 9 + p.y * 14)  # cloth wrinkles
        return (p.x, p.y, p.z)
    b.quadsphere(q['head'], f, a, head, name='scarfcap')
    # the border: a band just above the edge, all round
    ring = []
    for k in range(24):
        az = 2 * math.pi * k / 24
        lo, hi = -1.2, 1.4
        for _ in range(30):  # find the elevation where the cap meets its edge line
            el = (lo + hi) / 2
            p = Vector((math.sin(az) * math.cos(el) * R[0], math.sin(el) * R[1], math.cos(az) * math.cos(el) * R[2])) + C0
            if p.y > edge(p.z) + 0.035:
                hi = el
            else:
                lo = el
        ring.append(C0 + (p - C0) * 1.012)
    b.sweep(ring, 0.03, bb, head, closed=True, flat=0.35, ring=8, square=4, normal=lambda p: Vector(p) - C0, name='border')
    # the knot at the nape and its two tails
    knot = Vector((0, -0.13, -0.5))
    b.ell(0.075, tuple(knot), a, head, scale=(1.2, 0.85, 0.8), name='knot')
    for sx in (-1, 1):
        pts = [knot, knot + Vector((sx * 0.07, -0.07, -0.04)), knot + Vector((sx * 0.11, -0.19, -0.05))]
        b.sweep(pts, lambda t: 0.065 * (1 - 0.5 * t), a, head, flat=0.3, normal=lambda p: (0, 0, -1), name='tail')


def hat_beanie(b, c, head):
    a, bb = mat('hat_a', c['hat'][0]), mat('hat_b', c['hat'][1])
    rib = lambda th, y: 1 + 0.018 * math.cos(th * 28)
    b.lathe([(0.2, 0.47), (0.34, 0.475), (0.48, 0.455), (0.6, 0.4), (0.68, 0.3), (0.73, 0.17), (0.745, 0.0)], a, head, center=(0, 0, -0.04), wave=rib, name='beanie')
    b.lathe([(0.16, 0.495), (0.18, 0.5), (0.31, 0.5), (0.33, 0.492)], bb, head, center=(0, 0, -0.04), wave=rib, cap0=False, cap1=False, name='cuff')
    # a pompom: a lumpy ball
    b.quadsphere(max(3, q['box']), lambda x, y, z, cc: ((x * 0.12) * (1 + 0.12 * math.sin(x * 9 + y * 7)), y * 0.11 + 0.82, z * 0.12 * (1 + 0.12 * math.cos(z * 8 + y * 5)) - 0.04), bb, head, sub=q['box_sub'], name='pompom')


def goggles_up(b, c, head):
    """Ski goggles pushed up onto the hairline: a band round the head, two eyepieces facing up and forward."""
    frame = mat('goggle', c['goggles'])
    lens = mat('lens', '#9fd3f0', rough=0.1)
    tilt = lambda az: 44 - 26 * (0.5 + 0.5 * math.cos(math.radians(az)))  # high at the front? no: lower at the back
    band = [hair_pt(az, 30 + 16 * math.cos(math.radians(az)), 1.12) for az in range(0, 360, 30)]
    b.sweep(band, 0.03, frame, head, flat=0.3, ring=8, square=4, normal=head_out, closed=True, name='gband')
    for sx in (-1, 1):
        cpt = hair_pt(sx * 24, 44, 1.16)
        nrm = (cpt - Vector((0, -0.05, 0))).normalized()
        rim = b.lathe([(-0.035, 0.0), (-0.035, 0.085), (-0.01, 0.1), (0.025, 0.1), (0.035, 0.088), (0.035, 0.0)], frame, head, seg=max(12, q['lathe'] // 2), name='gframe')
        orient(rim, cpt, nrm)
        ln = b.lathe([(0.0, 0.0), (0.0, 0.082), (0.02, 0.07), (0.028, 0.0)], lens, head, seg=max(12, q['lathe'] // 2), cap0=False, name='glens')
        orient(ln, cpt + nrm * 0.03, nrm)
        g = b.ell(0.02, (0, 0, 0), mat('glint', '#ffffff'), head, scale=(1.3, 0.25, 0.7), level=2, sub=0, name='glint_noline')
        orient(g, cpt + nrm * 0.062 + Vector((-0.025, 0.02, 0.0)), nrm)
    mid = hair_pt(0, 45, 1.16)
    b.sweep([hair_pt(-14, 45, 1.17), mid + Vector((0, 0.01, 0.01)), hair_pt(14, 45, 1.17)], 0.018, frame, head, name='gbridge')


def beard(b, c, head):
    """A full beard: a shell over the jaw from ear to ear, thick and clumpy at the chin, open round the mouth,
    with a drooping moustache over the gap and bushy brows (geometry, so they read at a distance)."""
    hm = mat('beard', c['hair'])
    hl = mat('beard_light', shade(c['hair'], 1.25))

    def f(x, y, z, cc):
        hx, hy, hz = head_fn(x, y, z, cc)
        p = Vector((hx, hy, hz))
        nrm = Vector((hx, hy * 1.1, hz)).normalized()
        front = smooth(-0.3, 0.05, hz)
        side = smooth(math.radians(45), math.radians(80), abs(math.atan2(hx, hz)))
        top = lerp(-0.15, 0.02, side)
        jaw = smooth(top, top - 0.07, hy)
        mouth = math.exp(-(hx ** 2 / 0.006 + (hy + 0.215) ** 2 / 0.0018))
        az = math.atan2(hx, hz)
        clump = 0.025 * max(0.0, math.sin(az * 7)) * smooth(-0.25, -0.4, hy)
        d = (0.035 + 0.11 * smooth(-0.2, -0.42, hy) * smooth(-0.1, 0.2, hz) + clump) * front * jaw * (1 - mouth)
        if d < 0.004:
            return tuple(p * 0.97)
        p = p + nrm * d
        p.y -= 0.09 * smooth(-0.22, -0.42, hy) * smooth(0.0, 0.3, hz)  # the chin hangs down
        return (p.x, p.y, p.z)
    b.quadsphere(q['head'], f, hm, head, name='beard')
    for sx in (-1, 1):
        pts = [Vector((sx * 0.012, -0.168, 0.445)), Vector((sx * 0.07, -0.18, 0.43)), Vector((sx * 0.12, -0.215, 0.4)), Vector((sx * 0.14, -0.26, 0.37))]
        b.sweep(pts, lambda t: 0.042 * (1 - t * 0.75), hl, head, flat=0.55, normal=lambda p: (p[0] * 0.4, 0.1, 1), name='mous')
        pts = [Vector((sx * 0.09, 0.07, 0.43)), Vector((sx * 0.18, 0.09, 0.415)), Vector((sx * 0.27, 0.065, 0.37))]
        b.sweep(pts, lambda t: 0.034 * (1 - t * 0.35), hm, head, flat=0.6, normal=lambda p: (p[0] * 0.5, 0.2, 1), name='brow')


# ------------------------------------------------------------------------------------------------ the body
def coat_profile(c):
    """(y, r) from the hem up to the neck, for this courier's coat."""
    hem = c.get('hem', 0.2)
    fl = c.get('flare', 1.0)
    pr = [(hem, 0.36 + 0.035 * fl), (hem + 0.03, 0.355 + 0.03 * fl), (0.32, 0.335 + 0.015 * fl), (0.44, 0.3), (0.54, 0.285), (0.66, 0.295), (0.78, 0.295), (0.87, 0.268), (0.93, 0.21), (0.975, 0.14), (1.0, 0.1)]
    return [p for p in pr if p[0] >= hem]


def coat_r(c, y):
    pr = coat_profile(c)
    for (y0, r0), (y1, r1) in zip(pr, pr[1:]):
        if y0 <= y <= y1:
            return lerp(r0, r1, (y - y0) / (y1 - y0))
    return pr[0][1] if y < pr[0][0] else pr[-1][1]


DEPTH = 0.82


def on_coat(c, x, y, front=1, lift=0.0):
    r = coat_r(c, y) + lift
    xx = max(-r * 0.98, min(r * 0.98, x))
    z = DEPTH * r * math.sqrt(max(0.0, 1 - (xx / r) ** 2))
    return Vector((xx, y, front * z))


def hem_wave(c):
    hem = c.get('hem', 0.2)
    return lambda th, y: 1 + 0.035 * math.sin(th * 7 + 0.5) * smooth(hem + 0.2, hem, y)


def build_body(b, c, root):
    coat = mat('coat', c['coat'])
    trim = mat('coat_trim', c['trim'])
    hem = c.get('hem', 0.2)
    b.lathe(coat_profile(c), coat, root, sz=DEPTH, wave=hem_wave(c), name='coat')
    # hem trim, following the folds
    w = hem_wave(c)
    ring = []
    for k in range(32):
        th = 2 * math.pi * k / 32
        r = (coat_r(c, hem + 0.012) + 0.004) * w(th, hem + 0.012)
        ring.append(Vector((math.sin(th) * r, hem + 0.012, math.cos(th) * r * DEPTH)))
    b.sweep(ring, 0.02, trim, root, closed=True, flat=1.0, name='hemtrim')
    # front placket and buttons
    pts = [on_coat(c, 0, y, lift=0.004) for y in (0.93, 0.8, 0.6, 0.4, hem + 0.03)]
    b.sweep(pts, 0.016, trim, root, flat=0.35, ring=8, square=4, normal=lambda p: (p[0], 0, p[2]), name='placket')
    metal = mat('metal', c.get('metal', '#e8b84a'), rough=0.35)
    for y in c.get('buttons', (0.74, 0.62, 0.36)):
        p = on_coat(c, 0.0, y, lift=0.012)
        b.ell(0.026, tuple(p), metal, root, scale=(1, 1, 0.45), name='button')
    # pockets: flaps on the hips
    if c.get('pockets', True):
        for sx in (-1, 1):
            p = on_coat(c, sx * 0.18, 0.38, lift=0.006)
            ang = math.degrees(math.atan2(p.x, p.z / DEPTH))
            b.rbox((0.14, 0.05, 0.022), tuple(p), coat, root, n=3.0, rot=(0, ang * 0.9, 0), name='pocket')
    # belt
    if c.get('belt', True):
        lea = mat('leather', c.get('leather', '#8a5a3c'))
        ring = [on_coat(c, math.sin(2 * math.pi * k / 24) * 0.4, 0.52, lift=0.008) for k in range(24)]
        ring = []
        for k in range(28):
            th = 2 * math.pi * k / 28
            r = coat_r(c, 0.52) + 0.008
            ring.append(Vector((math.sin(th) * r, 0.52, math.cos(th) * r * DEPTH)))
        b.sweep(ring, 0.04, lea, root, closed=True, flat=0.3, ring=8, square=5, normal=lambda p: (p[0], 0, p[2]), name='belt')
        p = on_coat(c, 0, 0.52, lift=0.018)
        b.rbox((0.085, 0.075, 0.02), tuple(p), metal, root, n=4, name='buckle')
    # neck
    b.sweep([Vector((0, 0.94, 0)), Vector((0, 1.12, 0.0))], 0.085, mat('skin', c['skin'], sss=0.15), root, name='neck')
    # chunky knitted scarf round the neck
    sc = mat('scarf', c['scarf'])
    loop = [Vector((math.sin(2 * math.pi * k / 12) * 0.2, 0.985 - 0.02 * math.cos(2 * math.pi * k / 12), math.cos(2 * math.pi * k / 12) * 0.175)) for k in range(12)]
    b.sweep(loop, 0.072, sc, root, closed=True, rmod=lambda t, a: 1 + 0.07 * math.cos(t * 2 * math.pi * 16), name='scarf')
    knot = Vector((-0.1, 0.96, 0.17))
    b.ell(0.07, tuple(knot), sc, root, scale=(1.1, 0.9, 0.8), name='knot')


def scarf_tail(b, c, tail, long=False):
    sc = mat('scarf', c['scarf'])
    tr = mat('scarf_b', c.get('scarf2', c['trim']))
    L = 0.66 if long else c.get('tail', 0.42)
    pts = [Vector((0, 0.03, 0.05)), Vector((0.02, -L * 0.3, 0.0)), Vector((0.0, -L * 0.65, -0.05)), Vector((-0.02, -L, -0.08))]
    b.sweep(pts, 0.065, sc, tail, flat=0.32, normal=lambda p: (0, 0.0, -1), name='tail', rmod=lambda t, a: 1 + 0.05 * math.cos(t * 40))
    end = pts[-1]
    # stripes and fringe at the end
    for j in range(2):
        y = end.y + 0.07 + j * 0.06
        z = end.z + 0.012
        b.rbox((0.135, 0.025, 0.05), (end.x + 0.005, y, z), tr, tail, n=3, sub=0, name='stripe')
    for k in range(5):
        x = end.x - 0.05 + k * 0.025
        b.sweep([Vector((x, end.y + 0.01, end.z)), Vector((x + 0.004, end.y - 0.07, end.z - 0.01))], lambda t: 0.012 * (1 - t) + 0.002, sc, tail, ring=5, name='fringe')


def build_arm(b, c, arm, sx, right):
    coat = mat('coat', c['coat'])
    trim = mat('coat_trim', c['trim'])
    skin = mat('skin', c['skin'], sss=0.15)
    bw = c.get('arm_r', 1.0)
    pts = [Vector((sx * -0.07, 0.03, 0)), Vector((sx * 0.0, 0.0, 0.0)), Vector((sx * 0.03, -0.12, 0.01)), Vector((sx * 0.048, -0.22, 0.035)), Vector((sx * 0.056, -0.3, 0.07))]
    b.sweep(pts, lambda t: (0.1 - 0.022 * t) * bw * (0.72 + 0.28 * smooth(0.0, 0.3, t)), coat, arm, name='sleeve', rmod=(lambda t, a: 1 + 0.06 * smooth(0.4, 0.6, t) * math.sin(a * 3)) if c.get('folds', True) else None)
    if c.get('sleeve_stripe'):
        st = mat('coat_trim', c['trim'])
        S = catmull(pts, 8)
        stripe = [p + Vector((sx * 0.085 * bw, 0, 0)) for p in S[1:-1]]
        b.sweep(stripe, 0.018, st, arm, flat=0.35, normal=lambda p: (sx, 0, 0), name='stripe')
    cuff = Vector((sx * 0.057, -0.305, 0.075))
    b.sweep([cuff + Vector((0, 0.02, -0.005)), cuff + Vector((sx * 0.005, -0.03, 0.01))], 0.088 * bw, trim, arm, name='cuff')
    glove = c.get('gloves')
    hm = mat('glove', glove) if glove else skin
    s = 1.25 if glove else 1.0
    hc = Vector((sx * 0.065, -0.385, 0.095))
    # a mitten: palm and fingers in one rounded block, slightly curled, plus a thumb in front
    b.rbox((0.07 * s, 0.12 * s, 0.1 * s), tuple(hc), hm, arm, n=2.6, rot=(12, 0, sx * -6), bend=lambda x, y, z: (x, y, z + 0.25 * (min(0, y)) ** 2 * 4), name='hand')
    tb = hc + Vector((sx * -0.03, 0.01, 0.045)) * s
    b.sweep([tb, tb + Vector((sx * -0.025, -0.03, 0.03)) * s, tb + Vector((sx * -0.03, -0.055, 0.035)) * s], lambda t: 0.024 * s * (1 - 0.35 * t), hm, arm, ring=6, name='thumb')
    if glove:
        b.sweep([cuff + Vector((sx * 0.004, -0.02, 0.008)), cuff + Vector((sx * 0.006, -0.06, 0.016))], 0.095 * bw, mat('glove_cuff', c.get('glove_cuff', '#e8b84a')), arm, name='gcuff')


def build_leg(b, c, foot, sx):
    pants = mat('pants', c.get('pants', '#5a4a6a'))
    kind = c.get('shoes', 'shoes')
    b.sweep([Vector((0, 0.36, 0)), Vector((0, 0.2, 0.0)), Vector((0, 0.06, 0.0))], lambda t: 0.078 - 0.01 * t, pants, foot, name='leg')
    up = mat('shoe', c.get('shoe', '#3a2f45'))
    so = mat('sole', c.get('sole', '#c23b57'))
    big = 1.15 if kind == 'boots' else 1.0

    def shoe(x, y, z):
        # toe rounder and lower, heel taller
        front = smooth(-0.05, 0.14, z)
        return (x * (1 + 0.12 * front), y - 0.03 * front * smooth(-0.02, 0.06, y), z)
    b.rbox((0.17 * big, 0.12 * big, 0.29 * big), (0, -0.02, 0.05), up, foot, n=2.8, bend=shoe, name='shoe')
    b.rbox((0.185 * big, 0.035 * big, 0.31 * big), (0, -0.083, 0.05), so, foot, n=4, sub=q['small_sub'], name='sole')
    if kind in ('shoes', 'sneakers', 'runners'):  # laces
        lace = mat('lace', c.get('lace', '#fffaf2'))
        for k in range(3):
            b.rbox((0.08, 0.014, 0.018), (0, 0.035 - k * 0.018, 0.04 + k * 0.035), lace, foot, n=3, sub=0, rot=(-35, 0, 0), name='lace_noline')
    if kind == 'sneakers':
        b.ell(0.075, (0, -0.045, 0.165), so, foot, scale=(1.15, 0.6, 0.8), name='toecap')
    if kind == 'runners':
        st = mat('sole', c.get('sole'))
        for s2 in (-1, 1):
            b.rbox((0.012, 0.035, 0.16), (s2 * 0.088, -0.02, 0.05), st, foot, n=3, sub=0, rot=(0, 0, 0), name='stripe_noline')
    if kind == 'shoes':
        b.sweep([Vector((0, 0.08, 0)), Vector((0, 0.14, 0))], 0.083, mat('sock', '#fffaf2'), foot, name='sock')
    if kind == 'wellies':
        b.lathe([(-0.02, 0.095), (0.1, 0.098), (0.22, 0.102), (0.25, 0.108), (0.27, 0.11)], up, foot, cap0=False, cap1=True, name='shaft')
        b.lathe([(0.24, 0.112), (0.25, 0.116), (0.28, 0.116), (0.29, 0.112)], so, foot, cap0=False, cap1=False, name='rim')
    if kind == 'boots':
        b.lathe([(0.0, 0.1), (0.09, 0.098), (0.13, 0.1)], up, foot, cap0=False, cap1=True, name='shaft')
        b.sweep([Vector((math.sin(2 * math.pi * k / 10) * 0.105, 0.11, math.cos(2 * math.pi * k / 10) * 0.105)) for k in range(10)], 0.022, mat('boot_cuff', shade(c.get('shoe'), 0.7)), foot, closed=True, name='bcuff')
    if c.get('kneepads'):
        b.rbox((0.13, 0.1, 0.06), (0, 0.17, 0.06), mat('kneepad', c['kneepads']), foot, n=3, bend=lambda x, y, z: (x, y, z - 0.6 * x * x), name='knee')


def build_bag(b, c, root):
    lea = mat('leather', c.get('leather', '#8a5a3c'))
    metal = mat('metal', c.get('metal', '#e8b84a'), rough=0.35)
    bend = lambda x, y, z: (x, y, z - 0.35 * x * x)
    b.rbox((0.34, 0.27, 0.13), (0.36, 0.5, -0.12), lea, root, n=3.5, rot=(0, -38, 0), bend=bend, name='bag')
    b.rbox((0.355, 0.17, 0.03), (0.4, 0.57, -0.035), lea, root, n=3.5, rot=(-6, -38, 0), bend=bend, name='flap')
    b.rbox((0.06, 0.07, 0.02), (0.39, 0.52, -0.01), metal, root, n=4, rot=(0, -38, 0), name='clasp')
    # strap: over the left shoulder, lying on the coat front and back
    front = [on_coat(c, x, y, 1, lift=0.012) for x, y in ((0.3, 0.62), (0.15, 0.72), (0.0, 0.8), (-0.14, 0.87))]
    back = [on_coat(c, x, y, -1, lift=0.012) for x, y in ((-0.14, 0.87), (0.0, 0.79), (0.18, 0.69), (0.3, 0.62))]
    top = Vector((-0.2, 0.955, 0.0))
    pts = [Vector((0.37, 0.6, -0.02))] + front + [top] + back + [Vector((0.33, 0.6, -0.2))]
    b.sweep(pts, 0.036, lea, root, flat=0.25, ring=8, square=5, normal=lambda p: (p[0], 0.15 if p[1] > 0.9 else 0, p[2] / DEPTH), samples=int(40 * q['smul']), name='strap')
    if c.get('letters'):
        paper = mat('paper', '#fffaf2')
        for i in range(3):
            b.rbox((0.15, 0.11, 0.012), (0.3 + i * 0.045, 0.66 + (1 - abs(i - 1)) * 0.02, -0.12 - i * 0.02), paper, root, n=6, rot=(0, -38, (i - 1) * -25), sub=0, name='letter')
        b.rbox((0.15, 0.11, 0.012), (0.345, 0.68, -0.14), mat('paper2', '#fff1dc'), root, n=6, rot=(0, -38, 0), sub=0, name='letter')


# ------------------------------------------------------------------------------------------------ courier props
def prop_whistle(b, c, root):
    cord = mat('cord', '#3a2a2a')
    pts = [on_coat(c, x, y, 1, lift=0.02) for x, y in ((-0.13, 0.95), (-0.08, 0.86), (0.0, 0.8), (0.07, 0.86), (0.13, 0.95))]
    b.sweep(pts, 0.008, cord, root, ring=5, name='cord')
    p = on_coat(c, 0.03, 0.78, 1, lift=0.04)
    b.sweep([p + Vector((-0.04, 0.01, 0)), p + Vector((0.05, -0.01, 0.0))], lambda t: 0.024 - 0.006 * t, mat('silver', '#d8dce4', rough=0.25), root, name='whistle')


def prop_hemstripe(b, c, root):
    hem = c.get('hem', 0.2)
    w = hem_wave(c)
    ring = []
    y = hem + 0.06
    for k in range(32):
        th = 2 * math.pi * k / 32
        r = (coat_r(c, y) + 0.004) * w(th, y)
        ring.append(Vector((math.sin(th) * r, y, math.cos(th) * r * DEPTH)))
    b.sweep(ring, 0.011, mat('piping', c['hat'][0]), root, closed=True, name='piping')


def prop_jersey(b, c, root):
    # a big 7 on the back, as raised appliqué (right of the scarf tail)
    wh = mat('coat_trim', c['trim'])
    x0 = 0.06
    p1 = [on_coat(c, x0 + x, 0.8, -1, lift=0.016) for x in (-0.09, 0.0, 0.09)]
    b.sweep(p1, 0.026, wh, root, flat=0.3, ring=8, square=4, normal=lambda p: (p[0], 0, p[2]), name='seven')
    p2 = [on_coat(c, x0 + x, y, -1, lift=0.016) for x, y in ((0.08, 0.8), (0.03, 0.68), (-0.01, 0.56))]
    b.sweep(p2, 0.026, wh, root, flat=0.3, ring=8, square=4, normal=lambda p: (p[0], 0, p[2]), name='seven')


def prop_mitt(b, c, arm, sx):
    m = mat('mitt', '#a8692e')
    m2 = mat('mitt_pocket', '#7a4a1e')
    hc = Vector((sx * 0.07, -0.42, 0.1))
    b.rbox((0.12, 0.26, 0.26), tuple(hc), m, arm, n=2.4, rot=(10, sx * 80, 0), bend=lambda x, y, z: (x - 0.5 * (y * y + z * z) * sx * -1, y, z), name='mitt')
    b.ell(0.08, tuple(hc + Vector((sx * 0.06, 0.01, 0.0))), m2, arm, scale=(0.4, 1.2, 1.1), name='pocket')
    for k in range(3):  # lacing
        b.sweep([hc + Vector((sx * 0.02, 0.12, -0.08 + k * 0.08)), hc + Vector((sx * 0.02, 0.14, -0.06 + k * 0.08))], 0.012, m2, arm, ring=5, name='lace_noline')


def prop_wristband(b, c, arm, sx):
    cuff = Vector((sx * 0.057, -0.305, 0.075))
    b.sweep([cuff + Vector((0, -0.005, 0)), cuff + Vector((sx * 0.003, -0.05, 0.01))], 0.094, mat('band', '#d9506a'), arm, name='wrist')


def prop_crook(b, c, arm, sx):
    wood = mat('wood', '#8a5a3a')
    hc = Vector((sx * 0.07, -0.39, 0.1))
    shaft = [hc + Vector((0, -0.9, 0.0)), hc + Vector((0, 0.0, 0.0)), hc + Vector((0, 0.6, 0.0))]
    b.sweep(shaft, lambda t: 0.024 - 0.004 * t, wood, arm, ring=8, name='shaft')
    top = hc + Vector((0, 0.6, 0))
    hook = [top, top + Vector((0, 0.1, 0.02)), top + Vector((0, 0.17, 0.1)), top + Vector((0, 0.13, 0.2)), top + Vector((0, 0.04, 0.22)), top + Vector((0, -0.02, 0.19))]
    b.sweep(hook, 0.022, wood, arm, ring=8, name='hook')
    bell = top + Vector((0, 0.07, 0.2))
    gold = mat('metal', '#e8b84a', rough=0.35)
    b.lathe([(-0.05, 0.045), (-0.04, 0.042), (-0.01, 0.03), (0.02, 0.02), (0.035, 0.0)], gold, arm, center=tuple(bell + Vector((0, -0.05, 0))), name='bell')
    b.ell(0.016, tuple(bell + Vector((0, -0.105, 0))), mat('ink', '#7a4a1e'), arm, name='clapper')
    b.sweep([bell + Vector((0, 0.0, 0)), bell + Vector((0, 0.06, 0))], 0.006, mat('cord', '#c0614f'), arm, ring=4, name='bellcord')


def prop_shawl(b, c, root):
    wool = mat('shawl', c['scarf'])
    hem = 0.66

    def wave(th, y):
        return 1 + 0.03 * math.sin(th * 10) * smooth(0.8, hem, y)
    # a knitted triangle shawl: a short cape over the shoulders, longer at the back
    prof = [(hem, 0.355), (0.74, 0.345), (0.83, 0.32), (0.9, 0.27), (0.95, 0.21), (0.985, 0.16)]
    b.lathe(prof, wool, root, sz=0.9, wave=wave, cap0=False, cap1=False, name='shawl')
    ring = [Vector((math.sin(2 * math.pi * k / 30) * 0.357 * wave(2 * math.pi * k / 30, hem), hem + 0.005, math.cos(2 * math.pi * k / 30) * 0.357 * 0.9 * wave(2 * math.pi * k / 30, hem))) for k in range(30)]
    b.sweep(ring, 0.018, mat('shawl_knot', shade(c['scarf'], 0.85)), root, closed=True, name='shem')
    # knot at the front
    b.ell(0.06, tuple(on_coat(c, 0.0, 0.8, 1, lift=0.08)), mat('shawl_knot', shade(c['scarf'], 0.85)), root, name='sknot')
    for sx in (-1, 1):
        p = on_coat(c, sx * 0.03, 0.78, 1, lift=0.07)
        b.sweep([p, p + Vector((sx * 0.04, -0.1, 0.01)), p + Vector((sx * 0.05, -0.18, 0.0))], lambda t: 0.045 * (1 - 0.5 * t), wool, root, flat=0.4, normal=lambda pp: (0, 0, 1), name='send')


def prop_skirt(b, c, root):
    sk = mat('skirt', c['skirt'])
    hem = c.get('hem', 0.2)
    b.lathe([(0.08, 0.44), (0.12, 0.43), (0.2, 0.39), (0.3, 0.34), (0.36, 0.3)], sk, root, sz=0.88, wave=lambda th, y: 1 + 0.05 * math.sin(th * 9) * smooth(0.3, 0.08, y), cap0=False, cap1=True, name='skirt')
    ring = [Vector((math.sin(2 * math.pi * k / 36) * 0.442 * (1 + 0.05 * math.sin(2 * math.pi * k / 36 * 9)), 0.085, math.cos(2 * math.pi * k / 36) * 0.442 * 0.88 * (1 + 0.05 * math.sin(2 * math.pi * k / 36 * 9)))) for k in range(36)]
    b.sweep(ring, 0.016, mat('skirt_trim', c['trim']), root, closed=True, name='strim')


def prop_toggles(b, c, root):
    wood = mat('wood', '#8a5a3a')
    for y in (0.72, 0.62, 0.42, 0.33):
        p = on_coat(c, 0.0, y, 1, lift=0.012)
        b.sweep([p + Vector((-0.035, 0, 0)), p + Vector((0.035, 0, 0))], 0.014, wood, root, ring=6, name='toggle')


def prop_straps(b, c, root):
    den = mat('overalls', '#3a4a6a')
    metal = mat('metal', '#e8b84a', rough=0.35)
    for sx in (-1, 1):
        f = [on_coat(c, sx * x, y, 1, lift=0.01) for x, y in ((0.13, 0.5), (0.13, 0.62), (0.14, 0.78), (0.15, 0.88))]
        top = Vector((sx * 0.17, 0.95, 0.0))
        bk = [on_coat(c, sx * x, y, -1, lift=0.01) for x, y in ((0.12, 0.88), (0.06, 0.75), (0.0, 0.62))]
        b.sweep(f + [top] + bk, 0.04, den, root, flat=0.25, ring=8, square=5, normal=lambda p: (p[0], 0.2 if p[1] > 0.9 else 0, p[2] / DEPTH), samples=int(26 * q['smul']), name='strap')
        b.ell(0.03, tuple(on_coat(c, sx * 0.13, 0.62, 1, lift=0.022)), metal, root, scale=(1, 1, 0.5), name='btn')
    # a bib pocket
    b.rbox((0.3, 0.14, 0.02), tuple(on_coat(c, 0, 0.55, 1, lift=0.01)), den, root, n=4, bend=lambda x, y, z: (x, y, z - 0.6 * x * x), name='bib')


def prop_bigbelt(b, c, root):
    lea = mat('belt_big', '#4a3020')
    ring = []
    for k in range(28):
        th = 2 * math.pi * k / 28
        r = coat_r(c, 0.45) + 0.012
        ring.append(Vector((math.sin(th) * r, 0.45, math.cos(th) * r * DEPTH)))
    b.sweep(ring, 0.07, lea, root, closed=True, flat=0.22, ring=8, square=5, normal=lambda p: (p[0], 0, p[2]), name='lbelt')
    b.rbox((0.15, 0.12, 0.03), tuple(on_coat(c, 0, 0.45, 1, lift=0.03)), mat('metal', '#e8b84a', rough=0.35), root, n=4, name='lbuckle')


def prop_wingpack(b, c, root):
    pack = mat('pack', shade(c['coat'], 0.7))
    wing = mat('wing', c['scarf'])
    wing2 = mat('wing_tip', c['trim'])
    b.rbox((0.3, 0.32, 0.14), (0, 0.68, -0.33), pack, root, n=3.0, bend=lambda x, y, z: (x, y, z + 0.5 * x * x), name='pack')
    for sx in (-1, 1):  # folded glider wings: a long panel each side in a V behind the shoulders, a trim edge
        def bend(x, y, z, sx=sx):
            return (x, y, z - 0.25 * y * y)
        b.rbox((0.17, 0.48, 0.035), (sx * 0.17, 0.86, -0.41), wing, root, n=3.2, rot=(-6, sx * 10, sx * -30), name='wingpanel')
        b.rbox((0.045, 0.44, 0.045), (sx * 0.235, 0.9, -0.415), wing2, root, n=3.2, rot=(-6, sx * 10, sx * -30), name='wingedge')
    b.rbox((0.1, 0.06, 0.03), (0, 0.6, -0.41), mat('metal', c['trim'], rough=0.35), root, n=4, name='packclip')
    for sx in (-1, 1):  # shoulder straps
        pts = [Vector((sx * 0.1, 0.8, -0.27)), Vector((sx * 0.15, 0.93, -0.12)), on_coat(c, sx * 0.17, 0.85, 1, lift=0.01), on_coat(c, sx * 0.19, 0.7, 1, lift=0.01)]
        b.sweep(pts, 0.026, pack, root, flat=0.3, ring=8, square=5, normal=lambda p: (p[0], 0.3 if p[1] > 0.9 else 0, p[2]), name='pstrap')


# ------------------------------------------------------------------------------------------------ couriers
COURIERS = {
    'ronja': dict(coat='#d9506a', trim='#fff1dc', scarf='#ffd166', hair='#4a3b5c', skin='#ffd9c0', hat=('#c23b57', '#fff1dc'),
                  hairstyle='bob', hatfn='postcap', shoes='shoes', shoe='#3a2f45', sole='#c23b57', letters=True,
                  props=('whistle', 'hemstripe'), buttons=(0.74, 0.64, 0.36),
                  face=dict(eyes='round', iris='#7a4a32', brows='none', mouth='smile', freckles=True, blush=True)),
    'kai': dict(coat='#2f8fd6', trim='#ffffff', scarf='#ffffff', scarf2='#2f8fd6', hair='#2a2a35', skin='#e9b98f', hat=('#2f8fd6', '#ffffff'),
                hairstyle='spiky', hatfn='capback', tail=0.3, shoes='sneakers', shoe='#2f8fd6', sole='#fffaf2', height=1.02, letters=False,
                props=('jersey',), arm_props={'L': 'mitt', 'R': 'wristband'}, sleeve_stripe=True, pockets=False, hem=0.24, flare=0.6,
                face=dict(eyes='wide', iris='#3a6aa8', brows='thick', mouth='grin')),
    'wilma': dict(coat='#5a9e4b', trim='#f6ead0', scarf='#c0614f', hair='#d99a4a', skin='#ffd9c0', hat=('#3f7a35', '#f6ead0'),
                  hairstyle='braids', hatfn='headscarf', shoes='wellies', shoe='#e0b030', sole='#8a6a20', skirt='#3f7a35', height=0.96,
                  hem=0.3, flare=0.4, belt=False, pockets=False, bag=True, props=('shawl', 'skirt', 'toggles'), arm_props={'L': 'crook'},
                  buttons=(), face=dict(eyes='smile', iris='#5a7a3a', lashes=True, brows='thin', mouth='cat', blush=True)),
    'bruno': dict(coat='#a85a24', trim='#5a3a24', scarf='#e8d2a0', hair='#4a3020', skin='#d9a07a', hat=('#c8762e', '#f6ead0'),
                  hairstyle='crop', hatfn='beanie', shoes='boots', shoe='#5a3a24', sole='#2a2020', build=1.32, height=1.1, beard=True,
                  gloves='#6b4a2e', glove_cuff='#e8b84a', belt=False, props=('straps', 'bigbelt'), arm_r=1.12, buttons=(), bag=True, pants='#3a4a6a',
                  face=dict(eyes='narrow', iris='#4a3020', brows='none', mouth='flat', nose=True)),
    'siri': dict(coat='#7b5cd6', trim='#ffd166', scarf='#59d0e6', scarf2='#ffd166', hair='#e07ab0', skin='#ffe0cc', hairstyle='ponytail',
                 goggles='#3a3050', shoes='runners', shoe='#59d0e6', sole='#fffaf2', build=0.9, bag=False, hem=0.36, flare=0.2,
                 longscarf=True, kneepads='#3a3050', pants='#4a3a70', props=('wingpack',), pockets=False, buttons=(0.74, 0.62),
                 face=dict(eyes='wide', iris='#3aa8c0', brows='thin', mouth='smirk')),
}


def build_courier(cid, lod):
    global q
    q = Q[lod]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    c = dict(COURIERS[cid])
    tex = os.path.join(OUT, f'{cid}_face_{q["tex"]}.png')
    faces.draw_atlas(c, tex, q['tex'])
    c['face_tex'] = tex
    b = Builder('Courier')
    b.root.scale = (c.get('build', 1.0), c.get('build', 1.0), c.get('height', 1.0))
    root = b.empty('root', (0, 0, 0))
    head = b.empty('Head', (0, 1.32, 0), root)
    tail = b.empty('ScarfTail', (-0.12, 0.96, -0.2), root)
    b.empty('Umbrella', (0, 2.35, 0), root)
    arms = {'L': b.empty('ArmL', (-0.36, 0.86, 0), root), 'R': b.empty('ArmR', (0.36, 0.86, 0), root)}
    feet = {'L': b.empty('FootL', (-0.14, 0.1, 0)), 'R': b.empty('FootR', (0.14, 0.1, 0))}

    build_head(b, c, head)
    hm, hl = mat('hair', c['hair']), mat('hair_light', shade(c['hair'], 1.3))
    tie = mat('tie', c.get('scarf', '#d9506a'))
    hs = c['hairstyle']
    if hs == 'bob':
        hair_bob(b, c, head, hm, hl)
    elif hs == 'spiky':
        hair_spiky(b, c, head, hm, hl)
    elif hs == 'braids':
        hair_braids(b, c, head, hm, hl, tie)
    elif hs == 'crop':
        hair_crop(b, c, head, hm, hl)
    elif hs == 'ponytail':
        hair_ponytail(b, c, head, hm, hl, tie)
    {'postcap': hat_postcap, 'capback': hat_capback, 'headscarf': hat_headscarf, 'beanie': hat_beanie}.get(c.get('hatfn'), lambda *a: None)(b, c, head)
    if c.get('goggles'):
        goggles_up(b, c, head)
    if c.get('beard'):
        beard(b, c, head)

    build_body(b, c, root)
    scarf_tail(b, c, tail, long=c.get('longscarf', False))
    for k, sx in (('L', -1), ('R', 1)):
        build_arm(b, c, arms[k], sx, k == 'R')
        build_leg(b, c, feet[k], sx)
        ap = c.get('arm_props', {}).get(k)
        if ap:
            {'mitt': prop_mitt, 'wristband': prop_wristband, 'crook': prop_crook}[ap](b, c, arms[k], sx)
    if c.get('bag', True) and cid != 'siri':
        build_bag(b, c, root)
    for p in c.get('props', ()):
        {'whistle': prop_whistle, 'hemstripe': prop_hemstripe, 'jersey': prop_jersey, 'shawl': prop_shawl, 'skirt': prop_skirt,
         'toggles': prop_toggles, 'straps': prop_straps, 'bigbelt': prop_bigbelt, 'wingpack': prop_wingpack}[p](b, c, root)
    b.join()
    return b


def tri_count(verbose=False):
    dg = bpy.context.evaluated_depsgraph_get()
    tris = 0
    meshes = 0
    rows = []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        rows.append((len(me.loop_triangles), o.name))
        meshes += 1
        e.to_mesh_clear()
    if verbose:
        for n, name in sorted(rows, reverse=True)[:25]:
            print(f'   {n:6d}  {name}')
    return tris, meshes


def bake_ao(samples=48):
    """Ambient occlusion baked into a colour attribute (exported as COLOR_0; the game would multiply it in)."""
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    objs = [o for o in s.objects if o.type == 'MESH']
    for o in objs:
        if 'AO' not in o.data.color_attributes:
            o.data.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER')
        o.data.color_attributes.active_color = o.data.color_attributes['AO']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    s.render.bake.target = 'VERTEX_COLORS'
    s.world = s.world or bpy.data.worlds.new('w')
    s.world.light_settings.distance = 0.35
    bpy.ops.object.bake(type='AO')
    # lift the AO so it shades softly rather than going black (toon art wants a hint, not dirt)
    for o in objs:
        a = o.data.color_attributes['AO']
        for d in a.data:
            v = d.color[0]
            v = 0.4 + 0.6 * v
            d.color = (v, v, v, 1)  # noqa


def export(path, ao=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.context.scene.objects:
        o.select_set(True)
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
              export_materials='EXPORT', export_cameras=False, export_lights=False, export_image_format='AUTO')
    kw['export_vertex_color'] = 'ACTIVE' if ao else 'NONE'
    if ao:
        kw['export_all_vertex_colors'] = False
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError:
        kw.pop('export_vertex_color', None)
        kw.pop('export_all_vertex_colors', None)
        bpy.ops.export_scene.gltf(**kw)


if __name__ == '__main__':
    args = sys.argv[1:]
    lods = ['lod1']
    ao = '--ao' in args
    if '--lod' in args:
        lods = args[args.index('--lod') + 1].split(',')
    ids = [a for a in args if a in COURIERS] or list(COURIERS)
    for cid in ids:
        for lod in lods:
            build_courier(cid, lod)
            t, m = tri_count('-v' in args)
            if ao:
                bake_ao()
            path = os.path.join(OUT, f'{cid}_{lod}.glb')
            export(path, ao)
            print(f'{cid} {lod}: {t} triangles, {m} meshes, {os.path.getsize(path) // 1024} KB')
