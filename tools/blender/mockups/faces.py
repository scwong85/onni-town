"""Painted face atlas for the courier mock-ups (research only).

A 2 x 2 atlas: neutral (top left), happy (top right), oops (bottom left), sleepy (bottom right). Each cell is the
front of the head projected flat: x, y in metres (Head-local, the eyes at y -0.07) map to the cell by
px = (0.5 + x / 0.9) * C, py = (0.5 - y / 0.9) * C. The game would switch expressions by moving the texture offset
(one material, no new meshes) instead of building a face mesh per expression as it does today.
"""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

INK = (42, 34, 54)
SS = 2  # supersampling


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def mul(a, k):
    return tuple(max(0, min(255, int(a[i] * k))) for i in range(3))


class Cell:
    def __init__(self, img, ox, oy, C):
        self.img, self.ox, self.oy, self.C = img, ox, oy, C
        self.d = ImageDraw.Draw(img, 'RGBA')

    def P(self, x, y):
        return (self.ox + (0.5 + x / 0.9) * self.C, self.oy + (0.5 - y / 0.9) * self.C)

    def m(self, v):
        return v / 0.9 * self.C

    def poly(self, pts, fill):
        self.d.polygon([self.P(*p) for p in pts], fill=fill)

    def ellipse(self, cx, cy, rx, ry, fill, outline=None, width=0):
        a, b = self.P(cx - rx, cy + ry), self.P(cx + rx, cy - ry)
        self.d.ellipse([a, b], fill=fill, outline=outline, width=int(self.m(width)) if width else 0)

    def stroke(self, pts, w0, w1=None, fill=INK, wmid=None):
        """A tapered stroke along pts (w0 at the start, w1 at the end, wmid in the middle)."""
        w1 = w0 if w1 is None else w1
        n = len(pts)
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            t = i / (n - 1)
            w = (w0 + (w1 - w0) * t) if wmid is None else (w0 + (wmid - w0) * (t * 2) if t < 0.5 else wmid + (w1 - wmid) * (t * 2 - 1))
            x0, y0 = pts[max(0, i - 1)]
            x1, y1 = pts[min(n - 1, i + 1)]
            dx, dy = x1 - x0, y1 - y0
            L = math.hypot(dx, dy) or 1
            nx, ny = -dy / L, dx / L
            left.append((x + nx * w / 2, y + ny * w / 2))
            right.append((x - nx * w / 2, y - ny * w / 2))
        self.poly(left + right[::-1], fill)


def arc(cx, cy, w, h, n=16, a0=0.0, a1=math.pi):
    return [(cx + math.cos(a0 + (a1 - a0) * i / (n - 1)) * w, cy + math.sin(a0 + (a1 - a0) * i / (n - 1)) * h) for i in range(n)]


