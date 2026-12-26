"""The winter night of the Christmas theme, printed from VetMock's own engravings.

    python3 scripts/make-winter-scene.py            # writes public/art/winter/*.webp and the bulb map
    python3 scripts/make-winter-scene.py /tmp/out   # writes there instead, for a look

Two crops of one picture, a phone's and a wide one. Sky, snow and trees are drawn here as an
engraver would (lines whose width is the tone); the animals come from public/subject-art, their
ink printed on cream. The unlit bulbs are in the picture; src/components/christmas/WinterNight.jsx
lays the lit ones over them from the positions this script writes.
"""
import json
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public/art/winter'
MAP = OUT / 'winter-bulbs.js' if len(sys.argv) > 1 else ROOT / 'src/components/christmas/winter-bulbs.js'

NIGHT = np.array([9, 27, 28], float)
DUSK = np.array([34, 84, 78], float)
GLOW = np.array([142, 222, 178], float)
CREAM = (247, 240, 226)
SHADE = (176, 199, 193)
INK = (18, 45, 40)
PINE = (20, 62, 48)
NEEDLE = (74, 128, 98)
GOLD = (240, 190, 84)
SS = 2  # drawn at twice the size, then brought down: the lines keep a clean edge


def lines(coord, spacing, tone, soft=0.9):
    """Coverage of parallel lines: `coord` runs across them, `tone` (0..1) is how much of the space they fill."""
    phase = np.abs((coord / spacing) % 1 - 0.5) * 2          # 0 on a line's middle, 1 between two
    edge = soft / spacing * 2
    return np.clip((tone - phase) / edge + 0.5, 0, 1) * (tone > 0.02)


def wave(x, seed, parts):
    rng = random.Random(seed)
    total = np.zeros_like(x, float)
    for amp, length in parts:
        total += amp * np.sin(x / length * 2 * math.pi + rng.uniform(0, 2 * math.pi))
    return total


def night(w, h, horizon, light_x):
    """Sky: horizontal lines that open towards the horizon, and a curtain of northern light in upright strokes."""
    y, x = np.mgrid[0:h, 0:w].astype(float)
    t = np.clip(y / horizon, 0, 1)
    sky = NIGHT + (DUSK - NIGHT) * (t ** 1.7)[..., None]
    u = h / 640
    tone = 0.05 + 0.34 * t ** 2.2
    ink = lines(y + wave(x, 3, [(3 * u, 700 * u), (1.6 * u, 260 * u)]), 7.5 * u, tone)
    sky += (np.array([96, 158, 142]) - sky) * (ink * (0.16 + 0.34 * t))[..., None]
    for seed, base, height, power, lean in ((11, 0.60, 0.50, 0.62, 0.20), (29, 0.42, 0.40, 0.42, -0.12)):
        foot = horizon * base + wave(x, seed, [(34 * u, 760 * u), (15 * u, 330 * u), (5 * u, 120 * u)]) + lean * (x - light_x) * 0.35
        up = (foot - y) / (horizon * height)
        body = np.where(up >= 0, np.exp(-2.6 * up), np.exp(16 * up))
        ray = 0.60 + 0.40 * np.sin(wave(x + 0.16 * y, seed + 1, [(2.6, 210 * u), (1.7, 83 * u), (1.2, 37 * u)]))
        reach = np.exp(-(((x - light_x) / (w * 0.34)) ** 2))
        light = np.clip(body * ray * reach * power, 0, 1)
        stroke = lines(x + 0.16 * y, 5.2 * u, np.clip(light * 1.5, 0, 0.92))
        sky += (GLOW - sky) * (light * 0.34 + stroke * light * 0.60)[..., None]
    return Image.fromarray(np.clip(sky, 0, 255).astype('uint8'), 'RGB')


