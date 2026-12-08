"""Fog Point kit (M15): the fishing village up the coast. One named root per asset, the town's named materials
(so the art styles re-colour them like the town). The cottages reuse the town's houses."""
import math
from lib import Asset
from town import M, windows


def smokehouse(name='smokehouse'):
    """Tarred timber smokehouse: a tall roof with a vent ridge, smoke stack, fish hanging under the eaves."""
    m = M()
    a = Asset(name)
    w, d, h = 8.0, 6.0, 3.6
    a.box((w + 0.3, 0.5, d + 0.3), (0, 0.25, 0), m['stone'])
    a.box((w, h, d), (0, 0.5 + h / 2, 0), m['dark'])
    for i in range(9):  # vertical boards
        x = -w / 2 + 0.45 + i * (w - 0.9) / 8
        a.box((0.12, h, 0.08), (x, 0.5 + h / 2, d / 2 + 0.03), m['wood'])
    top = 0.5 + h
    a.prism(w, d, 2.8, (0, top, 0), m['roof2'], overhang=0.5)
    a.box((w * 0.7, 0.5, 0.9), (0, top + 2.9, 0), m['dark'])  # vent ridge
    a.box((w * 0.72, 0.12, 1.2), (0, top + 3.2, 0), m['roof2'])
    a.box((1.0, 3.4, 1.0), (w * 0.3, top + 1.6, -d * 0.2), m['stone'])
    a.box((1.2, 0.2, 1.2), (w * 0.3, top + 3.35, -d * 0.2), m['dark'])
    # wide double door
    dz = d / 2
    a.box((2.4, 2.4, 0.12), (0, 0.5 + 1.2, dz + 0.05), m['wood'])
    a.box((0.08, 2.4, 0.16), (0, 0.5 + 1.2, dz + 0.08), m['dark'])
    a.box((1.7, 0.5, 0.5), (0, 0.25, dz + 0.15 + 0.25), m['stone'])
    a.box((1.9, 0.25, 0.5), (0, 0.125, dz + 0.15 + 0.75), m['stone'])
    # fish hanging under the eaves, a sign
    for i in range(6):
        x = -w / 2 + 1.0 + i * 0.55
        a.box((0.04, 0.5, 0.04), (x, top - 0.3, dz + 0.45), m['dark'])
        a.sphere(0.13, (x, top - 0.7, dz + 0.45), m['crate'], scale=(0.6, 1.8, 0.4), seg=8, rings=5)
    a.box((2.0, 0.6, 0.1), (2.4, 0.5 + 2.6, dz + 0.1), m['wood'])
    a.box((1.7, 0.36, 0.11), (2.4, 0.5 + 2.6, dz + 0.12), m['paper'])
    a.join_by_material()
    return a


def net_loft(name='net_loft'):
    """A boathouse on stilts with a net-loft door up top and nets hung out to dry."""
    m = M()
    a = Asset(name)
    w, d = 7.0, 6.0
    for sx in (-1, 1):
        for sz in (-1, 0, 1):
            a.box((0.3, 1.2, 0.3), (sx * (w / 2 - 0.3), 0.6, sz * (d / 2 - 0.3)), m['dark'])
    a.box((w + 0.2, 0.2, d + 0.2), (0, 1.3, 0), m['dark'])
    a.box((w, 3.2, d), (0, 1.4 + 1.6, 0), m['wall2'])
    for i in range(8):
        a.box((0.1, 3.2, 0.06), (-w / 2 + 0.4 + i * (w - 0.8) / 7, 3.0, d / 2 + 0.03), m['wood'])
    top = 4.6
    a.prism(w, d, 2.4, (0, top, 0), m['roof'], overhang=0.35)
    dz = d / 2
    a.box((1.4, 1.6, 0.1), (0, top + 0.9, dz - 0.6), m['door'])  # loft door in the gable
    a.box((0.2, 0.2, 1.4), (0, top + 1.9, dz + 0.4), m['dark'])   # hoist beam
    a.box((1.6, 2.2, 0.12), (0, 1.4 + 1.1, dz + 0.05), m['door'])
    # steps down to the ground (layout.py gives the landing and step colliders)
    a.box((1.7, 0.5, 0.5), (0, 0.25, dz + 0.15 + 0.25), m['stone'])
    a.box((1.9, 0.25, 0.5), (0, 0.125, dz + 0.15 + 0.75), m['stone'])
    a.box((1.7, 0.9, 0.3), (0, 0.95, dz + 0.15), m['wood'])
    # nets on poles beside it
    for k, x in enumerate((w / 2 + 0.6, w / 2 + 2.4)):
        a.box((0.12, 2.6, 0.12), (x, 1.3, dz - 1.0), m['wood'])
        a.box((0.12, 2.6, 0.12), (x, 1.3, -dz + 1.0), m['wood'])
        a.box((0.04, 1.8, d - 2.2), (x, 1.6, 0), m['cloth2' if k else 'metal'])
    a.join_by_material()
    return a


