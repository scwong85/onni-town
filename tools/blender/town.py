"""Town kit: houses, shops, trees, lamps, stalls, boats and street dressing, one named root per asset.
Materials are named (wall, roof, wood, stone, leaf, ...) and re-coloured per art style in the game."""
import math
import random
import bpy
from lib import Asset, hexrgb, mat


def M():
    return dict(
        wall=mat('wall', hexrgb('#f3e3c8')), wall2=mat('wall_alt', hexrgb('#e8c6a0')), trim=mat('trim', hexrgb('#fff6e6')),
        roof=mat('roof', hexrgb('#d9785a')), roof2=mat('roof_alt', hexrgb('#6f8fb0')), wood=mat('wood', hexrgb('#9a6b48')),
        dark=mat('dark_wood', hexrgb('#5a3f32')), stone=mat('stone', hexrgb('#b9b3a8')), glass=mat('window', hexrgb('#ffe3a0'), emissive=0.0),
        door=mat('door', hexrgb('#4f7f8f')), leaf=mat('leaf', hexrgb('#7fb069')), leaf2=mat('leaf_alt', hexrgb('#a3c77a')),
        blossom=mat('blossom', hexrgb('#f7b6c8')), pine=mat('pine', hexrgb('#4f8a6a')), flower=mat('flower_a', hexrgb('#f28fa5')),
        flower2=mat('flower_b', hexrgb('#ffd166')), soil=mat('soil', hexrgb('#7a5a45')), cloth=mat('cloth_a', hexrgb('#d9506a')),
        cloth2=mat('cloth_b', hexrgb('#fff1dc')), metal=mat('metal', hexrgb('#4a4a5a')), lamp=mat('lamp', hexrgb('#ffe3a0'), emissive=0.0),
        water=mat('water_prop', hexrgb('#6fa8dc')), crate=mat('crate', hexrgb('#c28f5c')), paper=mat('paper', hexrgb('#fffaf0')),
        red=mat('red', hexrgb('#d9506a')), blue=mat('blue', hexrgb('#5b8fc9')), brass=mat('metal', hexrgb('#c9b27a')),
    )


def windows(a, m, w, y, zs, depth, count, shutters=True, flower=False, face='front'):
    """Windows across a wall at height y. `face` is front (+z) or back (-z); depth = wall half-depth."""
    sgn = 1 if face == 'front' else -1
    for i in range(count):
        x = (i - (count - 1) / 2) * (w / count)
        a.box((0.78, 0.9, 0.12), (x, y, sgn * (depth + 0.02)), m['trim'])
        a.box((0.62, 0.74, 0.14), (x, y, sgn * (depth + 0.04)), m['glass'])
        a.box((0.04, 0.74, 0.16), (x, y, sgn * (depth + 0.05)), m['trim'])
        a.box((0.62, 0.04, 0.16), (x, y, sgn * (depth + 0.05)), m['trim'])
        if shutters:
            for sx in (-1, 1):
                a.box((0.22, 0.86, 0.06), (x + sx * 0.52, y, sgn * (depth + 0.05)), m['door'])
        if flower:
            a.box((0.8, 0.16, 0.26), (x, y - 0.55, sgn * (depth + 0.18)), m['wood'])
            for k in range(4):
                a.sphere(0.1, (x - 0.27 + k * 0.18, y - 0.4, sgn * (depth + 0.18)), m['flower'] if k % 2 else m['flower2'], seg=8, rings=5)


