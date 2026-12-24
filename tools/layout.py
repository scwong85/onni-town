"""Generate src/data/town.json (decor props, colliders, emitters, crowd paths) and tag testIsland.json boxes.
Run: python3 tools/layout.py   (deterministic)"""
import json
import math
import os
import random

rng = random.Random(7)
props, colliders, emitters, crowd = [], [], [], []

FOOT = {  # asset -> (w, d, h) footprint for the collider (before rotation); houses add their stone base
    'house_a': (7.3, 6.3, 6), 'house_b': (8.3, 6.3, 6), 'house_c': (5.8, 5.8, 8.5), 'house_d': (7.3, 6.3, 4),
    'cafe': (9.3, 6.8, 4), 'cafe_boarded': (9.3, 6.8, 4), 'post_office': (10.3, 7.3, 6), 'clock_tower': (7.3, 6.3, 6),
}
CHIM = {'house_a': (7, 6, 2), 'house_b': (8, 6, 2), 'house_c': (5.5, 5.5, 3), 'house_d': (7, 6, 1)}


# Small props are solid too (w, d, h before rotation and scale): couriers bump into lamp posts and benches.
SOLID = {
    'lamp': (0.35, 0.35, 3.3), 'tree_pine': (0.6, 0.6, 3.0), 'tree_blossom': (0.6, 0.6, 3.0), 'bench': (1.8, 0.6, 0.9),
    'mailbox': (0.6, 0.5, 1.4), 'signpost': (0.3, 0.3, 2.2), 'fence': (2.0, 0.2, 1.0), 'bush': (1.2, 1.2, 1.0),
    'flowerbed': (2.4, 1.0, 0.28),  # low enough to step onto
}


def prop(kind, x, z, rot=0, y=0.0, scale=1.0, collide=None):
    props.append({'type': kind, 'pos': [round(x, 2), y, round(z, 2)], 'rot': rot, 'scale': scale})
    small = collide is None and kind in SOLID
    if small:
        w, d, h = SOLID[kind]
        collide = (w * scale, d * scale, h * scale)
    if collide:
        w, d, h = collide
        r = abs(rot) % 180
        if 45 < r < 135:
            w, d = d, w
        elif r not in (0,) and kind in ('bush',):
            w = d = max(w, d)
        colliders.append({'pos': [round(x, 2), round(h / 2 + (y if small else 0), 2), round(z, 2)], 'size': [round(w, 2), round(h, 2), round(d, 2)]})


def building(kind, x, z, rot=0, y=0.0):
    prop(kind, x, z, rot, y=y, collide=FOOT[kind])
    if y:
        colliders[-1]['pos'][1] += y
    # the doorstep in front of the door (local +z): a landing level with the 0.5 m plinth, then a 0.25 m step,
    # both low enough for the character controller's autostep (0.3 m)
    a = math.radians(rot)
    face = FOOT[kind][1] / 2
    for out, (w, h, d) in ((0.25, (1.7, 0.5, 0.5)), (0.75, (1.9, 0.25, 0.5))):
        cx, cz = x + math.sin(a) * (face + out), z + math.cos(a) * (face + out)
        if 45 < abs(rot) % 180 < 135:
            w, d = d, w
        colliders.append({'pos': [round(cx, 2), round(y + h / 2, 2), round(cz, 2)], 'size': [w, h, d], 'step': True})
    if kind in CHIM:
        w, d, fl = CHIM[kind]
        top = 0.5 + 2.5 * fl
        lx, lz = w * 0.27, -d * 0.18
        a = math.radians(rot)
        emitters.append([round(x + lx * math.cos(a) + lz * math.sin(a), 2), round(y + top + 2.6, 2), round(z - lx * math.sin(a) + lz * math.cos(a), 2)])


def tree(kind, x, z):
    prop(kind, x, z, rng.uniform(0, 360), scale=rng.uniform(0.9, 1.25), collide=(0.8, 0.8, 4))


# ---- near side: north row facing the canal promenade (z -18), gaps at x -10..-4.5 and 4.6..6.9
for kind, x, z in [('house_a', -42, -18), ('house_c', -34, -18.2), ('house_b', -25.5, -18), ('house_d', -17.5, -18),
                   ('cafe', 0, -16.7), ('post_office', 12.5, -17.6), ('house_a', 25, -18), ('house_b', 34, -18), ('house_c', 43, -18.2)]:
    building(kind, x, z)
# west row (door faces +x), east row (door faces -x), south row (door faces -z)
for i, z in enumerate((2, 14, 26, 38)):
    building(['house_a', 'house_d', 'house_b', 'house_c'][i], -33, z, 90)
    building(['house_c', 'house_b', 'house_a', 'house_d'][i], 34, z, -90)
for kind, x in zip(['house_b', 'house_a', 'house_c', 'house_d'], (-22, -8, 6, 18)):
    building(kind, x, 45, 180)
