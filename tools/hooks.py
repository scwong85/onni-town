#!/usr/bin/env python3
"""Mail Hook: writes src/data/hooks.json.

Hooks stand on poles along ROUTES, straight stretches of street with a wire joining one hook to the next, so there is a
clear way to sling round town. A few roof hooks, well away from the routes, stay for getting up high. Run after layout.py.
"""
import json, glob, math, os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
# STEP: longest gap between two hooks of a route (the line reaches 16 m); HIGH: a ring's height over the ground.
STEP, HIGH, ROOFS, AWAY = 11.0, 3.8, 3, 12.0
HOUSES = {'house_a', 'house_b', 'house_c', 'house_d', 'cafe', 'post_office', 'net_loft', 'smokehouse', 'fish_market', 'chapel', 'clock_tower'}

# Corner points (x, z) of each route, along the edge of a street. A route that ends where it starts is a loop.
ROUTES = {
    'harbour': [[(-24.8, -13.2), (27.3, -13.2), (27.3, 41), (-24.8, 41), (-24.8, -13.2)], [(3.6, -13.2), (3.6, 41)]],
    'oldtown': [[(-34, -37.6), (34, -37.6), (34, -64.5), (-34, -64.5), (-34, -37.6)]],
    'hill': [[(56, -5), (56, -64.5)]],
    'cliffs': [[(-56, -5), (-56, -64.5)]],
    'island': [[(26, 52), (26, 77), (-16, 77), (-16, 92)]],
    'fogpoint': [[(-30, -118), (-30, -186), (-45, -186), (-45, -307), (-45, -346)], [(-92, -310), (-45, -310), (-12, -310)]],
    'skerries': [[(0, 128), (0, 150), (-10, 166), (-8, 208), (-8, 236), (-11, 290), (0, 300)], [(14, 150), (16, 210), (19, 224), (15, 236), (12, 290)]],
    'fell': [[(106, 8.5), (188, 8.5)], [(197, 8.5), (260, 8.5)], [(270, 8.5), (350, 8.5)], [(106, -24), (186, -24)]],
}

districts = json.load(open(os.path.join(ROOT, 'regions.json')))['districts']

def district(x, z):
    for d in districts:
        a = d['area']
        if (a[0] is None or x > a[0]) and (a[1] is None or z > a[1]) and (a[2] is None or x < a[2]) and (a[3] is None or z < a[3]):
            return d['id']

def inside(colliders, x, y, z):
    return any(abs(x - c['pos'][0]) < c['size'][0] / 2 and abs(y - c['pos'][1]) < c['size'][1] / 2 and abs(z - c['pos'][2]) < c['size'][2] / 2 for c in colliders)

files = [os.path.join(ROOT, 'town.json')] + sorted(glob.glob(os.path.join(ROOT, 'regions', '*.json')))
level = json.load(open(os.path.join(ROOT, 'testIsland.json')))
everything = [c for f in files for c in json.load(open(f))['colliders']]
boxes = [b for b in level['boxes'] + [b for f in files[1:] for b in json.load(open(f))['boxes']] if not b.get('visual')]

def ground(x, z):
    tops = [b['pos'][1] + b['size'][1] / 2 for b in boxes if abs(x - b['pos'][0]) <= b['size'][0] / 2 and abs(z - b['pos'][2]) <= b['size'][2] / 2]
    return max(tops, default=0.0)

def post(x, z):
    """A pole at (x, z), stepped aside if something stands there."""
    for dx, dz in [(0, 0), (1.2, 0), (-1.2, 0), (0, 1.2), (0, -1.2), (2.4, 0), (-2.4, 0), (0, 2.4), (0, -2.4)]:
        px, pz = x + dx, z + dz
        g = ground(px, pz)
        if not any(inside(everything + boxes, px, g + h, pz) for h in (1.0, 2.2, HIGH)):
            return [round(px, 2), round(g + HIGH, 2), round(pz, 2)], round(g, 2)
    raise SystemExit(f'no room for a hook at {x},{z}')

out, wires = [], []
def hook_at(x, z):
    pos, foot = post(x, z)
    for i, h in enumerate(out):
        if math.hypot(h['pos'][0] - pos[0], h['pos'][2] - pos[2]) < 5:
            return i
    out.append({'pos': pos, 'foot': foot})
    return len(out) - 1

for lines in ROUTES.values():
    for line in lines:
        ids = []
        for (ax, az), (bx, bz) in zip(line, line[1:]):
            n = math.ceil(math.hypot(bx - ax, bz - az) / STEP)
            ids += [hook_at(ax + (bx - ax) * k / n, az + (bz - az) * k / n) for k in range(n)]
        ids.append(hook_at(*line[-1]))
        wires += [[a, b] for a, b in zip(ids, ids[1:]) if a != b]

roofs = []
for f in files:
    data = json.load(open(f))
    for p in data['props']:
        t, (x, y, z) = p['type'], p['pos']
        if t in HOUSES:
            box = next((c for c in data['colliders'] if abs(c['pos'][0] - x) < 0.3 and abs(c['pos'][2] - z) < 0.3 and c['size'][1] > 2), None)
            if not box:
                continue
            top = box['pos'][1] + box['size'][1] / 2
            r = math.radians(p['rot'])
            fx, fz = round(math.sin(r)), round(math.cos(r))
            # The front eave first; if something stands against it, the other sides.
            for dx, dz in ((fx, fz), (-fx, -fz), (fz, -fx), (-fz, fx)):
                half = box['size'][0] / 2 if dx else box['size'][2] / 2
                hx, hz = box['pos'][0] + dx * (half + 0.5), box['pos'][2] + dz * (half + 0.5)
                if not inside(everything, hx, top + 0.6, hz) and not inside(everything, hx, top - 1.5, hz):
                    roofs.append({'pos': [round(hx, 2), round(top + 0.6, 2), round(hz, 2)], 'over': [-dx, -dz]})
                    break

# Roof hooks: the ones farthest from the routes, so they never pull a courier off the line.
posts = list(out)
for d in districts:
    pool = [h for h in roofs if district(h['pos'][0], h['pos'][2]) == d['id']]
    far = lambda h: min(math.hypot(h['pos'][0] - q['pos'][0], h['pos'][2] - q['pos'][2]) for q in posts)
    pool.sort(key=lambda h: (-far(h), h['pos']))
    picked = []
    for h in pool:
        if len(picked) < ROOFS and (far(h) >= AWAY or not picked) and all(math.dist(h['pos'], q['pos']) >= 7 for q in picked):
            picked.append(h)
    out += picked

assert len(out) < 255, 'the snapshot sends a hook as one byte'
with open(os.path.join(ROOT, 'hooks.json'), 'w') as fh:
    fh.write('{"_comment": "Fixed hooks for the Mail Hook, written by tools/hooks.py.", "hooks": [\n')
    fh.write(',\n'.join('  ' + json.dumps(h) for h in out))
    fh.write('\n], "wires": ' + json.dumps(wires) + '}\n')
print(len(posts), 'posts,', len(out) - len(posts), 'roofs,', len(wires), 'wires')
