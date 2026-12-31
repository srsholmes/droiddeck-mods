# /// script
# dependencies = ["numpy", "scipy", "pillow"]
# ///
"""Paints the page's own pictures: enamel, parchment, brass. `uv run src/pictures/make.py` in the mod's folder.

Everything is a height map lit from the upper left, so it all stands in the same light. Nothing here is the game's.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom

OUT = Path(__file__).parent
rng = np.random.default_rng(12)
LIGHT = np.array([-0.52, -0.62, 0.59])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def mix(a, b, t):
    t = np.asarray(t)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def ramp(t, *stops):
    """Colours along 0..1."""
    xs = np.linspace(0, 1, len(stops))
    return np.stack([np.interp(t, xs, [s[c] for s in stops]) for c in range(3)], -1)


def noise(h, w, size, octaves=4, stretch=(1, 1)):
    out, amp = np.zeros((h, w)), 1.0
    for _ in range(octaves):
        gh, gw = max(2, int(h / size / stretch[0]) + 2), max(2, int(w / size / stretch[1]) + 2)
        g = rng.standard_normal((gh, gw))
        out += amp * zoom(g, (h / gh, w / gw), order=3, mode="nearest", grid_mode=True)[:h, :w]
        size, amp = max(1.2, size / 2), amp / 2
    out -= out.min()
    return out / out.max()


def normals(height):
    gy, gx = np.gradient(height)
    n = np.stack([-gx, -gy, np.ones_like(height)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def lit(height, power=24):
    n = normals(height)
    diffuse = np.clip(n @ LIGHT, 0, 1)
    half = LIGHT + np.array([0, 0, 1])
    half /= np.linalg.norm(half)
    return diffuse, np.clip(n @ half, 0, 1) ** power, n


BRASS = ((38, 22, 10), (98, 64, 27), (168, 119, 54), (222, 180, 102), (255, 238, 190))


def bevel(mask, width):
    """A rounded edge of this width on a shape."""
    d = distance_transform_edt(mask > 0.5)
    t = np.clip(d / width, 0, 1)
    return gaussian_filter(np.sqrt(1 - (1 - t) ** 2) * width, 0.9)


def brass(mask, width=5, dull=0.0):
    """Cast brass: colour and cover."""
    h = bevel(mask, width) + 0.5 * noise(*mask.shape, 9, 3)
    diffuse, shine, n = lit(h, 40)
    # a dark room with a bright window: what the metal mirrors
    mirror = np.clip(0.5 - 0.55 * n[..., 1] - 0.4 * n[..., 0], 0, 1)
    t = np.clip(0.12 + 0.42 * diffuse + 0.42 * mirror + 0.6 * shine - 0.2, 0, 1)
    t = t * (1 - 0.35 * dull)
    return ramp(t, *BRASS), np.clip(gaussian_filter(mask.astype(float), 0.8), 0, 1)


def canvas(h, w):
    return np.zeros((h, w, 3)), np.zeros((h, w))


def over(rgb, a, top, cover):
    """Lays one picture on another, both with their cover."""
    out = cover + a * (1 - cover)
    safe = np.maximum(out, 1e-6)[..., None]
    return (top * cover[..., None] + rgb * (a * (1 - cover))[..., None]) / safe, out


def shadow(rgb, a, mask, dx, dy, soft, strength):
    s = gaussian_filter(np.roll(mask.astype(float), (dy, dx), (0, 1)), soft) * strength
    return over(rgb, a, np.zeros_like(rgb), np.clip(s, 0, 1))


def save(name, rgb, a=None, quality=86):
    rgb = rgb + rng.uniform(-1.2, 1.2, rgb.shape[:2])[..., None]
    data = np.clip(rgb, 0, 255).astype(np.uint8)
    if a is not None:
        data = np.dstack([data, np.clip(a * 255, 0, 255).astype(np.uint8)])
    Image.fromarray(data).save(OUT / f"{name}.webp", quality=quality, method=6)


S = 4  # shapes are drawn this much larger


def shape(h, w, draw):
    im = Image.new("L", (w * S, h * S), 0)
    draw(ImageDraw.Draw(im), S)
    return np.asarray(im.resize((w, h), Image.LANCZOS)) / 255


# ---------------------------------------------------------------- the star lattice engraved in the enamel


def lattice(h, w, cell):
    """Eight-pointed stars and the crosses between them, as thin lines: distance to the nearest line."""
    y, x = np.mgrid[0:h, 0:w].astype(float)
    best = np.full((h, w), 1e9)
    u, v = (x / cell + 0.5) % 1 - 0.5, (y / cell + 0.5) % 1 - 0.5
    r = 0.353
    square = np.abs(np.maximum(np.abs(u), np.abs(v)) - r * 0.76)
    diamond = np.abs((np.abs(u) + np.abs(v)) / math.sqrt(2) - r * 0.76)
    star = np.where(np.minimum(np.maximum(np.abs(u), np.abs(v)), (np.abs(u) + np.abs(v)) / math.sqrt(2)) <= r * 0.76 + 0.004, np.minimum(square, diamond), 1e9)
    outer = np.maximum(np.maximum(np.abs(u), np.abs(v)), (np.abs(u) + np.abs(v)) / math.sqrt(2)) >= r * 0.76 - 0.004
    best = np.where(outer, np.minimum(square * 1.0, diamond), star)
    ring = np.abs(np.hypot(u, v) - 0.13)
    cross = np.where(np.hypot(u, v) > r, np.minimum(np.abs(u), np.abs(v)), 1e9)
    return np.minimum(np.minimum(best, ring), cross) * cell


def enamel(h, w, cell=118, light=(0.12, 0.0), deep=((5, 9, 18), (15, 28, 46), (33, 55, 78), (60, 88, 110))):
    d = lattice(h, w, cell)
    groove = np.exp(-((d / 1.5) ** 2))
    cloud = noise(h, w, 260, 5)
    height = 1.5 * noise(h, w, 34, 3) - 2.2 * groove
    diffuse, shine, _ = lit(height * 1.0, 60)
    y, x = np.mgrid[0:h, 0:w].astype(float)
    pool = np.exp(-(((x / w - light[0]) / 0.75) ** 2 + ((y / h - light[1]) / 0.8) ** 2))
    t = 0.10 + 0.34 * pool + 0.22 * cloud * (0.35 + pool) + 0.9 * (diffuse - LIGHT[2]) * (0.25 + pool)
    rgb = ramp(np.clip(t, 0, 1), *deep)
    wire = np.exp(-((d / 1.05) ** 2)) * (0.05 + 0.34 * pool ** 1.3) * (0.6 + 0.8 * cloud)
    rgb = mix(rgb, (196, 150, 82), np.clip(wire, 0, 1))
    return rgb + (shine * pool * 26)[..., None]


def scene():
    save("enamel", enamel(932, 1240), quality=80)


# ---------------------------------------------------------------- parchment


def parchment():
    h, w = 860, 1040
    stain, fibre, blot = noise(h, w, 330, 5), noise(h, w, 5, 3, (1, 7)), noise(h, w, 90, 4)
    y, x = np.mgrid[0:h, 0:w].astype(float)
    edge = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y))
    ragged = edge - 9 - 11 * noise(h, w, 26, 4) - 5 * noise(h, w, 7, 2)
    cover = np.clip(ragged / 1.6, 0, 1)
    crease = sum(a * np.exp(-((np.abs(line) / 2.2) ** 2)) for line, a in ((x - w * 0.335, 0.32), (x - w * 0.668, 0.4), (y - h * 0.5, 0.36)))
    side = sum(a * np.tanh(line / 60) * np.exp(-np.abs(line) / 120) for line, a in ((x - w * 0.335, 1), (x - w * 0.668, -1), (y - h * 0.5, 1)))
    height = 4.5 * noise(h, w, 60, 4) + 0.9 * fibre - 1.6 * crease
    diffuse, _, _ = lit(height)
    pool = np.exp(-(((x / w - 0.22) / 0.85) ** 2 + ((y / h - 0.12) / 0.9) ** 2))
    old = np.exp(-np.maximum(ragged, 0) / 34)
    t = 0.60 + 0.23 * pool + 0.30 * (stain - 0.5) + 0.10 * (blot - 0.5) + 0.05 * (fibre - 0.5) + 1.1 * (diffuse - LIGHT[2]) - 0.42 * old + 0.035 * side - 0.05 * crease
    rgb = ramp(np.clip(t, 0, 1), (66, 40, 20), (122, 84, 46), (176, 137, 84), (214, 183, 128), (240, 220, 174))
    save("parchment", rgb, cover, quality=78)


# ---------------------------------------------------------------- frames, cut in nine by CSS


def frame(name, h, w, inset, line, corner, face, glow=0.0):
    """An enamel plate in a brass rim with a small knot at each corner."""

    def rim(d, s):
        i, o = (inset + line) * s, inset * s
        d.rounded_rectangle([o, o, w * s - o, h * s - o], corner * s, fill=255)
        d.rounded_rectangle([i, i, w * s - i, h * s - i], max(1, corner - line) * s, fill=0)

    def plate(d, s):
        o = inset * s
        d.rounded_rectangle([o, o, w * s - o, h * s - o], corner * s, fill=255)

    def knots(d, s):
        for cx, cy in ((inset + 11, inset + 11), (w - inset - 11, inset + 11), (inset + 11, h - inset - 11), (w - inset - 11, h - inset - 11)):
            for turn in (0, math.pi / 4):
                r = 9.5
                d.polygon([((cx + r * math.cos(turn + k * math.pi / 2)) * s, (cy + r * math.sin(turn + k * math.pi / 2)) * s) for k in range(4)], fill=255)

    body, edge, knot = shape(h, w, plate), shape(h, w, rim), shape(h, w, knots)
    rgb, a = canvas(h, w)
    rgb, a = shadow(rgb, a, body, 3, 5, 5, 0.62)
    rgb, a = over(rgb, a, face(h, w), body * 0.97)
    inner = gaussian_filter(1 - body * (1 - edge), 5) * body  # the rim throws its shadow on the plate
    rgb, a = over(rgb, a, np.zeros_like(rgb), np.clip(np.roll(inner, (3, 2), (0, 1)) * 0.75, 0, 1) * body)
    metal = np.maximum(edge, knot) if corner < 14 else edge
    rgb, a = shadow(rgb, a, metal, 1, 2, 2, 0.6)
    rgb, a = over(rgb, a, *brass(metal, line / 1.6 if corner >= 14 else 3))
    save(name, rgb, a)


def dark_face(h, w):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    t = 0.42 - 0.26 * (y / h) - 0.10 * (x / w) + 0.16 * (noise(h, w, 60, 4) - 0.5)
    return ramp(np.clip(t, 0, 1), (6, 11, 20), (17, 30, 47), (38, 60, 82), (66, 94, 116))


def lit_face(h, w):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    t = 0.72 - 0.42 * (y / h) - 0.16 * (x / w) + 0.2 * (noise(h, w, 50, 4) - 0.5)
    return ramp(np.clip(t, 0, 1), (70, 41, 15), (133, 88, 35), (196, 145, 68), (238, 204, 130))


# ---------------------------------------------------------------- signs


def star(cx, cy, points, outer, inner, turn=-math.pi / 2):
    return [(cx + (outer if k % 2 == 0 else inner) * math.cos(turn + k * math.pi / points), cy + (outer if k % 2 == 0 else inner) * math.sin(turn + k * math.pi / points)) for k in range(2 * points)]


def signs(n):
    """Drawn in a square of 100."""
    k = n / 100

    def poly(d, s, pts, fill=255):
        d.polygon([(x * k * s, y * k * s) for x, y in pts], fill=fill)

    def disc(d, s, x, y, r, fill=255):
        d.ellipse([(x - r) * k * s, (y - r) * k * s, (x + r) * k * s, (y + r) * k * s], fill=fill)

    def bar(d, s, x0, y0, x1, y1, r=0, fill=255):
        d.rounded_rectangle([x0 * k * s, y0 * k * s, x1 * k * s, y1 * k * s], r * k * s, fill=fill)

    def turned(pts, degrees, cx=50, cy=50):
        c, q = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
        return [(cx + (x - cx) * c - (y - cy) * q, cy + (x - cx) * q + (y - cy) * c) for x, y in pts]

    def map_(d, s):
        disc(d, s, 50, 50, 37)
        disc(d, s, 50, 50, 31, 0)
        poly(d, s, star(50, 50, 4, 30, 9, -math.pi / 4))
        poly(d, s, star(50, 50, 4, 49, 11))
        disc(d, s, 50, 50, 5, 0)

    def party(d, s):
        for x, y, z in ((25, 34, 0.8), (75, 34, 0.8), (50, 30, 1.08)):
            for grow, fill in ((3.5, 0), (0, 255)):
                disc(d, s, x, y, 13 * z + grow, fill)
                d.pieslice([(x - 24 * z - grow) * k * s, (y + 17 * z - grow) * k * s, (x + 24 * z + grow) * k * s, (y + 87 * z + grow) * k * s], 180, 360, fill=fill)
        bar(d, s, 0, 84, 100, 100, 0, 0)

    def gambits(d, s):
        for y in (22, 50, 78):
            poly(d, s, [(20, y - 13), (33, y), (20, y + 13), (7, y)])
            bar(d, s, 41, y - 7, 94, y + 7, 3)

    def licences(d, s):
        for i, x in enumerate((8, 38, 68)):
            for j, y in enumerate((8, 38, 68)):
                bar(d, s, x, y, x + 25, y + 25, 3)
                if (i + j) % 2:
                    bar(d, s, x + 6, y + 6, x + 19, y + 19, 2, 0)

    def hunts(d, s):
        for dx, top, end in ((-24, 14, 80), (0, 5, 95), (24, 14, 80)):
            mid = (top + end) / 2
            poly(d, s, [(50 + dx + 13, top), (50 + dx + 9, mid - 12), (50 + dx + 5, mid + 8), (50 + dx - 14, end), (50 + dx - 7, mid + 4), (50 + dx - 3, mid - 16)])

    def setup(d, s):
        for i in range(8):
            poly(d, s, turned([(41, 4), (59, 4), (63, 30), (37, 30)], 45 * i))
        disc(d, s, 50, 50, 34)
        disc(d, s, 50, 50, 15, 0)

    def weapon(d, s):
        for pts in ([(50, 2), (58, 14), (56, 64), (44, 64), (42, 14)], [(28, 64), (72, 64), (69, 72), (31, 72)], [(46, 72), (54, 72), (54, 90), (46, 90)]):
            poly(d, s, turned(pts, 40))
        x, y = turned([(50, 93)], 40)[0]
        disc(d, s, x, y, 6.5)

    def armor(d, s):
        poly(d, s, [(50, 6), (88, 18), (85, 54), (70, 78), (50, 95), (30, 78), (15, 54), (12, 18)])
        poly(d, s, [(50, 17), (77, 26), (75, 51), (63, 71), (50, 82), (37, 71), (25, 51), (23, 26)], 0)
        poly(d, s, [(50, 25), (69, 32), (67, 50), (58, 65), (50, 72), (42, 65), (33, 50), (31, 32)])

    def accessory(d, s):
        disc(d, s, 50, 62, 32)
        disc(d, s, 50, 62, 21, 0)
        poly(d, s, [(50, 0), (70, 16), (50, 40), (30, 16)])

    def magick(d, s):
        poly(d, s, star(46, 54, 4, 45, 10))
        poly(d, s, star(80, 20, 4, 19, 5))

    def technick(d, s):
        poly(d, s, [(62, 2), (20, 56), (45, 56), (34, 98), (80, 40), (54, 40)])

    def boost(d, s):
        for y in (8, 36, 64):
            poly(d, s, [(50, y), (86, y + 28), (74, y + 34), (50, y + 15), (26, y + 34), (14, y + 28)])

    def quickening(d, s):
        poly(d, s, star(50, 50, 12, 49, 25))
        disc(d, s, 50, 50, 17, 0)
        disc(d, s, 50, 50, 10)

    def esper(d, s):
        disc(d, s, 50, 64, 31)
        disc(d, s, 50, 64, 20, 0)
        disc(d, s, 50, 64, 9)
        for sign in (-1, 1):
            poly(d, s, [(50 + sign * 14, 40), (50 + sign * 40, 30), (50 + sign * 36, 2), (50 + sign * 25, 20), (50 + sign * 5, 34)])

    def other(d, s):
        poly(d, s, [(50, 8), (92, 50), (50, 92), (8, 50)])
        poly(d, s, [(50, 28), (72, 50), (50, 72), (28, 50)], 0)

    return {f.__name__.strip("_"): f for f in (map_, party, gambits, licences, hunts, setup, weapon, armor, accessory, magick, technick, boost, quickening, esper, other)}


def sheet(name, names, n, paint):
    """One row of square pictures."""
    out, cover = canvas(n, n * len(names))
    for i, key in enumerate(names):
        rgb, a = paint(key)
        out[:, i * n : (i + 1) * n], cover[:, i * n : (i + 1) * n] = rgb, a
    save(name, out, cover, 90)


def sign(key, n, pad, width, tone=None, drop=0.7):
    m = n - 2 * pad
    mask = np.pad(shape(m, m, signs(m)[key]), pad)
    rgb, a = canvas(n, n)
    rgb, a = shadow(rgb, a, mask, 2, 3, 2.2, drop)
    colour, cover = brass(mask, width)
    if tone is not None:
        colour = ramp(np.clip(colour.mean(-1) / 235, 0, 1), *tone)
    return over(rgb, a, colour, cover)


def tile(key):
    """A square of the licence board, 108 px: how it lies in the light says its state."""
    n = 108
    face = {
        "owned": ((96, 60, 22), (164, 114, 48), (220, 172, 88), (255, 232, 168)),
        "buy": ((10, 52, 56), (24, 104, 102), (66, 168, 152), (168, 232, 206)),
        "dear": ((12, 30, 40), (26, 58, 72), (48, 88, 100), (92, 134, 142)),
        "barred": ((36, 14, 16), (74, 30, 30), (112, 52, 46), (150, 88, 74)),
        "closed": ((6, 10, 18), (13, 22, 34), (24, 38, 54), (44, 62, 80)),
    }[key]
    raised = {"owned": 7, "buy": 6, "dear": 3, "barred": 3, "closed": -3}[key]
    mask = shape(n, n, lambda d, s: d.rounded_rectangle([5 * s, 5 * s, (n - 6) * s, (n - 6) * s], 9 * s, fill=255))
    y, x = np.mgrid[0:n, 0:n] / n
    diffuse, shine, _ = lit(bevel(mask, abs(raised) + 1.5) * np.sign(raised) + 1.3 * noise(n, n, 12, 3), 30)
    t = 0.50 + 0.95 * (diffuse - LIGHT[2]) - 0.26 * (y + x - 0.8) + 0.12 * (noise(n, n, 40, 3) - 0.5)
    rgb, a = canvas(n, n)
    if raised > 0:
        rgb, a = shadow(rgb, a, mask, 2, 4, 3, 0.75)
    rgb, a = over(rgb, a, ramp(np.clip(t, 0, 1), *face) + (shine * (50 if raised > 3 else 14))[..., None], mask)
    if key in ("owned", "buy"):
        ring = shape(n, n, lambda d, s: (d.rounded_rectangle([5 * s, 5 * s, (n - 6) * s, (n - 6) * s], 9 * s, fill=255), d.rounded_rectangle([10 * s, 10 * s, (n - 11) * s, (n - 11) * s], 6 * s, fill=0)))
        metal, cover = brass(ring, 2.5)
        rgb, a = over(rgb, a, metal, cover * (1 if key == "owned" else 0.85))
    if key == "barred":
        chain = shape(n, n, lambda d, s: d.line([(18 * s, 90 * s), (90 * s, 18 * s)], fill=255, width=7 * s))
        rgb, a = over(rgb, a, *brass(chain * mask, 3, 0.6))
    return rgb, a


def arrow():
    n = 120
    mask = shape(n, n, lambda d, s: d.polygon([(60 * s, 14 * s), (94 * s, 100 * s), (60 * s, 80 * s), (26 * s, 100 * s)], fill=255))
    y, x = np.mgrid[0:n, 0:n].astype(float)
    halo = np.exp(-(np.hypot(x - 60, y - 64) / 27) ** 2) * 0.6
    rgb, a = canvas(n, n)
    rgb, a = over(rgb, a, np.full((n, n, 3), (255, 246, 214.0)), halo)
    rgb, a = shadow(rgb, a, mask, 0, 3, 3, 0.8)
    rim = np.clip(gaussian_filter(mask, 2.5) * 3, 0, 1)
    rgb, a = over(rgb, a, np.full((n, n, 3), (48, 16, 8.0)), rim)
    diffuse, shine, _ = lit(bevel(mask, 14) + 0.3 * noise(n, n, 10, 2))
    rgb, a = over(rgb, a, ramp(np.clip(0.2 + 0.75 * diffuse, 0, 1), (90, 14, 6), (190, 44, 20), (250, 120, 60), (255, 224, 180)) + (90 * shine)[..., None], mask)
    save("you", rgb, a, 92)


if __name__ == "__main__":
    scene()
    parchment()
    frame("plate", 200, 260, 7, 5, 8, dark_face)
    frame("tab", 150, 150, 6, 4, 8, lit_face)
    sheet("tiles", ["owned", "buy", "dear", "barred", "closed"], 108, tile)
    sheet("rail", ["map", "party", "gambits", "licences", "hunts", "setup"], 96, lambda k: sign(k, 96, 8, 5))
    kinds = ["weapon", "armor", "accessory", "magick", "technick", "boost", "quickening", "esper", "other"]
    ivory = ((60, 44, 30), (150, 130, 100), (226, 212, 180), (255, 250, 232))
    sheet("kinds", kinds, 72, lambda k: sign(k, 72, 6, 4, ivory, 0.85))
    arrow()
