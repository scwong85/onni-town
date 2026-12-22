"""Generate src/data/decor.json: render-only dressing for each district (Graphics PR 10).
Run: python3 tools/decor.py   (deterministic; run after tools/layout.py)

Every item is checked before it is kept (tests/decor.test.ts checks the same rules):
  - it stands on solid ground, level across its footprint (no hanging over a terrace edge or the sea);
  - it is off every path, plaza, bridge and shortcut deck;
  - it is clear of every collider (houses, lamps, trees, stair boxes...);
  - it is at least 1.2 m from NPC spots, hand-offs, parcels, springboards, gates, signs and bus stops;
  - it is at least 0.8 m from any walker's or townsfolk's route (decor has no collider);
  - it does not overlap other decor.
Items are [kind, x, y, z, yawDegrees, scale]. `y` is the ground height there.
Kinds flagged `wall` (window boxes) hang on houses and skip the ground rules.
"""
import json
import math
import os
import random

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
level = json.load(open(os.path.join(ROOT, 'testIsland.json')))
town = json.load(open(os.path.join(ROOT, 'town.json')))
# Every streamed region in src/data/regions.json (R0), merged: decor keeps clear of their boxes and colliders too.
_regions = [json.load(open(os.path.join(ROOT, 'regions', f"{r['id']}.json"))) for r in json.load(open(os.path.join(ROOT, 'regions.json')))['regions']]
fog = {'boxes': [b for r in _regions for b in r['boxes']], 'colliders': [c for r in _regions for c in r['colliders']]}

# Footprint radius of each kind (m), for the clearance checks and for the test.
RADIUS = {
    'hay_bale': 0.7, 'wattle': 1.1, 'beehive': 0.4, 'apple_tree': 0.9, 'boulder': 0.8, 'drystone': 1.1,
    'cart': 1.1, 'washing_line': 1.5, 'ski_rack': 0.8, 'rock': 0.9, 'cairn': 0.5, 'thrift': 0.4,
    'rope_post': 0.2, 'telescope': 0.4, 'bent_pine': 0.7, 'gull_nest': 0.4, 'lobster_pots': 0.6,
    'rowboat': 1.3, 'driftwood': 0.9, 'beach_hut': 1.2, 'deck_chair': 0.6, 'bonfire': 0.9, 'flag': 0.3,
    'dune_grass': 0.4, 'shells': 0.3, 'sand': 1.6, 'milestone': 0.3, 'net_post': 0.3, 'heather': 0.5,
    'paper_lantern': 0.4, 'bamboo': 0.55, 'tea_bush': 0.65, 'planter_pot': 0.4, 'stone_lion': 0.6, 'banner_pole': 0.35,
    'buoy_post': 0.35, 'fish_crate': 0.8, 'piling': 0.25,
    'sheep': 0.6, 'stones': 0.45, 'barrel': 0.4, 'nets': 0.7, 'cafe_table': 0.7, 'wildflowers': 0.4, 'parasol': 0.9,
}
# Hang on walls: the ground rules don't apply (the test checks they are near a house instead).
WALL = {'window_box'}

rng = random.Random(20)
items = []

solid = [b for b in level['boxes'] + fog['boxes'] if b['size'][1] > 0.1 and not b.get('hidden')]
overlay = [b for b in level['boxes'] + fog['boxes'] if b.get('mat') in ('path', 'plaza', 'wood', 'wood2')]
for sc in level['shortcuts'].values():
    overlay += sc['boxes']
colliders = town['colliders'] + fog['colliders']
for d in level['districts']:
    colliders += d['walls']

def pts(v, out):
    if isinstance(v, (list, tuple)) and len(v) >= 3 and all(isinstance(n, (int, float)) for n in v[:3]):
        out.append((v[0], v[2]))
    elif isinstance(v, dict):
        for w in v.values():
            pts(w, out)
    elif isinstance(v, list):
        for w in v:
            pts(w, out)
    return out

SPOTS = pts([level['spots'], level['duoSpots'], level['npcs'], level['parcels'], level['springboards'], level['places'],
             level['busStops'], level['spawn'], [[d['gates'], d['signs']] for d in level['districts']], level['gusts']], [])
