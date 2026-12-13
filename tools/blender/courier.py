"""The shared chibi doll: every courier and every townsperson is a clone of this model (src/render/character.ts).

Shapes follow the research mock-ups (tools/blender/mockups/courier_hd.py, docs/research/courier-graphics.md) at about
their town level of detail: a sculpted head with a soft jaw and a flat face plane for the painted face, hair made of
tapered locks, a lathed coat with folds at the hem, mitten hands with thumbs, soled shoes, a curved satchel and a
knitted scarf.

Node contract with character.ts and animator.ts (do not rename): root (body, bag), Head, ArmL, ArmR, FootL, FootR (the
feet hang off the model root, not off `root`), ScarfTail, Umbrella. Under Head there is one node per hair style
(Hair_<style>: character.ts keeps the one asked for and drops the rest; Hair_default's Ahoge goes under a hat) and the face extras (Extra_beard,
Extra_moustache). Meshes are joined per (node, material) and named `<node>__<material>`; the game recolours by
material name, so names are the contract too:

  face (the head: painted at runtime, has UVs), skin (ears, neck), hand, coat, coat_trim, scarf, pants, boot (shoe
  upper), sole, lace, belt, leather (satchel), bag_metal, paper, metal (buttons, buckle, hair clip), hair, hair_light,
  hair_tie, beard, beard_light, umbrella_a, umbrella_b.

The face UVs: the front of the head is projected flat. A cell spans FACE_SPAN metres round (FACE_CX, FACE_CY) in
Head-local x, y; faces behind the head take the cell's left or right edge (plain skin in the painted texture), so the
projection never mirrors onto the back. src/render/facepaint.ts paints the cells to match these numbers.

Feet are at y=0 (the game offsets by the capsule), the head centre at y 1.32 with a radius of 0.44.
"""
import math

import bpy  # noqa: F401  (bpy first: it makes bmesh and mathutils importable)
import bmesh
from mathutils import Matrix, Vector

from lib import hexrgb, mat as lib_mat

# Detail: about the mock-ups' town level (lod2), with a finer head for the painted face and the silhouette.
Q = dict(head=6, ring=6, smul=0.4, lathe=16, box=3, small=1)

HEAD_R = 0.44
FACE_SPAN = 0.72
FACE_CX, FACE_CY = 0.0, -0.06
FACE_PAD = 0.03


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


def rot3(rot):
    return Matrix.Rotation(math.radians(rot[1]), 3, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 3, 'X') @ Matrix.Rotation(math.radians(rot[2]), 3, 'Z')


def mat(name, hexcol):
    return lib_mat(name, hexrgb(hexcol))