def eye_open(cell, f, cx, sx, cy, iris_hex, style, layer_mask_img):
    """An open anime eye: shaped white, gradient iris with a rim and pupil, lash shadow, thick upper lash with a
    flick at the outer corner, a short lower lash, two highlights."""
    wide = style in ('wide', 'oops')
    ew = 0.145 if wide else 0.13
    eh = 0.17 if wide else 0.155
    if style == 'narrow':
        ew, eh = 0.12, 0.065
    if style == 'sleepy':
        eh = 0.15
    # the opening: a rounded shape, the top a little flatter and tilted down toward the outer corner
    pts = []
    n = 40
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        x = cx + sx * (abs(c) ** 0.8 * math.copysign(1, c)) * ew / 2
        top = s > 0
        y = cy + (abs(s) ** 0.85 * math.copysign(1, s)) * (eh / 2 if top else eh / 2 * 0.92)
        if top:
            y -= 0.012 * ((x - cx) * sx / (ew / 2)) * s  # outer side lower
        pts.append((x, y))
    lid = cy + eh / 2 * (0.05 if style == 'sleepy' else 2)  # sleepy: a lid across the middle
    if style == 'sleepy':
        pts = [(x, min(y, lid)) for x, y in pts]
    # draw the eye into its own layer, clipped to the opening
    C = cell.C
    layer = Image.new('RGBA', cell.img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer, 'RGBA')
    mask = Image.new('L', cell.img.size, 0)
    ImageDraw.Draw(mask).polygon([cell.P(*p) for p in pts], fill=255)
    ld.polygon([cell.P(*p) for p in pts], fill=(255, 251, 247, 255))
    iris = rgb(iris_hex)
    shocked = style == 'oops'
    irx, iry = (ew * 0.36, eh * 0.43) if not shocked else (ew * 0.24, eh * 0.28)
    if style == 'narrow':
        irx, iry = ew * 0.26, eh * 0.55
    icx, icy = cx - sx * 0.004, cy - eh * 0.06
    # gradient iris
    x0, y0 = cell.P(icx - irx, icy + iry)
    x1, y1 = cell.P(icx + irx, icy - iry)
    X, Y = np.meshgrid(np.arange(int(x0), int(x1) + 1), np.arange(int(y0), int(y1) + 1))
    ex = (X - (x0 + x1) / 2) / ((x1 - x0) / 2)
    ey = (Y - (y0 + y1) / 2) / ((y1 - y0) / 2)
    r = np.sqrt(ex ** 2 + ey ** 2)
    t = np.clip((Y - y0) / max(1, (y1 - y0)), 0, 1)
    top_c, mid_c, bot_c = np.array(mul(iris, 0.38)), np.array(iris), np.array(mix(mul(iris, 1.25), (255, 255, 255), 0.35))
    col = np.where(t[..., None] < 0.5, top_c + (mid_c - top_c) * (t[..., None] * 2), mid_c + (bot_c - mid_c) * ((t[..., None] - 0.5) * 2))
    rim = np.clip((r - 0.82) / 0.12, 0, 1)[..., None]
    col = col * (1 - rim * 0.65)
    # pupil
    pr = np.sqrt((ex / 0.48) ** 2 + ((ey + 0.12) / 0.55) ** 2)
    col = np.where(pr[..., None] < 1, col * 0.35, col)
    alpha = np.clip((1 - r) * 40, 0, 1) * 255
    arr = np.dstack([np.clip(col, 0, 255), alpha]).astype(np.uint8)
    layer.alpha_composite(Image.fromarray(arr, 'RGBA'), (int(x0), int(y0)))
    # lash shadow on the upper third of the eye
    sh = Image.new('RGBA', cell.img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh, 'RGBA')
    top = max(y for _, y in pts)
    sd.polygon([cell.P(*p) for p in pts if p[1] > top - eh * 0.32] + [cell.P(cx + sx * ew / 2, top - eh * 0.32), cell.P(cx - sx * ew / 2, top - eh * 0.32)], fill=(*mul(iris, 0.35), 90))
    sh = sh.filter(ImageFilter.GaussianBlur(cell.m(0.006)))
    layer.alpha_composite(sh)
    # highlights
    hl = ImageDraw.Draw(layer, 'RGBA')
    big = 0.018 if not shocked else 0.012
    a, b = cell.P(icx - 0.022 - big * 0.8, icy + 0.032 + big), cell.P(icx - 0.022 + big * 0.8, icy + 0.032 - big)
    hl.ellipse([a, b], fill=(255, 255, 255, 255))
    a, b = cell.P(icx + 0.02 - 0.008, icy - 0.03 + 0.008), cell.P(icx + 0.02 + 0.008, icy - 0.03 - 0.008)
    hl.ellipse([a, b], fill=(255, 255, 255, 230))
    if wide and not shocked:
        a, b = cell.P(icx + 0.005 - 0.005, icy + 0.045 + 0.005), cell.P(icx + 0.005 + 0.005, icy + 0.045 - 0.005)
        hl.ellipse([a, b], fill=(255, 255, 255, 200))
    clipped = Image.new('RGBA', cell.img.size, (0, 0, 0, 0))
    clipped.paste(layer, (0, 0), mask)
    cell.img.alpha_composite(clipped)
    # upper lash line: along the top edge, thicker toward the outer corner, with a flick
    topedge = sorted([p for p in pts if p[1] >= cy - 0.004], key=lambda p: (p[0] - cx) * sx)
    if style == 'sleepy':
        topedge = [(cx - sx * ew / 2, lid), (cx, lid + 0.004), (cx + sx * ew / 2, lid - 0.004)]
    lash = mix(INK, (0, 0, 0), 0.2)
    thick = 0.03 if style == 'narrow' else 0.022
    cell.stroke(topedge, 0.008, thick, fill=lash, wmid=0.017)
    ox, oy = topedge[-1]
    cell.stroke([(ox - sx * 0.012, oy + 0.006), (ox + sx * 0.012, oy + 0.008), (ox + sx * 0.03, oy + 0.022)], 0.016, 0.003, fill=lash)
    if f.get('lashes') and len(topedge) > 9:
        for k in range(2):
            bx, by = topedge[-3 - k * 4]
            cell.stroke([(bx, by + 0.006), (bx + sx * 0.016, by + 0.026)], 0.008, 0.002, fill=lash)
    if style == 'narrow':  # a lid crease
        cell.stroke([(cx - sx * ew * 0.4, cy + eh * 0.95), (cx, cy + eh * 1.1), (cx + sx * ew * 0.45, cy + eh * 0.85)], 0.004, 0.007, fill=(*mul(INK, 1.2), 160))
    # lower lash: a short soft stroke under the outer half
    bottom = sorted([p for p in pts if p[1] < cy - eh * 0.25 and (p[0] - cx) * sx > -ew * 0.1], key=lambda p: (p[0] - cx) * sx)
    if len(bottom) > 2:
        cell.stroke([(x, y - 0.004) for x, y in bottom], 0.002, 0.007, fill=(*lash, 170))