def fish_market(name='fish_market'):
    """An open market shelter: posts, a roof, a counter of fish on ice."""
    m = M()
    a = Asset(name)
    w, d = 6.0, 3.6
    for sx in (-1, 1):
        for sz in (-1, 1):
            a.box((0.18, 2.6, 0.18), (sx * (w / 2 - 0.2), 1.3, sz * (d / 2 - 0.2)), m['wood'])
    a.prism(w, d, 1.2, (0, 2.6, 0), m['roof2'], overhang=0.3)
    a.box((w - 0.6, 1.0, 1.4), (0, 0.5, 0.6), m['wood'])
    a.box((w - 0.8, 0.12, 1.2), (0, 1.06, 0.6), m['trim'])
    for i in range(9):
        a.sphere(0.12, (-2.2 + i * 0.55, 1.18, 0.6 + (0.25 if i % 2 else -0.25)), m['blue'] if i % 3 else m['crate'], scale=(1.8, 0.5, 0.6), seg=8, rings=5)
    a.box((2.2, 0.5, 0.1), (0, 2.25, d / 2 + 0.1), m['wood'])
    a.box((1.9, 0.3, 0.11), (0, 2.25, d / 2 + 0.12), m['paper'])
    for x in (-2.0, 2.0):
        a.box((0.8, 0.5, 0.6), (x, 0.25, -1.1), m['crate'])
    a.join_by_material()
    return a


def chapel(name='chapel'):
    """A small white chapel: steep roof, a belfry over the door."""
    m = M()
    a = Asset(name)
    w, d, h = 6.0, 10.0, 4.4
    a.box((w + 0.3, 0.5, d + 0.3), (0, 0.25, 0), m['stone'])
    a.box((w, h, d), (0, 0.5 + h / 2, 0), m['trim'])
    top = 0.5 + h
    a.prism(w, d, 3.6, (0, top, 0), m['roof2'], overhang=0.35)
    # belfry and spire at the front
    a.box((1.8, 2.4, 1.8), (0, top + 3.0, d / 2 - 1.2), m['trim'])
    a.box((1.0, 1.0, 1.9), (0, top + 3.4, d / 2 - 1.2), m['dark'])
    a.cone(1.4, 0.0, 3.2, (0, top + 5.8, d / 2 - 1.2), m['roof2'], verts=4, rot=(0, 45, 0))
    a.sphere(0.35, (0, top + 3.2, d / 2 - 1.2), m['brass'], seg=8, rings=6)
    dz = d / 2
    a.box((1.5, 2.6, 0.12), (0, 0.5 + 1.3, dz + 0.04), m['door'])
    a.cyl(0.75, 0.13, (0, 0.5 + 2.6, dz + 0.04), m['door'], rot=(90, 0, 0), verts=14)
    for z in (-2.5, 0.0, 2.5):
        for sx in (-1, 1):
            a.box((0.12, 1.6, 0.7), (sx * (w / 2 + 0.02), 0.5 + 2.4, z), m['glass'])
    a.box((1.7, 0.5, 0.5), (0, 0.25, dz + 0.15 + 0.25), m['stone'])
    a.box((1.9, 0.25, 0.5), (0, 0.125, dz + 0.15 + 0.75), m['stone'])
    a.join_by_material()
    return a