# ------------------------------------------------------------------------------------------------ the builder
class Builder:
    """Parts are bmesh shapes built in node-local Three.js coordinates; join() merges them per (node, material)."""

    def __init__(self, name):
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)
        self.parts = []

    def empty(self, name, loc, parent=None):
        e = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(e)
        e.location = V(*loc)
        e.parent = parent or self.root
        return e

    def obj(self, bm, material, parent, name='part', smooth_shade=True):
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        if material is not None:
            me.materials.append(material)
        for p in me.polygons:
            p.use_smooth = smooth_shade
        o.parent = parent
        self.parts.append(o)
        return o

    def detail(self, size):
        """Grid level for a rounded part by its size: buttons and laces stay cheap."""
        if size < 0.07:
            return Q['small'] + 1
        if size < 0.2:
            return Q['box']
        return Q['box'] + 1

    def quadsphere(self, level, fn, material, parent, name='qs', uv=None):
        """A cube subdivided to a level x level grid per side, pushed onto the unit sphere, then deformed by
        fn(x, y, z, c) -> (x, y, z). uv(face_centre, corner) -> (u, v) adds a UV layer."""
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
                fc = T(f.calc_center_median())
                for lp in f.loops:
                    lp[layer].uv = uv(fc, T(lp.vert.co))
        return self.obj(bm, material, parent, name=name)

    def rbox(self, size, loc, material, parent, n=5.0, rot=(0, 0, 0), bend=None, level=None, name='box'):
        """A rounded box (a superellipsoid): smooth normals, no bevels. bend(x, y, z) may deform it."""
        sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
        R = rot3(rot)

        def f(x, y, z, c):
            nn = (abs(c.x) ** n + abs(c.y) ** n + abs(c.z) ** n) ** (1 / n)
            p = Vector((c.x / nn * sx, c.y / nn * sy, c.z / nn * sz))
            if bend:
                p = Vector(bend(p.x, p.y, p.z))
            p = R @ p
            return (p.x + loc[0], p.y + loc[1], p.z + loc[2])
        return self.quadsphere(level or self.detail(max(size)), f, material, parent, name=name)

    def ell(self, r, loc, material, parent, scale=(1, 1, 1), level=None, name='ell', rot=(0, 0, 0)):
        R = rot3(rot)

        def f(x, y, z, c):
            p = R @ Vector((x * r * scale[0], y * r * scale[1], z * r * scale[2]))
            return (p.x + loc[0], p.y + loc[1], p.z + loc[2])
        return self.quadsphere(level or self.detail(2 * r * max(scale)), f, material, parent, name=name)

    def sweep(self, pts, radius, material, parent, flat=1.0, normal=None, ring=None, samples=None, closed=False,
              name='sweep', caps=True, rmod=None, square=2.0):
        """A tube along a spline. radius(t) or a number; `flat` squashes the profile along `normal(p)` (a ribbon whose
        thin side faces that way: hair locks lie on the head, straps on the body). rmod(t, a) -> radius factor."""
        rmax = radius if not callable(radius) else max(radius(t / 8) for t in range(9))
        ring = ring or (max(4, Q['ring'] - 2) if rmax < 0.025 else Q['ring'])
        P = [Vector(p) for p in pts]
        if closed:
            m = len(P)
            per = max(1, round(56 * Q['smul'] / m))
            S = []
            for i in range(m):
                p0, p1, p2, p3 = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
                for j in range(per):
                    t = j / per
                    S.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
        else:
            n = samples or max(4, int(len(pts) * 3 * Q['smul']))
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
            nv = nv - tan * nv.dot(tan)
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
                rr.append(bm.verts.new(V(*(p + bv * ca * r * m + nv * sa * r * flat * m))))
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
        return self.obj(bm, material, parent, name=name)

    def lathe(self, profile, material, parent, seg=None, sx=1.0, sz=1.0, wave=None, cap0=True, cap1=True,
              center=(0, 0, 0), name='lathe'):
        """A surface of revolution round y. profile: [(y, r)] bottom to top. wave(theta, y) -> radius factor.
        theta 0 faces +z (the front)."""
        seg = seg or Q['lathe']
        bm = bmesh.new()
        rings = []
        pr = catmull([Vector((r, y, 0)) for y, r in profile], max(len(profile), int(len(profile) * 2 * Q['smul'])))
        for p in pr:
            r, y = p.x, p.y
            rr = []
            for k in range(seg):
                th = 2 * math.pi * k / seg
                w = wave(th, y) if wave else 1.0
                rr.append(bm.verts.new(V(center[0] + math.sin(th) * r * sx * w, center[1] + y, center[2] + math.cos(th) * r * sz * w)))
            rings.append(rr)
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for k in range(seg):
                k2 = (k + 1) % seg
                bm.faces.new((A[k], A[k2], B[k2], B[k]))
        if cap0:
            f = bm.faces.new(list(reversed(rings[0])))
            bmesh.ops.poke(bm, faces=[f])
        if cap1:
            f = bm.faces.new(rings[-1])
            bmesh.ops.poke(bm, faces=[f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self.obj(bm, material, parent, name=name)

    def join(self):
        """One mesh per (node, material), named `<node>__<material>` (the game's contract)."""
        groups = {}
        for o in self.parts:
            groups.setdefault((o.parent.name, o.data.materials[0].name), []).append(o)
        for (pname, mname), objs in groups.items():
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1:
                bpy.ops.object.join()
            j = bpy.context.active_object
            j.name = f'{pname}__{mname}'
            j.data.name = j.name
        self.parts = []


# ------------------------------------------------------------------------------------------------ the head
def head_fn(x, y, z, c=None):
    x, y, z = x * HEAD_R, y * HEAD_R * 0.95, z * HEAD_R * 0.96
    # a soft jaw: the lower front narrows into a small, slightly forward chin
    if y < 0:
        k = smooth(0.0, -0.40, y)
        f = smooth(-0.15, 0.35, z)
        x *= 1 - 0.20 * k * (0.45 + 0.55 * f)
        z += 0.025 * k * f
        y -= 0.025 * k * f
    if z > 0:
        # cheeks: a touch fuller just under the eyes
        ch = math.exp(-((abs(x) - 0.25) ** 2 + (y + 0.15) ** 2) / 0.012)
        z += 0.012 * ch
        # a flatter face plane, so the painted eyes are not stretched round the sphere
        z *= 1 - 0.06 * smooth(0.25, 0.42, z) * smooth(-0.35, -0.05, y)
        # nose: a tiny bump the toon ramp catches
        z += 0.016 * math.exp(-(x ** 2 + (y + 0.135) ** 2) / 0.0009)
    return (x, y, z)


def face_uv(fc, p):
    """Planar UV for the painted face (see the module notes). Blender's v points up; glTF flips it on export."""
    lo, hi = FACE_PAD, 1 - FACE_PAD
    v = max(lo, min(hi, 0.5 + (p.y - FACE_CY) / FACE_SPAN))
    if fc.z < 0.1:  # behind the face: the edge of the cell on this side (plain skin)
        return (hi if fc.x >= 0 else lo, v)
    return (max(lo, min(hi, 0.5 + (p.x - FACE_CX) / FACE_SPAN)), v)


def hair_pt(az, el, k=1.08, dy=0.0):
    """A point on a sphere round the head: az 0 = front, + toward +x; el 0 = eye level, 90 = top (degrees)."""
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e) * HEAD_R * k, math.sin(e) * HEAD_R * 0.95 * k + dy, math.cos(a) * math.cos(e) * HEAD_R * 0.96 * k))


def head_out(p):
    return Vector(p) + Vector((0, 0.0, 0.02))