def eye_smile(cell, cx, sx, cy, f):
    pts = arc(cx, cy - 0.025, 0.062, 0.05, 18, math.pi * 0.98, math.pi * 0.02)
    pts = [(cx + (x - cx) * sx, y) for x, y in pts] if sx < 0 else pts
    cell.stroke(pts, 0.006, 0.006, fill=INK, wmid=0.02)
    ox, oy = pts[-1] if sx > 0 else pts[0]
    cell.stroke([(ox, oy + 0.004), (ox + sx * 0.022, oy + 0.014)], 0.012, 0.003, fill=INK)
    if f.get('lashes'):
        for k in (0.75, 0.55):
            x = cx + sx * 0.062 * math.cos(math.pi * (1 - k) if sx > 0 else math.pi * k)
            x = cx + sx * abs(x - cx)
            y = cy - 0.025 + 0.05 * math.sin(math.pi * k)
            cell.stroke([(x, y + 0.006), (x + sx * 0.012, y + 0.024)], 0.008, 0.002, fill=INK)


def brows(cell, style, cx, sx, cy, hair):
    if style == 'none':
        return
    col = mul(rgb(hair), 0.75)
    y = cy + 0.135
    if style == 'worried':
        pts = [(cx - sx * 0.055, y + 0.012), (cx, y + 0.002), (cx + sx * 0.06, y - 0.018)]
    else:
        pts = [(cx - sx * 0.055, y - 0.004), (cx, y + 0.012), (cx + sx * 0.06, y + 0.002)]
    w = {'thin': 0.011, 'thick': 0.022, 'bushy': 0.032}.get(style, 0.012)
    cell.stroke(pts, w, w * 0.35, fill=col, wmid=w)