def fog_light(name='fog_light'):
    """Fog Point light: a squat striped tower on its rock, with a lantern room (lit once restored)."""
    m = M()
    a = Asset(name)
    for i in range(5):
        a.cyl(1.9 - i * 0.12, 2.2, (0, 1.1 + i * 2.2, 0), m['red'] if i % 2 else m['trim'], verts=16)
    top = 11.0
    a.cyl(2.2, 0.3, (0, top + 0.15, 0), m['dark'], verts=16)
    a.cyl(1.2, 1.6, (0, top + 1.1, 0), m['lamp'], verts=12)
    for k in range(6):
        ang = k * math.pi / 3
        a.box((0.1, 1.6, 0.1), (math.cos(ang) * 1.25, top + 1.1, math.sin(ang) * 1.25), m['dark'])
    a.cone(1.5, 0.1, 1.4, (0, top + 2.6, 0), m['roof2'], verts=12)
    a.sphere(0.25, (0, top + 3.4, 0), m['brass'], seg=8, rings=6)
    a.box((1.2, 2.0, 0.12), (0, 1.5, 1.86), m['door'])
    # railing round the gallery
    for k in range(16):
        ang = k * math.pi / 8
        a.box((0.06, 0.7, 0.06), (math.cos(ang) * 2.1, top + 0.65, math.sin(ang) * 2.1), m['dark'])
    a.join_by_material()
    return a


def drying_rack(name='drying_rack'):
    """A wooden rack of fish drying in the wind."""
    m = M()
    a = Asset(name)
    for x in (-1.6, 1.6):
        a.box((0.14, 2.0, 0.14), (x, 1.0, 0), m['wood'])
    a.box((3.5, 0.12, 0.12), (0, 1.95, 0), m['wood'])
    a.box((3.5, 0.1, 0.1), (0, 1.4, 0), m['wood'])
    for i in range(10):
        x = -1.4 + i * 0.31
        a.sphere(0.1, (x, 1.65 if i % 2 else 1.15, 0), m['crate'], scale=(0.6, 2.2, 0.35), seg=6, rings=4)
    a.join_by_material()
    return a


def lobster_pots(name='lobster_pots'):
    m = M()
    a = Asset(name)
    for i, (x, y, z) in enumerate(((0, 0.3, 0), (0.8, 0.3, 0.1), (0.4, 0.85, 0.05), (-0.7, 0.3, -0.2))):
        a.cyl(0.32, 0.6, (x, y, z), m['wood'] if i % 2 else m['crate'], rot=(0, 0, 90), verts=8)
        a.box((0.02, 0.6, 0.66), (x, y, z), m['dark'])
    a.sphere(0.22, (-0.2, 0.2, 0.6), m['red'], seg=8, rings=6)
    a.join_by_material()
    return a


def buoy(name='buoy'):
    m = M()
    a = Asset(name)
    a.sphere(0.5, (0, 0.2, 0), m['red'], scale=(1, 0.8, 1), seg=12, rings=8)
    a.cyl(0.1, 1.0, (0, 0.8, 0), m['trim'], verts=8)
    a.sphere(0.14, (0, 1.35, 0), m['lamp'], seg=8, rings=5)
    a.join_by_material()
    return a


def build_fogpoint():
    smokehouse()
    net_loft()
    fish_market()
    chapel()
    fog_light()
    drying_rack()
    lobster_pots()
    buoy()