def lock(b, m, parent, path, width, flat=0.45, tip=0.0, start=0.55, name='lock'):
    """An anime hair lock: a ribbon lying on the head, growing out of the hair at the root (narrower there, `start`),
    widest just after and tapering to a point."""
    def r(t):
        root = smooth(0.0, 0.12, t) * (1 - start) + start
        return max(tip, width * root * (1 - t) ** 0.9)
    return b.sweep(path, r, m, parent, flat=flat, normal=head_out, ring=5, name=name)


def hair_cap(b, m, parent, front_y=0.2, back_y=-0.3, k=1.07, side_y=-0.02, level=None):
    """The hair's base volume: a shell round the skull pulled inside the head where the face shows."""
    def f(x, y, z, c):
        p = Vector((x * HEAD_R * k, y * HEAD_R * 0.95 * k + 0.035, z * HEAD_R * 0.96 * k - 0.02))
        front = smooth(0.05, 0.3, z) * smooth(front_y + 0.04, front_y - 0.06, p.y)
        side = smooth(side_y + 0.05, side_y - 0.05, p.y) * smooth(-0.25, 0.0, z)
        nape = smooth(back_y + 0.06, back_y - 0.04, p.y)
        s = max(front, side, nape)
        p = p * (1 - 0.2 * s)
        return (p.x, p.y, p.z)
    return b.quadsphere(level or Q['head'] - 1, f, m, parent, name='haircap')  # under hats and locks: coarse is fine


def build_head(b, head):
    face = mat('face', '#ffd9c0')
    skin = mat('skin', '#ffd9c0')
    b.quadsphere(Q['head'], head_fn, face, head, name='head', uv=face_uv)
    for sx in (-1, 1):  # ears, mostly under the hair
        b.ell(0.07, (sx * 0.425, -0.085, -0.01), skin, head, scale=(0.45, 1.0, 0.75), rot=(0, sx * -20, 0), name='ear')


# ------------------------------------------------------------------------------------------------ hair styles
# Every style is a node under Head (Hair_<style>); character.ts keeps one. Hats (character.ts makeHat) sit on top of
# the hair, about 0.5 above the head centre, so nothing here rises above that unless a hat is meant to cover it.
def fringe_bob(b, node, hm, hl, n=9, length=1.0):
    for i in range(n):
        u = (i / (n - 1)) * 2 - 1
        az = u * 62
        L = (0.95 if i % 2 == 0 else 0.8) * length
        tip_el = lerp(26, 6, L) + abs(u) * 6
        pts = [hair_pt(az * 0.45, 72, 1.0), hair_pt(az * 0.8, 46, 1.1), hair_pt(az * 0.98, 26, 1.1), hair_pt(az * 1.08 + u * 6, tip_el, 1.05)]
        lock(b, hm if i % 3 else hl, node, pts, 0.105 - abs(u) * 0.02, name='fringe')


def side_locks(b, node, hm, low=-52, width=0.11):
    for sx in (-1, 1):
        pts = [hair_pt(sx * 70, 45, 1.06), hair_pt(sx * 78, 18, 1.1), hair_pt(sx * 82, -15, 1.08), hair_pt(sx * 76, low + 10, 1.05, dy=-0.02), hair_pt(sx * 70, low, 1.0, dy=-0.03)]
        lock(b, hm, node, pts, width, name='side')


def back_locks(b, node, hm, n=7, low=-48, out=1.18, width=0.16, dy=-0.01):
    for i in range(n):
        u = (i / (n - 1)) * 2 - 1
        az = 180 + u * 70
        pts = [hair_pt(az, 55, 1.05), hair_pt(az, 15, 1.12), hair_pt(az, (15 + low) / 2 - 5, 1.1), hair_pt(az + u * 6, low, out, dy=dy)]
        lock(b, hm, node, pts, width, name='back')


def burns(b, node, hm, w=0.07):
    for sx in (-1, 1):
        pts = [hair_pt(sx * 80, 20, 1.03), hair_pt(sx * 84, -5, 1.06), hair_pt(sx * 80, -25, 1.03)]
        lock(b, hm, node, pts, w, name='burn')


def style_bob(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.22)
    fringe_bob(b, node, hm, hl)
    side_locks(b, node, hm)
    for sx in (-1, 1):
        pts = [hair_pt(sx * 100, 40, 1.07), hair_pt(sx * 104, 5, 1.12), hair_pt(sx * 102, -30, 1.1), hair_pt(sx * 92, -50, 1.12, dy=-0.02)]
        lock(b, hm, node, pts, 0.13, name='side2')
    back_locks(b, node, hm)


def style_default(b, node, hm, hl, tie):
    """The doll's own hair (Ronja, and any courier without a style): the bob, an ahoge and a hair clip."""
    style_bob(b, node, hm, hl, tie)
    pts = [hair_pt(10, 80, 1.04), Vector((0.06, 0.62, 0.05)), Vector((0.15, 0.68, 0.12)), Vector((0.2, 0.64, 0.17))]
    ahoge = b.empty('Ahoge', (0, 0, 0), node)  # its own node: character.ts drops it under a hat
    b.sweep(pts, lambda t: 0.035 * (1 - t) + 0.002, hl, ahoge, flat=0.4, normal=lambda p: (0, 0, 1), name='ahoge')
    clip = hair_pt(38, 40, 1.13)
    b.rbox((0.12, 0.035, 0.03), tuple(clip), mat('metal', '#c9b27a'), node, n=3, rot=(-30, 20, 28), name='clip')