ROUTES = [r['path'] for r in town['crowd']] + list(town['npcRoutes'].values())

def inside(b, x, z, pad=0.0):
    (bx, _, bz), (w, _, d) = b['pos'], b['size']
    return abs(x - bx) <= w / 2 + pad and abs(z - bz) <= d / 2 + pad

def top(x, z):
    tops = [b['pos'][1] + b['size'][1] / 2 for b in solid if inside(b, x, z)]
    return max(tops) if tops else None

def seg_dist(px, pz, a, b):
    ax, az, bx, bz = a[0], a[1], b[0], b[1]
    dx, dz = bx - ax, bz - az
    L = dx * dx + dz * dz
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L))
    return math.hypot(px - ax - t * dx, pz - az - t * dz)

def why_not(kind, x, z):
    """None if (kind) can stand at (x, z), else the reason."""
    r = RADIUS[kind]
    y = top(x, z)
    if y is None:
        return 'no ground'
    for dx, dz in ((r, 0), (-r, 0), (0, r), (0, -r), (r * .7, r * .7), (-r * .7, r * .7), (r * .7, -r * .7), (-r * .7, -r * .7)):
        t = top(x + dx, z + dz)
        if t is None or abs(t - y) > 0.02:
            return 'edge'
    for b in overlay:
        if inside(b, x, z, r + 0.3):
            return 'path'
    for c in colliders:
        if c['pos'][1] + c['size'][1] / 2 <= y + 0.05:
            continue  # below this ground (a lower terrace's step)
        if inside(c, x, z, r + 0.2):
            return 'collider'
    for b in solid:
        if b['pos'][1] + b['size'][1] / 2 > y + 0.05 and inside(b, x, z, r + 0.2):
            return 'block'
    for sx, sz in SPOTS:
        if math.hypot(x - sx, z - sz) < r + 1.2:
            return 'spot'
    for route in ROUTES:
        for a, b in zip(route, route[1:]):
            if seg_dist(x, z, a, b) < r + 0.8:
                return 'route'
    for it in items:
        if it[0] in WALL:
            continue
        if math.hypot(x - it[1], z - it[3]) < r + RADIUS[it[0]] + 0.15:
            return 'decor'
    return None

def put(kind, x, z, rot=None, scale=1.0, quiet=False):
    """Place one item if it fits. Returns True when placed."""
    why = why_not(kind, x, z)
    if why:
        if not quiet:
            print(f'  skip {kind} ({x:.1f}, {z:.1f}): {why}')
        return False
    if rot is None:
        rot = rng.randrange(0, 360, 15)
    items.append([kind, round(x, 2), round(top(x, z), 3), round(z, 2), rot, round(scale, 2)])
    return True

def scatter(kind, rect, n, tries=40, scale=(0.85, 1.2)):
    """Up to n items at random inside rect (x0, z0, x1, z1)."""
    placed = 0
    for _ in range(n * tries):
        if placed >= n:
            break
        x, z = rng.uniform(rect[0], rect[2]), rng.uniform(rect[1], rect[3])
        if put(kind, x, z, scale=rng.uniform(*scale), quiet=True):
            placed += 1
    if placed < n:
        print(f'  {kind}: {placed}/{n} in {rect}')
    return placed

def line(kind, a, b, step, rot=None, quiet=False):
    n = max(1, int(math.dist(a, b) / step))
    yaw = round(math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))) % 360 if rot is None else rot
    for i in range(n + 1):
        k = i / n
        put(kind, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, yaw, quiet=quiet)

# ---------------------------------------------------------------- the Hill: a farm, warm wood and yellow hay
start = len(items)
# Goat pen by Liisa's farmhouse: a wattle fence ring, hay inside, a cart outside.
pen = (66.5, -11, 74.5, -3)
# (The wattle model runs along its local x: a side along z turns 90°.)
for x in (pen[0], pen[2]):
    line('wattle', (x, pen[1] + 1.1), (x, pen[3] - 1.1), 2.2, 90)