def stars(img, count, horizon, keep_out, seed=5):
    d = ImageDraw.Draw(img)
    u = img.height / 640
    rng = random.Random(seed)
    for _ in range(count):
        x, y = rng.uniform(0, img.width), rng.uniform(0, horizon * 0.72) ** 1.0
        if any(a <= x <= c and b <= y <= e for a, b, c, e in keep_out):
            continue
        r = rng.choice([1.0, 1.0, 1.4, 1.8]) * u
        d.ellipse((x - r, y - r, x + r, y + r), fill=(214, 232, 220))
        if r > 1.7 * u:
            for dx, dy in ((1, 0), (0, 1)):
                d.line((x - dx * 6 * u, y - dy * 6 * u, x + dx * 6 * u, y + dy * 6 * u), fill=(214, 232, 220), width=max(1, int(u)))


def hill(img, line_of, seed, body, ink, shade, spacing):
    """A bank of snow under `line_of(x)`, its hollows cut with lines that follow the slope."""
    w, h = img.size
    y, x = np.mgrid[0:h, 0:w].astype(float)
    top = line_of(x)
    depth = y - top
    u = h / 640
    slope = np.gradient(line_of(np.arange(w, dtype=float)))[None, :]
    tone = np.clip(0.30 + slope * 1.6, 0, 0.7) * np.exp(-depth / (46 * u)) + 0.30 * np.clip(depth / (h - top + 1), 0, 1) ** 1.6
    cut = lines(depth + wave(x, seed, [(5 * u, 320 * u), (2 * u, 90 * u)]) + depth * 0.10 * np.sin(x / (170 * u)), spacing * u, np.clip(tone * shade, 0, 0.8))
    a = np.asarray(img, float).copy()
    snow = np.array(body, float) + (np.array(ink, float) - np.array(body, float)) * (cut * 0.75)[..., None]
    cover = np.clip(depth + 0.5, 0, 1)[..., None]
    img.paste(Image.fromarray(np.clip(a * (1 - cover) + snow * cover, 0, 255).astype('uint8'), 'RGB'))


def far_pine(d, x, foot, height, rng, body, snow):
    layers = 7
    for i in range(layers):
        t = i / (layers - 1)
        y0 = foot - height * (1 - t * 0.86)
        half = height * (0.05 + 0.19 * t) * rng.uniform(0.88, 1.12)
        drop = height * 0.20
        teeth = 5
        pts = [(x, y0 - height * 0.05)]
        for k in range(1, teeth + 1):
            q = k / teeth
            pts += [(x + half * q, y0 + drop * q * 0.9), (x + half * (q - 0.10), y0 + drop * (q * 0.9 + 0.06))]
        pts += [(x, y0 + drop * 0.8)]
        for k in range(teeth, 0, -1):
            q = k / teeth
            pts += [(x - half * (q - 0.10), y0 + drop * (q * 0.9 + 0.06)), (x - half * q, y0 + drop * q * 0.9)]
        d.polygon(pts, fill=body)
        d.line([(x - half * 0.72, y0 + drop * 0.62), (x - half * 0.10, y0 + drop * 0.05)], fill=snow, width=max(1, int(height * 0.012)))
    d.rectangle((x - height * 0.012, foot - height * 0.06, x + height * 0.012, foot), fill=body)