def house(name, w=7.0, d=6.0, floors=2, roof='roof', wall='wall', shop=False, tower=False, chimney=True, round_roof=False, sign=None, boarded=False):
    m = M()
    a = Asset(name)
    fh = 2.5
    h = fh * floors
    a.box((w + 0.3, 0.5, d + 0.3), (0, 0.25, 0), m['stone'])
    a.box((w, h, d), (0, 0.5 + h / 2, 0), m[wall])
    # timber frame bands
    for fl in range(1, floors):
        a.box((w + 0.12, 0.18, d + 0.12), (0, 0.5 + fl * fh, 0), m['dark'])
    for sx in (-1, 1):
        for sz in (-1, 1):
            a.box((0.2, h, 0.2), (sx * (w / 2 + 0.02), 0.5 + h / 2, sz * (d / 2 + 0.02)), m['dark'])
    # roof
    top = 0.5 + h
    if round_roof:
        # A barrel vault (play test after A7: the old squashed sphere hung below the eaves and swallowed the chimney):
        # the gables are wall, the roof an arched shell with an overhang, a ridge cap and dark rims at the ends.
        rh = 2.0 + (w - 6) * 0.2
        a.vault(w / 2, rh, d, (0, top, 0), m[wall])
        a.vault(w / 2 + 0.4, rh + 0.35, d + 0.8, (0, top, 0), m[roof], thick=0.22)
        for sz in (-1, 1):
            a.vault(w / 2 + 0.45, rh + 0.4, 0.14, (0, top, sz * (d / 2 + 0.38)), m['dark'], thick=0.12)
        # a round attic window in each gable
        for sz in (-1, 1):
            a.cyl(0.42, 0.1, (0, top + rh * 0.45, sz * (d / 2 + 0.02)), m['trim'], rot=(90, 0, 0), verts=16)
            a.cyl(0.32, 0.12, (0, top + rh * 0.45, sz * (d / 2 + 0.03)), m['glass'], rot=(90, 0, 0), verts=16)
    else:
        a.prism(w, d, 2.2 + (w - 6) * 0.2, (0, top, 0), m[roof], overhang=0.4)
        a.box((0.2, 0.14, d + 0.9), (0, top + 2.2 + (w - 6) * 0.2, 0), m['dark'])
    if chimney:
        ch = 3.0 if round_roof else 2.2  # clears the vault's curve
        a.box((0.7, ch, 0.7), (w * 0.27, top + 0.2 + ch / 2, -d * 0.18), m['stone'])
        a.box((0.86, 0.18, 0.86), (w * 0.27, top + 0.25 + ch, -d * 0.18), m['dark'])
    # door with arch, step, lantern
    dz = d / 2
    a.box((1.35, 2.15, 0.12), (0, 0.5 + 1.07, dz + 0.03), m['trim'])
    a.box((1.1, 1.95, 0.14), (0, 0.5 + 0.97, dz + 0.05), m['door'])
    a.cyl(0.55, 0.14, (0, 0.5 + 1.95, dz + 0.05), m['door'], rot=(90, 0, 0), verts=14)
    a.sphere(0.07, (0.36, 0.5 + 1.0, dz + 0.14), m['brass'], seg=8, rings=5)
    # doorstep: a landing level with the plinth and one low step (tools/layout.py gives both a collider)
    a.box((1.7, 0.5, 0.5), (0, 0.25, dz + 0.15 + 0.25), m['stone'])
    a.box((1.9, 0.25, 0.5), (0, 0.125, dz + 0.15 + 0.75), m['stone'])
    a.box((0.18, 0.4, 0.18), (1.0, 0.5 + 1.9, dz + 0.2), m['dark'])
    a.sphere(0.17, (1.0, 0.5 + 1.6, dz + 0.2), m['lamp'], seg=8, rings=6)
    # windows
    wy1 = 0.5 + 1.7
    windows(a, m, w, wy1 + (0.0 if shop else 0.0), 0, dz, 2 if not shop else 1, flower=True)
    for fl in range(1, floors):
        windows(a, m, w, 0.5 + fl * fh + 1.6, 0, dz, 2 if w < 8 else 3, flower=(fl == 1))
    # side windows (on ±x walls: rotate by building them as boxes)
    for fl in range(floors):
        for sx in (-1, 1):
            a.box((0.12, 0.9, 0.78), (sx * (w / 2 + 0.02), 0.5 + fl * fh + 1.6, 0), m['trim'])
            a.box((0.14, 0.74, 0.62), (sx * (w / 2 + 0.04), 0.5 + fl * fh + 1.6, 0), m['glass'])
    if shop:
        # striped awning + sign board
        for i in range(8):
            a.box((w / 8 - 0.02, 0.1, 1.5), (-w / 2 + w / 16 + i * w / 8, 3.0 - 0.3, dz + 0.75), m['cloth'] if i % 2 else m['cloth2'], rot=(-18, 0, 0))
        a.box((2.2, 0.55, 0.12), (0, 3.55, dz + 0.08), m['wood'])
        a.box((1.8, 0.3, 0.13), (0, 3.55, dz + 0.1), m['paper'])
        for sx in (-1, 1):
            a.box((0.12, 3.0, 0.12), (sx * (w / 2 - 0.2), 1.9, dz + 1.4), m['wood'])
    if tower:
        a.box((2.2, 3.6, 2.2), (0, top + 1.8, 0), m[wall])
        a.cone(1.9, 0.0, 3.0, (0, top + 5.1, 0), m[roof], verts=8)
        a.cyl(0.8, 0.12, (0, top + 2.5, 1.12), m['trim'], rot=(90, 0, 0), verts=20)
        a.box((0.08, 0.5, 0.1), (0, top + 2.62, 1.2), m['dark'])
        a.box((0.35, 0.08, 0.1), (0.1, top + 2.5, 1.2), m['dark'], rot=(0, 0, 30))
    if boarded:
        # closed for years: planks across the door and windows, a faded notice
        dz = d / 2
        for rz in (24, -24):
            a.box((1.7, 0.2, 0.06), (0, 1.5, dz + 0.2), m['dark'], rot=(0, 0, rz))
        for i in range(2):
            x = (i - 0.5) * (w / 2)
            for rz in (18, -18):
                a.box((1.1, 0.16, 0.06), (x, 2.2, dz + 0.16), m['dark'], rot=(0, 0, rz))
        a.box((0.8, 0.6, 0.04), (1.6, 1.4, dz + 0.12), m['paper'], rot=(0, 0, 6))
    a.join_by_material()
    return a


