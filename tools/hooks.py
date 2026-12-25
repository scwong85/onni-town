#!/usr/bin/env python3
"""M37 Mail Hook: writes src/data/hooks.json from the props of the town and every region.

A hook on a building hangs just out from its front eave (`over` points back onto the roof, so the courier lands on it);
lamps and towers take one at their top. Per district: up to PER, spread out (farthest point first). Run after layout.py.
"""
import json, glob, math, os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data')
PER, APART = 14, 7.0
HOUSES = {'house_a', 'house_b', 'house_c', 'house_d', 'cafe', 'post_office', 'net_loft', 'smokehouse', 'fish_market', 'chapel', 'clock_tower'}
POSTS = {'lamp': 3.6, 'cn_gate': 5.2, 'fog_light': 6.0}

districts = json.load(open(os.path.join(ROOT, 'regions.json')))['districts']

def district(x, z):
    for d in districts:
        a = d['area']
        if (a[0] is None or x > a[0]) and (a[1] is None or z > a[1]) and (a[2] is None or x < a[2]) and (a[3] is None or z < a[3]):
            return d['id']

def inside(colliders, x, y, z):
    return any(abs(x - c['pos'][0]) < c['size'][0] / 2 and abs(y - c['pos'][1]) < c['size'][1] / 2 and abs(z - c['pos'][2]) < c['size'][2] / 2 for c in colliders)

found = []
files = [os.path.join(ROOT, 'town.json')] + sorted(glob.glob(os.path.join(ROOT, 'regions', '*.json')))
everything = [c for f in files for c in json.load(open(f))['colliders']]
for f in files:
    data = json.load(open(f))
    for p in data['props']:
        t, (x, y, z) = p['type'], p['pos']
        if t in POSTS:
            # The lighthouse is solid all the way up: its hook hangs on the side with the door.
            found.append({'pos': [x, y + POSTS[t], z + (2.7 if t == 'fog_light' else 0)], 'kind': 'post'})
        elif t in HOUSES:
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
                    found.append({'pos': [round(hx, 2), round(top + 0.6, 2), round(hz, 2)], 'over': [-dx, -dz], 'kind': 'roof'})
                    break

out, counts = [], {}
for d in districts:
    pool = [h for h in found if district(h['pos'][0], h['pos'][2]) == d['id']]
    picked = []
    while pool and len(picked) < PER:
        roofs = [h for h in pool if h['kind'] == 'roof']
        # Every other pick is a roof while there are any: lines that go up, not just along.
        cand = roofs if roofs and len(picked) % 2 == 0 else pool
        gap = lambda h: min((math.dist(h['pos'], q['pos']) for q in picked), default=1e9)
        best = max(cand, key=lambda h: (gap(h), -h['pos'][0], -h['pos'][2]))
        if gap(best) < APART:
            pool.remove(best)
            continue
        picked.append(best)
        pool.remove(best)
    counts[d['id']] = len(picked)
    out += picked

with open(os.path.join(ROOT, 'hooks.json'), 'w') as fh:
    fh.write('{"_comment": "M37: fixed hooks for the Mail Hook, written by tools/hooks.py.", "hooks": [\n')
    fh.write(',\n'.join('  ' + json.dumps({k: h[k] for k in ('pos', 'over') if k in h}) for h in out))
    fh.write('\n]}\n')
print(counts, len(out))