def great_pine(img, cx, top, foot, half, seed=17):
    """The tree of the picture: seven tiers of hanging boughs, snow on them, and garlands. Returns the bulbs."""
    rng = random.Random(seed)
    d = ImageDraw.Draw(img)
    height = foot - top
    u = height / 520
    d.polygon([(cx - 15 * u, foot + 4 * u), (cx - 9 * u, foot - 70 * u), (cx + 9 * u, foot - 70 * u), (cx + 15 * u, foot + 4 * u)], fill=(58, 44, 34))
    tiers = 8
    skirt = []
    for i in range(tiers - 1, -1, -1):
        t = (i + 1) / tiers
        y0 = top + height * 0.93 * (i / tiers) ** 1.05
        reach = half * (0.10 + 0.90 * t ** 0.95)
        drop = height * (0.13 + 0.05 * t)
        skirt.append((y0, reach, drop))
        boughs = 15 + int(20 * t)
        for k in range(boughs):
            q = -1 + 2 * (k + 0.5) / boughs + rng.uniform(-0.03, 0.03)
            ex, ey = cx + reach * q, y0 + drop * (0.96 - 0.34 * abs(q)) + rng.uniform(-3, 3) * u
            sx, sy = cx + reach * q * 0.10, y0 - drop * 0.16
            mx, my = cx + reach * q * 0.62, y0 + drop * 0.22
            curve = [((1 - s) ** 2 * sx + 2 * s * (1 - s) * mx + s * s * ex, (1 - s) ** 2 * sy + 2 * s * (1 - s) * my + s * s * ey) for s in np.linspace(0, 1, 15)]
            d.line(curve, fill=PINE, width=int((26 - 6 * abs(q)) * u), joint='curve')
        for k in range(int(150 + 190 * t)):       # needles
            q = rng.uniform(-1, 1)
            s = rng.uniform(0.18, 1.0)
            mx, my = cx + reach * q * 0.62, y0 + drop * 0.22
            ex, ey = cx + reach * q, y0 + drop * (0.96 - 0.34 * abs(q))
            sx, sy = cx + reach * q * 0.10, y0 - drop * 0.16
            px = (1 - s) ** 2 * sx + 2 * s * (1 - s) * mx + s * s * ex
            py = (1 - s) ** 2 * sy + 2 * s * (1 - s) * my + s * s * ey
            ang = math.atan2(ey - sy, ex - sx) + rng.uniform(-0.35, 0.35)
            size = rng.uniform(9, 17) * u
            lit = rng.random() < 0.42 - 0.20 * q
            d.line((px, py, px + math.cos(ang) * size, py + math.sin(ang) * size), fill=NEEDLE if lit else (12, 40, 33), width=max(1, int(1.5 * u)))
        for k in range(int(70 + 230 * t)):        # snow: fine strokes on the tips, as an engraver leaves the paper bare
            q = rng.uniform(-1, 1)
            s = 1 - abs(rng.gauss(0, 0.13))
            if s < 0.55:
                continue
            mx, my = cx + reach * q * 0.62, y0 + drop * 0.22
            ex, ey = cx + reach * q, y0 + drop * (0.96 - 0.34 * abs(q))
            sx, sy = cx + reach * q * 0.10, y0 - drop * 0.16
            px = (1 - s) ** 2 * sx + 2 * s * (1 - s) * mx + s * s * ex
            py = (1 - s) ** 2 * sy + 2 * s * (1 - s) * my + s * s * ey - 5 * u
            ang = math.atan2(ey - my, ex - mx) + rng.uniform(-0.30, 0.30)
            size = rng.uniform(5, 13) * u
            d.line((px, py, px + math.cos(ang) * size, py + math.sin(ang) * size), fill=CREAM if rng.random() < 0.72 else SHADE, width=max(1, int(rng.uniform(1.6, 3.2) * u)))
    bulbs = []
    for row, count in enumerate((2, 3, 4, 5, 5, 5)):       # 24, on six garlands that sag between the edges
        t = 0.17 + row * 0.128
        yc = top + height * t
        reach = half * (0.12 + 0.90 * t) * 0.84
        lean = (-1) ** row * 0.10
        wire = [(cx + reach * q, yc + height * (0.040 * (1 - q * q) + lean * q * 0.35)) for q in np.linspace(-1, 1, 25)]
        d.line(wire, fill=(150, 126, 74), width=max(1, int(1.5 * u)))
        for k in range(count):
            q = (-1 + 2 * (k + 0.5) / count) * 0.98
            bulbs.append((cx + reach * q, yc + height * (0.040 * (1 - q * q) + lean * q * 0.35) + 5 * u))
    for x, y in bulbs:
        r = 4.6 * u
        d.ellipse((x - r, y - r, x + r, y + r), fill=(126, 104, 62), outline=(206, 176, 108), width=max(1, int(u)))
    points = []
    for i in range(10):
        r = (21 if i % 2 == 0 else 8.6) * u
        points.append((cx + r * math.sin(i * math.pi / 5), top - 8 * u - r * math.cos(i * math.pi / 5)))
    d.polygon(points, fill=GOLD)
    d.line([points[0], (cx, top - 8 * u)], fill=(255, 232, 170), width=max(1, int(2 * u)))
    return bulbs, (cx, top - 8 * u)