# far bank row (doors face the canal) + Mrs Pip's house at x 0
for kind, x, z in [('house_c', -40.5, -57), ('house_a', -30.5, -58), ('house_b', -18.5, -58), ('house_d', 0, -58), ('cafe_boarded', 14, -57.5),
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
# (graphics PR 2: off the 2.6 m side lanes, and out of the south lane)
for x, z in [(-29, 8), (-29, 32), (26.5, 8), (26.5, 32), (-18, 38.8), (22, 38.8), (-26, -9), (26, -9), (-46, 20), (46, 20), (-47.5, 40), (47.5, 40)]:
    tree('tree_blossom', x, z)
for x, z in [(-46, 0), (46, 0), (-48, 30), (48, 30), (-44, -10), (44, -10), (-48, 46), (48, 46)]:
    tree('tree_pine', x, z)
for x, z in [(-30, 20), (30, 20), (-12, 36), (12, 36), (-28, -8), (28, -8), (-2.5, -11), (-22, -8)]:
    prop('bush', x, z, rng.uniform(0, 360), scale=rng.uniform(0.9, 1.2))
# lamps along the avenues, the promenade, the bridge and the far bank
# The promenade row (z -20.4) is gone (graphics PR 2): the canal-side houses reach over the drawn path, so the posts stood
# in house backs and alleys. Wall lanterns on the house backs light the canal instead (dressing.json, render-only).
# The far-bank lamps stand beside their path, not in it; none in the bridge mouths (-40, 40) or at the Grand Bridge.
for x in range(-30, 31, 10):
    if x != -10:
        prop('lamp', x, -39.7)
for z in range(-6, 36, 10):
    prop('lamp', -9, z, 0)
    prop('lamp', 9, z, 0)
prop('lamp', -14.75, 43.5)  # z 44 stood inside the bakery and against house_d (graphics PR 2)
prop('lamp', 11.6, 43.5)
prop('mailbox', 2.8, -11, 0)
prop('signpost', -6.8, -6.8, 20)  # beside the terrace, not buried in it (graphics PR 2)
prop('signpost', -13.6, -21.4, 0)  # at the Grand Bridge mouth
# bridge rails (each 2 m segment) + colliders so nobody walks off the sides
# bunting across the canal promenade and plaza
for x, z, r in [(-20, -21, 0), (-8, -21, 0), (22, -21, 0), (-22, 30, 0), (22, 30, 0)]:
    prop('bunting', x, z, r, y=3.4)
# fences on the far bank; trees and bushes there
for x in range(-2, 9, 2):
    prop('fence', x, -39.2, 0)
for x, z in [(-44, -44), (-30, -46), (30, -46), (44, -44), (-1.5, -48.5), (10, -45), (-24, -50), (20, -52)]:
    tree('tree_blossom' if rng.random() < 0.6 else 'tree_pine', x, z)
for x, z in [(6, -41), (-17, -41), (19, -41), (26, -41), (-26, -41)]:
    prop('bush', x, z, rng.uniform(0, 360))
prop('flowerbed', -2.6, -44, 0)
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
    prop('lamp', x, -89)
for x in (-14.5, 12):
    prop('lamp', x, -75)
for x in (-40, -24, -14.2, -4.3, 8, 24, 40):
    prop('lamp', x, -63)
prop('fountain', 0, -82, collide=(4.6, 4.6, 1.2))
for dx, r in [(-4.2, 90), (4.2, -90)]:
    prop('bench', dx, -82, r)
for x, z in [(-8, -78), (8, -78), (-8, -86), (8, -86)]:
    prop('planter', x, z, collide=(1.0, 1.0, 1.3))
for x, z in [(-44, -80), (-44, -96), (-36, -106), (-6, -106), (6, -106), (24, -70), (-17, -70), (12, -70), (-46, -66)]:
    tree('tree_blossom' if rng.random() < 0.5 else 'tree_pine', x, z)
for x, z in [(30, -80), (44, -84), (26, -100), (46, -100)]:
    tree('tree_pine', x, z + 0.0)
    lift = 2.4 if (x, z) == (46, -100) else 1.2  # that one is on the upper terrace (graphics PR 2)
    props[-1]['pos'][1] = lift
    colliders[-1]['pos'][1] += lift
prop('flowerbed', -14, -80, 0)
prop('flowerbed', 14, -80, 0)
prop('bunting', 0, -75, 0, y=3.4)
# the hill: two terraces with stairs (level boxes, see below)
# (the west and east footbridges are gone: the Grand Bridge is the only way over the canal)
# the Grand Bridge on the west avenue (x -9.25, 8 m wide) into Old Town Way, straight up to the clock square
GRAND_X, GRAND_W = -9.25, 8
for zc in range(-35, -22, 2):
    prop('railing', GRAND_X - GRAND_W / 2 + 0.1, zc, 90)
    prop('railing', GRAND_X + GRAND_W / 2 - 0.1, zc, 90)
colliders.append({'pos': [GRAND_X - GRAND_W / 2 + 0.05, 0.6, -29], 'size': [0.2, 1.2, 14]})
colliders.append({'pos': [GRAND_X + GRAND_W / 2 - 0.05, 0.6, -29], 'size': [0.2, 1.2, 14]})
for x, z in [(GRAND_X - GRAND_W / 2 + 0.35, -22.9), (GRAND_X + GRAND_W / 2 - 0.35, -22.9), (GRAND_X - GRAND_W / 2 + 0.35, -35.1), (GRAND_X + GRAND_W / 2 - 0.35, -35.1)]:
    prop('lamp', x, z)
for z in (-46, -56, -66):  # lamps along Old Town Way
    prop('lamp', GRAND_X - GRAND_W / 2 - 0.6, z)
    prop('lamp', GRAND_X + GRAND_W / 2 + 0.6, z)
prop('bunting', GRAND_X, -38, 0, y=3.6)
prop('bunting', GRAND_X, -63, 0, y=3.6)
# springboards (a boost for solo couriers, fun for everyone)
springboards = [[-2.5, 0, -42.5], [22, 0, 4], [-22, 0, 34], [0, 0, -66], [24, 0, -84], [-30, 0, -44]]
for x, y, z in springboards:
    prop('springboard', x, z, 0, y=y)


# ---- M9 districts (level boxes are added at the bottom). Hill east (rank 3), Lighthouse cliffs west (rank 4),
# the Island south across the strait (rank 5).
HILL_T1, HILL_T2, HILL_T3 = 1.8, 3.6, 5.4
building('house_d', 70, -24, 0, y=HILL_T1)       # Liisa's farmhouse
building('house_c', 94, -40, 0, y=HILL_T3)       # Tove's ski hut on the summit
building('house_a', 58, -88, 90)                 # a cottage at the foot of the hill
building('house_b', 88, -76, 0, y=HILL_T2)
colliders.append({'pos': [84, HILL_T2 + 1.5, -24], 'size': [5, 3, 4]})  # the sauna (drawn by the renderer)
for x, z, y in [(56, 4, 0), (60, -100, 0), (68, -60, HILL_T1), (72, -92, HILL_T1), (80, -50, HILL_T2), (96, -20, HILL_T2), (98, -90, HILL_T1), (90, -26, HILL_T2)]:
    tree('tree_pine', x, z)
    props[-1]['pos'][1] = y
    colliders[-1]['pos'][1] += y
for x, z, y in [(61.0, -2.4, 0), (61.0, -66.6, 0), (79, -32, HILL_T2), (89, -46, HILL_T3)]:  # beside the stairs, not on them
    prop('lamp', x, z, 0, y=y)
# Cliffs: a stone plateau (top 7.5) with ledges, a wall-kick chimney and the lighthouse on top
CLIFF = 7.5
colliders.append({'pos': [-90, CLIFF + 6, -66], 'size': [4, 12, 4]})  # the lighthouse tower (drawn by the renderer)
building('house_d', -86, -86, 0, y=CLIFF)        # keeper's cottage
building('house_a', -64, -100, 0)                # fishermen's huts at the foot of the cliffs
building('house_c', -88, -10, 0)
for x, z in [(-58, -1.5), (-96, 4), (-60, -78), (-70, -104)]:
    tree('tree_pine', x, z)
for x, z in [(-82, -40), (-96, -50), (-80, -92)]:
    tree('tree_pine', x, z)
    props[-1]['pos'][1] = CLIFF
    colliders[-1]['pos'][1] += CLIFF
for x, z in [(-56, -2.9), (-56, -66.6), (-62, -40)]:  # beside the gate paths, not in them
    prop('lamp', x, z)
# the Island: cottages, a few trees, a lookout rock
building('house_b', -10, 90, 0)
building('house_d', 14, 92, 0)
for x, z in [(-34, 99), (30, 96), (10, 66), (32, 76), (-32, 70)]:
    tree('tree_blossom' if rng.random() < 0.5 else 'tree_pine', x, z)
for x, z in [(20, 66.6), (32, 66.6)]:
    prop('lamp', x, z)
for x, z in [(10, 72), (-14, 78)]:
    prop('bench', x, z, 0)
prop('signpost', 23, 48.6, 0)
prop('signpost', 52, -2.9, 90)
prop('signpost', -52, -2.9, -90)

# boats on the canal
boats = [(-22, -27, 90), (2, -31, 80), (14, -26, 100), (28, -30, 90)]
for x, z, r in boats:
    prop('boat', x, z, r, y=-0.35)
# crates at the promenade
for x, z in [(16, -41.5), (9, -20.4), (-20, 38), (20, 38)]:
    r = rng.uniform(0, 360)
    if (x, z) == (9, -20.4):
        continue  # it stood in the post office's back wall (graphics PR 2); the draw keeps the rest of the layout
    prop('crate_stack', x, z, r, collide=(2.8, 1.6, 1.4))

# ---- ambient villagers (sim/crowd.ts): waypoints (x, z) they stroll through. These are only anchors: route_crowd()
# below routes between them around everything solid, so a passer-by never walks through a lamp, a stall or a townsperson.
def loop(cx, cz, rx, rz, n=14, phase=0):
    return [[round(cx + rx * math.cos(2 * math.pi * i / n + phase), 1), round(cz + rz * math.sin(2 * math.pi * i / n + phase), 1)] for i in range(n)]

crowd += [
    {'path': loop(0, 29, 7, 7), 'speed': 1.3, 'phase': 0.0}, {'path': loop(0, 29, 7, 7), 'speed': 1.3, 'phase': 0.5},
    {'path': loop(0, 29, 9.5, 8.5), 'speed': 1.0, 'phase': 0.2}, {'path': loop(0, 29, 9.5, 8.5), 'speed': 1.0, 'phase': 0.7},
    {'path': [[-18, 24], [-12, 22], [-6, 23], [-12, 26]], 'speed': 0.9, 'phase': 0.0},
    {'path': [[14, 22], [18, 22], [16, 26], [12, 26]], 'speed': 0.8, 'phase': 0.3},
    # (the strip behind the north row is too narrow to stroll, and the lane in front of its doors would put a
    # watcher on Aino's and Halla's doorsteps all day, so these two walk the west and east lawns)
    {'path': [[-42, 4], [-42, 44]], 'speed': 1.5, 'phase': 0.0, 'pingpong': True},
    {'path': [[42, 44], [42, 4]], 'speed': 1.2, 'phase': 0.4, 'pingpong': True},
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

# grass tufts and wildflowers on the lawns (render-only), skipping paved areas and building footprints
paved = [(0, 8, 3.4, 18.4), (0, 30, 24.4, 11.4), (-26.5, 20, 1.6, 22.4), (29, 20, 1.6, 22.4), (0, -13.2, 50, 1.6), (0, -20.4, 50, 1.9), (0, 41, 50, 1.4),
         (-9.25, -56, 4.6, 20.6), (-9.25, -29, 4.6, 7.4), (0, -37.6, 50, 1.9), (0, -54.2, 50, 1.6), 
         (0, -64.5, 50, 1.6), (0, -82, 15.4, 8.4), (35, -93, 13.5, 15.5), (-6.5, -19.6, 1, 1)]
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
    if (-48 < x < 48) and ((-20 < z < 48) or (-108 < z < -38)):
        return True
    if 52 < x < 62 and -108 < z < 8:
        return True  # foot of the hill
    if -98 < x < -52 and -108 < z < 8 and not (x < -72 and -98 < z < -28):
        return True  # below the cliffs
    return -33 < x < 33 and 68 < z < 100
scatter = []
tries = 0
while len(scatter) < 2300 and tries < 40000:
    tries += 1
    x, z = rng.uniform(-98, 98), rng.uniform(-108, 100)
    if free(x, z):
        scatter.append([round(x, 1), round(z, 1), 1 if rng.random() < 0.28 else 0, rng.randrange(4)])


# ---- M15: the coast road and Fog Point, the fishing village up the coast (a streamed region: everything north of
# z -112 is written to src/data/regions/fogpoint.json instead of town.json, see the end). Laid out after the town's
# scatter, so the town's own random layout is unchanged.
# R0: where districts and streamed regions lie is data (src/data/regions.json), shared with sim/level.ts.
REGISTRY = json.load(open('src/data/regions.json'))
def district_rule(x, z):  # the first district whose area holds (x, z); strict bounds, None = open
    for d in REGISTRY['districts']:
        a = d['area']
        if (a[0] is None or x > a[0]) and (a[1] is None or z > a[1]) and (a[2] is None or x < a[2]) and (a[3] is None or z < a[3]):
            return d
    return REGISTRY['districts'][-1]
def region_at(x, z):
    return district_rule(x, z).get('region')
FOOT.update({'smokehouse': (8.3, 6.3, 7), 'net_loft': (7.2, 6.2, 7), 'chapel': (6.3, 10.3, 9)})
fp_first = (len(props), len(colliders), len(emitters))
# Bus stops (M15 fast travel; drawn by the renderer): by the post office and at the village gate
BUS_STOPS = {'town': (18.5, -9.0, 0), 'fogpoint': (-39.6, -272.0, -90)}
for x, z, r in BUS_STOPS.values():
    prop('bus_stop', x, z, r, collide=(2.6, 1.0, 2.6))
# the road: lamps and signposts along the shore, the cliffs on the west side
for z in range(-122, -180, -14):
    prop('lamp', -25.6, z)
for z in range(-196, -262, -14):
    prop('lamp', -40.6, z)
prop('signpost', -25.8, -113.5, 0)
prop('signpost', -40.8, -262, 0)
for x, z in [(-34.5, -150), (-34.6, -168), (-49.6, -210), (-49.5, -240)]:  # off the coast road (graphics PR 2)
    rng.uniform(0, 360)
    prop('crate_stack', x, z, 0, collide=(2.8, 1.6, 1.4))
# Fog Point: a main street (x -45) from the gate to the chapel lane, a cross street (z -310) to the harbour
for kind, x, z, r in [('house_a', -86, -318, 0), ('chapel', -66, -319, 0), ('smokehouse', -30, -318, 0),
                      ('house_b', -84, -302, 180), ('house_c', -66, -302, 180), ('net_loft', -18, -302, 180),
                      ('house_d', -84, -342, 0), ('house_a', -66, -342, 0), ('house_c', -26, -342, 0)]:
    building(kind, x, z, r)
emitters.append([-27.6, 11.5, -319.2])  # the smokehouse stack
prop('fish_market', -57, -283, 90, collide=(3.8, 1.2, 6.2))
prop('fog_light', -90, -382, 0, collide=(4.2, 4.2, 11.3))  # up to the gallery, which can be stood on
colliders.append({'pos': [-90, 12.65, -382], 'size': [2.4, 2.7, 2.4]})  # and the lantern room on top of it
for x, z, r in [(-34, -328, 0), (-30, -331.6, 0), (-22, -328, 0), (-76, -286, 90)]:
    prop('drying_rack', x, z, r, collide=(3.6, 2.0, 0.4) if r == 0 else (0.4, 2.0, 3.6))
for x, z in [(-12.5, -298), (-12.6, -316), (-14, -326)]:
    prop('lobster_pots', x, z, rng.uniform(0, 360), collide=(1.8, 1.1, 1.4))
for x, z in [(12, -296), (6, -318), (22, -306)]:
    prop('buoy', x, z, 0, y=-0.3)
for x, z, r in [(2, -302, 90), (6, -317, 80), (-2, -292, 100)]:
    prop('boat', x, z, r, y=-0.35)
for x in range(-92, -14, 12):
    if abs(x + 45) > 4:
        prop('lamp', x, -307.4)
for z in range(-276, -352, -12):
    prop('lamp', -42.4, z)
for x, z in [(-96, -276), (-98, -330), (-72, -353), (-56, -353), (-36, -354), (-96, -292), (-14, -350), (-60, -272), (-30, -282)]:
    tree('tree_pine', x, z)
for x, z in [(-50, -330), (-58, -272)]:
    prop('bench', x, z, 90)
prop('mailbox', -47.6, -305, 90)
prop('signpost', -47.8, -268, 0)
for x, z in [(-24, -292), (-12.5, -340)]:
    prop('crate_stack', x, z, rng.uniform(0, 360), collide=(2.8, 1.6, 1.4))
crowd += [
    {'path': [[-44.6, -270], [-44.6, -350]], 'speed': 1.1, 'phase': 0.2, 'pingpong': True},
    {'path': [[-96, -309.6], [-12, -309.6]], 'speed': 1.3, 'phase': 0.6, 'pingpong': True},
]


# ---- tag the level boxes with materials; add visual-only paths and canal lips
lv = json.load(open('src/data/testIsland.json'))
lv['boxes'] = [b for b in lv['boxes'] if not b.get('visual') and not b.get('gen')][:8]
mats = ['grass', 'grass', 'wood', 'plaza', 'plaza', 'grass', 'roof', 'leaf']
for b, m in zip(lv['boxes'], mats):
    b['mat'] = m
lv['boxes'] = [b for b in lv['boxes'] if b['pos'] != [42, -0.5, -29]]  # the east footbridge
lv['boxes'][1]['pos'] = [0, -0.5, -73]
lv['boxes'][1]['size'] = [100, 1, 74]
G = lambda pos, size, mat: {'pos': pos, 'size': size, 'color': '#ffffff', 'mat': mat, 'gen': True}
lv['boxes'] += [G([GRAND_X, -0.5, -29], [GRAND_W, 1, 14], 'stone'), G([35, 0.6, -93], [26, 1.2, 30], 'grass'), G([38, 1.8, -98], [18, 1.2, 18], 'grass')]
for k in range(1, 5):  # stairs up the first terrace (west face x 22) and the second (south face z -89)
    lv['boxes'].append(G([22 - 0.7 * (5 - k) + 0.35, 0.12 * k, -84], [0.7, 0.24 * k, 4], 'stone'))
    lv['boxes'].append(G([33, (1.2 + 0.24 * k) / 2, -89 + 0.7 * (5 - k) - 0.35], [4, 1.2 + 0.24 * k, 0.7], 'stone'))
# Hill: ground, three terraces, stairs (6 steps of 0.3 m) on the west faces
lv['boxes'] += [G([75, -0.5, -50], [50, 1, 120], 'grass'), G([82, HILL_T1 / 2, -48], [36, HILL_T1, 96], 'grass'),
                G([88, HILL_T2 / 2, -49], [24, HILL_T2, 70], 'grass'), G([93, HILL_T3 / 2, -51], [14, HILL_T3, 42], 'grass')]
def stairs_x(face, z, base, out=[]):
    for k in range(1, 7):
        lv['boxes'].append(G([face - 0.6 * (6 - k) - 0.3, (base + 0.3 * k) / 2, z], [0.6, base + 0.3 * k, 4], 'stone'))
stairs_x(64, -5, 0); stairs_x(64, -64.5, 0); stairs_x(76, -30, HILL_T1); stairs_x(86, -50, HILL_T2)
# Cliffs: ground, plateau, ledges (2.5 m each: a double jump or a boost), a chimney pillar for wall kicks
lv['boxes'] += [G([-75, -0.5, -50], [50, 1, 120], 'grass'), G([-88, CLIFF / 2, -63], [24, CLIFF, 66], 'stone'),
                G([-71.5, 1.25, -52], [3, 2.5, 4], 'stone'), G([-74.5, 2.5, -52], [3, 5, 4], 'stone'),
                G([-73, CLIFF / 2, -40], [1, CLIFF, 4], 'stone'), G([-73, CLIFF / 2, -78], [1, CLIFF, 4], 'stone')]
# the Island: ground, stepping stones across the strait (x 26), a lookout rock
lv['boxes'] += [G([0, -0.5, 84], [70, 1, 36], 'grass'), G([-28, 2, 82], [6, 4, 6], 'stone')]
for z in (52.6, 57.2, 61.8):
    lv['boxes'].append(G([26, -0.5, z], [2.6, 1, 2.6], 'stone'))
V = lambda pos, size, mat: {'pos': pos, 'size': size, 'color': '#ffffff', 'mat': mat, 'visual': True}
lv['boxes'] += [
    # central avenue, market square around the fountain, lanes in front of every row of doors, far-bank street
    V([0, 0.015, 8], [6, 0.05, 36], 'path'), V([0, 0.017, 30], [48, 0.05, 22], 'plaza'),
    V([-26.5, 0.015, 20], [2.6, 0.05, 44], 'path'), V([29, 0.015, 20], [2.6, 0.05, 44], 'path'),
    V([0, 0.015, -13.2], [100, 0.05, 2.6], 'path'), V([0, 0.017, -20.4], [100, 0.05, 3], 'path'),
    V([0, 0.015, 41], [100, 0.05, 2.2], 'path'),
    V([GRAND_X, 0.02, -29], [GRAND_W, 0.05, 14], 'plaza'), V([GRAND_X, 0.016, -55.5], [GRAND_W, 0.05, 37], 'plaza'),
    V([0, 0.017, -37.6], [100, 0.05, 3], 'path'), V([0, 0.015, -54.2], [100, 0.05, 2.6], 'path'),
    V([0, 0.015, -64.5], [100, 0.05, 2.6], 'path'), V([0, 0.017, -82], [30, 0.05, 16], 'plaza'),
    V([0, 0.12, -22.15], [100, 0.3, 0.3], 'stone'), V([0, 0.12, -35.85], [100, 0.3, 0.3], 'stone'),
    V([-88, CLIFF + 0.02, -63], [24, 0.05, 66], 'grass'),
    V([56, 0.015, -5], [12, 0.05, 2.6], 'path'), V([56, 0.015, -64.5], [12, 0.05, 2.6], 'path'),
    V([-56, 0.015, -5], [12, 0.05, 2.6], 'path'), V([-56, 0.015, -64.5], [12, 0.05, 2.6], 'path'),
    V([26, 0.015, 45.5], [2.6, 0.05, 9], 'path'),
]
lv['npcs'] = [
    {'id': 'aino_baker', 'pos': [0, 0, -9]}, {'id': 'old_bram', 'pos': [-17.5, 0, -12]}, {'id': 'mrs_pip', 'pos': [0, 0, -52]},
    {'id': 'halla_post', 'pos': [12.5, 0, -11.5]}, {'id': 'eino_fisher', 'pos': [5.8, 0, -21.3]}, {'id': 'saga_florist', 'pos': [-13.5, 0, 21]},
    {'id': 'ilmari_clock', 'pos': [0, 0, -90]}, {'id': 'kaisu_knit', 'pos': [38, 2.4, -95.5]}, {'id': 'vesa_teacher', 'pos': [-18.5, 0, -82]},
    {'id': 'noora_barista', 'pos': [14, 0, -51.9]},
    {'id': 'liisa_hill', 'pos': [70, HILL_T1, -18.7]}, {'id': 'tove_skier', 'pos': [94, HILL_T3, -35.0]},
    {'id': 'pekka_sauna', 'pos': [84, HILL_T2, -20.4]}, {'id': 'aarne_keeper', 'pos': [-84, CLIFF, -60]},
    {'id': 'meri_painter', 'pos': [-62, 0, -18]}, {'id': 'olli_ferry', 'pos': [20, 0, 69.5]}, {'id': 'sanni_island', 'pos': [-10, 0, 95.1]},
    # M14: family of the townsfolk, Ragnar's old friend Hilda, and two ferry visitors at the south row (in town on some days)
    {'id': 'hilda_sorter', 'pos': [-18.5, 0, -52]}, {'id': 'juho_net', 'pos': [-25.5, 0, -12]}, {'id': 'rasmus_clerk', 'pos': [25, 0, -12]},
    {'id': 'elsa_bees', 'pos': [-27, 0, 2]}, {'id': 'lumi_tinker', 'pos': [28, 0, -52]}, {'id': 'veikko_carver', 'pos': [70, HILL_T1, -31]},
    {'id': 'marit_books', 'pos': [-9.5, 0, 39]}, {'id': 'albin_birds', 'pos': [9.5, 0, 39]},
]
lv['spots'] = [[x, y, z] for x, y, z in [
    (-3, 0, 9), (3, 0, 9), (0, 0, 17), (-20, 0, 10), (20, 0, 10), (-24, 0, 35), (24, 0, 35), (-38, 0, -8), (38, 0, -8), (-40, 0, 24),
    (40, 0, 24), (8, 0, -9), (-30, 0, -42), (30, 0, -42), (-20, 0, -48), (20, 0, -48), (0, 0, -68), (-10, 0, -86), (10, 0, -86),
    (-32, 0, -90), (18, 0, -92), (40, 1.2, -84), (-38, 0, -64), (34, 0, -64),
    (58, 0, -12), (68, HILL_T1, -42), (80, HILL_T2, -62), (92, HILL_T3, -62), (57, 0, -80), (72, HILL_T1, -84),
    (-60, 0, -30), (-64, 0, -88), (-82, CLIFF, -45), (-95, CLIFF, -80), (-58, 0, -60),
    (-3, 0, 77), (-20, 0, 90), (24, 0, 88), (8, 0, 98)]]
lv['duoSpots'] = [[0, 0, 17], [-20, 0, 10], [30, 0, -42], [0, 0, -68], [20, 0, 10], [-30, 0, -42], [57, 0, -40], [-60, 0, -44], [4, 0, 82]]
lv['springboards'] = springboards
lv['places'] = {'cafe': [14, 0, -57.5], 'bakery': [-8, 0, 45], 'sauna': [84, HILL_T2, -24], 'ski_hill': [93, HILL_T3, -56],
                'lighthouse': [-90, CLIFF, -66], 'ferry_pier': [26, 0, 58]}
# Wind gusts: a rank-5 glider rides them upwards.
lv['gusts'] = [{'pos': [-66, 7, -66], 'size': [5, 14, 5]}, {'pos': [-22, 6, 74], 'size': [5, 12, 5]}, {'pos': [-20, 5, -2], 'size': [5, 10, 5]}]
# Districts: a closed district is walled off (tall invisible walls; the renderer draws a gate on each path).
lv['districts'] = [
    {'id': 'oldtown', 'name': 'Old Town', 'rank': 2, 'walls': [{'pos': [0, 5, -22.4], 'size': [100, 10, 0.3]}], 'gates': [[GRAND_X, 0, -22.4, 0, GRAND_W]],
     'signs': [[-4.9, 0, -21.4, 0]],
     'inside': 'the pet shop, the café, Hilda and the clock square'},
    {'id': 'hill', 'name': 'the Hill', 'rank': 3, 'walls': [{'pos': [50.2, 6, -30], 'size': [0.4, 12, 160]}], 'gates': [[50.2, 0, -5, 90], [50.2, 0, -64.5, 90]], 'signs': [[48.6, 0, -7.1, 90], [48.6, 0, -66.6, 90]],
     'inside': "Liisa's goats, the sauna and the ski hill"},
    {'id': 'cliffs', 'name': 'the Lighthouse cliffs', 'rank': 4, 'walls': [{'pos': [-50.2, 6, -30], 'size': [0.4, 12, 160]}], 'gates': [[-50.2, 0, -5, 90], [-50.2, 0, -64.5, 90]], 'signs': [[-48.6, 0, -7.1, 90], [-48.6, 0, -66.6, 90]],
     'inside': 'the lighthouse and its keeper'},
    {'id': 'island', 'name': 'the Island', 'rank': 5, 'walls': [{'pos': [0, 6, 50.2], 'size': [100, 12, 0.4]}], 'gates': [[26, 0, 50.2, 0]], 'signs': [[28.6, 0, 48.6, 0]], 'inside': 'the ferry pier, the beach and the lookout'},
]
# Heart shortcuts (3 hearts with an NPC): extra walkable boxes while anyone in the room has them.
W = lambda pos, size, mat='wood': {'pos': pos, 'size': size, 'color': '#ffffff', 'mat': mat}
lv['shortcuts'] = {
    'bram_plank': {'name': "Bram's plank", 'boxes': [W([-34, -0.3, -29], [2.4, 0.6, 14.6])]},
    'eino_jetty': {'name': "Eino's jetty", 'boxes': [W([21, -0.3, -29], [2.4, 0.6, 14.6])]},
    'kaisu_steps': {'name': "Kaisu's steps", 'boxes': [W([40, 0.15 * k, -78 + 0.7 * (5 - k) - 0.35], [4, 0.3 * k, 0.7], 'stone') for k in range(1, 5)]},
    'aarne_ladder': {'name': "The keeper's stair", 'boxes': [W([-82, 0.15 * k, -30 + 0.6 * (25 - k) + 0.3], [3, 0.3 * k, 0.6], 'stone') for k in range(1, 26)]},
}
lv['projectBoxes'] = {'ferry_pier': [W([26, -0.3, 58], [4, 0.6, 16.6])]}
# M15: the coast road and Fog Point. Ground, the cliffs along the road, a low kerb on the sea side, the harbour.
FP = 'fogpoint'
R = lambda pos, size, mat: {**G(pos, size, mat), 'region': FP}
RV = lambda pos, size, mat: {**V(pos, size, mat), 'region': FP}
lv['boxes'] += [
    R([-30, -0.5, -146], [10, 1, 72], 'grass'), R([-37.5, -0.5, -186], [25, 1, 10], 'grass'), R([-45, -0.5, -228], [10, 1, 76], 'grass'),
    R([-55, -0.5, -310], [90, 1, 90], 'grass'),
    R([-37, 3, -146], [4, 6, 72], 'stone'), R([-52, 3, -228], [4, 6, 76], 'stone'),
    R([-24.8, 0.3, -150.5], [0.4, 0.6, 81], 'stone'), R([-32.5, 0.3, -191.2], [15, 0.6, 0.4], 'stone'),
    R([-39.8, 0.3, -228.5], [0.4, 0.6, 75], 'stone'), R([-44.5, 0.3, -180.8], [11, 0.6, 0.4], 'stone'), R([-50.2, 0.3, -186], [0.4, 0.6, 10], 'stone'),
    R([6, -0.6, -326], [32, 1.2, 4], 'stone'), R([0, -0.3, -310], [20, 0.6, 3], 'wood'),
    R([-90, -0.4, -364], [4, 0.8, 18], 'stone'), R([-90, -0.5, -381], [16, 1, 16], 'stone'),
    RV([-30, 0.016, -146], [6, 0.05, 72], 'path'), RV([-37.5, 0.016, -186], [21, 0.05, 6], 'path'), RV([-45, 0.016, -228], [6, 0.05, 76], 'path'),
    RV([-45, 0.015, -309], [4, 0.05, 88], 'path'), RV([-55, 0.017, -310], [90, 0.05, 3], 'plaza'), RV([-55, 0.015, -334], [70, 0.05, 2.6], 'path'),
]
lv['npcs'] += [
    {'id': 'greta_smoke', 'pos': [-30, 0, -312.0]}, {'id': 'edvin_nets', 'pos': [-18, 0, -307.9]}, {'id': 'maja_market', 'pos': [-52.5, 0, -283]},
    {'id': 'pastor_leo', 'pos': [-66, 0, -311.0]}, {'id': 'torsti_light', 'pos': [-84, 0, -336.0]}, {'id': 'tilda_point', 'pos': [-66, 0, -336.0]},
]
lv['spots'] += [[-45, 0, -280], [-38, 0, -298], [-52, 0, -326], [-28, 0, -297], [-76, 0, -310], [-90, 0, -330], [-58, 0, -292], [-36, 0, -347], [-94, 0, -376]]
lv['duoSpots'] += [[-45, 0, -292], [-70, 0, -328]]
lv['places']['fog_light'] = [-90, 0, -382]
lv['districts'].append({'id': FP, 'name': 'Fog Point', 'rank': 3, 'requires': 'coast_road', 'walls': [{'pos': [-30, 6, -116], 'size': [60, 12, 0.4]}],
                        'gates': [[-30, 0, -116, 0, 10]], 'signs': [[-25.8, 0, -114.4, 0]], 'inside': 'the fishing village, the smokehouse and Fog Point light'})
# ---- R2: The Skerries, a chain of islets south of the Island (a streamed region, z > 120). Islets are grass slabs joined by
# wooden boardwalks over the sea; the ferry lands on the northernmost. Fixed numbers (no rng), laid out after Fog Point so
# the town's and Fog Point's own random layouts are unchanged. Every door faces north (-z); a townsperson stands in front of it.
SK = 'skerries'
SR = lambda pos, size, mat: {**G(pos, size, mat), 'region': SK}
SRV = lambda pos, size, mat: {**V(pos, size, mat), 'region': SK}
ISLETS = {  # id: (cx, cz, w, d)
    'landing': (0, 140, 30, 24), 'net_rock': (-18, 176, 24, 22), 'keeper_rock': (26, 178, 26, 24), 'chapel_rock': (0, 222, 36, 30),
    'smoke_skerry': (-22, 256, 24, 20), 'school_skerry': (22, 257, 22, 20), 'far_skerry': (0, 300, 24, 22),
}
BOARDWALKS = [(-10, 158.5, 3, 15), (14, 159, 3, 16), (-10, 197, 3, 22), (16, 198.5, 3, 19), (-14, 241.5, 3, 11), (15, 242, 3, 12), (-11, 277.5, 3, 25), (11.5, 278, 3, 24)]
lv['boxes'] += [SR([cx, -0.5, cz], [w, 1, d], 'grass') for cx, cz, w, d in ISLETS.values()]
lv['boxes'] += [SR([x, -0.3, z], [w, 0.6, d], 'wood') for x, z, w, d in BOARDWALKS]
lv['boxes'] += [SR([0, -0.3, 126.5], [10, 0.6, 5], 'wood'), SRV([0, 0.017, 140], [4, 0.05, 20], 'plaza')]
BUS_STOPS['skerries'] = (0, 133, 180)  # the ferry landing, and the Island's stop (both drawn as the little shelter)
BUS_STOPS['island'] = (24, 97, 0)
BUS_Y = {}
prop('bus_stop', 0, 133, 180, collide=(2.6, 1.0, 2.6))
prop('bus_stop', 24, 97, 0, collide=(2.6, 1.0, 2.6))
building('house_a', 9, 146, 180)       # the ferry-woman's hut
building('net_loft', -20, 181, 180)
building('house_c', 28, 186, 180)      # the keeper's tower
building('chapel', 0, 226, 180)
building('smokehouse', -22, 259, 180)
building('house_b', 22, 260, 180)      # the school
prop('boat', -20, 152, 80, y=-0.35)
prop('boat', 24, 150, 100, y=-0.35)
for x, z in [(-25, 170), (-25, 185)]:
    prop('drying_rack', x, z, 0, collide=(3.6, 2.0, 0.4))
for x, z in [(20, 172), (34, 172), (6, 214), (-8, 214), (-30, 252), (30, 252), (-5, 298), (5, 298)]:
    prop('lobster_pots', x, z, 0, collide=(1.8, 1.1, 1.4))
for x, z in [(-4, 131), (4, 131), (-13, 150), (-7.2, 167), (17, 168), (-6, 205), (6, 205)]:
    prop('lamp', x, z)
prop('signpost', 4, 131.5, 0)
prop('bench', -7, 232, 0)
prop('bench', 7, 232, 0)
prop('mailbox', 3, 146, 0)
for i, (x, z) in enumerate([(-31, 262), (30, 265), (-9, 308), (9, 308), (-28, 168), (36, 186)]):
    prop('tree_pine', x, z, 60 * i, scale=1.0 + 0.05 * (i % 3), collide=(0.8, 0.8, 4))  # no rng here: Fog Point's scatter must not move
for x, z in [(-2, 301), (2, 299)]:
    prop('crate_stack', x, z, 0, collide=(2.8, 1.6, 1.4))
lv['npcs'] += [
    {'id': 'brynja_ferry', 'pos': [9, 0, 140.0]}, {'id': 'sune_nets', 'pos': [-20, 0, 175.0]}, {'id': 'ilse_keeper', 'pos': [28, 0, 180.5]},
    {'id': 'aava_chapel', 'pos': [0, 0, 218.0]}, {'id': 'odd_smoke', 'pos': [-22, 0, 253.0]}, {'id': 'pia_school', 'pos': [22, 0, 254.0]},
]
lv['spots'] += [[0, 0, 145], [-12, 0, 172], [22, 0, 176], [-7, 0, 218], [4, 0, 213], [-14, 0, 252], [28, 0, 252], [0, 0, 295], [-10, 0, 160]]
lv['duoSpots'] += [[2, 0, 142], [0, 0, 214]]
lv['places']['skerries_lamp'] = [28, 0, 186]
lv['districts'].append({'id': SK, 'name': 'The Skerries', 'rank': 5, 'requires': 'ferry_line', 'walls': [{'pos': [0, 6, 116], 'size': [240, 12, 0.4]}],
                        'gates': [], 'signs': [], 'inside': "a chain of islets, the lamp keeper and Ragnar's last mark"})
# ---- R3: Fell Valley, a high valley behind the Hill (a streamed region, x > 100). One floor (y 0, the lower village), then two
# terraces (y 3.6: the tarn and the sheep fold; y 7.2: the high farm), each reached by a flight of stairs from the pass road.
# Fixed numbers (no rng) and laid out after the Skerries, so the town's, Fog Point's and the Skerries' layouts do not move.
FV = 'fell'
FVT1, FVT2 = 3.6, 7.2
FR = lambda pos, size, mat: {**G(pos, size, mat), 'region': FV}
FRV = lambda pos, size, mat: {**V(pos, size, mat), 'region': FV}
def fv_stairs(face, z, base, n=12, w=6):  # n steps of 0.3 m going up eastward to the terrace whose west face is x = face
    for k in range(1, n + 1):
        lv['boxes'].append(FR([round(face - 0.6 * (n - k) - 0.3, 2), (base + 0.3 * k) / 2, z], [0.6, base + 0.3 * k, w], 'stone'))
lv['boxes'] += [
    FR([230, -0.5, 0], [262, 1, 100], 'grass'),                      # the valley floor (lower village)
    FR([233, FVT1 / 2, 0], [74, FVT1, 80], 'grass'),                 # terrace 1: the tarn and the sheep fold
    FR([312, FVT2 / 2, 0], [88, FVT2, 68], 'grass'),                 # terrace 2: the high farm
]
# the valley's edges are invisible walls (no brown slabs along the lanes); the gate fence and the paifang say "not yet"
for wpos, wsize in [([230, 7, -49.5], [262, 14, 1]), ([230, 7, 49.5], [262, 14, 1]), ([360.5, 7, 0], [1, 14, 102])]:
    colliders.append({'pos': wpos, 'size': wsize})
fv_stairs(196, 6, 0)
fv_stairs(268, 6, FVT1)
lv['boxes'] += [
    FRV([145, 0.015, 6], [90, 0.05, 4.5], 'plaza'), FRV([233, FVT1 + 0.015, 6], [74, 0.05, 4.5], 'plaza'), FRV([312, FVT2 + 0.015, 6], [88, 0.05, 4.5], 'plaza'),   # the paved street
    FRV([145, 0.017, 6], [14, 0.05, 6], 'plaza'), FRV([240, FVT1 + 0.02, 20], [30, 0.05, 16], 'ice'),   # the frozen tarn
]
BUS_STOPS['fell'] = (135, 9.6, 180)          # the lift's lower station, on the village street
BUS_STOPS['fell_high'] = (282, 9.6, 180)     # and its top station by the high farm
BUS_Y = {'fell_high': FVT2}
prop('bus_stop', 135, 9.6, 180, collide=(2.6, 1.0, 2.6))
prop('bus_stop', 282, 9.6, 180, y=FVT2, collide=(2.6, 1.0, 2.6))
colliders[-1]['pos'][1] += FVT2
building('house_b', 118, -1, 0)            # Marta's house, the old post cottage
building('net_loft', 144, -1, 0)           # the sawmill
building('smokehouse', 170, -1, 0)         # the dairy and cheese cellar
building('house_c', 128, 13, 180)          # the lift station
building('house_a', 160, 14, 180)          # a cottage (nobody home)
building('house_d', 224, -14, 0, y=FVT1)   # the shepherd's hut on the terrace
building('house_a', 300, -10, 0, y=FVT2)   # the high farm
building('house_c', 338, 12, 0, y=FVT2)    # the pass hut with its stove
for x, z in [(150, 8.5), (154, 8.5), (140, 18), (146, 18)]:
    prop('crate_stack', x, z, 0, collide=(2.8, 1.6, 1.4))   # sawn timber stacks
for x in (106, 112, 124, 140, 152, 164, 176, 184):
    prop('lamp', x, 4.2)
prop('cn_gate', 109, 6, 90)                # the paifang over the road in; its two pillars are solid, the arch is open
for gz in (1.5, 10.5):
    colliders.append({'pos': [109, 2.6, gz], 'size': [1.3, 5.2, 1.3]})
prop('signpost', 103, 8.2, 0)
prop('mailbox', 122, 3.5, 0)
for x, z in [(212, 28), (222, 28), (232, 28), (212, 20), (212, 12)]:
    prop('fence', x, z, 0 if z == 28 else 90, y=FVT1)         # the sheep fold
for x, z in [(236, 5), (244, 5)]:
    prop('bench', x, z, 180, y=FVT1)
for x, z in [(292, -22), (310, -22), (326, 22), (300, 24), (330, -20)]:
    prop('crate_stack', x, z, 0, y=FVT2, collide=(2.8, 1.6, 1.4))
for i, (x, z) in enumerate([(108, -20), (116, -28), (130, -31), (122, 34), (140, 36), (176, 28), (184, -33), (190, 30), (204, -30), (250, 36), (262, -34),
                            (212, -37), (286, -26), (350, -28), (348, 28), (276, 28), (256, 8)]):
    h = FVT2 if x > 270 else FVT1 if x > 198 else 0
    prop('tree_pine', x, z, 45 * i, y=h, scale=1.0 + 0.05 * (i % 3), collide=(0.8, 0.8, 4))
    if h:
        colliders[-1]['pos'][1] += h
lv['npcs'] += [
    {'id': 'marta_post', 'pos': [118, 0, 5.0]}, {'id': 'aslak_saw', 'pos': [144, 0, 5.0]}, {'id': 'birgit_cheese', 'pos': [170, 0, 5.0]},
    {'id': 'tuure_lift', 'pos': [128, 0, 7.0]}, {'id': 'kalle_sheep', 'pos': [224, FVT1, -8.0]}, {'id': 'senja_farm', 'pos': [300, FVT2, -4.0]},
]
lv['spots'] += [[112, 0, 9], [152, 0, 12], [176, 0, 10], [190, 0, 14], [208, FVT1, 14], [250, FVT1, 26], [258, FVT1, -20], [288, FVT2, 14], [322, FVT2, -4], [340, FVT2, 0]]
lv['duoSpots'] += [[150, 0, 22], [228, FVT1, 8], [304, FVT2, 14]]
lv['places']['fell_hut'] = [338, FVT2, 12]
lv['districts'].append({'id': FV, 'name': 'Chinatown', 'rank': 4, 'requires': 'pass_road', 'walls': [{'pos': [100.2, 6, 0], 'size': [0.4, 12, 100]}],
                        'gates': [[100.2, 0, 6, 90, 6]], 'signs': [[98.6, 0, 3.8, 90]], 'inside': "Chinatown: red-and-orange lanes, the lantern workshop, the tea shop, the koi pond and the tea garden above the gate"})

# ---- M33-M35: growing the outlying districts. Fixed numbers (no rng) and drawn after every region block above, so no existing
# layout moves. Every building reuses the existing kit; each home gets its person (npcs.json), routine and talks.
NEW_YAW = {}
def footprint_ok(kind, x, z, rot, pad=0.5):
    w, d, _ = FOOT[kind]
    if 45 < abs(rot) % 180 < 135:
        w, d = d, w
    return all(not (abs(x - c['pos'][0]) < w / 2 + c['size'][0] / 2 + pad and abs(z - c['pos'][2]) < d / 2 + c['size'][2] / 2 + pad) for c in colliders)
def folk(npc, kind, x, z, rot, y=0.0, front=2.6):  # a house with its person standing in front of the door
    if not footprint_ok(kind, x, z, rot):
        w, d, _ = FOOT[kind]
        hit = [(c['pos'], c['size']) for c in colliders if abs(x - c['pos'][0]) < w / 2 + c['size'][0] / 2 + 3 and abs(z - c['pos'][2]) < d / 2 + c['size'][2] / 2 + 3]
        raise AssertionError(('footprint blocked', npc, kind, x, z, hit))
    building(kind, x, z, rot, y=y)
    a = math.radians(rot)
    r = FOOT[kind][1] / 2 + front
    lv['npcs'].append({'id': npc, 'pos': [round(x + math.sin(a) * r, 2), y, round(z + math.cos(a) * r, 2)]})
    NEW_YAW[npc] = a
# M33 Chinatown: a terrace lane with four houses, a second flight of stairs down to a back lane, so the valley is a loop
fv_stairs(196, -24, 0)
lv['boxes'] += [
    FRV([146, 0.015, -24], [84, 0.05, 3.2], 'plaza'), FRV([103, 0.015, -9], [3.2, 0.05, 30], 'plaza'),     # the back lane, and its link to the gate street
    FRV([230, FVT1 + 0.015, -8], [64, 0.05, 3], 'plaza'), FRV([199, FVT1 + 0.015, -16], [3, 0.05, 17], 'plaza'),   # the terrace lane, and the way up from the back lane
    FR([226, FVT1 + 0.45, -21], [5, 0.9, 1.2], 'wood'), FR([238, FVT1 + 0.45, -21], [5, 0.9, 1.2], 'wood'),     # the temple court's planters (low enough to mantle)
]
folk('lin_teahouse', 'cafe', 246, -14, 0, y=FVT1)
folk('bao_noodles', 'house_a', 262, -14, 0, y=FVT1)
folk('qiu_temple', 'house_c', 232, -33, 0, y=FVT1)
folk('ning_drum', 'net_loft', 260, 30, 180, y=FVT1)
for x in (112, 124, 136, 148, 160, 172, 184):
    prop('lamp', x, -22.2)
for x, z in [(166, 24), (172, 24), (178, 24)]:
    prop('crate_stack', x, z, 0, collide=(2.8, 1.6, 1.4))   # the market stalls by the lift
for x in (162, 182):
    prop('lamp', x, 19)
lv['spots'] += [[124, 0, -21], [166, 0, -21], [236, FVT1, -4], [252, FVT1, -3]]
lv['duoSpots'] += [[146, 0, -20]]
# M34 the Island: a fishing hamlet by the ferry stop (and a second bottle beach, in surprises.json)
folk('nella_cafe', 'cafe', -28, 92, 0)
folk('jonne_nets', 'house_a', 3, 72, 0)   # the town kit has no net_loft (that piece lives in the Fog Point kit): it was an invisible wall
folk('ole_boats', 'house_a', 30, 84, 270)
folk('vilja_eggs', 'house_c', -10, 72, 0)
lv['spots'] += [[-24, 0, 80], [14, 0, 80], [28, 0, 76]]
lv['duoSpots'] += [[-6, 0, 84]]
# the cliffs: a weather station on the plateau, two huts at the foot
folk('arvo_weather', 'house_c', -90, -46, 0, y=CLIFF)
folk('kerttu_herbs', 'house_d', -60, -50, 90)
folk('henrik_ropes', 'house_b', -65, -34, 90)
lv['spots'] += [[-84, CLIFF, -38], [-66, 0, -44]]
# the Hill: a sled-run hut on the summit terrace and a chalet on the first
folk('matti_sled', 'house_c', 80, -70, 0, y=HILL_T2)
folk('anneli_chalet', 'house_b', 72, -70, 0, y=HILL_T1)
lv['spots'] += [[80, HILL_T2, -54], [66, HILL_T1, -56]]
# M35 the Skerries: a carpenter and a lamplighter on the chapel rock (its two boardwalks already make a loop)
folk('gunnar_boards', 'house_a', -13, 224, 180)
folk('tuva_lamps', 'house_d', 13, 224, 180)
lv['spots'] += [[-12, 0, 212], [12, 0, 212]]
# Fog Point: the baker by the gate street, the angler out by the net sheds, and a cobbled loop round the sheds
folk('ingrid_bakes', 'house_d', -24, -284, 270)
folk('rolf_angler', 'house_a', -70, -284, 0)
lv['boxes'] += [RV([-92, 0.016, -322], [3, 0.05, 28], 'plaza'), RV([-22, 0.016, -322], [3, 0.05, 28], 'plaza')]
lv['spots'] += [[-92, 0, -322], [-22, 0, -322]]
lv['busStops'] = {k: [x, BUS_Y.get(k, 0), z, r] for k, (x, z, r) in BUS_STOPS.items()}
lv['busLines'] = [['town', 'fogpoint'], ['island', 'skerries'], ['fell_high', 'fell']]  # which stops run to each other (the ferry runs once the Skerries are open)
# Which way each townsperson faces (radians; 0 = +z, toward most doors' street), and the hand-off slots in front
# of them where the parcels they send wait: a row 1.4 m out (then a second row), one parcel per slot, so a
# courier walks up to the one they want.
NPC_YAW = {'maja_market': math.pi / 2, 'edvin_nets': math.pi, 'eino_fisher': math.pi, 'vesa_teacher': -math.pi / 2, 'olli_ferry': math.pi, 'meri_painter': math.pi / 2,
           'elsa_bees': math.pi / 2, 'marit_books': math.pi, 'albin_birds': math.pi,
           'tuure_lift': math.pi, 'brynja_ferry': math.pi, 'sune_nets': math.pi, 'ilse_keeper': math.pi, 'aava_chapel': math.pi, 'odd_smoke': math.pi, 'pia_school': math.pi}
# Facing the water: the hand-off spot is behind or beside them instead (angle relative to their facing).
NPC_YAW.update(NEW_YAW)
HANDOFF_TURN = {'eino_fisher': math.pi, 'olli_ferry': math.pi / 2}
def district_at(x, z):  # as sim/level.ts districtAt
    return district_rule(x, z)['id']
def clear(x, z, r=0.9):
    return all(not (abs(x - c['pos'][0]) < c['size'][0] / 2 + r and abs(z - c['pos'][2]) < c['size'][2] / 2 + r) for c in colliders)
SLOTS = {'halla_post': 8}
for n in lv['npcs']:
    yaw = NPC_YAW.get(n['id'], 0.0)
    n['yaw'] = round(yaw, 4)
    x, y, z = n['pos']
    a = yaw + HANDOFF_TURN.get(n['id'], 0.0)
    fx, fz, rx, rz = math.sin(a), math.cos(a), math.cos(a), -math.sin(a)
    slots = []
    for row in (1.4, 2.6):
        for k in (0, 1, -1, 2, -2, 3, -3):
            sx, sz = x + fx * row + rx * k * 1.1, z + fz * row + rz * k * 1.1
            if not clear(sx, sz, 0.55) or district_at(sx, sz) != district_at(x, z) or (-36.2 < sz < -21.8 and abs(sx) < 50):
                continue
            if any(math.hypot(sx - m['pos'][0], sz - m['pos'][2]) < 1.0 for m in lv['npcs']):
                continue
            slots.append([round(sx, 2), y, round(sz, 2)])
    n['handoff'] = slots[:SLOTS.get(n['id'], 4)]
    assert len(n['handoff']) >= 2, (n['id'], 'needs at least 2 clear hand-off slots', slots)
# sanity: every spot and home is on the ground and clear of colliders
for x, y, z in lv['spots'] + lv['duoSpots'] + [n['pos'] for n in lv['npcs']]:
    assert clear(x, z), (x, z)
# NPC homes far enough apart that a Secret hand-off can happen unseen
for a in lv['npcs']:
    for b in lv['npcs']:
        if a is not b:
            assert math.hypot(a['pos'][0] - b['pos'][0], a['pos'][2] - b['pos'][2]) > 7, (a['id'], b['id'])

# ---- route the passers-by around everything solid on any day (market stalls, bridge barriers, townsfolk and the
# parcels waiting with them), on open ground (not the canal). A* on a 0.25 m grid, then shortcut by line of sight.
WALKER_R = 0.5   # body radius (0.35) plus a margin
MARKET_STALLS = [(-12, 35), (-6, 35), (6, 35), (12, 35), (-6, 21.5), (6, 21.5)]  # mirrors sim/dayplan.ts
# the shop counters (M13), solid every day: (cx, cz, half w, half d), as sim/dayplan.ts planBoxes makes them
SHOP_STALLS = [(sh['counter'][0], sh['counter'][2], *((0.8, 1.55) if abs(sh['rot']) % 180 == 90 else (1.55, 0.8)))
               for sh in json.load(open('src/data/shops.json'))]
def crowd_obstacles():
    obs = []  # axis-aligned rectangles (cx, cz, half w, half d)
    for c in colliders:
        bot, top = c['pos'][1] - c['size'][1] / 2, c['pos'][1] + c['size'][1] / 2
        if top > 0.05 and bot < 1.8:
            obs.append((c['pos'][0], c['pos'][2], c['size'][0] / 2, c['size'][2] / 2))
    for b in lv['boxes']:
        if b.get('visual'):
            continue
        bot, top = b['pos'][1] - b['size'][1] / 2, b['pos'][1] + b['size'][1] / 2
        if top > 0.05 and bot < 1.8:
            obs.append((b['pos'][0], b['pos'][2], b['size'][0] / 2, b['size'][2] / 2))
    for n in lv['npcs']:
        obs.append((n['pos'][0], n['pos'][2], 0.35, 0.35))
        for h in n['handoff']:
            obs.append((h[0], h[2], 0.35, 0.35))
    for x, z in MARKET_STALLS:
        obs.append((x, z, 1.55, 0.8))
    obs += SHOP_STALLS
    for x, _, z in springboards:
        obs.append((x, z, 0.9, 0.9))
    for h in ROUTINES['haunts'].values():  # where townsfolk stand during the day (M11)
        if abs(h['pos'][1]) < 0.05:
            obs.append((h['pos'][0], h['pos'][2], 0.35, 0.35))
    return obs
def level_obstacles(y, skip_slots_of=None):
    """Solid things a townsperson walking at height y must go round (their own counter excepted)."""
    obs = []
    for c in colliders + [b for b in lv['boxes'] if not b.get('visual')]:
        bot, top = c['pos'][1] - c['size'][1] / 2, c['pos'][1] + c['size'][1] / 2
        if top > y + 0.05 and bot < y + 1.8:
            obs.append((c['pos'][0], c['pos'][2], c['size'][0] / 2, c['size'][2] / 2))
    for n in lv['npcs']:
        if n['id'] != skip_slots_of:
            for h in n['handoff']:
                if abs(h[1] - y) < 0.3:
                    obs.append((h[0], h[2], 0.35, 0.35))
    if abs(y) < 0.05:
        for x, z in MARKET_STALLS:
            obs.append((x, z, 1.55, 0.8))
        obs += SHOP_STALLS
        for x, _, z in springboards:
            obs.append((x, z, 0.9, 0.9))
    return obs
def ground_at(y):
    return [b for b in lv['boxes'] if not b.get('visual') and abs(b['pos'][1] + b['size'][1] / 2 - y) < 0.05]
ROUTINES = json.load(open('src/data/routines.json'))
OBS = crowd_obstacles()
GROUND = ground_at(0)
EDGE = None  # how close to a ground edge a walker's centre may come (default: its radius)
def on_ground(x, z):
    return any(abs(x - g['pos'][0]) <= g['size'][0] / 2 and abs(z - g['pos'][2]) <= g['size'][2] / 2 for g in GROUND)
def walkable(x, z, r=None):
    r = WALKER_R if r is None else r
    e = r if EDGE is None else EDGE
    # off the ground (the canal, the void) or too near its edge; touching ground boxes count as one
    if not all(on_ground(x + dx, z + dz) for dx, dz in ((0, 0), (e, 0), (-e, 0), (0, e), (0, -e), (e, e), (-e, e), (e, -e), (-e, -e))):
        return False
    return all(not (abs(x - cx) < hw + r and abs(z - cz) < hd + r) for cx, cz, hw, hd in OBS)
def seg_clear(a, b, r=None):
    n = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1))
    return all(walkable(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r) for i in range(n + 1))
