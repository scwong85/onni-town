"""Generate src/data/town.json (decor props, colliders, emitters, crowd paths) and tag testIsland.json boxes.
Run: python3 tools/layout.py   (deterministic)"""
import json
import math
import random

rng = random.Random(7)
props, colliders, emitters, crowd = [], [], [], []

FOOT = {  # asset -> (w, d, h) footprint for the collider (before rotation); houses add their stone base
    'house_a': (7.3, 6.3, 6), 'house_b': (8.3, 6.3, 6), 'house_c': (5.8, 5.8, 8.5), 'house_d': (7.3, 6.3, 4),
    'cafe': (9.3, 6.8, 4), 'post_office': (10.3, 7.3, 6),
}
CHIM = {'house_a': (7, 6, 2), 'house_b': (8, 6, 2), 'house_c': (5.5, 5.5, 3), 'house_d': (7, 6, 1)}


def prop(kind, x, z, rot=0, y=0.0, scale=1.0, collide=None):
    props.append({'type': kind, 'pos': [round(x, 2), y, round(z, 2)], 'rot': rot, 'scale': scale})
    if collide:
        w, d, h = collide
        if abs(rot) % 180 == 90:
            w, d = d, w
        colliders.append({'pos': [round(x, 2), h / 2, round(z, 2)], 'size': [round(w, 2), h, round(d, 2)]})


def building(kind, x, z, rot=0):
    prop(kind, x, z, rot, collide=FOOT[kind])
    if kind in CHIM:
        w, d, fl = CHIM[kind]
        top = 0.5 + 2.5 * fl
        lx, lz = w * 0.27, -d * 0.18
        a = math.radians(rot)
        emitters.append([round(x + lx * math.cos(a) + lz * math.sin(a), 2), round(top + 2.6, 2), round(z - lx * math.sin(a) + lz * math.cos(a), 2)])


def tree(kind, x, z):
    prop(kind, x, z, rng.uniform(0, 360), scale=rng.uniform(0.9, 1.25), collide=(0.8, 0.8, 4))


# ---- near side: north row facing the canal promenade (z -18), gaps at x -10..-4.5 and 4.6..6.9
for kind, x, z in [('house_a', -42, -18), ('house_c', -34, -18.2), ('house_b', -24, -18), ('house_d', -14, -18),
                   ('cafe', 0, -16.7), ('post_office', 12.5, -17.6), ('house_a', 25, -18), ('house_b', 34, -18), ('house_c', 43, -18.2)]:
    building(kind, x, z)
# west row (door faces +x), east row (door faces -x), south row (door faces -z)
for i, z in enumerate((2, 14, 26, 38)):
    building(['house_a', 'house_d', 'house_b', 'house_c'][i], -33, z, 90)
    building(['house_c', 'house_b', 'house_a', 'house_d'][i], 34, z, -90)
for kind, x in zip(['house_b', 'house_a', 'house_c', 'house_d'], (-22, -8, 6, 18)):
    building(kind, x, 45, 180)
# far bank row (doors face the canal) + Mrs Pip's house at x 0
for kind, x, z in [('house_c', -38, -57), ('house_a', -26, -58), ('house_b', -14, -58), ('house_d', 0, -58), ('cafe', 14, -57.5),
                   ('house_a', 28, -58), ('house_c', 40, -57)]:
    building(kind, x, z)
# the wishing tree on top of the stepped terrace (decor only: the terrace itself is the old test tower)
prop('tree_blossom', 0, 0, 0, y=3.6, scale=1.15)
for bx, bz in [(-4.2, 4.2), (4.2, 4.2), (-4.2, -4.2), (4.2, -4.2)]:
    prop('bush', bx, bz, rng.uniform(0, 360), y=1.2, scale=0.9)
# plaza dressing
prop('fountain', 0, 29, collide=(4.6, 4.6, 1.2))
for dx, dz, r in [(-4.2, 29, 90), (4.2, 29, -90), (0, 33.5, 180)]:
    prop('bench', dx, dz, r, collide=None)
for x, z in [(-16, 24), (-11, 24), (12, 24), (17, 24)]:
    prop('stall', x, z, 180, collide=(3.1, 1.6, 1.1))
for x, z in [(-14, 6), (14, 6), (-20, 16), (20, 16), (-6, 40), (6, 40)]:
    prop('flowerbed', x, z, rng.choice([0, 90]))