def animal(name, height, cut=None):
    """An engraving printed in ink on cream paper cut to its outline."""
    art = Image.open(ROOT / f'public/subject-art/{name}.webp').convert('RGBA')
    if cut:
        ImageDraw.Draw(art).polygon([(x * art.width, y * art.height) for x, y in cut], fill=(0, 0, 0, 0))
    art = art.crop(art.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox())
    scale = height / art.height
    art = art.resize((max(1, round(art.width * scale)), round(height)), Image.LANCZOS)
    pad = 12
    room = Image.new('RGBA', (art.width + 2 * pad, art.height + 2 * pad), (0, 0, 0, 0))
    room.paste(art, (pad, pad))
    solid = room.getchannel('A').point(lambda v: 255 if v > 60 else 0).filter(ImageFilter.MaxFilter(5))
    outside = solid.copy()
    ImageDraw.floodfill(outside, (0, 0), 128)
    shape = outside.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
    white = Image.new('RGBA', room.size, (255, 255, 255, 255))
    white.alpha_composite(room)
    dark = np.clip((235 - np.asarray(white.convert('L'), float)) / 165, 0, 1)
    paper = np.array(CREAM, float)
    rgb = paper + (np.array(INK, float) - paper) * dark[..., None]
    out = Image.fromarray(rgb.astype('uint8'), 'RGB').convert('RGBA')
    out.putalpha(shape)
    return out


def stand(img, cast, x, foot):
    """Put an animal on the snow, with a hatched shadow leaning away from the northern light."""
    w, h = cast.size
    u = img.height / 640
    y, xx = np.mgrid[0:img.height, 0:img.width].astype(float)
    dx, dy = (xx - (x + w * 0.46)) / (w * 0.56), (y - foot - 2 * u) / (h * 0.075)
    tone = np.clip(1.05 - (dx * dx + dy * dy), 0, 1) ** 0.7
    cut = lines(y + 0.10 * xx, 5.4 * u, tone * 0.82) * 0.8
    a = np.asarray(img, float)
    img.paste(Image.fromarray((a + (np.array([64, 110, 104]) - a) * cut[..., None]).astype('uint8'), 'RGB'))
    img.paste(cast, (int(x), int(foot - h + 12)), cast)


def tufts(img, spots, seed=9):
    """Snow banked over the feet, so nobody floats."""
    d = ImageDraw.Draw(img)
    rng = random.Random(seed)
    u = img.height / 640
    for x0, x1, y in spots:
        x = x0
        while x < x1:
            r = rng.uniform(5, 10) * u
            yy = y + rng.uniform(-1.5, 2.5) * u
            d.ellipse((x - r * 1.6, yy - r * 0.55, x + r * 1.6, yy + r * 0.9), fill=CREAM)
            x += r * rng.uniform(1.2, 2.2)