CELL = 0.25
def route(a, b, margin=120, exact=False):
    import heapq
    snap = lambda p: (round(p[0] / CELL), round(p[1] / CELL))
    def nearest_free(p):
        i, j = snap(p)
        for rad in range(0, 40):
            for di in range(-rad, rad + 1):
                for dj in range(-rad, rad + 1):
                    if max(abs(di), abs(dj)) == rad and walkable((i + di) * CELL, (j + dj) * CELL):
                        return (i + di, j + dj)
        raise AssertionError(('no free ground near', p))
    s, g = nearest_free(a), nearest_free(b)
    lo_i, hi_i = min(s[0], g[0]) - margin, max(s[0], g[0]) + margin
    lo_j, hi_j = min(s[1], g[1]) - margin, max(s[1], g[1]) + margin
    free_cache = {}
    def free(c):
        if c not in free_cache:
            free_cache[c] = lo_i <= c[0] <= hi_i and lo_j <= c[1] <= hi_j and walkable(c[0] * CELL, c[1] * CELL)
        return free_cache[c]
    h = lambda c: math.hypot(c[0] - g[0], c[1] - g[1])
    openq, came, cost = [(h(s), s)], {s: None}, {s: 0.0}
    while openq:
        _, c = heapq.heappop(openq)
        if c == g:
            break
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            nb = (c[0] + di, c[1] + dj)
            if not free(nb) or (di and dj and not (free((c[0] + di, c[1])) and free((c[0], c[1] + dj)))):
                continue
            nc = cost[c] + math.hypot(di, dj)
            if nc < cost.get(nb, 1e18):
                cost[nb], came[nb] = nc, c
                heapq.heappush(openq, (nc + h(nb), nb))
    assert g in came, ('no route for a passer-by', a, b)
    cells = []
    c = g
    while c is not None:
        cells.append((c[0] * CELL, c[1] * CELL))
        c = came[c]
    cells.reverse()
    if exact:  # start and end exactly at the given spots (townsfolk stand on their haunt)
        cells = [tuple(a)] + cells + [tuple(b)]
    out = [cells[0]]  # string-pull: keep the farthest point still in line of sight
    k = 0
    while k < len(cells) - 1:
        m = len(cells) - 1
        while m > k + 1 and not seg_clear(cells[k], cells[m]):
            m -= 1
        out.append(cells[m])
        k = m
    return [[round(x, 2), round(z, 2)] for x, z in out]