for x, z in [(-8, 23), (8, 23), (-18, 31), (18, 31), (-8, 13.5), (8, 13.5)]:
    prop('planter', x, z, collide=(1.0, 1.0, 1.3))
for x, z in [(-27, 8), (-27, 32), (28, 8), (28, 32), (-18, 42), (22, 42), (-26, -9), (26, -9), (-46, 20), (46, 20), (-46, 40), (46, 40)]:
    tree('tree_blossom', x, z)
for x, z in [(-46, 0), (46, 0), (-48, 30), (48, 30), (-44, -10), (44, -10), (-48, 46), (48, 46)]:
    tree('tree_pine', x, z)
for x, z in [(-30, 20), (30, 20), (-12, 36), (12, 36), (-28, -8), (28, -8), (-6, -19), (-3, -20)]:
    prop('bush', x, z, rng.uniform(0, 360), scale=rng.uniform(0.9, 1.2))
# lamps along the avenues, the promenade, the bridge and the far bank
for x in range(-40, 41, 10):
    prop('lamp', x, -20.4)
    prop('lamp', x, -37.6)
for z in range(-6, 46, 10):
    prop('lamp', -9, z, 0)
    prop('lamp', 9, z, 0)
for x, z in [(39.4, -23), (44.6, -23), (39.4, -35), (44.6, -35)]:
    prop('lamp', x, z)
prop('mailbox', 2.8, -11, 0)
prop('signpost', -4, 0, 20)
prop('signpost', 4, -21, 0)
# bridge rails (each 2 m segment) + colliders so nobody walks off the sides
for zc in range(-35, -22, 2):
    prop('railing', 39.1, zc, 90)
    prop('railing', 44.9, zc, 90)
colliders.append({'pos': [39.05, 0.6, -29], 'size': [0.2, 1.2, 14]})
colliders.append({'pos': [44.95, 0.6, -29], 'size': [0.2, 1.2, 14]})
# bunting across the canal promenade and plaza
for x, z, r in [(-20, -21, 0), (-8, -21, 0), (22, -21, 0), (-22, 30, 0), (22, 30, 0)]:
    prop('bunting', x, z, r, y=3.4)
# fences on the far bank; trees and bushes there
for x in range(-8, 9, 2):
    prop('fence', x, -39.2, 0)
for x, z in [(-44, -44), (-30, -46), (30, -46), (44, -44), (-10, -45), (10, -45), (-20, -52), (20, -52)]:
    tree('tree_blossom' if rng.random() < 0.6 else 'tree_pine', x, z)
for x, z in [(-6, -41), (6, -41), (-16, -41), (16, -41), (26, -41), (-26, -41)]:
    prop('bush', x, z, rng.uniform(0, 360))
prop('flowerbed', -4, -44, 0)
prop('flowerbed', 4, -44, 0)
# boats on the canal
boats = [(-22, -27, 90), (-6, -31, 80), (14, -26, 100), (28, -30, 90)]
for x, z, r in boats:
    prop('boat', x, z, r, y=-0.35)
# crates at the promenade
for x, z in [(-8, -20.4), (9, -20.4), (-20, 38), (20, 38)]:
    prop('crate_stack', x, z, rng.uniform(0, 360), collide=(2.8, 1.6, 1.4))

# ---- ambient villagers: closed loops of waypoints (x, z); avoid buildings; walked in the renderer only
def loop(cx, cz, rx, rz, n=14, phase=0):
    return [[round(cx + rx * math.cos(2 * math.pi * i / n + phase), 1), round(cz + rz * math.sin(2 * math.pi * i / n + phase), 1)] for i in range(n)]

crowd += [
    {'path': loop(0, 29, 7, 7), 'speed': 1.3, 'phase': 0.0}, {'path': loop(0, 29, 7, 7), 'speed': 1.3, 'phase': 0.5},
    {'path': loop(0, 29, 9.5, 8.5), 'speed': 1.0, 'phase': 0.2}, {'path': loop(0, 29, 9.5, 8.5), 'speed': 1.0, 'phase': 0.7},
    {'path': [[-18, 24], [-12, 22], [-6, 23], [-12, 26]], 'speed': 0.9, 'phase': 0.0},
    {'path': [[14, 22], [18, 22], [16, 26], [12, 26]], 'speed': 0.8, 'phase': 0.3},
    {'path': [[-26, -21], [26, -21]], 'speed': 1.5, 'phase': 0.0, 'pingpong': True},
    {'path': [[24, -21], [-24, -21]], 'speed': 1.2, 'phase': 0.4, 'pingpong': True},
    {'path': [[-24, -39], [24, -39]], 'speed': 1.4, 'phase': 0.1, 'pingpong': True},
    {'path': [[22, -39], [-22, -39]], 'speed': 1.0, 'phase': 0.6, 'pingpong': True},
    {'path': [[-28, 0], [-28, 40]], 'speed': 1.3, 'phase': 0.3, 'pingpong': True},
    {'path': [[29, 40], [29, 0]], 'speed': 1.1, 'phase': 0.0, 'pingpong': True},
    {'path': [[-14, 42], [14, 42]], 'speed': 1.2, 'phase': 0.5, 'pingpong': True},
    {'path': [[-14, -8], [-8, -8], [-8, -14], [-14, -14]], 'speed': 0.9, 'phase': 0.0},
]
ducks = [[-14, -28], [8, -33], [22, -24]]

