"""Generate src/data/town.json (decor props, colliders, emitters, crowd paths) and tag testIsland.json boxes.
Run: python3 tools/layout.py   (deterministic)"""
import json
import math
import random

rng = random.Random(7)
props, colliders, emitters, crowd = [], [], [], []

FOOT = {  # asset -> (w, d, h) footprint for the collider (before rotation); houses add their stone base
    'house_a': (7.3, 6.3, 6), 'house_b': (8.3, 6.3, 6), 'house_c': (5.8, 5.8, 8.5), 'house_d': (7.3, 6.3, 4),
    'cafe': (9.3, 6.8, 4), 'cafe_boarded': (9.3, 6.8, 4), 'post_office': (10.3, 7.3, 6), 'clock_tower': (7.3, 6.3, 6),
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
for kind, x, z in [('house_c', -38, -57), ('house_a', -26, -58), ('house_b', -14, -58), ('house_d', 0, -58), ('cafe_boarded', 14, -57.5),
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
# ---- Old Town (north bank, beyond the far-bank row): a lane, a square with a clock tower, houses and a hill
for kind, x in [('house_b', -40), ('house_a', -28), ('house_c', 28), ('house_a', 40)]:
    building(kind, x, -70)
building('clock_tower', 0, -96)
building('house_d', -24, -82, 90)
building('house_b', -24, -96, 90)
building('house_c', 14, -100)
building('house_d', 38, -102)  # Kaisu's cottage on the hill (y 2.4: the prop is lifted below)
props[-1]['pos'][1] = 2.4
colliders[-1]['pos'][1] += 2.4
for x in (-12, 12):
    prop('lamp', x, -75)
    prop('lamp', x, -89)
for x in range(-40, 41, 16):
    prop('lamp', x, -63)
prop('fountain', 0, -82, collide=(4.6, 4.6, 1.2))
for dx, r in [(-4.2, 90), (4.2, -90)]:
    prop('bench', dx, -82, r)
for x, z in [(-8, -78), (8, -78), (-8, -86), (8, -86)]:
    prop('planter', x, z, collide=(1.0, 1.0, 1.3))
for x, z in [(-44, -80), (-44, -96), (-36, -106), (-6, -106), (6, -106), (24, -70), (-12, -70), (12, -70), (-46, -66)]:
    tree('tree_blossom' if rng.random() < 0.5 else 'tree_pine', x, z)
for x, z in [(30, -80), (44, -84), (26, -100), (46, -100)]:
    tree('tree_pine', x, z + 0.0)
    props[-1]['pos'][1] = 1.2
    colliders[-1]['pos'][1] += 1.2
prop('flowerbed', -14, -80, 0)
prop('flowerbed', 14, -80, 0)
prop('bunting', 0, -75, 0, y=3.4)
# the hill: two terraces with stairs (level boxes, see below)
# west bridge into Old Town's side of the harbour
for zc in range(-35, -22, 2):
    prop('railing', -44.9, zc, 90)
    prop('railing', -39.1, zc, 90)
colliders.append({'pos': [-44.95, 0.6, -29], 'size': [0.2, 1.2, 14]})
colliders.append({'pos': [-39.05, 0.6, -29], 'size': [0.2, 1.2, 14]})
for x, z in [(-44.6, -23), (-39.4, -23), (-44.6, -35), (-39.4, -35)]:
    prop('lamp', x, z)
# springboards (a boost for solo couriers, fun for everyone)
springboards = [[-6.5, 0, -19.6], [22, 0, 4], [-22, 0, 34], [0, 0, -66], [24, 0, -84], [-30, 0, -44]]
for x, y, z in springboards:
    prop('springboard', x, z, 0, y=y)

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
crowd += [
    {'path': loop(0, -82, 8, 6), 'speed': 1.1, 'phase': 0.1}, {'path': loop(0, -82, 8, 6), 'speed': 1.1, 'phase': 0.6},
    {'path': [[-40, -64.5], [40, -64.5]], 'speed': 1.3, 'phase': 0.2, 'pingpong': True},
    {'path': [[30, -64.5], [-30, -64.5]], 'speed': 1.0, 'phase': 0.7, 'pingpong': True},
]
ducks = [[-14, -28], [8, -33], [22, -24], [-30, -31]]

# grass tufts and wildflowers on the lawns (render-only), skipping paved areas and building footprints
paved = [(0, 8, 3.4, 18.4), (0, 30, 24.4, 11.4), (-26.5, 20, 1.6, 22.4), (29, 20, 1.6, 22.4), (0, -13.2, 50, 1.6), (0, -20.4, 50, 1.9), (0, 41, 50, 1.4),
         (0, -48, 3.4, 12.4), (0, -37.6, 50, 1.9), (0, -54.2, 50, 1.6), (42, -29, 3.6, 7.4), (-42, -29, 3.6, 7.4),
         (0, -64.5, 50, 1.6), (0, -82, 15.4, 8.4), (0, -70, 3.4, 5), (35, -93, 13.5, 15.5), (-6.5, -19.6, 1, 1)]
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
    return (-48 < x < 48) and ((-20 < z < 48) or (-108 < z < -38))
scatter = []
tries = 0
while len(scatter) < 1500 and tries < 20000:
    tries += 1
    x, z = rng.uniform(-48, 48), rng.uniform(-108, 48)
    if free(x, z):
        scatter.append([round(x, 1), round(z, 1), 1 if rng.random() < 0.28 else 0, rng.randrange(4)])

json.dump({'scatter': scatter, 'props': props, 'colliders': colliders, 'emitters': emitters, 'crowd': crowd, 'ducks': ducks}, open('src/data/town.json', 'w'), indent=0, separators=(',', ':'))

# ---- tag the level boxes with materials; add visual-only paths and canal lips
lv = json.load(open('src/data/testIsland.json'))
lv['boxes'] = [b for b in lv['boxes'] if not b.get('visual') and not b.get('gen')][:8]
mats = ['grass', 'grass', 'wood', 'plaza', 'plaza', 'grass', 'roof', 'leaf']
for b, m in zip(lv['boxes'], mats):
    b['mat'] = m
lv['boxes'][1]['pos'] = [0, -0.5, -73]
lv['boxes'][1]['size'] = [100, 1, 74]
G = lambda pos, size, mat: {'pos': pos, 'size': size, 'color': '#ffffff', 'mat': mat, 'gen': True}
lv['boxes'] += [G([-42, -0.5, -29], [6, 1, 14], 'wood'), G([35, 0.6, -93], [26, 1.2, 30], 'grass'), G([38, 1.8, -98], [18, 1.2, 18], 'grass')]
for k in range(1, 5):  # stairs up the first terrace (west face x 22) and the second (south face z -89)
    lv['boxes'].append(G([22 - 0.7 * (5 - k) + 0.35, 0.12 * k, -84], [0.7, 0.24 * k, 4], 'stone'))
    lv['boxes'].append(G([33, (1.2 + 0.24 * k) / 2, -89 + 0.7 * (5 - k) - 0.35], [4, 1.2 + 0.24 * k, 0.7], 'stone'))
V = lambda pos, size, mat: {'pos': pos, 'size': size, 'color': '#ffffff', 'mat': mat, 'visual': True}
lv['boxes'] += [
    # central avenue, market square around the fountain, lanes in front of every row of doors, far-bank street
    V([0, 0.015, 8], [6, 0.05, 36], 'path'), V([0, 0.017, 30], [48, 0.05, 22], 'plaza'),
    V([-26.5, 0.015, 20], [2.6, 0.05, 44], 'path'), V([29, 0.015, 20], [2.6, 0.05, 44], 'path'),
    V([0, 0.015, -13.2], [100, 0.05, 2.6], 'path'), V([0, 0.017, -20.4], [100, 0.05, 3], 'path'),
    V([0, 0.015, 41], [100, 0.05, 2.2], 'path'),
    V([0, 0.015, -48], [6, 0.05, 24], 'path'), V([0, 0.017, -37.6], [100, 0.05, 3], 'path'), V([0, 0.015, -54.2], [100, 0.05, 2.6], 'path'),
    V([42, 0.02, -29], [6, 0.05, 14], 'wood2'), V([-42, 0.02, -29], [6, 0.05, 14], 'wood2'),
    V([0, 0.015, -64.5], [100, 0.05, 2.6], 'path'), V([0, 0.017, -82], [30, 0.05, 16], 'plaza'), V([0, 0.015, -69], [6, 0.05, 8], 'path'),
    V([0, 0.12, -22.15], [100, 0.3, 0.3], 'stone'), V([0, 0.12, -35.85], [100, 0.3, 0.3], 'stone'),
]
lv['npcs'] = [
    {'id': 'aino_baker', 'pos': [0, 0, -9]}, {'id': 'old_bram', 'pos': [-14, 0, -12]}, {'id': 'mrs_pip', 'pos': [0, 0, -52]},
    {'id': 'halla_post', 'pos': [12.5, 0, -11.5]}, {'id': 'eino_fisher', 'pos': [5.8, 0, -21.3]}, {'id': 'saga_florist', 'pos': [-13.5, 0, 21]},
    {'id': 'ilmari_clock', 'pos': [0, 0, -90]}, {'id': 'kaisu_knit', 'pos': [38, 2.4, -95.5]}, {'id': 'vesa_teacher', 'pos': [-18.5, 0, -82]},
    {'id': 'noora_barista', 'pos': [14, 0, -52.5]},
]
lv['spots'] = [[x, y, z] for x, y, z in [
    (-3, 0, 9), (3, 0, 9), (0, 0, 17), (-20, 0, 10), (20, 0, 10), (-24, 0, 35), (24, 0, 35), (-38, 0, -8), (38, 0, -8), (-40, 0, 24),
    (40, 0, 24), (8, 0, -9), (-30, 0, -42), (30, 0, -42), (-20, 0, -48), (20, 0, -48), (0, 0, -68), (-10, 0, -86), (10, 0, -86),
    (-32, 0, -90), (18, 0, -92), (40, 1.2, -84), (-38, 0, -64), (34, 0, -64)]]
lv['duoSpots'] = [[0, 0, 17], [-20, 0, 10], [30, 0, -42], [0, 0, -68], [20, 0, 10], [-30, 0, -42]]
lv['springboards'] = springboards
lv['places'] = {'cafe': [14, 0, -57.5]}
# sanity: every spot and home is on the ground and clear of colliders
def clear(x, z, r=0.9):
    return all(not (abs(x - c['pos'][0]) < c['size'][0] / 2 + r and abs(z - c['pos'][2]) < c['size'][2] / 2 + r) for c in colliders)
for x, y, z in lv['spots'] + lv['duoSpots'] + [n['pos'] for n in lv['npcs']]:
    assert clear(x, z), (x, z)
json.dump(lv, open('src/data/testIsland.json', 'w'), indent=1)
print(len(props), 'props', len(colliders), 'colliders', len(emitters), 'chimneys')