def route_crowd(w):
    anchors, pp = w['path'], w.get('pingpong')
    pairs = len(anchors) - 1 if pp else len(anchors)
    path = []
    for k in range(pairs):
        leg = route(anchors[k], anchors[(k + 1) % len(anchors)])
        path += leg if not path else leg[1:]
    if not pp and len(path) > 1 and path[-1] == path[0]:
        path.pop()
    # drop points that sit on a straight line (or repeat)
    out = []
    for p in path:
        if out and p == out[-1]:
            continue
        out.append(p)
    w['path'] = out
    n = len(out) - 1 if pp else len(out)
    for k in range(n):
        assert seg_clear(out[k], out[(k + 1) % len(out)], WALKER_R - 0.05), ('passer-by walks through something', out[k])
for w in crowd:
    route_crowd(w)

# ---- townsfolk routines (M11): check every haunt, then route each walk a routine can make (any stop to any later
# one, since optional stops drop out on some days) at the walker's own height (terraces, the cliff top).
homes = {n['id']: n for n in lv['npcs']}
def spot(hid, npc):
    if hid == 'home':
        return homes[npc]['pos'], '@' + npc
    return ROUTINES['haunts'][hid]['pos'], hid
for hid, h in ROUTINES['haunts'].items():
    x, y, z = h['pos']
    OBS, GROUND = level_obstacles(y), ground_at(y)
    if os.environ.get('SNAP_HAUNTS'):  # nudge a blocked haunt to the nearest clear spot (a content-authoring helper; rewrites routines.json)
        ok = lambda a, b: walkable(a, b, 0.45) and all(math.hypot(a - n['pos'][0], b - n['pos'][2]) > 1.3 and all(math.hypot(a - sl[0], b - sl[2]) > 1.1 for sl in n['handoff']) for n in lv['npcs'])
        if not ok(x, z):
            cand = [(x + dx * 0.2, z + dz * 0.2) for dx in range(-40, 41) for dz in range(-40, 41)]
            cand = [c for c in cand if ok(*c)]
            best = min(cand, key=lambda q: math.hypot(q[0] - x, q[1] - z))
            h['pos'] = [round(best[0], 1), y, round(best[1], 1)]
            x, y, z = h['pos']
            print('snapped haunt', hid, '->', h['pos'])
            SNAPPED = True
    if not walkable(x, z, 0.45):
        near = min(((x + dx * 0.2, z + dz * 0.2) for dx in range(-25, 26) for dz in range(-25, 26) if walkable(x + dx * 0.2, z + dz * 0.2, 0.45)
                    and all(math.hypot(x + dx * 0.2 - n['pos'][0], z + dz * 0.2 - n['pos'][2]) > 1.3 for n in lv['npcs'])), key=lambda q: math.hypot(q[0] - x, q[1] - z), default=None)
        raise AssertionError(('haunt is blocked or off the ground', hid, 'nearest clear spot', near))
    for n in lv['npcs']:
        assert math.hypot(x - n['pos'][0], z - n['pos'][2]) > 1.2, ('haunt too close to a home', hid, n['id'])
        for sl in n['handoff']:
            assert math.hypot(x - sl[0], z - sl[2]) > 1.0, ('haunt on a hand-off slot', hid, n['id'])