SCENES = {
    # width and height in the picture's own pixels; everything else is a share of them
    'phone': dict(size=(1074, 600), horizon=0.61, light=0.46, tree=(0.795, 0.125, 0.92, 0.178), stars=60,
                  cast=[('principles-therio', 0.30, 0.030, 0.80, None), ('herd-health-rum', 0.33, 0.245, 0.79, [(0.70, 0.99), (0.735, 0.80), (0.70, 0.62), (0.76, 0.46), (1, 0.46), (1, 1)]), ('rotation-small-animal', 0.44, 0.405, 0.955, None)]),
    'wide': dict(size=(2100, 560), horizon=0.62, light=0.60, tree=(0.845, 0.12, 0.92, 0.088), stars=110,
                 cast=[('field-husbandry', 0.40, 0.37, 0.80, [(0.62, 1), (0.66, 0.62), (0.76, 0.47), (1, 0.5), (1, 1)]), ('principles-therio', 0.40, 0.515, 0.84, None), ('herd-health-rum', 0.42, 0.62, 0.80, [(0.70, 0.99), (0.735, 0.80), (0.70, 0.62), (0.76, 0.46), (1, 0.46), (1, 1)]), ('rotation-small-animal', 0.56, 0.695, 0.955, None)]),
}


def paint(name, s):
    fw, fh = s['size']
    w, h = fw * SS, fh * SS
    horizon = s['horizon'] * h
    u = h / 640
    img = night(w, h, horizon, s['light'] * w)
    cx, top, foot, half = s['tree'][0] * w, s['tree'][1] * h, s['tree'][2] * h, s['tree'][3] * w
    stars(img, s['stars'], horizon, [(cx - half * 0.5, 0, cx + half * 0.5, h)])
    d = ImageDraw.Draw(img)
    rng = random.Random(4)
    ridge = lambda x: horizon - 10 * u + wave(np.asarray(x, float), 21, [(14 * u, 1150 * u), (6 * u, 430 * u)])
    for depth, (low, high), body, snow in ((0, (58, 92), (24, 68, 62), (92, 142, 130)), (1, (74, 128), (14, 44, 41), (120, 164, 152))):
        x = -20.0 * u
        while x < w + 20 * u:
            tall = rng.uniform(low, high) * u
            far_pine(d, x, float(ridge(x)) + (12 + 10 * depth) * u, tall, rng, body, snow)
            x += tall * rng.uniform(0.24, 0.62)
    hill(img, lambda x: ridge(x) + 8 * u, 33, (206, 222, 214), (70, 118, 110), 1.0, 7.0)
    near = lambda x: horizon + 58 * u + wave(np.asarray(x, float), 45, [(17 * u, 980 * u), (6 * u, 370 * u)])
    hill(img, near, 51, CREAM, (96, 142, 134), 0.8, 8.0)
    behind = [c for c in s['cast'] if c[3] < 0.9]
    before = [c for c in s['cast'] if c[3] >= 0.9]
    for art, tall, x, y, cut in behind:
        cast = animal(art, tall * h, cut)
        stand(img, cast, x * w, y * h)
        tufts(img, [(x * w + 12, x * w + cast.width - 12, y * h + 3 * u)], seed=len(art))
    bulbs, star = great_pine(img, cx, top, foot, half)
    tufts(img, [(cx - half * 0.34, cx + half * 0.34, foot + 2 * u)], seed=2)
    for art, tall, x, y, cut in before:
        cast = animal(art, tall * h, cut)
        stand(img, cast, x * w, y * h)
        tufts(img, [(x * w + 12, x * w + cast.width - 12, y * h + 2 * u)], seed=len(art))
    img = img.resize((fw, fh), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / f'night-{name}.webp', quality={'phone': 60, 'wide': 38}[name], method=6)
    pct = lambda p: [round(p[0] / w * 100, 2), round(p[1] / h * 100, 2)]
    return dict(width=fw, height=fh, star=pct(star), bulbs=[pct(b) for b in bulbs])


places = {name: paint(name, s) for name, s in SCENES.items()}
MAP.write_text(
    '// Written by scripts/make-winter-scene.py with the pictures in public/art/winter: where the star\n'
    '// and the 24 bulbs stand, in percent of the picture. Do not edit by hand.\n'
    + ''.join(f'export const {name.upper()} = {json.dumps(p)};\n' for name, p in places.items()),
    encoding='utf8')
for name in SCENES:
    print(name, SCENES[name]['size'], (OUT / f'night-{name}.webp').stat().st_size, 'bytes')