def style_short(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.26, back_y=-0.2, k=1.06)
    n = 7
    for i in range(n):  # a short fringe, brushed a little to one side
        u = (i / (n - 1)) * 2 - 1
        az = u * 55
        pts = [hair_pt(az * 0.5 - 8, 70, 1.02), hair_pt(az * 0.85, 48, 1.1), hair_pt(az + 8 + u * 4, 32 + (i % 2) * 5, 1.1)]
        lock(b, hm if i % 3 else hl, node, pts, 0.1, flat=0.5, name='fringe')
    burns(b, node, hm, 0.075)
    back_locks(b, node, hm, n=6, low=-20, out=1.1, width=0.14)


def style_crop(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.28, back_y=-0.2, k=1.04)
    burns(b, node, hm, 0.08)
    for i in range(5):  # a few short tufts over the brow, so the cap is not a plain shell
        u = (i / 4) * 2 - 1
        pts = [hair_pt(u * 40, 62, 1.03), hair_pt(u * 46, 48, 1.08), hair_pt(u * 50, 40, 1.07)]
        lock(b, hm if i % 2 else hl, node, pts, 0.09, flat=0.5, name='tuft')


def style_bald(b, node, hm, hl, tie):
    """A horseshoe of hair round the back and the sides, from ear to ear, with a few short locks."""
    ring = [hair_pt(az, 8 + 10 * (1 - math.cos(math.radians(az - 180)) ** 2), 1.06) for az in range(72, 296, 16)]
    b.sweep(ring, 0.07, hm, node, flat=0.55, normal=head_out, name='horseshoe')
    for i in range(9):
        az = 90 + i * 22.5
        pts = [hair_pt(az, 22, 1.05), hair_pt(az + 4, 10, 1.12), hair_pt(az + 8, -2, 1.1)]
        lock(b, hm if i % 2 else hl, node, pts, 0.08, flat=0.55, name='tuft')


def style_swept(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.26, back_y=-0.22, k=1.06)
    n = 6
    for i in range(n):  # a quiff: locks rising from the right and sweeping over to the left
        u = i / (n - 1)
        az = lerp(45, -40, u)
        pts = [hair_pt(az + 30, 52, 1.04), hair_pt(az + 5, 62, 1.18), hair_pt(az - 20, 54, 1.2), hair_pt(az - 40, 40 - u * 6, 1.12)]
        lock(b, hl if i % 2 else hm, node, pts, 0.12, flat=0.5, name='quiff')
    burns(b, node, hm)
    back_locks(b, node, hm, n=6, low=-22, out=1.1, width=0.14)


def style_spiky(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.24, back_y=-0.22)
    for i in range(7):  # short spiky fringe
        u = (i / 6) * 2 - 1
        az = u * 60
        pts = [hair_pt(az * 0.5, 62, 1.02), hair_pt(az * 0.9, 40, 1.12), hair_pt(az * 1.05 + u * 10, 22 + abs(u) * 4, 1.2)]
        lock(b, hm, node, pts, 0.11, flat=0.6, name='spike')
    for i in range(12):  # spikes out round the sides and back (under a cap they still show)
        az = 75 + i * (210 / 11)
        pts = [hair_pt(az, 30, 1.0), hair_pt(az, 10, 1.15), hair_pt(az + 8, -8 + (i % 2) * 6, 1.32)]
        lock(b, hm if i % 2 else hl, node, pts, 0.12, flat=0.65, name='spike')
    for i in range(6):  # a few on top, low enough to stay under a hat
        az = i * 60 + 30
        pts = [hair_pt(az, 62, 1.0), hair_pt(az + 10, 58, 1.14), hair_pt(az + 20, 50, 1.26)]
        lock(b, hl if i % 2 else hm, node, pts, 0.12, flat=0.65, name='spike')
    burns(b, node, hm)


def style_long(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.22)
    fringe_bob(b, node, hm, hl)
    side_locks(b, node, hm, low=-88, width=0.12)
    n = 9
    for i in range(n):  # long back locks over the shoulders
        u = (i / (n - 1)) * 2 - 1
        az = 180 + u * 80
        base = hair_pt(az, 50, 1.05)
        mid = hair_pt(az, 0, 1.14)
        pts = [base, mid, mid + Vector((math.sin(math.radians(az)) * 0.06, -0.3, math.cos(math.radians(az)) * 0.12 - 0.06)),
               mid + Vector((math.sin(math.radians(az)) * 0.06, -0.62, math.cos(math.radians(az)) * 0.16 - 0.08))]
        lock(b, hm if i % 3 else hl, node, pts, 0.17, flat=0.4, name='long')