for z in (pen[1], pen[3]):
    line('wattle', (pen[0] + 1.1, z), (pen[2] - 1.1, z), 2.2, 0)
for x, z in ((68.5, -8.5), (70.6, -8.0), (72.6, -6.6)):
    put('hay_bale', x, z)
put('cart', 78, -8, 30)
for x, z in ((57, -16), (58.5, -18.5), (77.5, -12.5)):
    put('hay_bale', x, z)
# Beehives in a row and an orchard on the middle terrace.
for i in range(4):
    put('beehive', 67 + i * 1.6, -88, 0)
for x, z in ((79, -20), (92, -17), (79.5, -88), (83, -90), (86.5, -88.5)):
    put('apple_tree', x, z)
# A washing line by the sauna, ski racks by the ski hill.
put('washing_line', 89, -20, 90)
put('ski_rack', 87.6, -56, 90)
put('ski_rack', 87.6, -62, 90)
# Drystone walls along the first terrace's foot, boulders on the slopes.
line('drystone', (62.8, -88), (62.8, -72), 2.2, 90, quiet=True)
line('drystone', (62.8, -26), (62.8, -10), 2.2, 90, quiet=True)
scatter('boulder', (52, -108, 98, 8), 10)
scatter('wildflowers', (52, -108, 98, 8), 18)
print('hill', len(items) - start)

# ---------------------------------------------------------------- the Cliffs: windy, grey stone, white and red
start = len(items)
# Rope fence along the plateau's drop (x -76 face), posts on top.
line('rope_post', (-77, -93), (-77, -33), 3.0, 0, quiet=True)
put('telescope', -94, -60, 270)
for x, z in ((-82, -48), (-95, -40), (-96, -86), (-81, -90)):
    put('cairn', x, z)
scatter('rock', (-99, -95, -77, -31), 7)
scatter('thrift', (-99, -95, -77, -31), 14)
scatter('gull_nest', (-99, -95, -77, -31), 3)
scatter('bent_pine', (-74, -108, -52, 8), 5)
scatter('rock', (-74, -108, -52, 8), 5)
scatter('thrift', (-74, -108, -52, 8), 12)
for x, z in ((-58, -100), (-56.5, -97.5)):
    put('lobster_pots', x, z)
put('rowboat', -58, -106.5, 80)
print('cliffs', len(items) - start)

# ---------------------------------------------------------------- the Island: a summer beach, pale sand and stripes
start = len(items)
# M34: Nella's café (and her hand-off spot) stand where the huts used to; the row goes to the first free stretch.
for x0 in (-32.3, -17.3, -14.3, -11.3, -8.3):
    if all(not why_not('beach_hut', x0 + 2.7 * i, 100.2) for i in range(3)):
        for i in range(3):
            put('beach_hut', x0 + 2.7 * i, 100.2, 180)
        break
else:
    print('  beach huts: no free stretch')
for x, z in ((2, 100.3), (8, 100.3), (14, 100.3), (26, 99.6)):
    put('sand', x, z, 0)
put('bonfire', 25, 93, 0)
for x, z, r in ((22.8, 91.4, 230), (27.2, 91.4, 130), (25, 95.6, 0), (3.5, 98.6, 180), (6.5, 98.6, 180)):
    put('deck_chair', x, z, r)
put('parasol', 5, 100, 0)
put('flag', -26.2, 80.2, 0)
for x, z in ((-6, 99), (19, 100), (28, 97)):
    put('driftwood', x, z)
scatter('dune_grass', (-34, 68, 34, 101), 18)
scatter('shells', (-30, 92, 32, 101), 10)
print('island', len(items) - start)

# ---------------------------------------------------------------- the coast road to Fog Point
start = len(items)
for z in (-135, -165):
    put('milestone', -26.0, z, 270)
put('milestone', -41.2, -205, 270)
put('milestone', -41.2, -245, 270)
for z in range(-128, -184, 6):
    put('net_post', -25.6, z, 90, quiet=True)