def tree_round(name='tree_round', blossom=False):
    m = M()
    a = Asset(name)
    a.cyl(0.28, 2.6, (0, 1.3, 0), m['wood'], verts=8, smooth=True, scale=(1, 1, 1))
    a.cone(0.5, 0.25, 0.8, (0, 0.2, 0), m['wood'], verts=8)
    leaf = m['blossom'] if blossom else m['leaf']
    leaf2 = m['blossom'] if blossom else m['leaf2']
    a.ico(1.9, (0, 3.9, 0), leaf, scale=(1, 0.85, 1), sub=2)
    a.ico(1.25, (-1.3, 3.3, 0.4), leaf2, sub=2)
    a.ico(1.25, (1.2, 3.4, -0.4), leaf2, sub=2)
    a.ico(1.0, (0.2, 4.9, 0.3), leaf, sub=2)
    if blossom:
        for i in range(6):
            a.sphere(0.12, (math.sin(i) * 2.2, 0.06, math.cos(i) * 2.2), m['blossom'], seg=6, rings=4)
    a.join_by_material()
    return a


def tree_pine(name='tree_pine'):
    m = M()
    a = Asset(name)
    a.cyl(0.22, 1.2, (0, 0.6, 0), m['wood'], verts=8)
    for i, (r, y) in enumerate(((1.7, 1.5), (1.35, 2.6), (1.0, 3.6), (0.65, 4.5))):
        a.cone(r, 0.05, 1.5, (0, y + 0.3, 0), m['pine'], verts=9)
    a.join_by_material()
    return a


def bush(name='bush'):
    m = M()
    a = Asset(name)
    a.ico(0.8, (0, 0.6, 0), m['leaf'], scale=(1.3, 0.9, 1), sub=2)
    a.ico(0.55, (0.8, 0.45, 0.2), m['leaf2'], sub=2)
    a.ico(0.5, (-0.8, 0.42, -0.1), m['leaf2'], sub=2)
    rng = random.Random(3)
    for i in range(7):
        a.sphere(0.09, (rng.uniform(-0.9, 0.9), rng.uniform(0.6, 1.0), rng.uniform(0.2, 0.6)), m['flower'] if i % 2 else m['flower2'], seg=6, rings=4)
    a.join_by_material()
    return a


def flowerbed(name='flowerbed'):
    m = M()
    a = Asset(name)
    a.box((2.4, 0.3, 1.0), (0, 0.15, 0), m['stone'])
    a.box((2.2, 0.2, 0.8), (0, 0.32, 0), m['soil'])
    rng = random.Random(5)
    for i in range(16):
        x, z = rng.uniform(-1, 1), rng.uniform(-0.3, 0.3)
        a.cyl(0.015, 0.3, (x, 0.5, z), m['leaf'], verts=4)
        a.sphere(0.1, (x, 0.68, z), [m['flower'], m['flower2'], m['cloth2']][i % 3], seg=7, rings=5)
    a.join_by_material()
    return a