# grass tufts and wildflowers on the lawns (render-only), skipping paved areas and building footprints
paved = [(0, 8, 3.4, 18.4), (0, 30, 24.4, 11.4), (-26.5, 20, 1.6, 22.4), (29, 20, 1.6, 22.4), (0, -13.2, 50, 1.6), (0, -20.4, 50, 1.9), (0, 41, 50, 1.4),
         (0, -48, 3.4, 12.4), (0, -37.6, 50, 1.9), (0, -54.2, 50, 1.6), (42, -29, 3.6, 7.4)]
def free(x, z):
    for cx, cz, hx, hz in paved:
        if abs(x - cx) < hx and abs(z - cz) < hz:
            return False
    for c in colliders:
        if abs(x - c['pos'][0]) < c['size'][0] / 2 + 0.5 and abs(z - c['pos'][2]) < c['size'][2] / 2 + 0.5:
            return False
    if -6.6 < x < 6.6 and -6.6 < z < 6.6:
        return False  # the stepped monument
    if -22 < z < -36 + 14 and False:
        return False
    return (-48 < x < 48) and ((-20 < z < 48) or (-58 < z < -38))
scatter = []
tries = 0
while len(scatter) < 900 and tries < 20000:
    tries += 1
    x, z = rng.uniform(-48, 48), rng.uniform(-58, 48)
    if free(x, z):
        scatter.append([round(x, 1), round(z, 1), 1 if rng.random() < 0.28 else 0, rng.randrange(4)])

json.dump({'scatter': scatter, 'props': props, 'colliders': colliders, 'emitters': emitters, 'crowd': crowd, 'ducks': ducks}, open('src/data/town.json', 'w'), indent=0, separators=(',', ':'))

# ---- tag the level boxes with materials; add visual-only paths and canal lips
lv = json.load(open('src/data/testIsland.json'))
mats = ['grass', 'grass', 'wood', 'plaza', 'plaza', 'grass', 'roof', 'leaf']
for b, m in zip(lv['boxes'], mats):
    b['mat'] = m
lv['boxes'] = [b for b in lv['boxes'] if not b.get('visual')]
V = lambda pos, size, mat: {'pos': pos, 'size': size, 'color': '#ffffff', 'mat': mat, 'visual': True}
lv['boxes'] += [
    # central avenue, market square around the fountain, lanes in front of every row of doors, far-bank street
    V([0, 0.015, 8], [6, 0.05, 36], 'path'), V([0, 0.017, 30], [48, 0.05, 22], 'plaza'),
    V([-26.5, 0.015, 20], [2.6, 0.05, 44], 'path'), V([29, 0.015, 20], [2.6, 0.05, 44], 'path'),
    V([0, 0.015, -13.2], [100, 0.05, 2.6], 'path'), V([0, 0.017, -20.4], [100, 0.05, 3], 'path'),
    V([0, 0.015, 41], [100, 0.05, 2.2], 'path'),
    V([0, 0.015, -48], [6, 0.05, 24], 'path'), V([0, 0.017, -37.6], [100, 0.05, 3], 'path'), V([0, 0.015, -54.2], [100, 0.05, 2.6], 'path'),
    V([42, 0.02, -29], [6, 0.05, 14], 'wood2'),
    V([0, 0.12, -22.15], [100, 0.3, 0.3], 'stone'), V([0, 0.12, -35.85], [100, 0.3, 0.3], 'stone'),
]
json.dump(lv, open('src/data/testIsland.json', 'w'), indent=1)
print(len(props), 'props', len(colliders), 'colliders', len(emitters), 'chimneys')
