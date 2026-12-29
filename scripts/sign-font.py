#!/usr/bin/env python3
"""The signs of the site's own type: public/fonts/sarabun-signs-{400,600}.woff2.

public/fonts/sarabun-*.woff2 (scripts/convert-fonts.mjs) hold Thai, Latin and
arrows. Every other sign a question or a note types (CO₂, ≥, μ, 10⁶, ✓, ↔) came
from whatever font the device had, so it changed size, weight and even colour
from phone to phone: iPhones draw ↔ and ♀ as coloured emoji when no font of the
page has them. This makes one small file per stroke width with

  1. the signs Sarabun itself has and the subset left out (KEEP), and
  2. marks Sarabun never had, drawn here as strokes of the same width (DRAWN).

The browser asks for a file only when a page shows one of its signs: the
`unicode-range` in the four stylesheets SHEETS names. After a change here run it,
copy the printed range into them, and give the files a new name if they were live
(/fonts/* is served as immutable for a year). tests/unit/sign-font.test.mjs
compares the ranges with the files.

  pip install fonttools brotli skia-pathops
  python3 scripts/sign-font.py
"""
import math
import pathlib

import pathops
from fontTools import subset
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEEP = 'ΔΩμπ⁰⁴⁵⁶⁷⁸⁹⁽⁾ⁿ₀₁₂₃₄₅₆₇₈₉₍₎™⅓⅔⅛⅜⅝⅞∂∆∑−∙√∞∫≈≠≤≥■▲△▶▷▼▽◀◁◆◊'
SHEETS = ('src/styles.css', 'research/src/styles/base.css', 'vca/src/styles/tokens.css', 'ai/src/styles/base.css')
WEIGHTS = {'400': ('Regular', 64, 80), '600': ('SemiBold', 82, 104)}  # source, sign stroke, mark stroke


def dots(points, r):
    """A stroke with round ends and corners through the points."""
    shape = pathops.Path()
    k = 0.5522847498 * r
    for x, y in points:
        one = pathops.Path()
        p = one.getPen()
        p.moveTo((x + r, y))
        p.curveTo((x + r, y + k), (x + k, y + r), (x, y + r))
        p.curveTo((x - k, y + r), (x - r, y + k), (x - r, y))
        p.curveTo((x - r, y - k), (x - k, y - r), (x, y - r))
        p.curveTo((x + k, y - r), (x + r, y - k), (x + r, y))
        p.closePath()
        shape = pathops.op(shape, one, pathops.PathOp.UNION)
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        d = math.hypot(bx - ax, by - ay)
        nx, ny = -(by - ay) / d * r, (bx - ax) / d * r
        shape = pathops.op(shape, poly([(ax + nx, ay + ny), (bx + nx, by + ny), (bx - nx, by - ny), (ax - nx, ay - ny)]), pathops.PathOp.UNION)
    return shape


def poly(points):
    shape = pathops.Path()
    p = shape.getPen()
    p.moveTo(points[0])
    for q in points[1:]:
        p.lineTo(q)
    p.closePath()
    return shape


def join(*shapes):
    out = pathops.Path()
    for s in shapes:
        out = pathops.op(out, s, pathops.PathOp.UNION)
    return out


def less(a, b):
    return pathops.op(a, b, pathops.PathOp.DIFFERENCE)


def disc(cx, cy, r):
    return dots([(cx, cy)], r)


def ring(cx, cy, r, w):
    return less(disc(cx, cy, r + w / 2), disc(cx, cy, r - w / 2))


def star(cx, cy, r, inner):
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        q = r if i % 2 == 0 else r * inner
        pts.append((cx + q * math.cos(a), cy + q * math.sin(a)))
    return pts


def weight_of(arrow):
    """How thick the shaft of Sarabun's arrow is, read at its tail."""
    ys = [y for _, points in arrow.segments for x, y in points if x < 200]
    return max(ys) - min(ys)


def moved(shape, dx, dy):
    out = pathops.Path()
    shape.draw(TransformPen(out.getPen(), (1, 0, 0, 1, dx, dy)))
    return out


def turned(shape, degrees):
    """The arrow at a slant, standing between the base line and the capitals."""
    a = math.radians(degrees)
    out = pathops.Path()
    shape.draw(TransformPen(out.getPen(), (math.cos(a), math.sin(a), -math.sin(a), math.cos(a), 0, 0)))
    x0, y0, x1, y1 = out.bounds
    return moved(out, 380 - (x0 + x1) / 2, 300 - (y0 + y1) / 2)