def lamp(name='lamp'):
    m = M()
    a = Asset(name)
    a.cyl(0.14, 0.3, (0, 0.15, 0), m['metal'], verts=8)
    a.cyl(0.07, 3.2, (0, 1.7, 0), m['metal'], verts=8)
    a.box((0.5, 0.08, 0.5), (0, 3.35, 0), m['metal'])
    a.box((0.36, 0.42, 0.36), (0, 3.62, 0), m['lamp'])
    a.cone(0.38, 0.05, 0.3, (0, 3.98, 0), m['metal'], verts=4, rot=(0, 45, 0))
    a.sphere(0.07, (0, 4.18, 0), m['metal'], seg=6, rings=4)
    a.box((0.9, 0.05, 0.05), (0.45, 2.8, 0), m['metal'])
    a.join_by_material()
    return a


def bench(name='bench'):
    m = M()
    a = Asset(name)
    a.box((1.8, 0.1, 0.5), (0, 0.5, 0), m['wood'])
    a.box((1.8, 0.4, 0.08), (0, 0.85, -0.25), m['wood'], rot=(-10, 0, 0))
    for sx in (-1, 1):
        a.box((0.08, 0.5, 0.45), (sx * 0.8, 0.25, 0), m['metal'])
    a.join_by_material()
    return a


def crate(name='crate_stack'):
    m = M()
    a = Asset(name)
    a.box((0.9, 0.9, 0.9), (0, 0.45, 0), m['crate'])
    a.box((0.9, 0.9, 0.9), (1.0, 0.45, 0.2), m['crate'], rot=(0, 20, 0))
    a.box((0.8, 0.8, 0.8), (0.4, 1.3, 0.1), m['crate'], rot=(0, -10, 0))
    a.cyl(0.4, 0.9, (-0.9, 0.45, 0.4), m['wood'], verts=12, smooth=True)
    a.cyl(0.41, 0.06, (-0.9, 0.3, 0.4), m['metal'], verts=12)
    a.cyl(0.41, 0.06, (-0.9, 0.6, 0.4), m['metal'], verts=12)
    a.join_by_material()
    return a


def stall(name='stall'):
    m = M()
    a = Asset(name)
    for sx in (-1, 1):
        for sz in (-1, 1):
            a.cyl(0.07, 2.6, (sx * 1.3, 1.3, sz * 0.8), m['wood'], verts=6)
    a.box((2.8, 0.9, 1.0), (0, 0.45, 0.2), m['wood'])
    a.box((3.0, 0.1, 1.2), (0, 0.95, 0.2), m['trim'])
    for i in range(8):
        a.box((3.4 / 8 - 0.02, 0.08, 2.0), (-1.7 + 3.4 / 16 + i * 3.4 / 8, 2.7, 0.0), m['cloth'] if i % 2 else m['cloth2'], rot=(-12, 0, 0))
    for i in range(6):
        a.sphere(0.17, (-1.0 + i * 0.4, 1.17, 0.2), [m['red'], m['flower2'], m['leaf']][i % 3], seg=8, rings=6)
    a.box((0.5, 0.35, 0.4), (1.0, 1.15, 0.2), m['crate'])
    a.join_by_material()
    return a


def boat(name='boat'):
    m = M()
    a = Asset(name)
    a.box((1.5, 0.5, 4.2), (0, 0.2, 0), m['wood'])
    a.cone(0.75, 0.01, 1.4, (0, 0.2, 2.7), m['wood'], rot=(90, 0, 0), verts=4, scale=(1, 1, 0.65))
    a.box((1.2, 0.08, 3.6), (0, 0.46, 0), m['crate'])
    a.box((1.6, 0.12, 4.3), (0, 0.5, 0), m['dark'])
    a.cyl(0.06, 2.6, (0, 1.6, -0.4), m['dark'], verts=6)
    a.box((0.04, 1.2, 1.1), (0, 2.0, 0.2), m['cloth2'])
    a.box((0.3, 0.06, 0.3), (0, 0.55, -1.7), m['lamp'])
    a.box((0.5, 0.3, 0.4), (0.3, 0.7, -1.0), m['crate'])
    a.join_by_material()
    return a