def style_ponytail(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.2, back_y=-0.15)
    n = 7
    for i in range(n):  # swept fringe, all to one side
        u = i / (n - 1)
        az = lerp(-55, 60, u)
        pts = [hair_pt(az * 0.3 - 20, 74, 1.02), hair_pt(az * 0.8 - 10, 48, 1.1), hair_pt(az + 5, 24, 1.1), hair_pt(az + 16, 6 + (i % 2) * 8, 1.05)]
        lock(b, hm if i % 3 else hl, node, pts, 0.11, name='fringe')
    for sx in (-1, 1):
        pts = [hair_pt(sx * 74, 40, 1.06), hair_pt(sx * 80, 10, 1.1), hair_pt(sx * 82, -22, 1.08), hair_pt(sx * 74, -44, 1.04)]
        lock(b, hm, node, pts, 0.08, name='side')
    # a high ponytail: a tie at the back of the crown, then three locks swinging down and out to one side
    base = hair_pt(180, 30, 1.08)
    b.sweep([base + Vector((0, 0, 0.04)), base + Vector((0, 0, -0.04))], 0.07, tie, node, name='tie')
    for dx, w, col in ((0.0, 0.13, hm), (-0.05, 0.09, hl), (0.06, 0.09, hm)):
        pts = [base + Vector((dx * 0.3, 0.0, -0.03)), base + Vector((dx + 0.03, 0.02, -0.16)), base + Vector((dx * 1.3 + 0.08, -0.16, -0.27)),
               base + Vector((dx * 1.2 + 0.08, -0.42, -0.26)), base + Vector((dx + 0.1, -0.6, -0.16))]
        b.sweep(pts, lambda t, w=w: max(0.003, w * (0.75 + 0.25 * math.sin(math.pi * min(1, t * 1.8))) * (1 - t) ** 0.8), col, node, flat=0.75, name='tail')


def style_braids(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.24, back_y=-0.18)
    for i in range(8):  # short bangs
        u = (i / 7) * 2 - 1
        az = u * 58
        pts = [hair_pt(az * 0.9, 40, 1.07), hair_pt(az, 25, 1.11), hair_pt(az * 1.06 + u * 4, 9 + (i % 2) * 6 + abs(u) * 6, 1.07)]
        lock(b, hm if i % 3 else hl, node, pts, 0.1, name='fringe')
    for sx in (-1, 1):
        # a plaited braid: lobes along a curve, each a little twisted
        start = hair_pt(sx * 100, -10, 1.08)
        path = [start, start + Vector((sx * 0.03, -0.15, 0.06)), start + Vector((sx * 0.04, -0.33, 0.12)), start + Vector((sx * 0.02, -0.5, 0.16))]
        S = catmull([Vector(p) for p in path], 7)
        for j in range(6):
            p = S[j]
            r = 0.075 - j * 0.006
            off = Vector((sx * (0.012 if j % 2 else -0.012), 0, 0))
            b.ell(r, tuple(p + off), hm if j % 2 else hl, node, scale=(1.0, 1.25, 0.9), level=2, rot=((-1) ** j * 20, 0, sx * (25 if j % 2 else -25)), name='plait')
        end = S[6]
        b.sweep([end + Vector((0, 0.03, 0)), end + Vector((0, -0.02, 0))], 0.04, tie, node, name='tie')
        b.sweep([end + Vector((0, -0.02, 0)), end + Vector((sx * 0.01, -0.1, 0.01)), end + Vector((sx * 0.03, -0.16, 0.02))], lambda t: 0.05 * (1 - t) + 0.005, hm, node, name='tuft')


def style_curly(b, node, hm, hl, tie):
    hair_cap(b, hm, node, front_y=0.22, back_y=-0.25, k=1.06)
    # Curls: small lumpy balls in loose rings round the head, sizes and places jittered so they do not tile.
    def curl(p, r, m, seed):
        w = 1 + 0.18 * math.sin(seed * 2.3)
        b.quadsphere(2, lambda x, y, z, c: (p.x + x * r * w * (1 + 0.2 * math.sin(y * 5 + seed)), p.y + y * r * 0.85, p.z + z * r * (1 + 0.2 * math.cos(x * 5 + seed))), m, node, name='curl')
    k = 0
    for el, n, rr in ((70, 5, 0.085), (50, 9, 0.09), (30, 12, 0.088), (10, 13, 0.085), (-12, 9, 0.08), (-32, 6, 0.075)):
        for i in range(n):
            j = k * 7 + i
            az = (i + 0.5 * (k % 2) + 0.25 * math.sin(j * 1.7)) * 360 / n
            front = abs(((az + 180) % 360) - 180)
            if el < 40 and front < 50 - el * 0.4:  # leave the face clear
                continue
            if el < 0 and front < 95:
                continue
            e2 = el + 5 * math.sin(j * 2.9)
            curl(hair_pt(az, e2, 1.1 + 0.03 * math.sin(j * 1.3)), rr * (0.85 + 0.3 * (0.5 + 0.5 * math.sin(j * 3.1))), hl if j % 4 == 0 else hm, j)
        k += 1