for z in range(-196, -262, 6):
    put('net_post', -40.6, z, 90, quiet=True)
scatter('stones', (-35, -180, -33, -124), 6)
scatter('stones', (-50, -262, -48, -192), 6)
scatter('heather', (-35, -180, -33.2, -124), 7)
scatter('heather', (-50, -262, -48.2, -192), 7)
scatter('sheep', (-49, -190, -26, -182), 2, scale=(1, 1))
print('coast road', len(items) - start)

# ---------------------------------------------------------------- Chinatown (the Fell): lanterns, bamboo, tea terraces, lions
start = len(items)
# The lower street: paper lanterns and banners down both kerbs, planters at the doors, a stone lion pair at the gate.
for x in range(114, 190, 9):
    put('paper_lantern', x, 2.6, 0, quiet=True)
    put('paper_lantern', x + 4.5, 9.6, 180, quiet=True)
for x in (120, 148, 176):
    put('banner_pole', x, 10.2, 90, quiet=True)
put('stone_lion', 107.4, 3.2, 90)
put('stone_lion', 107.4, 8.8, 90)
for x, z in ((112, 10), (121, 10), (131, 10.5), (153, 10.5), (166, 10.5), (178, 2.5), (156, 2.5), (131, 2.5)):
    put('planter_pot', x, z, quiet=True)
scatter('bamboo', (104, -38, 192, -4), 16)
scatter('bamboo', (104, 14, 192, 40), 12)
scatter('wildflowers', (104, -30, 192, 40), 16)
scatter('boulder', (100, -48, 196, 46), 8)
# The middle terrace: a tea garden in rows, with lanterns, benches' neighbours.
for z in (-26, -22, -18):
    line('tea_bush', (203, z), (222, z), 1.6, 0, quiet=True)
for z in (24, 28):
    line('tea_bush', (203, z), (212, z), 1.6, 0, quiet=True)
scatter('bamboo', (198, -34, 262, -6), 8)
scatter('planter_pot', (198, -34, 262, 34), 6)
for x in range(206, 262, 10):
    put('paper_lantern', x, 2.8, 0, quiet=True)
    put('paper_lantern', x + 5, 9.2, 180, quiet=True)
scatter('boulder', (198, -48, 262, 46), 6)
scatter('wildflowers', (198, -48, 262, 46), 14)
# The high terrace: the tea garden proper.
for z in (-18, -14, -10):
    line('tea_bush', (270, z), (330, z), 1.7, 0, quiet=True)
for z in (14, 18, 22):
    line('tea_bush', (306, z), (352, z), 1.7, 0, quiet=True)
for x in range(274, 350, 9):
    put('paper_lantern', x, 2.8, 0, quiet=True)
    put('paper_lantern', x + 4.5, 9.2, 180, quiet=True)
put('stone_lion', 268.5, 3.2, 90)
put('stone_lion', 268.5, 8.8, 90)
scatter('bamboo', (268, -32, 358, -22), 8)
scatter('planter_pot', (268, -34, 358, 34), 8)
scatter('boulder', (268, -48, 358, 46), 6)
scatter('wildflowers', (268, -48, 358, 46), 16)
print('chinatown', len(items) - start)

# ---------------------------------------------------------------- the Skerries: a working fishing harbour
start = len(items)
# Boardwalk edges: pilings with lamps' neighbours, buoys on posts, crates, nets and pots on every islet.
for z in range(130, 300, 14):
    put('piling', -12.1, z, 0, quiet=True)
    put('piling', 12.4, z, 0, quiet=True)
scatter('buoy_post', (-32, 126, 38, 306), 10)
scatter('fish_crate', (-32, 126, 38, 306), 12)
scatter('barrel', (-32, 126, 38, 306), 10)
scatter('nets', (-32, 126, 38, 306), 6)
scatter('lobster_pots', (-32, 126, 38, 306), 8)
scatter('rowboat', (-32, 126, 38, 306), 3)
scatter('driftwood', (-32, 126, 38, 306), 8)
scatter('rock', (-32, 126, 38, 306), 12)
scatter('stones', (-32, 126, 38, 306), 14)
scatter('dune_grass', (-32, 126, 38, 306), 30)
scatter('thrift', (-32, 126, 38, 306), 18)
scatter('shells', (-32, 126, 38, 306), 16)
scatter('wildflowers', (-32, 126, 38, 306), 12)
scatter('sheep', (-32, 126, 38, 306), 3, scale=(1, 1))
scatter('flag', (-32, 126, 38, 306), 3)
print('skerries', len(items) - start)