def railing(name='railing'):
    m = M()
    a = Asset(name)
    a.box((2.0, 0.08, 0.1), (0, 0.95, 0), m['wood'])
    a.box((2.0, 0.06, 0.08), (0, 0.55, 0), m['wood'])
    for i in range(5):
        a.box((0.1, 1.0, 0.1), (-1.0 + i * 0.5, 0.5, 0), m['wood'])
    a.join_by_material()
    return a


def fence(name='fence'):
    m = M()
    a = Asset(name)
    a.box((2.0, 0.08, 0.06), (0, 0.7, 0), m['trim'])
    a.box((2.0, 0.08, 0.06), (0, 0.35, 0), m['trim'])
    for i in range(6):
        a.box((0.14, 0.9, 0.06), (-0.9 + i * 0.36, 0.45, 0.05), m['trim'])
        a.cone(0.07, 0.0, 0.14, (-0.9 + i * 0.36, 0.97, 0.05), m['trim'], verts=4, rot=(0, 45, 0))
    a.join_by_material()
    return a


def bunting(name='bunting', span=8.0):
    m = M()
    a = Asset(name)
    n = 12
    for i in range(n + 1):
        t = i / n
        x = (t - 0.5) * span
        y = 0.9 - 4 * 0.9 * (t - 0.5) ** 2 * 1.0
        a.cone(0.22, 0.0, 0.5, (x, y - 0.1, 0), [m['red'], m['flower2'], m['blue'], m['cloth2']][i % 4], verts=3, rot=(180, 0, 0))
        if i < n:
            a.box((span / n, 0.02, 0.02), (x + span / n / 2, y - (0.9 - 4 * 0.9 * ((t + 0.5 / n) - 0.5) ** 2 - y) * 0 + 0.05, 0), m['dark'])
    a.join_by_material()
    return a


def signpost(name='signpost'):
    m = M()
    a = Asset(name)
    a.cyl(0.07, 2.2, (0, 1.1, 0), m['wood'], verts=6)
    a.box((1.1, 0.3, 0.06), (0.4, 1.9, 0.08), m['crate'], rot=(0, 0, 4))
    a.box((1.0, 0.3, 0.06), (-0.35, 1.5, 0.08), m['crate'], rot=(0, 0, -4))
    a.cone(0.17, 0.0, 0.3, (1.0, 1.9, 0.08), m['crate'], rot=(0, 0, -90), verts=3)
    a.join_by_material()
    return a


def mailbox(name='mailbox'):
    m = M()
    a = Asset(name)
    a.cyl(0.07, 1.0, (0, 0.5, 0), m['metal'], verts=6)
    a.box((0.6, 0.55, 0.45), (0, 1.15, 0), m['red'])
    a.cyl(0.225, 0.6, (0, 1.42, 0), m['red'], rot=(0, 0, 90), verts=12, scale=(1, 1, 1))
    a.box((0.34, 0.06, 0.02), (0, 1.2, 0.23), m['metal'])
    a.join_by_material()
    return a


def planter(name='planter'):
    m = M()
    a = Asset(name)
    a.cyl(0.45, 0.7, (0, 0.35, 0), m['roof'], verts=10, smooth=True)
    a.cyl(0.5, 0.1, (0, 0.72, 0), m['roof'], verts=10)
    a.ico(0.55, (0, 1.05, 0), m['leaf'], sub=1, scale=(1, 0.8, 1))
    a.sphere(0.1, (0.2, 1.3, 0.2), m['flower'], seg=6, rings=4)
    a.sphere(0.1, (-0.25, 1.25, 0.1), m['flower2'], seg=6, rings=4)
    a.join_by_material()
    return a


def post_office(name='post_office'):
    a = house(name, w=10.0, d=7.0, floors=2, roof='roof2', wall='wall2', tower=True, shop=False, chimney=False)
    return a


def fountain(name='fountain'):
    m = M()
    a = Asset(name)
    a.cyl(2.2, 0.6, (0, 0.3, 0), m['stone'], verts=20)
    a.cyl(1.9, 0.12, (0, 0.62, 0), m['water'], verts=20)
    a.cyl(0.45, 1.5, (0, 1.25, 0), m['stone'], verts=12, smooth=True)
    a.cyl(1.0, 0.18, (0, 1.85, 0), m['stone'], verts=16)
    a.cyl(0.8, 0.1, (0, 1.95, 0), m['water'], verts=16)
    a.sphere(0.3, (0, 2.25, 0), m['water'], seg=10, rings=7)
    a.join_by_material()
    return a