def mouth(cell, style, MY=-0.215):
    lip = (106, 58, 58)
    dark = (120, 40, 56)
    if style == 'smile':
        cell.stroke(arc(0, MY + 0.03, 0.034, 0.03, 14, math.pi * 1.15, math.pi * 1.85), 0.004, 0.004, fill=lip, wmid=0.008)
    elif style == 'grin':
        pts = [(-0.045, MY + 0.012)] + arc(0, MY + 0.012, 0.045, 0.05, 16, math.pi, 2 * math.pi)[1:-1] + [(0.045, MY + 0.012)]
        cell.poly(pts, (*dark, 255))
        cell.ellipse(0, MY - 0.022, 0.026, 0.014, (240, 128, 140, 255))
        cell.poly([(-0.038, MY + 0.012), (0.038, MY + 0.012), (0.033, MY + 0.0), (-0.033, MY + 0.0)], (255, 255, 255, 255))
        cell.stroke(pts + [pts[0]], 0.005, 0.005, fill=INK)
    elif style == 'cat':
        for s in (-1, 1):
            cell.stroke(arc(s * 0.02, MY + 0.008, 0.02, 0.018, 10, math.pi * 1.05, math.pi * 1.95), 0.005, 0.005, fill=lip, wmid=0.007)
    elif style == 'flat':
        cell.stroke([(-0.035, MY), (0, MY - 0.003), (0.035, MY)], 0.004, 0.004, fill=lip, wmid=0.008)
    elif style == 'o':
        cell.ellipse(0, MY - 0.004, 0.02, 0.025, (*dark, 255), outline=INK, width=0.005)
    elif style == 'smirk':
        cell.stroke([(-0.03, MY - 0.002), (0.0, MY - 0.006), (0.025, MY + 0.002), (0.038, MY + 0.014)], 0.004, 0.004, fill=lip, wmid=0.008)
        cell.stroke([(0.04, MY + 0.02), (0.044, MY + 0.008)], 0.004, 0.002, fill=lip)


def cheeks(cell, f, skin):
    if f.get('blush'):
        bl = Image.new('RGBA', cell.img.size, (0, 0, 0, 0))
        c2 = Cell(bl, cell.ox, cell.oy, cell.C)
        for sx in (-1, 1):
            c2.ellipse(sx * 0.255, -0.155, 0.06, 0.03, (255, 130, 140, 120))
        bl = bl.filter(ImageFilter.GaussianBlur(cell.m(0.012)))
        cell.img.alpha_composite(bl)
        for sx in (-1, 1):  # anime blush hatching
            for k in range(3):
                x = sx * (0.225 + k * 0.025)
                cell.stroke([(x + 0.008, -0.14), (x - 0.006, -0.165)], 0.004, 0.003, fill=(235, 110, 120, 200))
    if f.get('freckles'):
        fc = mul(rgb(skin), 0.68)
        for sx in (-1, 1):
            for dx, dy, r in ((0.0, 0.0, 0.007), (0.035, 0.018, 0.006), (0.03, -0.022, 0.0065), (0.065, -0.002, 0.005), (-0.025, 0.012, 0.005)):
                cell.ellipse(sx * (0.215 + dx), -0.15 + dy, r, r, (*fc, 220))
    # nose: a small soft tick (the geometry bump does the rest)
    cell.stroke([(0.004, -0.128), (-0.004, -0.145)], 0.006, 0.004, fill=(*mul(rgb(skin), 0.72), 200))


def expression(f, e):
    f = dict(f)
    if e == 'happy':
        f.update(eyes='smile', mouth='grin')
    elif e == 'oops':
        f.update(eyes='oops', brows='worried' if f.get('brows', 'thin') != 'none' else 'none', mouth='o')
    elif e == 'sleepy':
        f.update(eyes='sleepy', mouth='flat')
    return f


def draw_cell(cell, c, f):
    skin = c['skin']
    cheeks(cell, f, skin)
    EY = -0.07
    for sx in (-1, 1):
        cx = sx * 0.175
        st = f['eyes']
        if st == 'smile':
            eye_smile(cell, cx, sx, EY, f)
        else:
            eye_open(cell, f, cx, sx, EY, f.get('iris', '#3a2a2a'), st, None)
        brows(cell, f.get('brows', 'thin'), cx, sx, EY, c['hair'])
    mouth(cell, f.get('mouth', 'smile'))


def draw_atlas(c, path, size):
    S = size * SS
    C = S // 2
    img = Image.new('RGBA', (S, S), (*rgb(c['skin']), 255))
    base = c['face']
    for k, e in enumerate(('neutral', 'happy', 'oops', 'sleepy')):
        cell = Cell(img, (k % 2) * C, (k // 2) * C, C)
        draw_cell(cell, c, expression(base, e))
    img = img.resize((size, size), Image.LANCZOS).convert('RGB')
    img.save(path, optimize=True)
    return path