def style_bun(b, node, hm, hl, tie):
    """Hair drawn back into a bun at the back of the crown (under a headscarf only the fringe and bun show)."""
    hair_cap(b, hm, node, front_y=0.26, back_y=-0.25, k=1.05)
    for i in range(6):  # combed back from the brow
        u = (i / 5) * 2 - 1
        pts = [hair_pt(u * 50, 22, 1.04), hair_pt(u * 46, 50, 1.09), hair_pt(u * 30, 78, 1.07)]
        lock(b, hm if i % 2 else hl, node, pts, 0.1, flat=0.45, name='combed')
    c = hair_pt(180, 40, 1.12)
    b.ell(0.15, tuple(c + Vector((0, 0.0, -0.06))), hm, node, scale=(1, 0.9, 0.85), level=4, name='bun')
    b.sweep([c + Vector((0, 0, 0.02)), c + Vector((0, 0, -0.06))], 0.11, tie, node, ring=8, name='bunband')


HAIR_STYLES = {
    'default': style_default, 'short': style_short, 'crop': style_crop, 'bald': style_bald, 'swept': style_swept,
    'spiky': style_spiky, 'bob': style_bob, 'long': style_long, 'ponytail': style_ponytail, 'braids': style_braids,
    'curly': style_curly, 'bun': style_bun,
}


# ------------------------------------------------------------------------------------------------ face extras
def extra_beard(b, node):
    """A full beard: a shell over the jaw from ear to ear, thick at the chin, open round the mouth, with a drooping
    moustache over the gap (geometry, so it reads at a distance and under a hat)."""
    hm = mat('beard', '#4a3020')
    hl = mat('beard_light', '#6a4a30')

    def f(x, y, z, cc):
        hx, hy, hz = head_fn(x, y, z)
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
    b.quadsphere(Q['head'], f, hm, node, name='beard')
    moustache(b, node, hl)


def moustache(b, node, m):
    for sx in (-1, 1):
        pts = [Vector((sx * 0.012, -0.168, 0.43)), Vector((sx * 0.07, -0.18, 0.415)), Vector((sx * 0.12, -0.215, 0.385)), Vector((sx * 0.14, -0.26, 0.355))]
        b.sweep(pts, lambda t: 0.042 * (1 - t * 0.75), m, node, flat=0.55, normal=lambda p: (p[0] * 0.4, 0.1, 1), name='mous')


# ------------------------------------------------------------------------------------------------ the body
DEPTH = 0.88
HEM = 0.2
COAT = [(HEM, 0.395), (HEM + 0.03, 0.385), (0.32, 0.35), (0.44, 0.305), (0.54, 0.29), (0.66, 0.3), (0.78, 0.298), (0.87, 0.27), (0.93, 0.21), (0.975, 0.14), (1.0, 0.1)]


def coat_r(y):
    for (y0, r0), (y1, r1) in zip(COAT, COAT[1:]):
        if y0 <= y <= y1:
            return lerp(r0, r1, (y - y0) / (y1 - y0))
    return COAT[0][1] if y < COAT[0][0] else COAT[-1][1]


def on_coat(x, y, front=1, lift=0.0):
    r = coat_r(y) + lift
    xx = max(-r * 0.98, min(r * 0.98, x))
    return Vector((xx, y, front * DEPTH * r * math.sqrt(max(0.0, 1 - (xx / r) ** 2))))


def hem_wave(th, y):
    return 1 + 0.035 * math.sin(th * 7 + 0.5) * smooth(HEM + 0.2, HEM, y)


def build_body(b, root):
    coat = mat('coat', '#f2a65a')
    trim = mat('coat_trim', '#fff1dc')
    metal = mat('metal', '#c9b27a')
    b.lathe(COAT, coat, root, sz=DEPTH, wave=hem_wave, name='coat')
    ring = []  # hem trim, following the folds
    for k in range(24):
        th = 2 * math.pi * k / 24
        r = (coat_r(HEM + 0.012) + 0.004) * hem_wave(th, HEM + 0.012)
        ring.append(Vector((math.sin(th) * r, HEM + 0.012, math.cos(th) * r * DEPTH)))
    b.sweep(ring, 0.022, trim, root, closed=True, flat=1.0, name='hemtrim')
    # front placket and buttons
    pts = [on_coat(0, y, lift=0.004) for y in (0.93, 0.8, 0.6, 0.4, HEM + 0.03)]
    b.sweep(pts, 0.016, trim, root, flat=0.35, ring=4, square=4, normal=lambda p: (p[0], 0, p[2]), name='placket')
    for y in (0.74, 0.64):
        b.ell(0.026, tuple(on_coat(0.0, y, lift=0.012)), metal, root, scale=(1, 1, 0.45), name='button')
    for sx in (-1, 1):  # pocket flaps on the hips
        p = on_coat(sx * 0.18, 0.36, lift=0.006)
        ang = math.degrees(math.atan2(p.x, p.z / DEPTH))
        b.rbox((0.14, 0.05, 0.022), tuple(p), coat, root, n=3.0, rot=(0, ang * 0.9, 0), level=2, name='pocket')
    # belt and buckle
    belt = mat('belt', '#8a5a3c')
    ring = []
    for k in range(24):
        th = 2 * math.pi * k / 24
        r = coat_r(0.52) + 0.008
        ring.append(Vector((math.sin(th) * r, 0.52, math.cos(th) * r * DEPTH)))
    b.sweep(ring, 0.04, belt, root, closed=True, flat=0.3, ring=4, square=5, normal=lambda p: (p[0], 0, p[2]), name='belt')
    b.rbox((0.085, 0.075, 0.02), tuple(on_coat(0, 0.52, lift=0.018)), metal, root, n=4, level=2, name='buckle')
    # neck
    b.sweep([Vector((0, 0.94, 0)), Vector((0, 1.12, 0.0))], 0.085, mat('skin', '#ffd9c0'), root, caps=False, name='neck')
    # a chunky knitted scarf round the neck, knotted at the front
    sc = mat('scarf', '#d9506a')
    loop = [Vector((math.sin(2 * math.pi * k / 12) * 0.2, 0.985 - 0.02 * math.cos(2 * math.pi * k / 12), math.cos(2 * math.pi * k / 12) * 0.175)) for k in range(12)]
    b.sweep(loop, 0.072, sc, root, closed=True, rmod=lambda t, a: 1 + 0.07 * math.cos(t * 2 * math.pi * 12), name='scarf')
    b.ell(0.07, (-0.1, 0.96, 0.17), sc, root, scale=(1.1, 0.9, 0.8), name='knot')