npc_routes = {}
for npc, stops in ROUTINES['routines'].items():
    assert npc in homes, npc
    assert stops[0]['at'] == 0 and stops[0]['haunt'] == 'home', (npc, 'starts at home')
    assert all(st['at'] <= 0.82 for st in stops), (npc, 'everyone is settled before the last tenth of the day')
    for st in stops:
        assert st['haunt'] == 'home' or st['haunt'] in ROUTINES['haunts'], (npc, st['haunt'])
    for i in range(len(stops)):
        for j in range(i + 1, len(stops)):
            if any('when' not in stops[k] for k in range(i + 1, j)):
                break  # a fixed stop in between: this walk never happens
            (a, ka), (b, kb) = spot(stops[i]['haunt'], npc), spot(stops[j]['haunt'], npc)
            if ka == kb or f'{ka}>{kb}' in npc_routes or f'{kb}>{ka}' in npc_routes:
                continue
            assert abs(a[1] - b[1]) < 0.05, (npc, 'walks stay on one level', ka, kb)
            OBS, GROUND, WALKER_R, EDGE = level_obstacles(a[1], skip_slots_of=npc), ground_at(a[1]), 0.36, 0.2
            path = route([a[0], a[2]], [b[0], b[2]], margin=200, exact=True)
            length = sum(math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]) for k in range(len(path) - 1))
            assert length < 130, (npc, ka, kb, 'too far to walk', round(length))  # about 90 s at a stroll
            for k in range(len(path) - 1):
                assert seg_clear(path[k], path[k + 1], 0.34), ('townsperson walks through something', npc, ka, kb, path[k])
            npc_routes[f'{ka}>{kb}'] = path
