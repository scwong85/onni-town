"""Lay the raw mock-up renders out as labelled comparison sheets for docs/research/img/courier-hd/.

  /tmp/bpyenv/bin/python tools/blender/mockups/compose.py RAW_DIR [CYCLES_DIR]
"""
import json
import os
import shutil
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'docs', 'research', 'img', 'courier-hd'))
RAW = sys.argv[1]
CY = sys.argv[2] if len(sys.argv) > 2 else RAW
os.makedirs(OUT, exist_ok=True)
BG = (244, 234, 216)  # the viewer page's background, so render edges blend in
INK = (60, 44, 52)
IDS = ['ronja', 'kai', 'wilma', 'bruno', 'siri']
NAMES = {'ronja': 'Ronja', 'kai': 'Kai', 'wilma': 'Wilma', 'bruno': 'Bruno', 'siri': 'Siri'}
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONTB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def font(size, bold=False):
    try:
        return ImageFont.truetype(FONTB if bold else FONT, size)
    except OSError:
        return ImageFont.load_default(size)


stats = {}
sp = os.path.join(RAW, 'stats.jsonl')
if os.path.exists(sp):
    for line in open(sp):
        if line.startswith('{'):
            d = json.loads(line)
            stats[d['out']] = d


def load(name, d=RAW):
    return Image.open(os.path.join(d, f'{name}.png')).convert('RGBA')


def bbox(im):
    """Bounding box of whatever is not the plain page background."""
    bg = Image.new('RGB', im.size, BG)
    diff = ImageChops.difference(im.convert('RGB'), bg).convert('L').point(lambda v: 255 if v > 6 else 0)
    a = im.getchannel('A').point(lambda v: 255 if v > 8 else 0)
    return ImageChops.multiply(diff, a).getbbox()


def union_box(ims, pad=12):
    boxes = [bbox(im) for im in ims if bbox(im)]
    x0 = min(b[0] for b in boxes) - pad
    y0 = min(b[1] for b in boxes) - pad
    x1 = max(b[2] for b in boxes) + pad
    y1 = max(b[3] for b in boxes) + pad
    w, h = ims[0].size
    return (max(0, x0), max(0, y0), min(w, x1), min(h, y1))


def tris(name):
    s = stats.get(name)
    return f"{s['trisBody'] / 1000:.1f}k tris (+{s['trisHull'] / 1000:.1f}k outline)" if s else ''