def build_scarf_tail(b, tail):
    sc = mat('scarf', '#d9506a')
    tr = mat('coat_trim', '#fff1dc')
    L = 0.42
    pts = [Vector((0, 0.03, 0.05)), Vector((0.02, -L * 0.3, 0.0)), Vector((0.0, -L * 0.65, -0.05)), Vector((-0.02, -L, -0.08))]
    b.sweep(pts, 0.065, sc, tail, flat=0.32, normal=lambda p: (0, 0.0, -1), name='tail')
    end = pts[-1]
    for j in range(2):  # stripes near the end
        b.rbox((0.135, 0.025, 0.05), (end.x + 0.005, end.y + 0.07 + j * 0.06, end.z + 0.012), tr, tail, n=3, level=2, name='stripe')
    for k in range(4):  # fringe
        x = end.x - 0.04 + k * 0.027
        b.sweep([Vector((x, end.y + 0.01, end.z)), Vector((x + 0.004, end.y - 0.07, end.z - 0.01))], lambda t: 0.012 * (1 - t) + 0.002, sc, tail, ring=4, name='fringe')


def build_arm(b, arm, sx):
    coat = mat('coat', '#f2a65a')
    trim = mat('coat_trim', '#fff1dc')
    hand = mat('hand', '#ffd9c0')
    pts = [Vector((sx * -0.07, 0.03, 0)), Vector((0.0, 0.0, 0.0)), Vector((sx * 0.03, -0.12, 0.01)), Vector((sx * 0.048, -0.22, 0.035)), Vector((sx * 0.056, -0.3, 0.07))]
    b.sweep(pts, lambda t: (0.1 - 0.022 * t) * (0.72 + 0.28 * smooth(0.0, 0.3, t)), coat, arm, name='sleeve',
            rmod=lambda t, a: 1 + 0.06 * smooth(0.4, 0.6, t) * math.sin(a * 3))
    cuff = Vector((sx * 0.057, -0.305, 0.075))
    b.sweep([cuff + Vector((0, 0.02, -0.005)), cuff + Vector((sx * 0.005, -0.03, 0.01))], 0.088, trim, arm, name='cuff')
    hc = Vector((sx * 0.065, -0.385, 0.095))
    # a mitten: palm and fingers in one rounded block, slightly curled, plus a thumb in front
    b.rbox((0.07, 0.12, 0.1), tuple(hc), hand, arm, n=2.6, rot=(12, 0, sx * -6), bend=lambda x, y, z: (x, y, z + (min(0, y)) ** 2), name='hand')
    tb = hc + Vector((sx * -0.03, 0.01, 0.045))
    b.sweep([tb, tb + Vector((sx * -0.025, -0.03, 0.03)), tb + Vector((sx * -0.03, -0.055, 0.035))], lambda t: 0.024 * (1 - 0.35 * t), hand, arm, ring=6, name='thumb')


def build_leg(b, foot):
    pants = mat('pants', '#5a4a6a')
    b.sweep([Vector((0, 0.36, 0)), Vector((0, 0.2, 0.0)), Vector((0, 0.06, 0.0))], lambda t: 0.078 - 0.01 * t, pants, foot, caps=False, name='leg')
    up = mat('boot', '#6b4a3a')
    so = mat('sole', '#4a3328')

    def shoe(x, y, z):  # the toe rounder and lower, the heel taller
        front = smooth(-0.05, 0.14, z)
        return (x * (1 + 0.12 * front), y - 0.03 * front * smooth(-0.02, 0.06, y), z)
    b.rbox((0.17, 0.12, 0.29), (0, -0.02, 0.05), up, foot, n=2.8, bend=shoe, name='shoe')
    b.rbox((0.185, 0.035, 0.31), (0, -0.083, 0.05), so, foot, n=4, level=3, name='sole')
    lace = mat('lace', '#fffaf2')
    for k in range(3):
        b.rbox((0.08, 0.014, 0.018), (0, 0.035 - k * 0.018, 0.04 + k * 0.035), lace, foot, n=3, level=1, rot=(-35, 0, 0), name='lace')