def springboard(name='springboard'):
    m = M()
    a = Asset(name)
    a.box((1.8, 0.16, 1.8), (0, 0.08, 0), m['dark'])
    for sx in (-1, 1):
        for sz in (-1, 1):
            a.torus(0.16, 0.04, (sx * 0.55, 0.26, sz * 0.55), m['metal'])
    a.cyl(0.85, 0.12, (0, 0.42, 0), m['red'], verts=20)
    a.cyl(0.5, 0.13, (0, 0.43, 0), m['cloth2'], verts=20)
    a.join_by_material()
    return a


def barrier(name='barrier'):
    m = M()
    a = Asset(name)
    for sx in (-1, 1):
        a.box((0.16, 1.2, 0.16), (sx * 2.6, 0.6, 0), m['dark'])
    for i in range(6):
        a.box((0.88, 0.3, 0.1), (-2.2 + i * 0.88, 0.95, 0), m['red'] if i % 2 else m['cloth2'])
    a.box((0.9, 0.6, 0.06), (0, 0.4, 0.06), m['paper'])
    a.sphere(0.12, (2.6, 1.32, 0), m['lamp'], seg=8, rings=6)
    a.join_by_material()
    return a


def seal(name='seal'):
    """The solo courier's pet: a round seal pup with a tiny courier cap."""
    a = Asset(name)
    body = mat('seal', hexrgb('#9fb4c7'))
    belly = mat('seal_belly', hexrgb('#e9eef2'))
    eye = mat('eye', hexrgb('#2a2236'))
    nose = mat('seal_nose', hexrgb('#4a3a44'))
    cap = mat('cap', hexrgb('#d9506a'))
    a.sphere(0.36, (0, 0.32, 0), body, scale=(1, 0.85, 1.3))
    a.sphere(0.3, (0, 0.27, 0.12), belly, scale=(0.9, 0.7, 1.1))
    a.sphere(0.27, (0, 0.62, 0.32), body)
    a.sphere(0.12, (0, 0.56, 0.56), belly, scale=(1.2, 0.8, 0.8))
    a.sphere(0.04, (0, 0.6, 0.65), nose, seg=8, rings=5)
    for sx in (-1, 1):
        a.sphere(0.045, (sx * 0.11, 0.7, 0.55), eye, seg=8, rings=5)
        a.sphere(0.1, (sx * 0.3, 0.12, 0.2), body, scale=(1.4, 0.4, 0.8))
    a.sphere(0.12, (0, 0.12, -0.5), body, scale=(1.6, 0.4, 0.9))
    a.cyl(0.17, 0.1, (0, 0.87, 0.3), cap, verts=14)
    a.box((0.2, 0.03, 0.14), (0, 0.84, 0.46), cap)
    a.join_by_material()
    return a


def build_town():
    # Lay each asset out in a row so the GLB opens tidily in a viewer; the game clones them by name.
    builders = [
        lambda: house('house_a', 7, 6, 2, 'roof', 'wall'),
        lambda: house('house_b', 8, 6, 2, 'roof2', 'wall2', shop=True),
        lambda: house('house_c', 5.5, 5.5, 3, 'roof', 'wall2', tower=False),
        lambda: house('house_d', 7, 6, 1, 'roof2', 'wall', round_roof=True),
        lambda: house('cafe', 9, 6.5, 1, 'roof', 'wall', shop=True, chimney=False),
        lambda: post_office('post_office'),
        lambda: house('cafe_boarded', 9, 6.5, 1, 'roof', 'wall', shop=False, chimney=False, boarded=True),
        lambda: house('clock_tower', 7, 6, 2, 'roof2', 'wall2', tower=True, chimney=False),
        springboard, barrier, seal,
        lambda: tree_round('tree_round'),
        lambda: tree_round('tree_blossom', blossom=True),
        lambda: tree_pine('tree_pine'), bush, flowerbed, lamp, bench, crate, stall, boat, railing, fence, bunting, signpost,
        mailbox, planter, fountain,
    ]
    x = 0
    for b in builders:
        a = b()
        a.root.location = (x, 0, 0)
        x += 14