print(len(npc_routes), 'townsfolk walks')

# ---- low crates to vault, hop and climb over (moves slice): rows along the open lanes a courier runs, 5 m apart
# (Ronja takes a row without slowing). Placed last, so nothing before them moves; clear of every walk and spot.
LOW = 0.55
LOW_ROWS = [  # x, z of the first, which way the row runs, and how many
    (14, -7, 'z', 3), (-24.5, 9, 'z', 3), (16.5, 10.5, 'z', 3), (13.5, 28.5, 'z', 3),  # Harbour
    (12.5, -45.5, 'x', 3), (-10, -47, 'z', 2), (-23, -47.5, 'z', 2),  # Old Town
    # along the streets of the other districts
    (58, -34, 'z', 3), (-58, -22, 'z', 3),  # Hill, Cliffs
    (-4.5, 77, 'x', 2),  # Island
    (-43.5, -215, 'z', 3), (-40.5, -286, 'z', 3),  # Fog Point
    (126, 6, 'x', 3), (165, 10.5, 'x', 3),  # Chinatown
    (1.6, 130, 'z', 3),  # the Skerries
]
for x0, z0, way, n in LOW_ROWS:
    for k in range(n):
        x, z = x0 + (5 * k if way == 'x' else 0), z0 + (5 * k if way == 'z' else 0)
        rot = 90 if way == 'x' else 0
        hx, hz = (0.45, 0.8) if way == 'x' else (0.8, 0.45)
        for c in colliders:
            assert abs(x - c['pos'][0]) >= c['size'][0] / 2 + hx + 0.9 or abs(z - c['pos'][2]) >= c['size'][2] / 2 + hz + 0.9, ('low crate too close to', c, x, z)
        for path in list(npc_routes.values()) + [w['path'] + ([] if w.get('pingpong') else w['path'][:1]) for w in crowd]:
            for a, b in zip(path, path[1:]):
                n = max(1, math.ceil(math.dist(a, b) * 5))
                for i in range(n + 1):
                    px, pz = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
                    assert math.hypot(max(0, abs(px - x) - hx), max(0, abs(pz - z) - hz)) > 0.4, ('low crate on a walk', x, z)
        prop('crate_stack', x, z, rot, scale=LOW, collide=(2.8 * LOW, 1.6 * LOW, 1.4 * LOW))