def build_bag(b, root):
    lea = mat('leather', '#8a5a3c')
    clasp = mat('bag_metal', '#c9b27a')
    bend = lambda x, y, z: (x, y, z - 0.35 * x * x)  # noqa: E731
    b.rbox((0.34, 0.27, 0.13), (0.36, 0.5, -0.12), lea, root, n=3.5, rot=(0, -38, 0), bend=bend, name='bag')
    b.rbox((0.355, 0.17, 0.03), (0.4, 0.57, -0.035), lea, root, n=3.5, rot=(-6, -38, 0), bend=bend, name='flap')
    b.rbox((0.06, 0.07, 0.02), (0.39, 0.52, -0.01), clasp, root, n=4, rot=(0, -38, 0), level=2, name='clasp')
    # strap: over the left shoulder, lying on the coat front and back
    front = [on_coat(x, y, 1, lift=0.012) for x, y in ((0.3, 0.62), (0.15, 0.72), (0.0, 0.8), (-0.14, 0.87))]
    back = [on_coat(x, y, -1, lift=0.012) for x, y in ((-0.14, 0.87), (0.0, 0.79), (0.18, 0.69), (0.3, 0.62))]
    pts = [Vector((0.37, 0.6, -0.02))] + front + [Vector((-0.2, 0.955, 0.0))] + back + [Vector((0.33, 0.6, -0.2))]
    b.sweep(pts, 0.036, lea, root, flat=0.25, ring=4, square=5, normal=lambda p: (p[0], 0.15 if p[1] > 0.9 else 0, p[2] / DEPTH), samples=16, name='strap')
    b.rbox((0.15, 0.11, 0.012), (0.345, 0.68, -0.14), mat('paper', '#fffaf0'), root, n=6, rot=(0, -38, 0), level=2, name='letter')


def build_umbrella(b, um):
    """Closed by default; the animator scales it open for glides: a striped dome, a pole, a hook handle."""
    umb_a, umb_b = mat('umbrella_a', '#d9506a'), mat('umbrella_b', '#fff1dc')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=0.95)
    for f in list(bm.faces):
        if f.calc_center_median().z < -0.02:
            bm.faces.remove(f)
    for f in bm.faces:
        c = f.calc_center_median()
        f.material_index = int(((math.atan2(c.y, c.x) + math.pi) / (2 * math.pi)) * 8) % 2
    o = b.obj(bm, None, um, name='dome')
    o.data.materials.append(umb_a)
    o.data.materials.append(umb_b)
    b.parts.remove(o)  # two materials: kept apart from join()
    o.name = 'Umbrella__dome'
    lea = mat('leather', '#8a5a3c')
    b.sweep([Vector((0, 0.05, 0)), Vector((0, -0.95, 0))], 0.025, lea, um, ring=6, name='pole')
    b.ell(0.04, (0, 0.97, 0), mat('metal', '#c9b27a'), um, level=2, name='tip')
    hook = [Vector((0, -0.9, 0)), Vector((0.02, -1.02, 0)), Vector((0.1, -1.06, 0)), Vector((0.17, -1.0, 0))]
    b.sweep(hook, 0.022, lea, um, ring=6, name='hook')


def build_courier():
    b = Builder('Courier')
    root = b.empty('root', (0, 0, 0))
    head = b.empty('Head', (0, 1.32, 0), root)
    tail = b.empty('ScarfTail', (-0.12, 0.96, -0.2), root)
    um = b.empty('Umbrella', (0, 2.35, 0), root)
    arms = {-1: b.empty('ArmL', (-0.36, 0.86, 0), root), 1: b.empty('ArmR', (0.36, 0.86, 0), root)}
    feet = {-1: b.empty('FootL', (-0.14, 0.1, 0)), 1: b.empty('FootR', (0.14, 0.1, 0))}

    build_head(b, head)
    hm, hl, tie = mat('hair', '#4a3b5c'), mat('hair_light', '#6b5a82'), mat('hair_tie', '#d9506a')
    for style, fn in HAIR_STYLES.items():
        fn(b, b.empty(f'Hair_{style}', (0, 0, 0), head), hm, hl, tie)
    extra_beard(b, b.empty('Extra_beard', (0, 0, 0), head))
    moustache(b, b.empty('Extra_moustache', (0, 0, 0), head), mat('beard', '#4a3020'))

    build_body(b, root)
    build_scarf_tail(b, tail)
    for sx in (-1, 1):
        build_arm(b, arms[sx], sx)
        build_leg(b, feet[sx])
    build_bag(b, root)
    build_umbrella(b, um)
    b.join()
    return b


def tri_report():
    """Triangles per joined mesh, for the build log (the hair styles are alternatives: only one shows)."""
    rows = []
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.data.calc_loop_triangles()
            rows.append((o.parent.name if o.parent else '', o.name, len(o.data.loop_triangles)))
    hair = {}
    base = 0
    for parent, name, n in rows:
        if parent == 'Ahoge':
            parent = 'Hair_default'
        if parent.startswith('Hair_') or parent.startswith('Extra_'):
            hair[parent] = hair.get(parent, 0) + n
        else:
            base += n
    print(f'courier: {base} triangles without hair; ' + ', '.join(f'{k[5:]} {v}' for k, v in sorted(hair.items())))