def sheet(rows, title=None, tile_h=None, label_h=46, gap=10, scale=1.0, resample=Image.LANCZOS):
    """rows: list of rows; each row a list of (image, label, sublabel). Tiles in a row share a height."""
    tf = font(30, True)
    lf, sf = font(22, True), font(17)
    rendered = []
    for row in rows:
        th = tile_h or max(im.height for im, _, _ in row)
        tiles = []
        for im, lab, sub in row:
            k = th / im.height
            im2 = im.resize((max(1, int(im.width * k)), th), resample)
            t = Image.new('RGBA', (im2.width, th + label_h), (*BG, 255))
            t.alpha_composite(im2, (0, 0))
            d = ImageDraw.Draw(t)
            if lab:
                d.text((t.width // 2, th + 2), lab, font=lf, fill=INK, anchor='ma')
            if sub:
                d.text((t.width // 2, th + 26), sub, font=sf, fill=(110, 92, 100), anchor='ma')
            tiles.append(t)
        w = sum(t.width for t in tiles) + gap * (len(tiles) - 1)
        r = Image.new('RGBA', (w, tiles[0].height), (*BG, 255))
        x = 0
        for t in tiles:
            r.alpha_composite(t, (x, 0))
            x += t.width + gap
        rendered.append(r)
    W = max(r.width for r in rendered) + 2 * gap
    top = 50 if title else gap
    H = top + sum(r.height for r in rendered) + gap * len(rendered)
    s = Image.new('RGBA', (W, H), (*BG, 255))
    if title:
        ImageDraw.Draw(s).text((gap + 4, 10), title, font=tf, fill=INK)
    y = top
    for r in rendered:
        s.alpha_composite(r, ((W - r.width) // 2, y))
        y += r.height + gap
    if s.width > 1600:
        s = s.resize((1600, int(s.height * 1600 / s.width)), Image.LANCZOS)
    return s.convert('RGB')


def save(img, name):
    p = os.path.join(OUT, name)
    img.save(p, optimize=True)
    print(p, img.size, os.path.getsize(p) // 1024, 'KB')


# 1. line-ups: today and the mock-up, at the same camera and scale
cur = [load(f'{i}_current') for i in IDS]
hd = [load(f'{i}_hd') for i in IDS]
box = union_box(cur + hd)
save(sheet([[(im.crop(box), NAMES[i], tris(f'{i}_current')) for im, i in zip(cur, IDS)]], 'Today (the game\'s own renderer)'), 'lineup_current.png')
save(sheet([[(im.crop(box), NAMES[i], tris(f'{i}_hd')) for im, i in zip(hd, IDS)]], 'Mock-up, lod1 (toon + AO + rim light)'), 'lineup_hd.png')

# 2. one sheet per courier: today front/back/face, mock-up front/back/face
for i in IDS:
    full = [load(f'{i}_current'), load(f'{i}_current_back'), load(f'{i}_hd'), load(f'{i}_hd_back')]
    fb = union_box(full)
    faces = [load(f'{i}_current_face'), load(f'{i}_hd_face')]
    fcb = union_box(faces)
    fcb = (fcb[0], fcb[1], fcb[2], min(fcb[3], fcb[1] + int((fcb[2] - fcb[0]) * 1.05)))
    th = 520
    row = [
        (full[0].crop(fb), 'Today', 'front'),
        (full[1].crop(fb), 'Today', 'back'),
        (faces[0].crop(fcb), 'Today', 'face'),
        (full[2].crop(fb), 'Mock-up', 'front'),
        (full[3].crop(fb), 'Mock-up', 'back'),
        (faces[1].crop(fcb), 'Mock-up', 'face'),
    ]
    save(sheet([row], f'{NAMES[i]}: today vs mock-up (lod1, {tris(i + "_hd")})', tile_h=th), f'compare_{i}.png')

# 3. levels of detail
lods = [load(f'ronja_{l}') for l in ('lod2', 'lod1', 'lod0')]
lb = union_box(lods + [load('ronja_current')])
save(sheet([[(load('ronja_current').crop(lb), 'Today', tris('ronja_current')),
             (lods[0].crop(lb), 'lod2: town', tris('ronja_lod2')),
             (lods[1].crop(lb), 'lod1: close-up', tris('ronja_lod1')),
             (lods[2].crop(lb), 'lod0: hero', tris('ronja_lod0'))]], 'Ronja: one script, three levels of detail', tile_h=560), 'lods_ronja.png')

# 4. at the game's camera distance: today vs lod2 (the cheap one)
tc = [load(f'{i}_town_current') for i in IDS]
th_ = [load(f'{i}_town_hd') for i in IDS]
tb = union_box(tc + th_, pad=6)
save(sheet([[(im.crop(tb), NAMES[i], 'today') for im, i in zip(tc, IDS)],
            [(im.crop(tb), NAMES[i], 'lod2') for im, i in zip(th_, IDS)]],
           'Game camera, about 9 m (pixels doubled)', tile_h=2 * (tb[3] - tb[1]), resample=Image.NEAREST), 'town_distance.png')

# 5. expressions from one face texture (an atlas; the game would move the texture offset)
ex = [[load(f'{i}_expr{k}') for k in range(4)] for i in ('ronja', 'kai', 'siri')]
eb = union_box([im for r in ex for im in r])
eb = (eb[0], eb[1], eb[2], min(eb[3], eb[1] + int((eb[2] - eb[0]) * 0.95)))
labels = ['neutral', 'happy', 'oops', 'sleepy']
save(sheet([[(im.crop(eb), labels[k] if r == 0 else '', '') for k, im in enumerate(row)] for r, row in enumerate(ex)],
           'Four expressions, one 1024 px face atlas each', tile_h=300, label_h=30), 'expressions.png')

# 6. shader: the game's toon material vs toon + baked AO + rim light + hair sheen, same lod1 mesh
a, b = load('ronja_face_game'), load('ronja_face_hdshader')
sb = union_box([a, b])
save(sheet([[(a.crop(sb), 'Game toon material', 'MeshToonMaterial, 4-step ramp'), (b.crop(sb), 'Upgraded', '+ baked AO, rim light, hair sheen')]],
           'Same mesh, two materials', tile_h=520), 'shader_compare.png')

# 7. the face atlas itself
fa = Image.open(os.path.join(HERE, 'out', 'ronja_face_1024.png')).convert('RGB').resize((640, 640), Image.LANCZOS)
save(fa, 'face_atlas_ronja.png')

# 8. Cycles hero renders
cyc = [p for p in (os.path.join(CY, f'{i}_cycles.png') for i in IDS) if os.path.exists(p)]
if len(cyc) == 5:
    ims = [Image.open(p).convert('RGBA') for p in cyc]
    cb = union_box(ims, pad=20)
    save(sheet([[(im.crop(cb), NAMES[i], '') for im, i in zip(ims, IDS)]], 'Hero models (lod0) in Blender Cycles with Freestyle lines', tile_h=620), 'lineup_cycles.png')
    for i, im in zip(IDS, ims):
        if i in ('ronja', 'siri'):
            c = im.crop(cb)
            s = Image.new('RGBA', c.size, (*BG, 255))
            s.alpha_composite(c)
            s = s.convert('RGB')
            s.thumbnail((800, 1000), Image.LANCZOS)
            save(s, f'hero_{i}.png')