def drawn(s, m, from_font):
    """sign -> (shape, advance); s is the stroke of a sign, m of a mark. Capitals are 700 tall."""
    tick = dots([(95, 340), (275, 150), (625, 590)], m / 2)
    cross = join(dots([(120, 140), (540, 560)], m / 2), dots([(120, 560), (540, 140)], m / 2))
    mid, r = 350, 275
    half = pathops.op(disc(350, mid, r), poly([(0, 0), (350, 0), (350, 700), (0, 700)]), pathops.PathOp.INTERSECTION)
    points = star(370, 345, 335, 0.46)
    right, up = from_font('→'), from_font('↑')
    w = weight_of(right)
    y = 265  # the middle of Sarabun's own arrow
    double = join(
        poly([(154, y + 78), (640, y + 78), (640, y + 78 - w), (154, y + 78 - w)]),
        poly([(154, y - 78 + w), (640, y - 78 + w), (640, y - 78), (154, y - 78)]),
        dots([(560, y + 165), (735, y), (560, y - 165)], w / 2))
    both_ways = join(moved(right, 0, 105), moved(from_font('←'), 0, -105))
    sup = s * 0.82
    return {
        '✓': (tick, 700), '✔': (tick, 700), '✗': (cross, 660), '✘': (cross, 660), '✕': (cross, 660),
        '◐': (join(ring(350, mid, r - m * 0.4, m * 0.8), half), 700),
        '○': (ring(350, mid, r - m * 0.4, m * 0.8), 700), '●': (disc(350, mid, r), 700),
        '★': (join(poly(points), dots(points + points[:1], m * 0.2)), 740),
        '☆': (less(join(poly(points), dots(points + points[:1], m * 0.2)), poly(star(370, 345, 335 - m * 1.25, 0.46))), 740),
        # The arrows Sarabun lacks, made of the ones it has.
        '↔': (join(right, from_font('←')), 900), '↕': (join(up, from_font('↓')), 500),
        '⇌': (both_ways, 900), '⇄': (both_ways, 900), '∅': (from_font('Ø'), 736),
        '↗': (turned(right, 45), 760), '↘': (turned(right, -45), 760), '⇒': (double, 900),
        '♀': (join(ring(290, 470, 170, s), dots([(290, 300), (290, -20)], s / 2), dots([(160, 130), (420, 130)], s / 2)), 580),
        '♂': (join(ring(260, 230, 180, s), dots([(388, 358), (580, 550)], s / 2), dots([(400, 560), (590, 560), (590, 370)], s / 2)), 680),
        '⁺': (join(dots([(70, 460), (330, 460)], sup / 2), dots([(200, 330), (200, 590)], sup / 2)), 400),
        '⁻': (dots([(70, 460), (330, 460)], sup / 2), 400),
        '₊': (join(dots([(70, 60), (330, 60)], sup / 2), dots([(200, -70), (200, 190)], sup / 2)), 400),
        '₋': (dots([(70, 60), (330, 60)], sup / 2), 400),
    }


def make(weight):
    source, s, m = WEIGHTS[weight]
    font = TTFont(ROOT / 'public' / 'Sarabun' / f'Sarabun-{source}.ttf')
    glyphs, names = font.getGlyphSet(), font.getBestCmap()

    def from_font(sign):
        shape = pathops.Path()
        glyphs[names[ord(sign)]].draw(shape.getPen(glyphSet=glyphs))
        return shape

    own = {ord(sign): value for sign, value in drawn(s, m, from_font).items()}
    options = subset.Options(layout_features=[], hinting=False, notdef_outline=True, name_IDs=['*'], desubroutinize=True)
    cut = subset.Subsetter(options)
    cut.populate(text=KEEP)
    cut.subset(font)
    order = font.getGlyphOrder()
    maps = [t.cmap for t in font['cmap'].tables if t.isUnicode()]
    made = {}
    for code, (shape, advance) in own.items():
        name = f'uni{code:04X}'
        for table in maps:
            table[code] = name
        shape = pathops.simplify(shape, clockwise=True)
        pen = TTGlyphPen(None)
        shape.draw(Cu2QuPen(pen, 1.0))
        made[name] = (pen.glyph(), advance)
        font['glyf'][name] = made[name][0]
    font.setGlyphOrder(order + [name for name in made if name not in order])
    for name, (glyph, advance) in made.items():
        glyph.recalcBounds(font['glyf'])
        font['hmtx'][name] = (advance, glyph.xMin)
    font.flavor = 'woff2'
    out = ROOT / 'public' / 'fonts' / f'sarabun-signs-{weight}.woff2'
    font.save(out)
    return out, sorted(maps[0])


def ranges(codes):
    runs = []
    for c in codes:
        if runs and c == runs[-1][1] + 1:
            runs[-1][1] = c
        else:
            runs.append([c, c])
    return ', '.join(f'U+{a:04X}' if a == b else f'U+{a:04X}-{b:04X}' for a, b in runs)


if __name__ == '__main__':
    for weight in WEIGHTS:
        path, codes = make(weight)
        print(f'{path.relative_to(ROOT)}: {path.stat().st_size} bytes, {len(codes)} signs')
    print(f'unicode-range for {", ".join(SHEETS)}:\n{ranges(codes)}')