if os.environ.get('SNAP_HAUNTS'):
    open('src/data/routines.json', 'w').write(json.dumps(ROUTINES, indent=2, ensure_ascii=False))
# Ducks paddle back and forth on the canal, never under a bridge, plank or jetty: (x, z, reach) with x +- reach clear.
crossings = [(b['pos'][0], b['size'][0] / 2) for b in lv['boxes'] if not b.get('visual') and -36 < b['pos'][2] < -22 and b['size'][2] >= 10]
crossings += [(b['pos'][0], b['size'][0] / 2) for sc in lv['shortcuts'].values() for b in sc['boxes'] if -36 < b['pos'][2] < -22 and b['size'][2] >= 10]
ducks = []
for x, z in [(-21, -28), (5, -33), (30, -24), (12, -26)]:
    gaps = [abs(x - cx) - hw for cx, hw in crossings]
    reach = round(min(4.0, min(gaps) - 1.0), 2)
    assert reach >= 1, ('duck too close to a crossing', x, z, reach)
    ducks.append([x, z, reach])
# ---- M15: split off the Fog Point region (everything regions.json puts in it): its boxes, colliders, props and chimneys go
# to src/data/regions/fogpoint.json (the renderer streams its meshes in and out; the sim always has its colliders).
north = lambda p: region_at(p[0], p[2]) == 'fogpoint'
fp_boxes = [b for b in lv['boxes'] if b.get('region') == FP]
lv['boxes'] = [b for b in lv['boxes'] if b.get('region') != FP]
fp_paved = [(b['pos'][0], b['pos'][2], b['size'][0] / 2 + 0.3, b['size'][2] / 2 + 0.3) for b in fp_boxes if b.get('visual')]
fp_land = [b for b in fp_boxes if not b.get('visual') and b['mat'] == 'grass' and b['pos'][1] < 0]
def fp_free(x, z):
    if not any(abs(x - b['pos'][0]) < b['size'][0] / 2 - 0.6 and abs(z - b['pos'][2]) < b['size'][2] / 2 - 0.6 for b in fp_land):
        return False
    if any(abs(x - cx) < hx and abs(z - cz) < hz for cx, cz, hx, hz in fp_paved):
        return False
    return all(not (abs(x - c['pos'][0]) < c['size'][0] / 2 + 0.5 and abs(z - c['pos'][2]) < c['size'][2] / 2 + 0.5) for c in colliders) and \
        all(not (abs(x - b['pos'][0]) < b['size'][0] / 2 + 0.3 and abs(z - b['pos'][2]) < b['size'][2] / 2 + 0.3) for b in fp_boxes if b['mat'] == 'stone')