# ---------------------------------------------------------------- the harbour and Old Town details
start = len(items)
# Barrels and nets on the quay sides of the canal (between the promenade and the kerb is only 0.4 m: use the far ends).
for x, z in ((-48, -24.2), (47.6, -24.2), (-48, -33.8), (47.6, -33.8)):
    put('barrel', x, z, quiet=True)
for x, z in ((-46.8, -47), (46.8, -47)):
    put('nets', x, z, quiet=True)
# Café terrace tables (the café on the far bank).
cx, _, cz = level['places']['cafe']
for dx in (-4.5, 4.5):
    put('cafe_table', cx + dx, cz + 7.6, 0, quiet=True)
scatter('barrel', (-48, -60, 48, -40), 6)
scatter('wildflowers', (-48, 0, 48, 48), 14)
# Window boxes under the front windows of the houses (local +z is the door side).
HOUSE_W = {'house_a': 7, 'house_b': 8, 'house_d': 7}
HOUSE_D = {'house_a': 6, 'house_b': 6, 'house_d': 6}
for p in town['props']:
    if p['type'] not in HOUSE_W:
        continue
    a = math.radians(p['rot'])
    face = HOUSE_D[p['type']] / 2 + 0.12
    for side in (-1, 1):
        lx = side * HOUSE_W[p['type']] * 0.3
        x = p['pos'][0] + lx * math.cos(a) + face * math.sin(a)
        z = p['pos'][2] - lx * math.sin(a) + face * math.cos(a)
        items.append(['window_box', round(x, 2), round(p['pos'][1] + 1.62, 3), round(z, 2), p['rot'] % 360, 1.0])
print('harbour and old town', len(items) - start)

# ---------------------------------------------------------------- kerbs: 1 m pieces along every path edge on grass
kerbs = []
paths = [b for b in level['boxes'] if b.get('mat') == 'path']
others = [b for b in level['boxes'] if b['size'][1] <= 0.1 or b.get('mat') in ('wood', 'wood2', 'plaza')]
for sc in level['shortcuts'].values():
    others += sc['boxes']
for b in paths:
    (bx, by, bz), (w, h, d) = b['pos'], b['size']
    along_x = w >= d
    L = w if along_x else d
    n = int(L)
    for side in (-1, 1):
        for i in range(n):
            t = -L / 2 + 0.5 + i
            x, z = (bx + t, bz + side * (d / 2 + 0.06)) if along_x else (bx + side * (w / 2 + 0.06), bz + t)
            if any(o is not b and inside(o, x, z, 0.2) for o in others):
                continue  # a junction: the other path runs on
            g = top(x, z)
            if g is None or abs(g) > 0.02:
                continue  # over water or against a terrace
            if any(inside(c, x, z, 0.1) and c['pos'][1] - c['size'][1] / 2 < 0.3 for c in colliders):
                continue
            kerbs.append([round(x, 2), round(z, 2), 0 if along_x else 90])

out = {
    '_comment': 'Generated by tools/decor.py (Graphics PR 10). Render only: no colliders, the sim never reads it. '
                'items: [kind, x, y, z, yawDeg, scale]; kerbs: [x, z, yawDeg] 1 m pieces along path edges.',
    'radius': RADIUS,
    'wall': sorted(WALL),
    'items': items,
    'kerbs': kerbs,
}
import sys
if 'map' in sys.argv:
    pass
with open(os.path.join(ROOT, 'decor.json'), 'w') as f:
    json.dump(out, f, separators=(',', ':'))
    f.write('\n')
print(len(items), 'items,', len(kerbs), 'kerbs')