fp_scatter, tries = [], 0
while len(fp_scatter) < 700 and tries < 20000:
    tries += 1
    x, z = rng.uniform(-100, -10), rng.uniform(-355, -110)
    if fp_free(x, z):
        fp_scatter.append([round(x, 1), round(z, 1), 1 if rng.random() < 0.2 else 0, rng.randrange(4)])
xs = [b['pos'][0] - b['size'][0] / 2 for b in fp_boxes] + [b['pos'][0] + b['size'][0] / 2 for b in fp_boxes]
zs = [b['pos'][2] - b['size'][2] / 2 for b in fp_boxes] + [b['pos'][2] + b['size'][2] / 2 for b in fp_boxes]
region = {
    'id': FP, 'bounds': [round(min(xs)), round(min(zs)), round(max(xs)), round(max(zs))],
    'boxes': [{k: v for k, v in b.items() if k not in ('gen', 'region')} for b in fp_boxes],
    'props': [q for q in props if north(q['pos'])], 'colliders': [c for c in colliders if north(c['pos'])],
    'emitters': [e for e in emitters if north(e)], 'scatter': fp_scatter,
}
import os
os.makedirs('src/data/regions', exist_ok=True)
json.dump(region, open('src/data/regions/fogpoint.json', 'w'), indent=0, separators=(',', ':'))
print('fogpoint:', len(region['boxes']), 'boxes', len(region['props']), 'props', len(region['colliders']), 'colliders', 'bounds', region['bounds'])
# ---- R2: split off The Skerries the same way (its own scatter, drawn after Fog Point's so Fog Point's layout is unchanged).
south = lambda p: region_at(p[0], p[2]) == SK
sk_boxes = [b for b in lv['boxes'] if b.get('region') == SK]
lv['boxes'] = [b for b in lv['boxes'] if b.get('region') != SK]
sk_land = [b for b in sk_boxes if not b.get('visual') and b['mat'] == 'grass' and b['pos'][1] < 0]
sk_walk = [(b['pos'][0], b['pos'][2], b['size'][0] / 2 + 0.6, b['size'][2] / 2 + 0.6) for b in sk_boxes if b['mat'] == 'wood' or b.get('visual')]
def sk_free(x, z):
    if not any(abs(x - b['pos'][0]) < b['size'][0] / 2 - 0.8 and abs(z - b['pos'][2]) < b['size'][2] / 2 - 0.8 for b in sk_land):
        return False
    if any(abs(x - cx) < hx and abs(z - cz) < hz for cx, cz, hx, hz in sk_walk):
        return False
    return all(not (abs(x - c['pos'][0]) < c['size'][0] / 2 + 0.7 and abs(z - c['pos'][2]) < c['size'][2] / 2 + 0.7) for c in colliders) and \
        all(math.hypot(x - h['pos'][0], z - h['pos'][2]) > 1.2 for h in ROUTINES['haunts'].values()) and \
        all(math.hypot(x - n['pos'][0], z - n['pos'][2]) > 4 for n in lv['npcs'])
sk_rng = random.Random(2024)
sk_scatter, tries = [], 0
while len(sk_scatter) < 260 and tries < 20000:
    tries += 1
    x, z = sk_rng.uniform(-45, 45), sk_rng.uniform(122, 312)
    if sk_free(x, z):
        sk_scatter.append([round(x, 1), round(z, 1), 1 if sk_rng.random() < 0.2 else 0, sk_rng.randrange(4)])
sxs = [b['pos'][0] - b['size'][0] / 2 for b in sk_boxes] + [b['pos'][0] + b['size'][0] / 2 for b in sk_boxes]
szs = [b['pos'][2] - b['size'][2] / 2 for b in sk_boxes] + [b['pos'][2] + b['size'][2] / 2 for b in sk_boxes]
sk_region = {
    'id': SK, 'bounds': [round(min(sxs)), round(min(szs)), round(max(sxs)), round(max(szs))],
    'boxes': [{k: v for k, v in b.items() if k not in ('gen', 'region')} for b in sk_boxes],
    'props': [q for q in props if south(q['pos'])], 'colliders': [c for c in colliders if south(c['pos'])],
    'emitters': [e for e in emitters if south(e)], 'scatter': sk_scatter,
}
json.dump(sk_region, open('src/data/regions/skerries.json', 'w'), indent=0, separators=(',', ':'))
print('skerries:', len(sk_region['boxes']), 'boxes', len(sk_region['props']), 'props', len(sk_region['colliders']), 'colliders', 'bounds', sk_region['bounds'])
# ---- R3: and Fell Valley, the same way (its own scatter, drawn after the others' so theirs are unchanged).
east = lambda p: region_at(p[0], p[2]) == FV
fv_boxes = [b for b in lv['boxes'] if b.get('region') == FV]
lv['boxes'] = [b for b in lv['boxes'] if b.get('region') != FV]
fv_floor = [b for b in fv_boxes if not b.get('visual') and b['mat'] == 'grass' and b['pos'][1] < 0]
fv_up = [(b['pos'][0], b['pos'][2], b['size'][0] / 2 + 0.8, b['size'][2] / 2 + 0.8) for b in fv_boxes if (b.get('visual') and b['mat'] != 'grass') or (not b.get('visual') and b['pos'][1] > 0 and b['mat'] != 'stone')]
def fv_free(x, z):
    if not any(abs(x - b['pos'][0]) < b['size'][0] / 2 - 1.5 and abs(z - b['pos'][2]) < b['size'][2] / 2 - 1.5 for b in fv_floor):
        return False
    if any(abs(x - cx) < hx and abs(z - cz) < hz for cx, cz, hx, hz in fv_up):
        return False
    if 194 < x < 202 and -4 < z < 16 or 258 < x < 272:
        return False  # the stairs
    return all(not (abs(x - c['pos'][0]) < c['size'][0] / 2 + 0.7 and abs(z - c['pos'][2]) < c['size'][2] / 2 + 0.7) for c in colliders) and \
        all(math.hypot(x - h['pos'][0], z - h['pos'][2]) > 1.2 for h in ROUTINES['haunts'].values()) and \
        all(math.hypot(x - n['pos'][0], z - n['pos'][2]) > 4 for n in lv['npcs'])
fv_rng = random.Random(2025)
fv_scatter, tries = [], 0
while len(fv_scatter) < 260 and tries < 20000:
    tries += 1
    x, z = fv_rng.uniform(102, 358), fv_rng.uniform(-48, 48)
    if fv_free(x, z):
        fv_scatter.append([round(x, 1), round(z, 1), 1 if fv_rng.random() < 0.2 else 0, fv_rng.randrange(4)])
fxs = [b['pos'][0] - b['size'][0] / 2 for b in fv_boxes] + [b['pos'][0] + b['size'][0] / 2 for b in fv_boxes]
fzs = [b['pos'][2] - b['size'][2] / 2 for b in fv_boxes] + [b['pos'][2] + b['size'][2] / 2 for b in fv_boxes]
fv_region = {
    'id': FV, 'bounds': [round(min(fxs)), round(min(fzs)), round(max(fxs)), round(max(fzs))],
    'boxes': [{k: v for k, v in b.items() if k not in ('gen', 'region')} for b in fv_boxes],
    'props': [q for q in props if east(q['pos'])], 'colliders': [c for c in colliders if east(c['pos'])],
    'emitters': [e for e in emitters if east(e)], 'scatter': fv_scatter,
}
json.dump(fv_region, open('src/data/regions/fell.json', 'w'), indent=0, separators=(',', ':'))
print('fell:', len(fv_region['boxes']), 'boxes', len(fv_region['props']), 'props', len(fv_region['colliders']), 'colliders', 'bounds', fv_region['bounds'])
props = [q for q in props if not east(q['pos'])]
colliders = [c for c in colliders if not east(c['pos'])]
emitters = [e for e in emitters if not east(e)]
props = [q for q in props if not south(q['pos'])]
colliders = [c for c in colliders if not south(c['pos'])]
emitters = [e for e in emitters if not south(e)]
props = [q for q in props if not north(q['pos'])]
colliders = [c for c in colliders if not north(c['pos'])]
emitters = [e for e in emitters if not north(e)]
json.dump({'scatter': scatter, 'props': props, 'colliders': colliders, 'emitters': emitters, 'crowd': crowd, 'ducks': ducks, 'npcRoutes': npc_routes}, open('src/data/town.json', 'w'), indent=0, separators=(',', ':'))
json.dump(lv, open('src/data/testIsland.json', 'w'), indent=1)
print(len(props), 'props', len(colliders), 'colliders', len(emitters), 'chimneys')
